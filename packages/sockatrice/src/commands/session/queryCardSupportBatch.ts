import { create } from '@bufbuild/protobuf';
import { WebClient } from '../../WebClient';
import {
  Command_QueryCardSupportBatch_ext,
  Command_QueryCardSupportBatchSchema,
  Response_CardSupport_SupportStatus,
  Response_CardSupportBatch_ext,
} from '../../generated';
import type { CardSupportStatus } from '../game/queryCardSupport';

/** How far the server automates one card, outside a game (cockatrice-commander#656). */
export interface DeckCardSupport {
  status: CardSupportStatus;
  summary: string;
  reasons: string[];
}

const STATUS: Record<Response_CardSupport_SupportStatus, CardSupportStatus> = {
  [Response_CardSupport_SupportStatus.AUTOMATED]: 'automated',
  [Response_CardSupport_SupportStatus.PARTIAL]: 'partial',
  [Response_CardSupport_SupportStatus.MANUAL]: 'manual',
  [Response_CardSupport_SupportStatus.NO_SCRIPT]: 'no_script',
};

/** The server takes at most this many names per command. */
export const CARD_SUPPORT_BATCH_LIMIT = 400;

/**
 * Asks how far the server automates each of `cardNames`, keyed by name. Resolves `null` when the server can't
 * answer (an older server without the command, or a failed connection), so callers just show nothing.
 */
export function queryCardSupportBatch(cardNames: readonly string[]): Promise<Map<string, DeckCardSupport> | null> {
  const names = [...new Set(cardNames.map((n) => n.trim()).filter(Boolean))].slice(0, CARD_SUPPORT_BATCH_LIMIT);
  if (names.length === 0) {
    return Promise.resolve(new Map());
  }
  return new Promise((resolve) => {
    WebClient.instance.protobuf.sendSessionCommand(
      Command_QueryCardSupportBatch_ext,
      create(Command_QueryCardSupportBatchSchema, { cardNames: names }),
      {
        responseExt: Response_CardSupportBatch_ext,
        onSuccess: (resp) => {
          resolve(new Map((resp?.entries ?? []).map((e) => [
            e.cardName,
            { status: STATUS[e.status] ?? 'no_script', summary: e.summary, reasons: [...e.reasons] },
          ])));
        },
        onError: () => resolve(null),
      },
    );
  });
}
