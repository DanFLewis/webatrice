import { fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';

import SagaOffersBanner from './SagaOffersBanner';

describe('SagaOffersBanner', () => {
  it('lets the player pick a Read ahead starting chapter', () => {
    const onChooseChapter = vi.fn();
    render(
      <SagaOffersBanner
        readAhead={{ cardId: '5', cardName: 'The Bath Song', chapters: [
          { chapter: 1, roman: 'I', text: 'x' }, { chapter: 2, roman: 'II', text: 'y' },
        ] }}
        transforms={[]}
        onChooseChapter={onChooseChapter}
        onDismissReadAhead={vi.fn()}
        onTransform={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByTestId('saga-read-ahead-2'));
    expect(onChooseChapter).toHaveBeenCalledWith('5', 2);
  });

  it('offers to transform a finished double-faced Saga', () => {
    const onTransform = vi.fn();
    const offer = { cardId: '7', cardName: 'The Kami War', target: { name: 'O-Kagachi', pt: '6/6', color: 'm' } };
    render(
      <SagaOffersBanner
        readAhead={null}
        transforms={[offer]}
        onChooseChapter={vi.fn()}
        onDismissReadAhead={vi.fn()}
        onTransform={onTransform}
      />,
    );
    fireEvent.click(screen.getByTestId('saga-transform'));
    expect(onTransform).toHaveBeenCalledWith(offer);
  });
});
