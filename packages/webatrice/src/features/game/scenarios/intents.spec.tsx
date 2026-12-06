// L2 intent tests: real card records in, the command the client sends out.
//
// Card data comes from fixtures/carddb/cards.xml, real entries extracted from a Cockatrice cards.xml
// by scripts/extract-carddb.mjs and parsed here by the app's own importer (CockatriceXmlParser) and
// catalog mapper (dexieToLookup). Nothing about a card is typed in this file except what the
// client should do with it. Each gesture is driven through the same hooks the UI uses.
//
//   npm run test:scenarios
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { act, waitFor } from '@testing-library/react';
import { ZoneName } from '@cockatrice/sockatrice';
import { makeCard } from '@cockatrice/datatrice/testing';
import { CardDTO, lookupCard } from '@app/services';

import { cockatriceXmlParser } from '../../../services/cardDatabase/CockatriceXmlParser';
import { dexieToLookup } from '../../../services/cards/catalog/dexieCardMapper';
import type { Card } from '../../../services/dexie/types';
import { testI18n } from '../../../__test-utils__/renderWithProviders';
import { getSettings, settingsStore } from '../../../hooks/useSettings';
import { renderSeatHook } from '../__test-utils__/seatFixtures';
import { autoPlayCard, playCardViaTableRow } from '../hooks/playCard';
import { resolveHandOrZoneCardMenu } from '../components/context-menus/CardContextMenu/handCardMenu.actions';
import { usePlayerCardCommands } from '../components/ui/GameBoardCell/usePlayerCardCommands';
import { usePlayerZoneCommands } from '../components/ui/GameBoardCell/usePlayerZoneCommands';
import { useSeatClickToPlay } from '../components/ui/PlayerBoard/useSeatClickToPlay';
import { seatCardMetaFromLookup } from '../components/ui/PlayerBoard/useSeatCardMetadata';

vi.mock('../../../services/cards/catalog/lookup', async () =>
  (await import('../__test-utils__/unknownCardCatalog')).unknownCardCatalog());

const records = new Map<string, Card>(
  cockatriceXmlParser.parse(readFileSync(join(__dirname, 'fixtures/carddb/cards.xml'), 'utf8'))
    .cards!.map((c) => [c.name.value, c]),
);

function real(name: string): Card {
  const card = records.get(name);
  if (!card) {
    throw new Error(`fixtures/carddb/cards.xml has no ${name}; run scripts/extract-carddb.mjs`);
  }
  return card;
}

type Target = { zone: typeof ZoneName.TABLE; y: number } | { zone: typeof ZoneName.STACK; y: 0 };
const LAND: Target = { zone: ZoneName.TABLE, y: 2 };
const NONCREATURE: Target = { zone: ZoneName.TABLE, y: 1 };
const CREATURE: Target = { zone: ZoneName.TABLE, y: 0 };
const SPELL: Target = { zone: ZoneName.STACK, y: 0 };

// What a hand play of each shape must send, stated once per shape.
const shapes: Array<[shape: string, name: string, target: Target]> = [
  ['basic land', 'Forest', LAND],
  ['creature', 'Grizzly Bears', CREATURE],
  ['creature land', 'Dryad Arbor', CREATURE],
  ['artifact', 'Sol Ring', NONCREATURE],
  ['equipment', 'Bonesplitter', NONCREATURE],
  ['aura', 'Pacifism', NONCREATURE],
  ['planeswalker', 'Jace Beleren', NONCREATURE],
  ['instant', 'Lightning Bolt', SPELL],
  ['sorcery', 'Divination', SPELL],
  ['adventure creature', 'Bonecrusher Giant // Stomp', CREATURE],
  ['spell // land modal card (importer data as is)', 'Valakut Awakening', SPELL],
];

// A spell // land modal card as the importer files it: type line joined from both faces, under the
// land row (lands rank first). Built from the two real records, never typed. Webatrice PR #166
// makes the client play it as its front face; until it merges this is an expected failure.
const MODAL_FILED_UNDER_LANDS = 'Valakut Awakening (filed under the land row)';
function modalFiledUnderLands() {
  const front = dexieToLookup(real('Valakut Awakening'));
  const back = dexieToLookup(real('Valakut Stoneforge'));
  return { ...front, typeLine: `${front.typeLine} // ${back.typeLine}`, tableRow: back.tableRow };
}

const click = { shiftKey: false, altKey: false, ctrlKey: false, metaKey: false };

beforeEach(async () => {
  const settings = await getSettings();
  settingsStore.setValue(Object.assign(settings, { playToStack: false, doubleClickToPlay: true }));
});

afterEach(() => act(() => settingsStore.reset()));

function gestures(name: string, lookup: ReturnType<typeof dexieToLookup>, target: Target, expectFail: boolean) {
  const card = makeCard({ id: 7, name });
  const view = { id: '7', name, scryfallId: '' };
  const check = expectFail ? it.fails : it;

  function setup() {
    vi.spyOn(CardDTO, 'get').mockResolvedValue(undefined);
    vi.mocked(lookupCard).mockResolvedValue(lookup);
    const meta = seatCardMetaFromLookup(lookup);
    const utils = renderSeatHook(() => {
      const zone = usePlayerZoneCommands(1)!;
      const tokens = usePlayerCardCommands(1, true)!;
      const clicks = useSeatClickToPlay({
        canAct: true, selection: null, handDisplayList: [view], stackDisplayList: [view],
        battlefieldDisplayList: [], cardMetaByName: new Map([[name, meta]]),
        setCardMetaByName: vi.fn(), zoneCommands: zone, cardCommands: tokens,
      });
      return { zone, tokens, clicks };
    }, { localPlayerId: 1, seats: [{ playerId: 1, hand: [card] }, { playerId: 2 }] });
    return { ...utils, meta };
  }

  const sent = (game: { moveCard: unknown }) => vi.mocked(game.moveCard as never as (...a: unknown[]) => void).mock.calls[0][1];

  check.each(['direct', 'auto'] as const)('%s play sends hand -> %s', async (entry) => {
    const { webClient, game } = setup();
    await act(async () => {
      const args = {
        webClient, gameId: 1, sourcePlayerId: 1, sourceZone: ZoneName.HAND,
        card, faceDown: false, isInverted: false, playToStack: false,
      };
      await (entry === 'direct' ? playCardViaTableRow : autoPlayCard)(args);
    });
    expect(game.moveCard).toHaveBeenCalledTimes(1);
    expect(sent(game)).toMatchObject({ targetZone: target.zone, x: -1, y: target.y });
  });

  check('hand menu Play sends the move', () => {
    const { result, meta, game } = setup();
    const menu = resolveHandOrZoneCardMenu({
      t: testI18n.t,
      menu: { kind: 'hand', playerId: 1, cardId: '7', x: 0, y: 0 },
      ownerId: 1, menuShortcut: () => ({ shortcut: '', keyShortcuts: '' }), canModify: true,
      revealTargets: [], handCards: [view], zoneViewCards: [],
      handSelection: null, setHandSelection: vi.fn(), selectedCardKeys: new Set(),
      setSelectedCardKeys: vi.fn(), cardMeta: () => meta, deckSize: 0,
      moveCards: result().zone.moveCards, promptMoveXFromTop: vi.fn(), startArrow: vi.fn(),
      relatedViewItems: () => [], tokenItems: () => [], close: vi.fn(),
    })!;
    const play = menu.items.find((item) => 'label' in item && item.label === 'Play');
    if (!play || !('onClick' in play)) {
      throw new Error('Play menu item missing');
    }
    act(() => play.onClick!());
    expect(sent(game)).toMatchObject({ targetZone: target.zone, x: -1, y: target.y });
  });

  check('seat double-click sends the move', async () => {
    const { result, game } = setup();
    await act(async () => result().clicks.onCardDoubleClick('hand', view, click));
    await waitFor(() => expect(game.moveCard).toHaveBeenCalledTimes(1));
    expect(sent(game)).toMatchObject({ targetZone: target.zone, x: -1, y: target.y });
  });
}

describe.each(shapes)('real card, %s: %s', (_shape, name, target) => {
  gestures(name, dexieToLookup(real(name)), target, false);
});

describe(`real card, ${MODAL_FILED_UNDER_LANDS} [expected failure until webatrice #166 merges]`, () => {
  // it.fails: these pass the suite while the bug exists and turn red once #166 fixes it, which is the
  // cue to delete this block and the Valakut row's `fails` wrapper (the shapes row above then covers it).
  gestures('Valakut Awakening', modalFiledUnderLands(), SPELL, true);
});
