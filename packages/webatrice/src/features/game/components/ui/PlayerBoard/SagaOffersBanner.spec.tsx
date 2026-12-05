import { fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';

import SagaOffersBanner from './SagaOffersBanner';

describe('SagaOffersBanner', () => {
  it('offers to transform a finished double-faced Saga', () => {
    const onTransform = vi.fn();
    const offer = { cardId: '7', cardName: 'The Kami War', target: { name: 'O-Kagachi', pt: '6/6', color: 'm' } };
    render(
      <SagaOffersBanner
        transforms={[offer]}
        onTransform={onTransform}
      />,
    );
    fireEvent.click(screen.getByTestId('saga-transform'));
    expect(onTransform).toHaveBeenCalledWith(offer);
  });
});
