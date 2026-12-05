import { clientRuleFor } from './clientCardRules';

export type InteractionSpellKind =
  | 'heroic_intervention'
  | 'an_offer_you_cant_refuse'
  | 'swan_song';

export const HEROIC_EOT_TAG = 'Hexproof & indestructible until EOT';

export function interactionSpellKindForCard(cardName: string): InteractionSpellKind | null {
  const lower = cardName.toLowerCase();
  let kind: InteractionSpellKind | null = null;
  if (lower === 'heroic intervention') {
    kind = 'heroic_intervention';
  } else if (lower === 'an offer you can\'t refuse') {
    kind = 'an_offer_you_cant_refuse';
  } else if (lower === 'swan song') {
    kind = 'swan_song';
  }
  return clientRuleFor(cardName, kind ?? 'interaction_spell', kind) ?? null;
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
