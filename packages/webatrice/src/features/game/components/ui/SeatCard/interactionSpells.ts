export type InteractionSpellKind =
  | 'heroic_intervention'
  | 'an_offer_you_cant_refuse'
  | 'swan_song';

export const HEROIC_EOT_TAG = 'Hexproof & indestructible until EOT';

export function interactionSpellKindForCard(cardName: string): InteractionSpellKind | null {
  const lower = cardName.toLowerCase();
  if (lower === 'heroic intervention') {
    return 'heroic_intervention';
  }
  if (lower === 'an offer you can\'t refuse') {
    return 'an_offer_you_cant_refuse';
  }
  if (lower === 'swan song') {
    return 'swan_song';
  }
  return null;
}

export function addTagToAnnotation(existing: string | undefined, tag: string): string {
  const trimmed = (existing ?? '').trim();
  if (!trimmed) {
    return tag;
  }
  if (trimmed.toLowerCase().includes(tag.toLowerCase())) {
    return trimmed;
  }
  return `${trimmed}; ${tag}`;
}

export function removeTagFromAnnotation(existing: string | undefined, tag: string): string | null {
  if (!existing) {
    return null;
  }
  const parts = existing
    .split(';')
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
  const filtered = parts.filter((p) => p.toLowerCase() !== tag.toLowerCase());
  if (filtered.length === parts.length) {
    return null;
  }
  return filtered.join('; ');
}
