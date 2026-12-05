import { act, renderHook } from '@testing-library/react';
import { Phase } from '@cockatrice/datatrice';
import { ZoneName } from '@cockatrice/sockatrice';
import { describe, expect, it, vi } from 'vitest';

import { HEROIC_EOT_TAG } from '../SeatCard/interactionSpells';
import type {
  BattlefieldCardViewModel,
  PlayerCardCommands,
  PlayerZoneCommands,
} from './playerBoard.types';
import { useInteractionSpells, type UseInteractionSpellsArgs } from './useInteractionSpells';

function makeCard(id: string, name: string, annotation?: string): BattlefieldCardViewModel {
  return {
    id,
    name,
    scryfallId: '',
    ownerPlayerId: 1,
    slot: { row: 1, col: 0 },
    subSlot: 0,
    tapped: false,
    ...(annotation ? { annotation } : {}),
  };
}

describe('useInteractionSpells', () => {
  function makeCommands() {
    return {
      zoneCommands: {
        move: vi.fn(),
        moveCards: vi.fn(),
      } as unknown as PlayerZoneCommands,
      cardCommands: {
        setAnnotation: vi.fn(),
        createToken: vi.fn(),
      } as unknown as PlayerCardCommands,
    };
  }

  it('resolves Heroic Intervention on all own permanents and clears EOT tags on turn change', () => {
    const cmds = makeCommands();
    const baseProps: UseInteractionSpellsArgs = {
      isSelf: true,
      hydrated: true,
      isActive: true,
      activePhase: Phase.FirstMain,
      playerId: 1,
      battlefieldCards: [makeCard('1', 'Tom Bombadil'), makeCard('2', 'Sol Ring')],
      stackCards: [],
      ...cmds,
    };

    const { result, rerender } = renderHook(
      (props: UseInteractionSpellsArgs) => useInteractionSpells(props),
      { initialProps: baseProps },
    );

    rerender({
      ...baseProps,
      stackCards: [{ id: '60', name: 'Heroic Intervention', scryfallId: '' }],
    });
    expect(result.current.activePrompt).toMatchObject({ kind: 'heroic_intervention', stackCardId: '60' });

    act(() => result.current.resolveHeroicIntervention('60'));
    expect(cmds.cardCommands.setAnnotation).toHaveBeenCalledWith(1, HEROIC_EOT_TAG);
    expect(cmds.cardCommands.setAnnotation).toHaveBeenCalledWith(2, HEROIC_EOT_TAG);
    expect(cmds.zoneCommands.moveCards).toHaveBeenCalledWith(ZoneName.STACK, [60], { zone: ZoneName.GRAVE });

    // Turn ends -> EOT tag is cleaned up automatically
    vi.mocked(cmds.cardCommands.setAnnotation).mockClear();
    rerender({
      ...baseProps,
      isActive: false,
      battlefieldCards: [makeCard('1', 'Tom Bombadil', HEROIC_EOT_TAG)],
    });
    expect(cmds.cardCommands.setAnnotation).toHaveBeenCalledWith(1, '');
  });

  it('supports An Offer You Can\'t Refuse and Swan Song (opponent targeting & countering own spell)', () => {
    const cmds = makeCommands();
    const startStackArrow = vi.fn();
    const onSay = vi.fn();
    const baseProps: UseInteractionSpellsArgs = {
      isSelf: true,
      hydrated: true,
      isActive: true,
      activePhase: Phase.FirstMain,
      playerId: 1,
      battlefieldCards: [],
      stackCards: [{ id: '70', name: 'Sol Ring', scryfallId: '' }],
      startStackArrow,
      onSay,
      ...cmds,
    };

    const { result, rerender } = renderHook(
      (props: UseInteractionSpellsArgs) => useInteractionSpells(props),
      { initialProps: baseProps },
    );

    // An Offer You Can't Refuse countering own spell -> moves both to grave & creates 2 Treasures
    rerender({
      ...baseProps,
      stackCards: [
        { id: '70', name: 'Sol Ring', scryfallId: '' },
        { id: '71', name: 'An Offer You Can\'t Refuse', scryfallId: '' },
      ],
    });
    expect(result.current.activePrompt).toMatchObject({ kind: 'an_offer_you_cant_refuse', stackCardId: '71' });
    act(() => result.current.counterOwnSpell(result.current.activePrompt!, '70'));
    expect(cmds.zoneCommands.moveCards).toHaveBeenCalledWith(ZoneName.STACK, [71, 70], { zone: ZoneName.GRAVE });
    expect(cmds.cardCommands.createToken).toHaveBeenCalledTimes(2);

    // Swan Song targeting opponent spell -> starts arrow and resolves to grave
    rerender({
      ...baseProps,
      stackCards: [{ id: '72', name: 'Swan Song', scryfallId: '' }],
    });
    expect(result.current.activePrompt).toMatchObject({ kind: 'swan_song', stackCardId: '72' });
    act(() => result.current.targetOpponentCounterspell(result.current.activePrompt!));
    expect(startStackArrow).toHaveBeenCalledWith(72, 'Swan Song');
    act(() => result.current.resolveOpponentCounterspell(result.current.activePrompt!));
    expect(cmds.zoneCommands.moveCards).toHaveBeenCalledWith(ZoneName.STACK, [72], { zone: ZoneName.GRAVE });
  });
});
