import { fetchTokenPrintings } from '../../scryfall/client';
import type { ScryfallCard } from '../../scryfall/types';

/**
 * What the server says a token is. A token the server makes from a
 * Forge token script (Token effect) arrives with a name such as
 * "Human Token", its P/T, colour letter and an annotation holding its
 * keywords and rules text, but no provider id. Its art has to be found
 * by matching those characteristics: looking it up by name alone picks
 * whichever printing Scryfall or the card database returns first (a
 * "Treasure" name lookup returns the double-faced Dinosaur // Treasure
 * token, and a name can cover tokens with different abilities).
 */
export interface TokenIdentity {
  name: string;
  pt?: string;
  /** Server colour: w/u/b/r/g, several letters, `m` for multicoloured, empty for colourless. */
  color?: string;
  annotation?: string;
}

const TOKEN_SUFFIX_RE = /\s*\(?\bToken\b\)?\s*$/i;

export function tokenIdentityKey(token: TokenIdentity): string {
  return JSON.stringify([
    token.name.trim().toLowerCase(), token.pt ?? '', (token.color ?? '').toLowerCase(), token.annotation ?? '',
  ]);
}

/** Rules text reduced to letters and digits, reminder text removed, for a loose comparison. */
function normalizeText(text: string | undefined): string {
  return (text ?? '')
    .replace(/\([^)]*\)/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function colorsMatch(serverColor: string | undefined, colors: readonly string[] | undefined): boolean {
  const have = new Set((colors ?? []).map((c) => c.toLowerCase()));
  const wire = (serverColor ?? '').trim().toLowerCase();
  if (!wire) {
    return have.size === 0;
  }
  if (wire === 'm') {
    return have.size >= 2;
  }
  const want = new Set(wire.replace(/[^wubrg]/g, '').split('').filter(Boolean));
  if (want.size === 0) {
    return true; // a colour the client cannot read: don't reject on it
  }
  return want.size === have.size && [...want].every((c) => have.has(c));
}

/**
 * True when a Scryfall token printing has the identity the server sent:
 * same name, a single face, P/T, colours, and rules text (a printing
 * with abilities the token lacks, or lacking ones it has, is another
 * token).
 */
export function tokenPrintingMatches(token: TokenIdentity, card: ScryfallCard): boolean {
  if (card.card_faces?.length || (card.layout && card.layout !== 'token')) {
    return false; // a double-faced token or an emblem is a different object
  }
  if (!(card.type_line ?? '').includes('Token')) {
    return false;
  }
  const wantName = token.name.replace(TOKEN_SUFFIX_RE, '').trim().toLowerCase();
  if (card.name.trim().toLowerCase() !== wantName) {
    return false;
  }
  const printedPT = card.power != null && card.toughness != null ? `${card.power}/${card.toughness}` : '';
  if ((token.pt ?? '').trim() !== printedPT) {
    return false;
  }
  if (!colorsMatch(token.color, card.colors)) {
    return false;
  }
  const printed = normalizeText(card.oracle_text);
  const annotation = normalizeText(token.annotation);
  if (!printed || !annotation) {
    return printed === annotation;
  }
  return annotation.includes(printed);
}

/** Pick the newest printing matching `token`, or undefined when none does. */
export function pickTokenPrinting(token: TokenIdentity, printings: readonly ScryfallCard[]): ScryfallCard | undefined {
  return printings.find((card) => tokenPrintingMatches(token, card));
}

const resolved = new Map<string, Promise<string | null>>();

/**
 * Scryfall id of a printing whose characteristics match `token`, or null
 * when none does (or Scryfall is unreachable): the caller then draws a
 * plain generated token rather than another token's art. Memoised per
 * identity for the session.
 */
export function resolveTokenArt(token: TokenIdentity): Promise<string | null> {
  const key = tokenIdentityKey(token);
  let pending = resolved.get(key);
  if (!pending) {
    pending = fetchTokenPrintings(token.name)
      .then((printings) => pickTokenPrinting(token, printings)?.id ?? null)
      .catch(() => {
        resolved.delete(key); // a failed fetch (rate limit, offline) may succeed later
        return null;
      });
    resolved.set(key, pending);
  }
  return pending;
}

/** Test hook: forget memoised resolutions. */
export function resetTokenArtCache(): void {
  resolved.clear();
}
