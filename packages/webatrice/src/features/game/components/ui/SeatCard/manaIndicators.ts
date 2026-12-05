import type { CustomZoneViewModel, SeatDeckCard } from '../PlayerBoard/playerBoard.types';
import type { SeatCardMeta } from '../PlayerBoard/useSeatCardMetadata';

export type WubrgColor = 'W' | 'U' | 'B' | 'R' | 'G';
export type ManaColorCode = WubrgColor | 'C';

export const WUBRG_ORDER: readonly WubrgColor[] = ['W', 'U', 'B', 'R', 'G'];

const WUBRG_SET = new Set<string>(WUBRG_ORDER);

export type ManaCostPip =
  | { kind: 'color'; color: WubrgColor }
  | { kind: 'colorless' }
  | { kind: 'snow' }
  | { kind: 'generic'; label: string }
  | { kind: 'hybrid'; colors: readonly [ManaColorCode, ManaColorCode]; generic?: string }
  | { kind: 'phyrexian'; colors: readonly ManaColorCode[] }
  | { kind: 'divider' };

export interface LandManaIndicator {
  /** Ordered mana colors this land can currently produce (WUBRG order, or ['C'] for colorless-only). */
  colors: readonly ManaColorCode[];
  /** True when the land has an unchosen dynamic color slot (e.g. unannotated Thriving/Gate). */
  hasDynamicWildcard?: boolean;
  /** True when the land's output depends on board/commander state (used for tooltip/empty ring). */
  dynamic?: boolean;
}

export interface LandBoardCard {
  id?: string;
  name: string;
  annotation?: string;
  faceDown?: boolean;
  attachTargetCardId?: number;
  attachTargetPlayerId?: number;
}

export interface LandManaContext {
  cardMetaByName: ReadonlyMap<string, SeatCardMeta>;
  ownBattlefield: readonly LandBoardCard[];
  opponentBattlefield?: readonly LandBoardCard[];
  commanderColorIdentity?: readonly WubrgColor[];
  ownPlayerId?: number;
}

function isWubrg(s: string): s is WubrgColor {
  return WUBRG_SET.has(s);
}

function isManaCode(s: string): s is ManaColorCode {
  return s === 'C' || isWubrg(s);
}

export function sortWubrg(colors: Iterable<WubrgColor>): WubrgColor[] {
  const present = new Set(colors);
  return WUBRG_ORDER.filter((c) => present.has(c));
}

/**
 * Parse a Magic mana cost string (e.g. `"{2}{W}{U}"`, `"{X}{B/G/P}"`,
 * `"{1}{R} // {1}{U}"`) into an ordered list of display pips.
 */
export function parseManaCostPips(manaCost: string | undefined): ManaCostPip[] {
  if (!manaCost || !manaCost.trim()) {
    return [];
  }
  const halves = manaCost.split('//');
  const pips: ManaCostPip[] = [];

  for (let h = 0; h < halves.length; h++) {
    const part = halves[h].trim();
    if (!part) {
      continue;
    }
    if (pips.length > 0) {
      pips.push({ kind: 'divider' });
    }
    const matches = part.matchAll(/\{([^}]+)\}/g);
    for (const match of matches) {
      const raw = match[1].trim().toUpperCase();
      if (!raw) {
        continue;
      }
      if (isWubrg(raw)) {
        pips.push({ kind: 'color', color: raw });
        continue;
      }
      if (raw === 'C') {
        pips.push({ kind: 'colorless' });
        continue;
      }
      if (raw === 'S') {
        pips.push({ kind: 'snow' });
        continue;
      }
      if (raw === 'P') {
        pips.push({ kind: 'phyrexian', colors: ['C'] });
        continue;
      }
      if (raw.includes('/')) {
        const parts = raw.split('/').map((p) => p.trim());
        const isPhyrexian = parts.includes('P');
        const nonP = parts.filter((p) => p !== 'P');
        if (isPhyrexian) {
          const colors = nonP.filter(isManaCode);
          pips.push({ kind: 'phyrexian', colors: colors.length > 0 ? colors : ['C'] });
          continue;
        }
        if (nonP.length === 2) {
          const [first, second] = nonP;
          if (/^\d+$/.test(first) && isManaCode(second)) {
            pips.push({ kind: 'hybrid', colors: ['C', second], generic: first });
            continue;
          }
          if (isManaCode(first) && /^\d+$/.test(second)) {
            pips.push({ kind: 'hybrid', colors: [first, 'C'], generic: second });
            continue;
          }
          if (isManaCode(first) && isManaCode(second)) {
            pips.push({ kind: 'hybrid', colors: [first, second] });
            continue;
          }
        }
      }
      if (/^(?:\d+|X|Y|Z|∞)$/.test(raw)) {
        pips.push({ kind: 'generic', label: raw });
        continue;
      }
      pips.push({ kind: 'generic', label: raw });
    }
  }

  return pips;
}

interface ActiveFaceMeta {
  typeLine: string;
  manaCost?: string;
  text?: string;
  colors?: string[];
  colorIdentity?: string[];
  producedMana?: string[];
}

function getActiveFaceMeta(cardName: string, meta: SeatCardMeta | undefined): ActiveFaceMeta | null {
  if (!meta) {
    return null;
  }
  if (meta.faces && meta.faces.length > 0) {
    const lower = cardName.toLowerCase();
    const matched = meta.faces.find((f) => f.name.toLowerCase() === lower);
    if (matched) {
      return {
        typeLine: matched.typeLine ?? meta.typeLine,
        manaCost: matched.manaCost ?? meta.manaCost,
        text: matched.text ?? meta.text,
        colors: matched.colors ?? meta.colors,
        colorIdentity: meta.colorIdentity,
        producedMana: meta.producedMana,
      };
    }
    const front = meta.faces[0];
    return {
      typeLine: front.typeLine ?? meta.typeLine,
      manaCost: meta.manaCost ?? front.manaCost,
      text: meta.text ?? front.text,
      colors: front.colors ?? meta.colors,
      colorIdentity: meta.colorIdentity,
      producedMana: meta.producedMana,
    };
  }
  return {
    typeLine: meta.typeLine,
    manaCost: meta.manaCost,
    text: meta.text,
    colors: meta.colors,
    colorIdentity: meta.colorIdentity,
    producedMana: meta.producedMana,
  };
}

export function resolveCardManaCost(cardName: string, meta: SeatCardMeta | undefined): ManaCostPip[] {
  const face = getActiveFaceMeta(cardName, meta);
  if (!face?.manaCost) {
    return [];
  }
  return parseManaCostPips(face.manaCost);
}

export function isLandCard(cardName: string, meta: SeatCardMeta | undefined): boolean {
  const face = getActiveFaceMeta(cardName, meta);
  return !!face && /\bLand\b/i.test(face.typeLine);
}

const BASIC_LAND_COLOR: Readonly<Record<string, WubrgColor>> = {
  plains: 'W',
  island: 'U',
  swamp: 'B',
  mountain: 'R',
  forest: 'G',
};

function basicTypesToColors(typeLine: string): WubrgColor[] {
  const out: WubrgColor[] = [];
  for (const [subtype, color] of Object.entries(BASIC_LAND_COLOR)) {
    if (new RegExp(`\\b${subtype}\\b`, 'i').test(typeLine)) {
      out.push(color);
    }
  }
  return out;
}

const COLOR_WORD_MAP: Readonly<Record<string, WubrgColor>> = {
  w: 'W',
  white: 'W',
  u: 'U',
  blue: 'U',
  b: 'B',
  black: 'B',
  r: 'R',
  red: 'R',
  g: 'G',
  green: 'G',
};

/** Parse a player annotation like `"Blue"`, `"R"`, `"chosen: green"`, `"{U}"` into a color. */
export function parseChosenColorAnnotation(annotation: string | undefined): WubrgColor | null {
  if (!annotation) {
    return null;
  }
  const cleaned = annotation.replace(/[{}()[\]:,]/g, ' ').trim().toLowerCase();
  if (!cleaned) {
    return null;
  }
  const tokens = cleaned.split(/\s+/);
  // Prefer full color words first so words like "use" or "white" match unambiguously.
  for (const tok of tokens) {
    if (tok.length > 1 && COLOR_WORD_MAP[tok]) {
      return COLOR_WORD_MAP[tok];
    }
  }
  // Then accept single-letter W/U/B/R/G when the whole annotation or a standalone token is one.
  if (tokens.length === 1 && COLOR_WORD_MAP[tokens[0]]) {
    return COLOR_WORD_MAP[tokens[0]];
  }
  for (const tok of tokens) {
    if (tok.length === 1 && COLOR_WORD_MAP[tok]) {
      return COLOR_WORD_MAP[tok];
    }
  }
  return null;
}

/** Extract mana symbols produced by `Add ...` clauses in oracle text (ignoring activation costs before `:`). */
function parseAddedManaFromText(text: string | undefined): ManaColorCode[] {
  if (!text) {
    return [];
  }
  const found = new Set<ManaColorCode>();
  // Match every "Add ..." clause up to the end of its sentence/line.
  const clauses = text.matchAll(/\bAdd\b([^.\n]*)/gi);
  for (const match of clauses) {
    const body = match[1];
    for (const sym of body.matchAll(/\{([WUBRGC])\}/gi)) {
      const code = sym[1].toUpperCase();
      if (isManaCode(code)) {
        found.add(code);
      }
    }
  }
  return Array.from(found);
}

const ANY_COLOR_AURAS = new Set([
  'abundant growth',
  'fertile ground',
  'glittering frost',
  'new horizons',
  'gift of paradise',
  'urban utopia',
  'trace of abundance',
  'dawn\'s reflection',
  'market festival',
  'weirding wood',
  'verdant haven',
  'sheltered aerie',
]);

const GREEN_AURAS = new Set([
  'wild growth',
  'overgrowth',
  'wolfwillow haven',
]);

interface GlobalBoardModifiers {
  bloodMoon: boolean;
  harbinger: boolean;
  urborg: boolean;
  yavimaya: boolean;
  ownAnyColor: boolean;
}

function detectGlobalModifiers(
  ownBattlefield: readonly LandBoardCard[],
  opponentBattlefield: readonly LandBoardCard[],
): GlobalBoardModifiers {
  let bloodMoon = false;
  let harbinger = false;
  let urborg = false;
  let yavimaya = false;
  let ownAnyColor = false;

  const checkAny = (card: LandBoardCard) => {
    if (card.faceDown) {
      return;
    }
    const lower = card.name.toLowerCase();
    if (lower === 'blood moon' || lower === 'magus of the moon') {
      bloodMoon = true;
    } else if (lower === 'harbinger of the seas') {
      harbinger = true;
    } else if (lower === 'urborg, tomb of yawgmoth') {
      urborg = true;
    } else if (lower === 'yavimaya, cradle of growth') {
      yavimaya = true;
    }
  };

  for (const c of ownBattlefield) {
    checkAny(c);
    if (!c.faceDown) {
      const lower = c.name.toLowerCase();
      if (
        lower === 'chromatic lantern'
        || lower === 'dryad of the ilysian grove'
        || lower === 'prismatic omen'
      ) {
        ownAnyColor = true;
      }
    }
  }
  for (const c of opponentBattlefield) {
    checkAny(c);
  }
  return { bloodMoon, harbinger, urborg, yavimaya, ownAnyColor };
}

function battlefieldHasBasicType(
  battlefield: readonly LandBoardCard[],
  metaMap: ReadonlyMap<string, SeatCardMeta>,
  subtype: string,
  globals: GlobalBoardModifiers,
): boolean {
  const lowerSub = subtype.toLowerCase();
  const hasAnyLand = battlefield.some((c) => !c.faceDown && isLandCard(c.name, metaMap.get(c.name)));
  if (!hasAnyLand) {
    return false;
  }
  if (globals.ownAnyColor) {
    // Dryad of the Ilysian Grove / Prismatic Omen grant all basic types (Chromatic Lantern doesn't,
    // so verify whether Dryad/Prismatic Omen is actually present).
    const hasAllTypes = battlefield.some((c) => {
      if (c.faceDown) {
        return false;
      }
      const lower = c.name.toLowerCase();
      return lower === 'dryad of the ilysian grove' || lower === 'prismatic omen';
    });
    if (hasAllTypes) {
      return true;
    }
  }
  if (lowerSub === 'swamp' && globals.urborg) {
    return true;
  }
  if (lowerSub === 'forest' && globals.yavimaya) {
    return true;
  }
  const re = new RegExp(`\\b${lowerSub}\\b`, 'i');
  return battlefield.some((c) => {
    if (c.faceDown) {
      return false;
    }
    const face = getActiveFaceMeta(c.name, metaMap.get(c.name));
    if (!face || !/\bLand\b/i.test(face.typeLine)) {
      return false;
    }
    const isNonbasic = !/\bBasic\b/i.test(face.typeLine);
    if (globals.bloodMoon && isNonbasic) {
      return lowerSub === 'mountain';
    }
    if (globals.harbinger && isNonbasic) {
      return lowerSub === 'island';
    }
    return re.test(face.typeLine);
  });
}

function finalizeLandColors(
  colors: Set<ManaColorCode>,
  options: { hasDynamicWildcard?: boolean; dynamic?: boolean } = {},
): LandManaIndicator | null {
  const colored = sortWubrg(Array.from(colors).filter(isWubrg));
  if (colored.length > 0) {
    return {
      colors: colored,
      ...(options.hasDynamicWildcard ? { hasDynamicWildcard: true } : {}),
      ...(options.dynamic ? { dynamic: true } : {}),
    };
  }
  if (colors.has('C')) {
    return {
      colors: ['C'],
      ...(options.hasDynamicWildcard ? { hasDynamicWildcard: true } : {}),
      ...(options.dynamic ? { dynamic: true } : {}),
    };
  }
  if (options.hasDynamicWildcard || options.dynamic) {
    return {
      colors: [],
      ...(options.hasDynamicWildcard ? { hasDynamicWildcard: true } : {}),
      ...(options.dynamic ? { dynamic: true } : {}),
    };
  }
  return null;
}

function resolveLandManaInternal(
  card: LandBoardCard,
  meta: SeatCardMeta | undefined,
  ctx: LandManaContext,
  depth: number,
): LandManaIndicator | null {
  if (card.faceDown) {
    return null;
  }
  const face = getActiveFaceMeta(card.name, meta);
  if (!face || !/\bLand\b/i.test(face.typeLine)) {
    return null;
  }

  const ownBattlefield = ctx.ownBattlefield;
  const opponentBattlefield = ctx.opponentBattlefield ?? [];
  const globals = detectGlobalModifiers(ownBattlefield, opponentBattlefield);

  const attachedAuras = card.id != null
    ? ownBattlefield.filter((other) => {
      if (other.faceDown || other.attachTargetCardId == null) {
        return false;
      }
      if (String(other.attachTargetCardId) !== card.id) {
        return false;
      }
      if (ctx.ownPlayerId != null && other.attachTargetPlayerId != null && other.attachTargetPlayerId !== ctx.ownPlayerId) {
        return false;
      }
      return true;
    })
    : [];

  // Spreading Seas turns the enchanted land into an Island (removes other abilities).
  if (attachedAuras.some((a) => a.name.toLowerCase() === 'spreading seas')) {
    const out = new Set<ManaColorCode>(['U']);
    if (globals.urborg) {
      out.add('B');
    }
    if (globals.yavimaya) {
      out.add('G');
    }
    if (globals.ownAnyColor) {
      for (const c of WUBRG_ORDER) {
        out.add(c);
      }
    }
    return finalizeLandColors(out, { dynamic: true });
  }

  // Blood Moon / Harbinger of the Seas override nonbasic lands.
  const isNonbasic = !/\bBasic\b/i.test(face.typeLine);
  if (isNonbasic && (globals.bloodMoon || globals.harbinger)) {
    const out = new Set<ManaColorCode>();
    if (globals.bloodMoon) {
      out.add('R');
    }
    if (globals.harbinger) {
      out.add('U');
    }
    if (globals.ownAnyColor) {
      for (const c of WUBRG_ORDER) {
        out.add(c);
      }
    }
    return finalizeLandColors(out, { dynamic: true });
  }

  const colors = new Set<ManaColorCode>();
  let dynamic = false;
  let hasDynamicWildcard = false;
  let handledDynamically = false;

  const text = face.text ?? '';
  const lowerName = card.name.toLowerCase();

  // 1. Commander color identity lands (Command Tower, Path of Ancestry, Opal Palace, etc.)
  if (/commander'?s color identity/i.test(text) || lowerName === 'command tower' || lowerName === 'path of ancestry') {
    handledDynamically = true;
    dynamic = true;
    if (ctx.commanderColorIdentity !== undefined) {
      for (const c of ctx.commanderColorIdentity) {
        colors.add(c);
      }
      // Cards like Opal Palace also have "{T}: Add {C}."
      for (const added of parseAddedManaFromText(text)) {
        colors.add(added);
      }
    } else {
      for (const c of WUBRG_ORDER) {
        colors.add(c);
      }
    }
  } else if (/mana of any color that a land an opponent controls could produce/i.test(text) || lowerName === 'exotic orchard') {
    // 2. Exotic Orchard — inspect opponent lands non-recursively.
    handledDynamically = true;
    dynamic = true;
    if (depth === 0) {
      const oppCtx: LandManaContext = {
        cardMetaByName: ctx.cardMetaByName,
        ownBattlefield: opponentBattlefield,
        opponentBattlefield: ownBattlefield,
      };
      for (const oppCard of opponentBattlefield) {
        if (oppCard.faceDown) {
          continue;
        }
        const oppLower = oppCard.name.toLowerCase();
        if (oppLower === 'exotic orchard' || oppLower === 'reflecting pool') {
          continue;
        }
        const oppRes = resolveLandManaInternal(oppCard, ctx.cardMetaByName.get(oppCard.name), oppCtx, depth + 1);
        if (oppRes) {
          for (const c of oppRes.colors) {
            if (isWubrg(c)) {
              colors.add(c);
            }
          }
          if (oppRes.hasDynamicWildcard) {
            for (const c of WUBRG_ORDER) {
              colors.add(c);
            }
          }
        }
      }
    }
  } else if (/any type that a land you control could produce/i.test(text) || lowerName === 'reflecting pool') {
    // 3. Reflecting Pool — union of mana types your other lands can produce.
    handledDynamically = true;
    dynamic = true;
    if (depth === 0) {
      for (const ownCard of ownBattlefield) {
        if (ownCard.faceDown) {
          continue;
        }
        if (card.id != null && ownCard.id === card.id) {
          continue;
        }
        if (ownCard.name.toLowerCase() === 'reflecting pool') {
          continue;
        }
        const ownRes = resolveLandManaInternal(ownCard, ctx.cardMetaByName.get(ownCard.name), ctx, depth + 1);
        if (ownRes) {
          for (const c of ownRes.colors) {
            colors.add(c);
          }
          if (ownRes.hasDynamicWildcard) {
            for (const c of WUBRG_ORDER) {
              colors.add(c);
            }
          }
        }
      }
    }
  } else if (/choose a color of a permanent you control/i.test(text) || lowerName === 'meteor crater') {
    // 4. Meteor Crater — color of any colored permanent you control.
    handledDynamically = true;
    dynamic = true;
    for (const perm of ownBattlefield) {
      if (perm.faceDown) {
        continue;
      }
      const permFace = getActiveFaceMeta(perm.name, ctx.cardMetaByName.get(perm.name));
      for (const c of permFace?.colors ?? []) {
        if (isWubrg(c)) {
          colors.add(c);
        }
      }
    }
  } else if (/legendary creature you control'?s color identity/i.test(text) || lowerName === 'plaza of heroes') {
    // 5. Plaza of Heroes — {C} plus color identity of legendary creatures you control.
    handledDynamically = true;
    dynamic = true;
    colors.add('C');
    for (const perm of ownBattlefield) {
      if (perm.faceDown) {
        continue;
      }
      const permFace = getActiveFaceMeta(perm.name, ctx.cardMetaByName.get(perm.name));
      if (permFace && /\bLegendary\b/i.test(permFace.typeLine) && /\bCreature\b/i.test(permFace.typeLine)) {
        for (const c of permFace.colorIdentity ?? []) {
          if (isWubrg(c)) {
            colors.add(c);
          }
        }
      }
    }
  } else if (/choose a color/i.test(text) && /chosen color/i.test(text)) {
    // 6. Thriving lands & Baldur's Gate Gates (choose a color on ETB).
    handledDynamically = true;
    dynamic = true;
    const fixedColors = parseAddedManaFromText(text);
    for (const c of fixedColors) {
      colors.add(c);
    }
    const annotatedColor = parseChosenColorAnnotation(card.annotation);
    if (annotatedColor) {
      colors.add(annotatedColor);
    } else if (
      ctx.commanderColorIdentity
      && ctx.commanderColorIdentity.length === 2
      && fixedColors.some((fc) => isWubrg(fc) && ctx.commanderColorIdentity!.includes(fc))
    ) {
      for (const c of ctx.commanderColorIdentity) {
        colors.add(c);
      }
    } else {
      hasDynamicWildcard = true;
    }
  } else if (/activate only if you control a swamp/i.test(text)) {
    // 7. Tainted lands (Tainted Field, Tainted Isle, Tainted Peak, Tainted Wood).
    handledDynamically = true;
    dynamic = true;
    colors.add('C');
    if (battlefieldHasBasicType(ownBattlefield, ctx.cardMetaByName, 'Swamp', globals)) {
      for (const added of parseAddedManaFromText(text)) {
        colors.add(added);
      }
    }
  } else if (/activate only if you control an? ([a-z]+) or an? ([a-z]+)/i.test(text)) {
    // 8. Verge lands (e.g. Floodfarm Verge: "{T}: Add {W}. {T}: Add {U}. Activate only if you control a Plains or an Island.")
    handledDynamically = true;
    dynamic = true;
    const lines = text.split('\n');
    for (const line of lines) {
      const condMatch = /activate only if you control an? ([a-z]+) or an? ([a-z]+)/i.exec(line);
      if (condMatch) {
        const [, typeA, typeB] = condMatch;
        if (
          battlefieldHasBasicType(ownBattlefield, ctx.cardMetaByName, typeA, globals)
          || battlefieldHasBasicType(ownBattlefield, ctx.cardMetaByName, typeB, globals)
        ) {
          for (const added of parseAddedManaFromText(line)) {
            colors.add(added);
          }
        }
      } else {
        for (const added of parseAddedManaFromText(line)) {
          colors.add(added);
        }
      }
    }
  } else if (/activate only if you control an artifact/i.test(text) && /mana of any color/i.test(text)) {
    // 9. Spire of Industry
    handledDynamically = true;
    dynamic = true;
    colors.add('C');
    const hasArtifact = ownBattlefield.some((c) => {
      if (c.faceDown) {
        return false;
      }
      const f = getActiveFaceMeta(c.name, ctx.cardMetaByName.get(c.name));
      return !!f && /\bArtifact\b/i.test(f.typeLine);
    });
    if (hasArtifact) {
      for (const c of WUBRG_ORDER) {
        colors.add(c);
      }
    }
  } else if (/devotion to that color/i.test(text) || lowerName === 'nykthos, shrine to nyx') {
    // Nykthos, Shrine to Nyx — {C} plus any color you have devotion to on your battlefield.
    handledDynamically = true;
    dynamic = true;
    colors.add('C');
    for (const perm of ownBattlefield) {
      if (perm.faceDown) {
        continue;
      }
      const permFace = getActiveFaceMeta(perm.name, ctx.cardMetaByName.get(perm.name));
      for (const pip of parseManaCostPips(permFace?.manaCost)) {
        if (pip.kind === 'color') {
          colors.add(pip.color);
        } else if (pip.kind === 'hybrid' || pip.kind === 'phyrexian') {
          for (const c of pip.colors) {
            if (isWubrg(c)) {
              colors.add(c);
            }
          }
        }
      }
    }
  } else if (/mana of any (?:one )?color/i.test(text)) {
    // 10. Static any-color lands (City of Brass, Mana Confluence, Cavern of Souls, etc.)
    handledDynamically = true;
    for (const c of WUBRG_ORDER) {
      colors.add(c);
    }
  }

  // Baseline static mana production (basic subtypes, Scryfall produced_mana, oracle text Add clauses).
  for (const c of basicTypesToColors(face.typeLine)) {
    colors.add(c);
  }
  if (!handledDynamically) {
    // For single-face cards (or when Scryfall's produced_mana applies), prefer explicit text/subtype
    // parsing on DFCs so a spell front-face doesn't leak into a land back-face and vice versa.
    const isMultiFace = (meta?.faces?.length ?? 0) > 1;
    const addedFromText = parseAddedManaFromText(text);
    for (const c of addedFromText) {
      colors.add(c);
    }
    if (!isMultiFace && face.producedMana && face.producedMana.length > 0 && colors.size === 0) {
      for (const sym of face.producedMana) {
        const up = sym.toUpperCase();
        if (isManaCode(up)) {
          colors.add(up);
        }
      }
    }
  }

  // Additive global effects & attached land auras.
  if (globals.urborg) {
    colors.add('B');
  }
  if (globals.yavimaya) {
    colors.add('G');
  }
  if (globals.ownAnyColor) {
    for (const c of WUBRG_ORDER) {
      colors.add(c);
    }
  }
  for (const aura of attachedAuras) {
    const auraLower = aura.name.toLowerCase();
    if (ANY_COLOR_AURAS.has(auraLower)) {
      for (const c of WUBRG_ORDER) {
        colors.add(c);
      }
    } else if (GREEN_AURAS.has(auraLower)) {
      colors.add('G');
    } else if (auraLower === 'utopia sprawl') {
      const chosen = parseChosenColorAnnotation(aura.annotation);
      if (chosen) {
        colors.add(chosen);
      } else {
        hasDynamicWildcard = true;
      }
    }
  }

  return finalizeLandColors(colors, { hasDynamicWildcard, dynamic });
}

/**
 * Determine the mana circle to display on a land (on the battlefield or in hand).
 * Returns `null` for non-lands, face-down cards, or lands that cannot produce mana.
 */
export function resolveLandMana(
  card: LandBoardCard,
  meta: SeatCardMeta | undefined,
  ctx: LandManaContext,
): LandManaIndicator | null {
  return resolveLandManaInternal(card, meta, ctx, 0);
}

/**
 * Determine the selectable mana colors a land can produce when tapped for mana.
 *
 * - Single-element result (e.g. `['G']` or `['C']`) → caller can add mana directly.
 * - Multi-element result (e.g. `['W', 'U']` or `['W', 'U', 'C']`) → caller should prompt the player to choose.
 * - Empty result `[]` → card is not a mana-producing land (do nothing).
 */
export function resolveLandTapOptions(
  card: LandBoardCard,
  meta: SeatCardMeta | undefined,
  ctx: LandManaContext,
): ManaColorCode[] {
  const indicator = resolveLandMana(card, meta, ctx);
  if (!indicator) {
    return [];
  }

  const options: ManaColorCode[] = indicator.hasDynamicWildcard
    ? [...WUBRG_ORDER]
    : [...indicator.colors];

  if (options.length === 0) {
    return [];
  }

  // If the land can also tap for {C} (e.g. pain lands, Cavern of Souls, Opal Palace)
  // and isn't locked by Blood Moon / Harbinger / Spreading Seas, offer C as an option too.
  if (!options.includes('C')) {
    const face = getActiveFaceMeta(card.name, meta);
    if (face) {
      const globals = detectGlobalModifiers(ctx.ownBattlefield, ctx.opponentBattlefield ?? []);
      const isNonbasic = !/\bBasic\b/i.test(face.typeLine);
      const lockedByMoon = isNonbasic && (globals.bloodMoon || globals.harbinger);
      const lockedBySeas = card.id != null && ctx.ownBattlefield.some((other) => (
        !other.faceDown
        && other.attachTargetCardId != null
        && String(other.attachTargetCardId) === card.id
        && other.name.toLowerCase() === 'spreading seas'
        && (ctx.ownPlayerId == null || other.attachTargetPlayerId == null || other.attachTargetPlayerId === ctx.ownPlayerId)
      ));
      if (!lockedByMoon && !lockedBySeas) {
        const isMultiFace = (meta?.faces?.length ?? 0) > 1;
        const textHasC = parseAddedManaFromText(face.text).includes('C');
        const prodHasC = !isMultiFace && !!face.producedMana?.some((m) => m.toUpperCase() === 'C');
        if (textHasC || prodHasC) {
          options.push('C');
        }
      }
    }
  }

  return options;
}

/**
 * Derive a seat's commander color identity from deck commander entries and/or
 * visible cards in the command zone. Returns `undefined` when no commander is
 * known (so non-commander games or unrevealed opponents gracefully fall back).
 */
export function deriveCommanderColorIdentity(
  deck: readonly SeatDeckCard[],
  customZones: readonly CustomZoneViewModel[] | undefined,
  cardMetaByName: ReadonlyMap<string, SeatCardMeta>,
): WubrgColor[] | undefined {
  const commanderNames = new Set<string>();
  for (const c of deck) {
    if (c.commander && c.name) {
      commanderNames.add(c.name);
    }
  }
  for (const z of customZones ?? []) {
    if (/command/i.test(z.name)) {
      for (const c of z.cards) {
        if (c.name) {
          commanderNames.add(c.name);
        }
      }
    }
  }
  if (commanderNames.size === 0) {
    return undefined;
  }

  let resolvedAny = false;
  const colors = new Set<WubrgColor>();
  for (const name of commanderNames) {
    const meta = cardMetaByName.get(name);
    if (!meta) {
      continue;
    }
    resolvedAny = true;
    const identity = meta.colorIdentity ?? meta.colors ?? [];
    for (const c of identity) {
      const up = c.toUpperCase();
      if (isWubrg(up)) {
        colors.add(up);
      }
    }
  }
  return resolvedAny ? sortWubrg(colors) : undefined;
}
