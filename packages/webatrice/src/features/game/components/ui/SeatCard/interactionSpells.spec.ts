import { describe, expect, it } from 'vitest';

import {
  HEROIC_EOT_TAG,
  addTagToAnnotation,
  interactionSpellKindForCard,
  removeTagFromAnnotation,
} from './interactionSpells';

describe('interactionSpells', () => {
  it('identifies Heroic Intervention, An Offer You Can\'t Refuse, and Swan Song', () => {
    expect(interactionSpellKindForCard('Heroic Intervention')).toBe('heroic_intervention');
    expect(interactionSpellKindForCard('An Offer You Can\'t Refuse')).toBe('an_offer_you_cant_refuse');
    expect(interactionSpellKindForCard('Swan Song')).toBe('swan_song');
    expect(interactionSpellKindForCard('Sol Ring')).toBeNull();
  });

  it('adds and removes EOT tags without clobbering other annotations', () => {
    const tagged = addTagToAnnotation('Ring-bearer', HEROIC_EOT_TAG);
    expect(tagged).toBe(`Ring-bearer; ${HEROIC_EOT_TAG}`);
    expect(addTagToAnnotation(tagged, HEROIC_EOT_TAG)).toBe(tagged);
    expect(removeTagFromAnnotation(tagged, HEROIC_EOT_TAG)).toBe('Ring-bearer');
    expect(removeTagFromAnnotation(HEROIC_EOT_TAG, HEROIC_EOT_TAG)).toBe('');
    expect(removeTagFromAnnotation('Ring-bearer', HEROIC_EOT_TAG)).toBeNull();
  });
});
