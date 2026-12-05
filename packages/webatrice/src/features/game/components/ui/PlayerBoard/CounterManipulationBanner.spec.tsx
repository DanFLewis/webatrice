import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { LORE_COUNTER_ID } from '../SeatCard/sagaRules';
import type { BattlefieldCardViewModel } from './playerBoard.types';
import CounterManipulationBanner from './CounterManipulationBanner';

function makeCard(id: string, name: string, lore = 0): BattlefieldCardViewModel {
  return {
    id,
    name,
    scryfallId: '',
    ownerPlayerId: 1,
    slot: { row: 1, col: 0 },
    subSlot: 0,
    tapped: false,
    counters: lore > 0 ? [{ id: LORE_COUNTER_ID, value: lore }] : [],
  };
}

describe('CounterManipulationBanner', () => {
  const baseHandlers = {
    onConfirmSatsukiLore: vi.fn(),
    onChooseTapSubAbility: vi.fn(),
    onPickPowerConduitSource: vi.fn(),
    onPickPowerConduitDest: vi.fn(),
    onPickGoldberryPull: vi.fn(),
    onPickGoldberryPush: vi.fn(),
    onConfirmHexParasite: vi.fn(),
    onConfirmThrullRemove: vi.fn(),
    onConfirmThrullExtort: vi.fn(),
    onPickOakaDraw: vi.fn(),
    onPickScholarSearch: vi.fn(),
    onPickSigurdBoast: vi.fn(),
    onPickSigurdTriggerCreature: vi.fn(),
    onPickSatsukiReturn: vi.fn(),
    onPickXavierPopulateSource: vi.fn(),
    onPickXavierPopulateCopy: vi.fn(),
    onPickXavierProliferateSacrifice: vi.fn(),
    onConfirmClockspinning: vi.fn(),
    onConfirmProliferate: vi.fn(),
    onConfirmRipplesPhaseOut: vi.fn(),
    onDismiss: vi.fn(),
  };

  it('supports Select all and confirming Proliferate', () => {
    const onConfirmProliferate = vi.fn();
    render(
      <CounterManipulationBanner
        {...baseHandlers}
        onConfirmProliferate={onConfirmProliferate}
        prompt={{
          kind: 'proliferate',
          sourceCardId: '51',
          sourceName: 'Ripples of Potential',
          fromStackCardId: '51',
          phaseOutAfter: true,
        }}
        ownCards={[makeCard('10', 'The Eldest Reborn', 2), makeCard('11', 'The Bath Song', 1)]}
        graveyardCards={[]}
        cardMetaByName={new Map()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'CounterBanner.selectAll' }));
    fireEvent.click(screen.getByRole('button', { name: 'CounterBanner.confirmProliferate' }));
    expect(onConfirmProliferate).toHaveBeenCalledWith(['10', '11'], {
      fromStackCardId: '51',
      phaseOutAfter: true,
      sourceName: 'Ripples of Potential',
    });
  });

  it('toggles Buyback and removes a counter with Clockspinning', () => {
    const onConfirmClockspinning = vi.fn();
    render(
      <CounterManipulationBanner
        {...baseHandlers}
        onConfirmClockspinning={onConfirmClockspinning}
        prompt={{ kind: 'clockspinning', stackCardId: '50' }}
        ownCards={[makeCard('10', 'The Eldest Reborn', 2)]}
        graveyardCards={[]}
        cardMetaByName={new Map()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'CounterBanner.buybackToggle' }));
    fireEvent.click(screen.getByRole('button', { name: 'CounterBanner.removeOne' }));
    expect(onConfirmClockspinning).toHaveBeenCalledWith('50', '10', LORE_COUNTER_ID, -1, true);
  });

  it('renders tap ability choosers for Goldberry and Satsuki confirmation', () => {
    const onChooseTapSubAbility = vi.fn();
    const onConfirmSatsukiLore = vi.fn();
    const { rerender } = render(
      <CounterManipulationBanner
        {...baseHandlers}
        onChooseTapSubAbility={onChooseTapSubAbility}
        onConfirmSatsukiLore={onConfirmSatsukiLore}
        prompt={{ kind: 'goldberry_choose', sourceCardId: '25' }}
        ownCards={[makeCard('10', 'The Eldest Reborn', 1)]}
        graveyardCards={[]}
        cardMetaByName={new Map([['The Eldest Reborn', { typeLine: 'Enchantment — Saga' }]])}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'CounterBanner.chooseGoldberryPull' }));
    expect(onChooseTapSubAbility).toHaveBeenCalledWith('goldberry_pull', '25');

    rerender(
      <CounterManipulationBanner
        {...baseHandlers}
        onChooseTapSubAbility={onChooseTapSubAbility}
        onConfirmSatsukiLore={onConfirmSatsukiLore}
        prompt={{ kind: 'satsuki_lore', sourceCardId: '24' }}
        ownCards={[makeCard('10', 'The Eldest Reborn', 1)]}
        graveyardCards={[]}
        cardMetaByName={new Map([['The Eldest Reborn', { typeLine: 'Enchantment — Saga' }]])}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'CounterBanner.confirmSatsukiLore' }));
    expect(onConfirmSatsukiLore).toHaveBeenCalledWith('24');
  });

  it('displays server canonical named counters cleanly on Scholar of New Horizons prompt', () => {
    const onPickScholarSearch = vi.fn();
    const scholar: BattlefieldCardViewModel = {
      ...makeCard('6', 'Scholar of New Horizons'),
      counters: [{ id: 100, value: 1, counterType: '+1/+1' }],
    };
    render(
      <CounterManipulationBanner
        {...baseHandlers}
        onPickScholarSearch={onPickScholarSearch}
        prompt={{ kind: 'scholar_search', sourceCardId: '6' }}
        ownCards={[scholar]}
        graveyardCards={[]}
        cardMetaByName={new Map()}
      />,
    );

    const chip = screen.getByRole('button', { name: 'Scholar of New Horizons (+1/+1 ×1)' });
    fireEvent.click(chip);
    expect(onPickScholarSearch).toHaveBeenCalledWith('6', '6', 100);
  });
});
