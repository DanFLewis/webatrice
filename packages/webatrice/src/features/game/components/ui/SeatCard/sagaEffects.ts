import { applyPTDelta, parsePT, ptTokenToInt } from '../../context-menus/CardContextMenu/cardAttributeEdits';
import type { BattlefieldCardViewModel, ManaSymbol } from '../PlayerBoard/playerBoard.types';
import type { SeatCardMeta } from '../PlayerBoard/useSeatCardMetadata';
import type { SagaChapterEntry } from './sagaRules';
import { clientRuleFor } from './clientCardRules';

/** Card counter slot B (id 1) is used for +1/+1 counters so it stays separate from Lore counters (id 0). */
export const PLUS_ONE_COUNTER_ID = 1;

export type SagaGraveyardFilter =
  | 'creature'
  | 'creature_or_planeswalker'
  | 'instant_or_sorcery'
  | 'historic'
  | 'any';

export type SagaBattlefieldFilter =
  | 'creature'
  | 'non_saga_token'
  | 'nonlegendary_enchantment'
  | 'non_saga_nonland';

export interface SagaTokenSpec {
  name: string;
  pt: string;
  color: string;
  annotation: string;
  count?: number;
  countMode?: 'fixed' | 'opponents_power4';
}

export type SagaEffectAction =
  | { kind: 'draw'; count: number }
  | { kind: 'draw_if_power4'; count: number }
  | { kind: 'add_mana'; mana: Partial<Record<ManaSymbol, number>>; perLore?: ManaSymbol }
  | { kind: 'lose_life'; amount: number; eachPlayer?: boolean }
  | { kind: 'gain_life'; amount: number }
  | { kind: 'mill'; count: number; followUp?: 'return_historic_to_hand' | 'return_creature_to_hand' }
  | { kind: 'exile_top_library'; count: number }
  | { kind: 'scry'; count: number }
  | { kind: 'look_top_all'; count: number }
  | { kind: 'search_library'; subtype: string; toZone: 'battlefield' | 'hand'; tapped?: boolean }
  | { kind: 'create_token'; token: SagaTokenSpec }
  | { kind: 'discard_to_draw' }
  | { kind: 'draw_then_discard'; draw: number; discard: number }
  | { kind: 'reanimate_from_graveyard'; filter: 'creature' | 'creature_or_planeswalker' }
  | { kind: 'exile_from_graveyard'; filter: 'instant_or_sorcery'; eachGraveyard?: boolean }
  | { kind: 'shuffle_graveyard_cards' }
  | { kind: 'mending_finale' }
  | { kind: 'add_pt_counters'; amount: number }
  | { kind: 'annotate_self'; note: string }
  | { kind: 'annotate_own_creatures'; note: string; maxTargets?: number; all?: boolean }
  | { kind: 'copy_permanent'; filter: 'non_saga_token' | 'nonlegendary_enchantment'; hasteAndSacrifice?: boolean; sagaLoreUpTo?: number }
  | { kind: 'destroy_own_nonlegendary_creatures' }
  | { kind: 'exile_own_permanent'; filter: 'non_saga_nonland'; eachPlayer?: boolean }
  | { kind: 'ring_tempts_you'; millByRingBearerPower?: boolean }
  | { kind: 'choose_card_name' }
  | { kind: 'medomai_cast_draw'; count: number }
  | { kind: 'mega_flare' }
  | { kind: 'akroan_war_finale' }
  | { kind: 'target_and_announce'; prompt: string }
  | { kind: 'announce'; chatText: string }
  | { kind: 'transform' };

const NUMBER_WORDS: Readonly<Record<string, number>> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  fourteen: 14,
};

function parseCountToken(raw: string): number {
  const lower = raw.trim().toLowerCase();
  if (lower in NUMBER_WORDS) {
    return NUMBER_WORDS[lower];
  }
  const n = Number(lower);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/**
 * Compute mana value (CMC) from a card's metadata, preferring `meta.cmc` and
 * falling back to parsing Scryfall mana cost symbols like `{3}{W}{U}` or `{2/W}`.
 */
export function manaValueOf(meta: Pick<SeatCardMeta, 'cmc' | 'manaCost'> | undefined): number {
  if (!meta) {
    return 0;
  }
  if (typeof meta.cmc === 'number' && Number.isFinite(meta.cmc)) {
    return meta.cmc;
  }
  if (!meta.manaCost) {
    return 0;
  }
  let total = 0;
  const re = /\{([^}]+)\}/g;
  let match: RegExpExecArray | null = re.exec(meta.manaCost);
  while (match) {
    const sym = match[1].toUpperCase();
    if (/^\d+$/.test(sym)) {
      total += Number(sym);
    } else if (/^(\d+)\//.test(sym)) {
      total += Number(/^(\d+)\//.exec(sym)![1]);
    } else if (sym !== 'X' && sym !== 'Y' && sym !== 'Z') {
      total += 1;
    }
    match = re.exec(meta.manaCost);
  }
  return total;
}

function activeTypeLine(cardName: string, meta: SeatCardMeta | undefined): string {
  if (!meta) {
    return '';
  }
  if (meta.faces && meta.faces.length > 0) {
    const lower = cardName.toLowerCase();
    const matched = meta.faces.find((f) => f.name.toLowerCase() === lower);
    if (matched?.typeLine) {
      return matched.typeLine;
    }
  }
  return meta.typeLine ?? '';
}

export function isHistoricCard(cardName: string, meta: SeatCardMeta | undefined): boolean {
  const tl = activeTypeLine(cardName, meta);
  return /\b(Artifact|Legendary|Saga)\b/i.test(tl);
}

export function isCreatureCard(
  card: { name: string; pt?: string; faceDown?: boolean },
  meta: SeatCardMeta | undefined,
): boolean {
  if (card.faceDown) {
    return !!card.pt;
  }
  const tl = activeTypeLine(card.name, meta);
  if (tl) {
    return /\bCreature\b/i.test(tl);
  }
  return !!card.pt;
}

export function isLegendaryCard(cardName: string, meta: SeatCardMeta | undefined): boolean {
  return /\bLegendary\b/i.test(activeTypeLine(cardName, meta));
}

export function isLandCard(cardName: string, meta: SeatCardMeta | undefined): boolean {
  return /\bLand\b/i.test(activeTypeLine(cardName, meta));
}

export function isPlaneswalkerCard(cardName: string, meta: SeatCardMeta | undefined): boolean {
  return /\bPlaneswalker\b/i.test(activeTypeLine(cardName, meta));
}

export function isInstantOrSorceryCard(cardName: string, meta: SeatCardMeta | undefined): boolean {
  return /\b(Instant|Sorcery)\b/i.test(activeTypeLine(cardName, meta));
}

export function isEnchantmentCard(cardName: string, meta: SeatCardMeta | undefined): boolean {
  return /\bEnchantment\b/i.test(activeTypeLine(cardName, meta));
}

export function isSagaTypeLine(cardName: string, meta: SeatCardMeta | undefined): boolean {
  return /\bSaga\b/i.test(activeTypeLine(cardName, meta));
}

export function effectivePT(
  card: Pick<BattlefieldCardViewModel, 'name' | 'pt' | 'faceDown'>,
  meta: SeatCardMeta | undefined,
): { power: number; toughness: number } | null {
  const raw = card.pt || (!card.faceDown ? meta?.pt : '') || '';
  if (!raw) {
    return null;
  }
  const tokens = parsePT(raw);
  if (tokens.length < 2) {
    return null;
  }
  return {
    power: ptTokenToInt(tokens[0]),
    toughness: ptTokenToInt(tokens[1]),
  };
}

export function effectivePower(
  card: Pick<BattlefieldCardViewModel, 'name' | 'pt' | 'faceDown'>,
  meta: SeatCardMeta | undefined,
): number {
  return effectivePT(card, meta)?.power ?? 0;
}

export function applyPlusOneCountersPT(
  card: Pick<BattlefieldCardViewModel, 'name' | 'pt' | 'faceDown'>,
  meta: SeatCardMeta | undefined,
  delta: number,
): string {
  const base = card.pt || (!card.faceDown ? meta?.pt : '') || '0/0';
  return applyPTDelta(base, delta, delta);
}

export function hasPowerFourOrGreater(
  ownBattlefield: readonly BattlefieldCardViewModel[],
  cardMetaByName: ReadonlyMap<string, SeatCardMeta>,
): boolean {
  return ownBattlefield.some((c) => {
    const meta = cardMetaByName.get(c.name);
    if (!isCreatureCard(c, meta)) {
      return false;
    }
    return effectivePower(c, meta) >= 4;
  });
}

export function totalOtherPermanentManaValue(
  sourceCardId: string,
  ownBattlefield: readonly BattlefieldCardViewModel[],
  cardMetaByName: ReadonlyMap<string, SeatCardMeta>,
): number {
  let sum = 0;
  for (const c of ownBattlefield) {
    if (c.id === sourceCardId || c.faceDown) {
      continue;
    }
    sum += manaValueOf(cardMetaByName.get(c.name));
  }
  return sum;
}

export function parseChosenCardName(annotation: string | undefined): string | null {
  if (!annotation) {
    return null;
  }
  const match = /\bChosen:\s*([^;\n]+)/i.exec(annotation);
  return match ? match[1].trim() : null;
}

export function appendAnnotation(existing: string | undefined, note: string): string {
  const trimmed = (existing ?? '').trim();
  if (!trimmed) {
    return note;
  }
  if (trimmed.toLowerCase().includes(note.toLowerCase())) {
    return trimmed;
  }
  return `${trimmed}; ${note}`;
}

export function matchesGraveyardFilter(
  card: { name: string },
  filter: SagaGraveyardFilter,
  cardMetaByName: ReadonlyMap<string, SeatCardMeta>,
): boolean {
  if (filter === 'any') {
    return true;
  }
  const meta = cardMetaByName.get(card.name);
  if (!meta) {
    // Allow selection while metadata is still loading rather than hiding a valid card.
    return true;
  }
  switch (filter) {
    case 'creature':
      return isCreatureCard(card, meta);
    case 'creature_or_planeswalker':
      return isCreatureCard(card, meta) || isPlaneswalkerCard(card.name, meta);
    case 'instant_or_sorcery':
      return isInstantOrSorceryCard(card.name, meta);
    case 'historic':
      return isHistoricCard(card.name, meta);
  }
}

export function matchesBattlefieldFilter(
  card: BattlefieldCardViewModel,
  filter: SagaBattlefieldFilter,
  cardMetaByName: ReadonlyMap<string, SeatCardMeta>,
  sourceCardId?: string,
): boolean {
  if (card.id === sourceCardId && filter !== 'creature') {
    return false;
  }
  const meta = cardMetaByName.get(card.name);
  switch (filter) {
    case 'creature':
      return isCreatureCard(card, meta);
    case 'non_saga_token':
      // Tokens may have no meta or token meta; exclude Sagas.
      return !isSagaTypeLine(card.name, meta);
    case 'nonlegendary_enchantment':
      return isEnchantmentCard(card.name, meta) && !isLegendaryCard(card.name, meta);
    case 'non_saga_nonland':
      return !isSagaTypeLine(card.name, meta) && !isLandCard(card.name, meta);
  }
}

const TREASURE_TOKEN: SagaTokenSpec = {
  name: 'Treasure',
  pt: '',
  color: '',
  annotation: 'Artifact — {T}, Sacrifice: Add one mana of any color.',
};

const GOLD_TOKEN: SagaTokenSpec = {
  name: 'Gold',
  pt: '',
  color: '',
  annotation: 'Artifact — Sacrifice: Add one mana of any color.',
};

const AVACYN_TOKEN: SagaTokenSpec = {
  name: 'Avacyn',
  pt: '8/8',
  color: 'w',
  annotation: 'Legendary Angel — Flying, vigilance, indestructible',
};

const SMAUG_TOKEN: SagaTokenSpec = {
  name: 'Smaug',
  pt: '6/6',
  color: 'r',
  annotation: 'Legendary Dragon — Flying, haste. When Smaug dies, create 14 Treasure tokens.',
};

const WRAITH_TOKEN: SagaTokenSpec = {
  name: 'Wraith',
  pt: '3/3',
  color: 'b',
  annotation: 'Menace',
};

const HUMAN_SOLDIER_TOKEN: SagaTokenSpec = {
  name: 'Human Soldier',
  pt: '1/1',
  color: 'w',
  annotation: '',
};

/** Exact chapter effect specifications for all 23 Sagas in the Tom Bombadil deck. */
const KNOWN_SAGA_CHAPTERS: Readonly<Record<string, Readonly<Record<number, readonly SagaEffectAction[]>>>> = {
  'summon: bahamut': {
    1: [{ kind: 'target_and_announce', prompt: 'Summon: Bahamut I — Destroy up to one target nonland permanent.' }],
    2: [{ kind: 'target_and_announce', prompt: 'Summon: Bahamut II — Destroy up to one target nonland permanent.' }],
    3: [{ kind: 'draw', count: 2 }],
    4: [{ kind: 'mega_flare' }],
  },
  'summon: esper valigarmanda': {
    1: [{ kind: 'exile_from_graveyard', filter: 'instant_or_sorcery', eachGraveyard: true }],
    2: [
      { kind: 'add_mana', mana: {}, perLore: 'R' },
      { kind: 'announce', chatText: 'Summon: Esper Valigarmanda — Added {R} per lore counter (may cast an exiled instant/sorcery).' },
    ],
    3: [
      { kind: 'add_mana', mana: {}, perLore: 'R' },
      { kind: 'announce', chatText: 'Summon: Esper Valigarmanda — Added {R} per lore counter (may cast an exiled instant/sorcery).' },
    ],
    4: [
      { kind: 'add_mana', mana: {}, perLore: 'R' },
      { kind: 'announce', chatText: 'Summon: Esper Valigarmanda — Added {R} per lore counter (may cast an exiled instant/sorcery).' },
    ],
  },
  'summon: g.f. ifrit': {
    1: [{ kind: 'discard_to_draw' }],
    2: [{ kind: 'discard_to_draw' }],
    3: [{ kind: 'add_mana', mana: { R: 1 } }],
    4: [{ kind: 'add_mana', mana: { R: 1 } }],
  },
  'summon: primal odin': {
    1: [{ kind: 'target_and_announce', prompt: 'Summon: Primal Odin I (Gungnir) — Destroy target creature an opponent controls.' }],
    2: [{ kind: 'annotate_self', note: 'Zantetsuken (combat damage to player = loses game)' }],
    3: [
      { kind: 'draw', count: 2 },
      { kind: 'lose_life', amount: 2, eachPlayer: true },
    ],
  },
  'summon: yojimbo': {
    1: [
      {
        kind: 'target_and_announce',
        prompt: 'Summon: Yojimbo I — Exile target artifact, enchantment, or tapped creature an opponent controls.',
      },
    ],
    2: [
      { kind: 'annotate_self', note: 'Attack tax {2} until next turn' },
      { kind: 'announce', chatText: 'Summon: Yojimbo II — Until my next turn, creatures must pay {2} each to attack me.' },
    ],
    3: [
      { kind: 'annotate_self', note: 'Attack tax {2} until next turn' },
      { kind: 'announce', chatText: 'Summon: Yojimbo III — Until my next turn, creatures must pay {2} each to attack me.' },
    ],
    4: [{ kind: 'create_token', token: { ...TREASURE_TOKEN, countMode: 'opponents_power4' } }],
  },
  'ballad of the black flag': {
    1: [{ kind: 'mill', count: 3, followUp: 'return_historic_to_hand' }],
    2: [{ kind: 'mill', count: 3, followUp: 'return_historic_to_hand' }],
    3: [{ kind: 'mill', count: 3, followUp: 'return_historic_to_hand' }],
    4: [
      { kind: 'annotate_self', note: 'Historic spells cost {2} less this turn' },
      { kind: 'announce', chatText: 'Ballad of the Black Flag IV — Historic spells I cast this turn cost {2} less.' },
    ],
  },
  'battle at the helvault': {
    1: [{ kind: 'exile_own_permanent', filter: 'non_saga_nonland', eachPlayer: true }],
    2: [{ kind: 'exile_own_permanent', filter: 'non_saga_nonland', eachPlayer: true }],
    3: [{ kind: 'create_token', token: AVACYN_TOKEN }],
  },
  'binding the old gods': {
    1: [{ kind: 'target_and_announce', prompt: 'Binding the Old Gods I — Destroy target nonland permanent an opponent controls.' }],
    2: [{ kind: 'search_library', subtype: 'Forest', toZone: 'battlefield', tapped: true }],
    3: [{ kind: 'annotate_own_creatures', note: 'Deathtouch until EOT', all: true }],
  },
  'city of death': {
    1: [{ kind: 'create_token', token: TREASURE_TOKEN }],
    2: [{ kind: 'copy_permanent', filter: 'non_saga_token' }],
    3: [{ kind: 'copy_permanent', filter: 'non_saga_token' }],
    4: [{ kind: 'copy_permanent', filter: 'non_saga_token' }],
    5: [{ kind: 'copy_permanent', filter: 'non_saga_token' }],
    6: [{ kind: 'copy_permanent', filter: 'non_saga_token' }],
  },
  'in the darkness bind them': {
    1: [
      { kind: 'create_token', token: WRAITH_TOKEN },
      { kind: 'ring_tempts_you' },
    ],
    2: [
      { kind: 'create_token', token: WRAITH_TOKEN },
      { kind: 'ring_tempts_you' },
    ],
    3: [
      { kind: 'create_token', token: WRAITH_TOKEN },
      { kind: 'ring_tempts_you' },
    ],
    4: [
      {
        kind: 'target_and_announce',
        prompt: 'In the Darkness Bind Them IV — Gain control of up to one creature from each opponent until EOT (untap, haste).',
      },
      { kind: 'ring_tempts_you' },
    ],
  },
  'medomai\'s prophecy': {
    1: [{ kind: 'scry', count: 2 }],
    2: [{ kind: 'choose_card_name' }],
    3: [{ kind: 'medomai_cast_draw', count: 2 }],
    4: [{ kind: 'look_top_all', count: 1 }],
  },
  'one ring to rule them all': {
    1: [{ kind: 'ring_tempts_you', millByRingBearerPower: true }],
    2: [{ kind: 'destroy_own_nonlegendary_creatures' }],
    3: [
      {
        kind: 'announce',
        chatText: 'One Ring to Rule Them All III — Each opponent loses 1 life for each creature card in their graveyard.',
      },
    ],
  },
  'tale of tinúviel': {
    1: [{ kind: 'annotate_own_creatures', note: 'Indestructible (Tale of Tinúviel)', maxTargets: 1 }],
    2: [{ kind: 'reanimate_from_graveyard', filter: 'creature' }],
    3: [{ kind: 'annotate_own_creatures', note: 'Lifelink until EOT', maxTargets: 2 }],
  },
  'the akroan war': {
    1: [{ kind: 'target_and_announce', prompt: 'The Akroan War I — Gain control of target creature while The Akroan War stays on board.' }],
    2: [{ kind: 'announce', chatText: 'The Akroan War II — Until my next turn, opponents\' creatures attack each combat if able.' }],
    3: [{ kind: 'akroan_war_finale' }],
  },
  'the bath song': {
    1: [{ kind: 'draw_then_discard', draw: 2, discard: 1 }],
    2: [{ kind: 'draw_then_discard', draw: 2, discard: 1 }],
    3: [
      { kind: 'add_mana', mana: { U: 2 } },
      { kind: 'shuffle_graveyard_cards' },
    ],
  },
  'the eldest reborn': {
    1: [{ kind: 'announce', chatText: 'The Eldest Reborn I — Each opponent sacrifices a creature or planeswalker.' }],
    2: [{ kind: 'announce', chatText: 'The Eldest Reborn II — Each opponent discards a card.' }],
    3: [{ kind: 'reanimate_from_graveyard', filter: 'creature_or_planeswalker' }],
  },
  'the first iroan games': {
    1: [{ kind: 'create_token', token: HUMAN_SOLDIER_TOKEN }],
    2: [{ kind: 'add_pt_counters', amount: 3 }],
    3: [{ kind: 'draw_if_power4', count: 2 }],
    4: [{ kind: 'create_token', token: GOLD_TOKEN }],
  },
  'the flux': {
    1: [{ kind: 'target_and_announce', prompt: 'The Flux I — Deals 4 damage to target creature an opponent controls.' }],
    2: [{ kind: 'exile_top_library', count: 1 }],
    3: [{ kind: 'exile_top_library', count: 1 }],
    4: [{ kind: 'exile_top_library', count: 1 }],
    5: [{ kind: 'exile_top_library', count: 1 }],
    6: [{ kind: 'add_mana', mana: { R: 6 } }],
  },
  'the kami war': {
    1: [{ kind: 'target_and_announce', prompt: 'The Kami War I — Exile target nonland permanent an opponent controls.' }],
    2: [
      {
        kind: 'target_and_announce',
        prompt: 'The Kami War II — Return up to one other nonland permanent to owner\'s hand; each opponent discards a card.',
      },
    ],
    3: [{ kind: 'transform' }],
  },
  'the mending of dominaria': {
    1: [{ kind: 'mill', count: 2, followUp: 'return_creature_to_hand' }],
    2: [{ kind: 'mill', count: 2, followUp: 'return_creature_to_hand' }],
    3: [{ kind: 'mending_finale' }],
  },
  'there and back again': {
    1: [
      {
        kind: 'target_and_announce',
        prompt: 'There and Back Again I — Up to one target creature can\'t block while this Saga stays on board.',
      },
      { kind: 'ring_tempts_you' },
    ],
    2: [{ kind: 'search_library', subtype: 'Mountain', toZone: 'battlefield', tapped: false }],
    3: [{ kind: 'create_token', token: SMAUG_TOKEN }],
  },
  'trial of a time lord': {
    1: [
      {
        kind: 'target_and_announce',
        prompt: 'Trial of a Time Lord I — Exile target nontoken creature an opponent controls until this leaves.',
      },
    ],
    2: [
      {
        kind: 'target_and_announce',
        prompt: 'Trial of a Time Lord II — Exile target nontoken creature an opponent controls until this leaves.',
      },
    ],
    3: [
      {
        kind: 'target_and_announce',
        prompt: 'Trial of a Time Lord III — Exile target nontoken creature an opponent controls until this leaves.',
      },
    ],
    4: [
      {
        kind: 'announce',
        chatText: 'Trial of a Time Lord IV — Vote innocent or guilty! If guilty wins, exiled cards go to bottom of owners\' libraries.',
      },
    ],
  },
  'esper terra': {
    1: [{ kind: 'copy_permanent', filter: 'nonlegendary_enchantment', hasteAndSacrifice: true, sagaLoreUpTo: 3 }],
    2: [{ kind: 'copy_permanent', filter: 'nonlegendary_enchantment', hasteAndSacrifice: true, sagaLoreUpTo: 3 }],
    3: [{ kind: 'copy_permanent', filter: 'nonlegendary_enchantment', hasteAndSacrifice: true, sagaLoreUpTo: 3 }],
    4: [
      { kind: 'add_mana', mana: { W: 2, U: 2, B: 2, R: 2, G: 2 } },
      { kind: 'transform' },
    ],
  },
};

function parseGenericChapterEffects(cardName: string, chapter: SagaChapterEntry): SagaEffectAction[] {
  const text = chapter.text;
  const actions: SagaEffectAction[] = [];

  // Generic Draw N cards
  const drawMatch = /\bdraw\s+(a|an|one|two|three|four|five|six|seven|\d+)\s+cards?\b/i.exec(text);
  if (drawMatch && !/\bif you do,\s*draw\b/i.test(text)) {
    const count = parseCountToken(drawMatch[1]);
    if (count > 0) {
      actions.push({ kind: 'draw', count });
    }
  }

  // Generic Scry N
  const scryMatch = /\bscry\s+(\d+)\b/i.exec(text);
  if (scryMatch) {
    actions.push({ kind: 'scry', count: Number(scryMatch[1]) });
  }

  // Generic Mill N cards
  const millMatch = /\bmill\s+(a|an|one|two|three|four|five|six|\d+)\s+cards?\b/i.exec(text);
  if (millMatch) {
    const count = parseCountToken(millMatch[1]);
    if (count > 0) {
      actions.push({ kind: 'mill', count });
    }
  }

  // Generic Exile top card of library
  if (/\bexile the top card of your library\b/i.test(text)) {
    actions.push({ kind: 'exile_top_library', count: 1 });
  }

  // Generic Add {W/U/B/R/G/C}
  const addManaMatch = /\badd\s+((?:\{[WUBRGC]\})+)/i.exec(text);
  if (addManaMatch) {
    const mana: Partial<Record<ManaSymbol, number>> = {};
    const symRe = /\{([WUBRGC])\}/gi;
    let m: RegExpExecArray | null = symRe.exec(addManaMatch[1]);
    while (m) {
      const sym = m[1].toUpperCase() as ManaSymbol;
      mana[sym] = (mana[sym] ?? 0) + 1;
      m = symRe.exec(addManaMatch[1]);
    }
    if (Object.keys(mana).length > 0) {
      actions.push({ kind: 'add_mana', mana });
    }
  }

  // Generic Gain life
  const gainMatch = /\byou gain\s+(\d+)\s+life\b/i.exec(text);
  if (gainMatch) {
    actions.push({ kind: 'gain_life', amount: Number(gainMatch[1]) });
  }

  // Generic Treasure / Gold token creation
  if (/\bcreate a Treasure token\b/i.test(text)) {
    actions.push({ kind: 'create_token', token: TREASURE_TOKEN });
  } else if (/\bcreate a Gold token\b/i.test(text)) {
    actions.push({ kind: 'create_token', token: GOLD_TOKEN });
  } else {
    const tokenRe = /\bcreate (?:a|an)\s+(\d+\/\d+)\s+(white|blue|black|red|green|colorless)\s+([A-Za-z ]+?)\s+creature token\b/i;
    const tokenMatch = tokenRe.exec(text);
    if (tokenMatch) {
      const colorMap: Record<string, string> = {
        white: 'w',
        blue: 'u',
        black: 'b',
        red: 'r',
        green: 'g',
        colorless: '',
      };
      actions.push({
        kind: 'create_token',
        token: {
          name: tokenMatch[3].trim(),
          pt: tokenMatch[1],
          color: colorMap[tokenMatch[2].toLowerCase()] ?? '',
          annotation: '',
        },
      });
    }
  }

  // Generic Search library
  const searchMatch = /\bsearch your library for (?:a|an)\s+([A-Za-z ]+?)\s+card\b/i.exec(text);
  if (searchMatch) {
    actions.push({
      kind: 'search_library',
      subtype: searchMatch[1].trim(),
      toZone: /\bonto the battlefield\b/i.test(text) ? 'battlefield' : 'hand',
      tapped: /\bbattlefield tapped\b/i.test(text),
    });
  }

  // Generic transform
  if (/\breturn it to the battlefield transformed\b/i.test(text)) {
    actions.push({ kind: 'transform' });
  }

  // Generic Ring tempts you
  if (/\bthe ring tempts you\b/i.test(text)) {
    actions.push({ kind: 'ring_tempts_you' });
  }

  // Fallback target / announce if chapter targets something or affects opponents
  if (actions.length === 0) {
    if (/\btarget\b/i.test(text)) {
      actions.push({ kind: 'target_and_announce', prompt: `${cardName} ${chapter.roman} — ${text}` });
    } else {
      actions.push({ kind: 'announce', chatText: `${cardName} ${chapter.roman} — ${text}` });
    }
  }

  return actions;
}

/**
 * Resolve executable effect actions for a single triggered Saga chapter.
 * Uses exact definitions for all 23 Tom Bombadil Sagas and falls back to
 * generic Oracle text parsing for any other Magic Saga.
 */
export function resolveChapterEffects(cardName: string, chapter: SagaChapterEntry): readonly SagaEffectAction[] {
  const lower = cardName.toLowerCase();
  const known = clientRuleFor(cardName, 'saga_chapter', KNOWN_SAGA_CHAPTERS[lower]?.[chapter.chapter]);
  if (known) {
    return known;
  }
  return parseGenericChapterEffects(cardName, chapter);
}

/** Convenience: all Treasure token spec reused when Smaug dies. */
export const SMAUG_DEATH_TREASURE_TOKEN: SagaTokenSpec = {
  ...TREASURE_TOKEN,
  count: 14,
};

export const THE_RING_EMBLEM_TOKEN: SagaTokenSpec = {
  name: 'The Ring',
  pt: '',
  color: '',
  annotation: 'Emblem — Your Ring-bearer is legendary and can\'t be blocked by creatures with greater power.',
};
