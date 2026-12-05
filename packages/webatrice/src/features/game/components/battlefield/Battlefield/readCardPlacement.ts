import { CardDTO, lookupCard } from '@app/services';

import { parseTableRow, type CardPlacementMeta, type PlayedCardMeta } from './cardPlacement';

export async function readCardPlacement(name: string): Promise<CardPlacementMeta & PlayedCardMeta> {
  const entry = await CardDTO.get(name).catch(() => undefined);
  if (entry) {
    const prop = entry.prop?.value ?? {};
    return {
      tableRow: parseTableRow(entry.tablerow?.value),
      typeLine: prop.type?.value,
      pt: prop.pt?.value || undefined,
      cipt: entry.cipt?.value === '1',
    };
  }
  const meta = await lookupCard(name).catch(() => undefined);
  const face = meta?.faces?.find((f) => f.name.toLowerCase() === name.toLowerCase());
  const power = face ? face.power : meta?.power;
  const toughness = face ? face.toughness : meta?.toughness;
  return {
    tableRow: face ? undefined : meta?.tableRow,
    typeLine: face?.typeLine ?? meta?.typeLine,
    pt: power != null && toughness != null ? `${power}/${toughness}` : undefined,
    cipt: meta?.cipt,
  };
}
