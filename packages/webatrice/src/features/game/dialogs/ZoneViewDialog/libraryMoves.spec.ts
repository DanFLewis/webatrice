import { planLibraryReposition } from './libraryMoves';

/** Apply the plan to a library of single letters and return the resulting order. */
function apply(library: string[], plan: ReturnType<typeof planLibraryReposition>): string[] {
  const next = [...library];
  for (const { cardId, to } of plan) {
    const [card] = next.splice(cardId, 1);
    if (to === 'top') {
      next.unshift(card);
    } else {
      next.push(card);
    }
  }
  return next;
}

describe('planLibraryReposition', () => {
  const library = ['a', 'b', 'c', 'd', 'e', 'f'];

  it('moves one card to the bottom', () => {
    expect(apply(library, planLibraryReposition([1], 'bottom'))).toEqual(['a', 'c', 'd', 'e', 'f', 'b']);
  });

  it('puts several cards on the bottom in the chosen order', () => {
    // chosen order: d, a, c
    expect(apply(library, planLibraryReposition([3, 0, 2], 'bottom'))).toEqual(['b', 'e', 'f', 'd', 'a', 'c']);
  });

  it('puts several cards on the top in the chosen order', () => {
    // chosen order: c, a, b
    expect(apply(library, planLibraryReposition([2, 0, 1], 'top'))).toEqual(['c', 'a', 'b', 'd', 'e', 'f']);
  });

  it('keeps the chosen order when the cards are not next to each other', () => {
    expect(apply(library, planLibraryReposition([4, 1], 'top'))).toEqual(['e', 'b', 'a', 'c', 'd', 'f']);
  });
});
