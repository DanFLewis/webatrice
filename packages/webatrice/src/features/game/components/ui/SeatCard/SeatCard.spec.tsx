import { act, fireEvent, render, screen } from '@testing-library/react';

import { getSettings, settingsStore } from '../../../../../hooks/useSettings';

import { useHighlightedAbilitySource } from '../abilitySourceHighlight';
import Card from './SeatCard';

const cardFaceRender = vi.hoisted(() => vi.fn());
vi.mock('@app/hooks', async (importOriginal) => {
  const original = await importOriginal<typeof import('@app/hooks')>();
  return {
    ...original,
    usePreference: (...args: Parameters<typeof original.usePreference>) => {
      cardFaceRender(...args);
      return original.usePreference(...args);
    },
  };
});

describe('SeatCard', () => {
  it('rerenders only card faces whose shallow props change', () => {
    const counters = [{ id: 0, value: 2 }];
    const Faces = ({ changedName, stableCounters }: { changedName: string; stableCounters: typeof counters }) => (
      <>
        <Card name="Grizzly Bears" counters={stableCounters} />
        <Card name={changedName} />
      </>
    );
    const view = render(<Faces changedName="Shock" stableCounters={counters} />);
    cardFaceRender.mockClear();

    view.rerender(<Faces changedName="Lightning Bolt" stableCounters={counters} />);

    expect(cardFaceRender).toHaveBeenCalledOnce();
    expect(screen.queryByText('Shock')).not.toBeInTheDocument();
    expect(screen.getByText('Lightning Bolt')).toBeInTheDocument();

    cardFaceRender.mockClear();
    view.rerender(<Faces changedName="Lightning Bolt" stableCounters={[{ id: 0, value: 3 }]} />);

    expect(cardFaceRender).toHaveBeenCalledOnce();
    expect(screen.getByText('3')).toBeInTheDocument();
  });

  it('shows a damage badge beside the P/T and outlines the card only when damage is lethal', () => {
    const { container, rerender } = render(<Card name="Grizzly Bears" pt="2/3" damage={2} />);
    expect(screen.getByTestId('damage-badge')).toHaveTextContent('-2');
    expect(container.querySelector('[data-lethal-damage]')).toBeNull();
    rerender(<Card name="Grizzly Bears" pt="2/3" damage={3} />);
    expect(screen.getByTestId('damage-badge')).toHaveTextContent('-3');
    expect(container.querySelector('[data-lethal-damage="true"]')).not.toBeNull();
  });

  it('shows no damage badge without damage', () => {
    render(<Card name="Grizzly Bears" pt="2/3" damage={0} />);
    expect(screen.queryByTestId('damage-badge')).toBeNull();
  });

  it('draws its name, P/T and annotation in the over-art colours, whatever the theme', () => {
    render(<Card name="Grizzly Bears" pt="2/2" basePT="2/2" annotation="token" />);
    for (const text of ['Grizzly Bears', '2/2', 'token']) {
      expect(screen.getByText(text)).toHaveClass('bg-over-art-backdrop', 'text-over-art-text');
    }
  });

  it('renders an explicit owner badge independent of annotation', () => {
    render(<Card name="Grizzly Bears" originalOwnerName="Alice" />);
    expect(screen.getByTestId('card-owner-badge')).toHaveTextContent('SeatCard.ownerBadge');
  });

  it('names each counter in its tooltip, where the badge shows its type only as a colour', () => {
    const { container } = render(<Card name="Grizzly Bears" counters={[{ id: 0, value: 2 }, { id: 3, value: 1 }]} />);
    expect(container.querySelector('.seat-card')?.getAttribute('title')?.split('\n')).toHaveLength(3);
  });

  it('draws a modified P/T in desktop\'s orange, from its token', () => {
    render(<Card name="Grizzly Bears" pt="3/3" basePT="2/2" />);
    expect(screen.getByText('3/3')).toHaveClass('text-pt-modified');
    expect(screen.getByText('3/3')).not.toHaveClass('text-over-art-text');
  });

  describe('"Display card names on cards having a picture"', () => {
    afterEach(() => {
      settingsStore.reset();
    });

    const namesOff = async () => {
      const settings = await getSettings();
      await act(async () => {
        settingsStore.setValue(Object.assign(settings, { displayCardNames: false }));
      });
    };

    it('names a card with a picture only while the option is on', async () => {
      const { container } = render(<Card name="Grizzly Bears" />);
      fireEvent.load(container.querySelector('img')!);
      expect(screen.getByText('Grizzly Bears')).toBeInTheDocument();
      await namesOff();
      expect(screen.queryByText('Grizzly Bears')).not.toBeInTheDocument();
    });

    it('always names a face-down card, and a card whose picture is loading or failed to load', async () => {
      await namesOff();
      const { container } = render(<Card name="Morph" id="12" faceDown />);
      expect(screen.getByText('# 12')).toBeInTheDocument();

      container.remove();
      const { container: loading } = render(<Card name="Grizzly Bears" />);
      expect(screen.getByText('Grizzly Bears')).toBeInTheDocument();
      fireEvent.load(loading.querySelector('img')!);
      expect(screen.queryByText('Grizzly Bears')).not.toBeInTheDocument();

      loading.remove();
      const { container: missing } = render(<Card name="Homemade Token" />);
      fireEvent.error(missing.querySelector('img')!);
      expect(screen.getByText('Homemade Token')).toBeInTheDocument();
    });
  });
});

const ID = '0f1a2b3c-4d5e-4f60-8a7b-9c0d1e2f3a4b';

const imgSrc = (container: HTMLElement) => container.querySelector('img')?.getAttribute('src');

describe('SeatCard image', () => {
  it('loads the chosen printing by Scryfall id', () => {
    const { container } = render(<Card name="Rhino, Warrior Token" scryfallId={ID} />);
    expect(imgSrc(container)).toBe(`https://api.scryfall.com/cards/${ID}?format=image&version=large`);
  });

  it('loads a name-only card by its exact name without the Token suffix', () => {
    const { container } = render(<Card name="Rhino, Warrior Token" />);
    expect(imgSrc(container))
      .toBe('https://api.scryfall.com/cards/named?exact=Rhino%2C%20Warrior&format=image&version=large');
  });

  it('marks an ability token with an "Ability: <source>" chip and hides the duplicate annotation', () => {
    const { container } = render(<Card name="Llanowar Elves" abilityToken annotation="Ability: Llanowar Elves" />);
    expect(container.querySelector('[data-ability-chip="Llanowar Elves"]')).toHaveTextContent('SeatCard.abilityChip');
    expect(container.querySelector('[data-ability-token]')).not.toBeNull();
    expect(screen.queryByText('Ability: Llanowar Elves')).toBeNull();
  });

  it('publishes the source while an ability token is hovered, and clears it on leave', () => {
    const { container } = render(<Card name="Llanowar Elves" abilityToken abilitySource={{ playerId: 2, cardId: 7 }} />);
    const Probe = () => <span>{String(useHighlightedAbilitySource(2))}</span>;
    render(<Probe />);
    expect(screen.getByText('null')).toBeInTheDocument();
    const root = container.querySelector('.seat-card') as HTMLElement;
    act(() => {
      fireEvent.mouseEnter(root);
    });
    expect(screen.getByText('7')).toBeInTheDocument();
    act(() => {
      fireEvent.mouseLeave(root);
    });
    expect(screen.getByText('null')).toBeInTheDocument();
  });

  it('draws a generated token with no by-name art lookup, keeping its name and P/T', () => {
    const { container } = render(
      <Card name="Treasure Token" generated annotation="{T}, Sacrifice this token: Add one mana of any color." />,
    );
    expect(container.querySelector('img[src*="scryfall"]')).toBeNull();
    expect(screen.getByText('Treasure Token')).toBeInTheDocument();
    const human = render(<Card name="Human Token" generated pt="1/1" />);
    expect(human.container.querySelector('img[src*="named"]')).toBeNull();
    expect(human.getByText('1/1')).toBeInTheDocument();
  });

  it('keeps a name that is only the word Token', () => {
    const { container } = render(<Card name="Token" scryfallId="" />);
    expect(imgSrc(container)).toBe('https://api.scryfall.com/cards/named?exact=Token&format=image&version=large');
  });
});
