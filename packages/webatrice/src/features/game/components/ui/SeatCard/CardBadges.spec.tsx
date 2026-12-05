import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Card from './SeatCard';
import { EotBuffPill, NamedCounterLabel } from './CardBadges';

describe('CardBadges', () => {
  it('shows the end-of-turn buffs with the detail as hover title', () => {
    const { container } = render(<EotBuffPill buffs="+2/+2, Trample" />);
    const pill = container.querySelector('[data-eot-buffs]');
    expect(pill).toHaveTextContent('+2/+2, Trample');
    expect(pill).toHaveAttribute('title');
  });

  it('renders nothing for empty buffs', () => {
    const { container } = render(<EotBuffPill buffs="  " />);
    expect(container).toBeEmptyDOMElement();
  });

  it('labels a named counter with its type and value', () => {
    const { container } = render(<NamedCounterLabel type="shield" value={2} />);
    expect(container.querySelector('[data-counter-type="shield"]')).toHaveTextContent('shield2');
  });

  it('SeatCard shows a label for named counters and a colour circle for unnamed ones', () => {
    const { container } = render(
      <Card
        name="Grizzly Bears"
        eotBuffs="+1/+1"
        counters={[{ id: 0, value: 3, counterType: '' }, { id: 7, value: 1, counterType: 'stun' }]}
      />,
    );
    expect(container.querySelector('[data-counter-type="stun"]')).toBeInTheDocument();
    expect(container.querySelectorAll('[data-counter-type]')).toHaveLength(1);
    expect(container.querySelector('[data-eot-buffs="+1/+1"]')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
  });

  it('SeatCard omits the pill when there are no buffs', () => {
    const { container } = render(<Card name="Grizzly Bears" eotBuffs="" />);
    expect(container.querySelector('[data-eot-buffs]')).toBeNull();
  });
});
