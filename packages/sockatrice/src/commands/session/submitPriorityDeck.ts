import { create } from '@bufbuild/protobuf';
import { WebClient } from '../../WebClient';
import {
  Command_SubmitPriorityDeck_ext,
  Command_SubmitPriorityDeckSchema,
  Response_ResponseCode,
  Response_SubmitPriorityDeck_ext,
  Response_SubmitPriorityDeck_Status,
  type Response_SubmitPriorityDeck,
} from '../../generated';

export interface SubmitPriorityDeckArgs {
  deckName: string;
  /** Commander(s) already joined with " + "; optional since the server takes a banner card instead. */
  commander?: string;
  /** The deck's banner card; the server checks it before the commander. */
  bannerCard?: string;
  url?: string;
  notes?: string;
  /** `N Card Name` lines, commanders included. */
  decklist: string;
}

/**
 * What the server said about a submission.
 * - `ok`: stored.
 * - `not-configured`: the server has submissions off.
 * - `refused`: the server will not take it from this user (guest) or does not know the command (older server).
 * - `rate-limited`: daily maximum reached; try again after `retryAfterSeconds`.
 * - `invalid`: a field was missing or too long; `message` says which.
 * - `failed`: the server could not store it (or the connection dropped); `message` may be empty.
 */
export type SubmitPriorityDeckResult =
  | { kind: 'ok'; cardLines: number; itemId: string }
  | { kind: 'not-configured' }
  | { kind: 'refused' }
  | { kind: 'rate-limited'; retryAfterSeconds: number }
  | { kind: 'invalid'; message: string }
  | { kind: 'failed'; message: string };

export function buildSubmitPriorityDeck(args: SubmitPriorityDeckArgs) {
  const url = args.url?.trim();
  const notes = args.notes?.trim();
  const commander = args.commander?.trim();
  const bannerCard = args.bannerCard?.trim();
  return create(Command_SubmitPriorityDeckSchema, {
    deckName: args.deckName.trim(),
    ...(commander ? { commander } : {}),
    ...(bannerCard ? { bannerCard } : {}),
    ...(url ? { url } : {}),
    ...(notes ? { notes } : {}),
    decklist: args.decklist,
  });
}

export function toSubmitResult(resp: Response_SubmitPriorityDeck): SubmitPriorityDeckResult {
  const message = resp.message ?? '';
  switch (resp.status) {
    case Response_SubmitPriorityDeck_Status.OK:
      return { kind: 'ok', cardLines: resp.cardLines ?? 0, itemId: resp.itemId ?? '' };
    case Response_SubmitPriorityDeck_Status.NOT_CONFIGURED:
      return { kind: 'not-configured' };
    case Response_SubmitPriorityDeck_Status.RATE_LIMITED:
      return { kind: 'rate-limited', retryAfterSeconds: resp.retryAfterSeconds ?? 0 };
    case Response_SubmitPriorityDeck_Status.INVALID:
      return { kind: 'invalid', message };
    default:
      return { kind: 'failed', message };
  }
}

/** Outer (non-OK) response codes. RespTooManyRequests carries no retry time, so it reads as rate-limited with 0. */
export function toSubmitFailure(responseCode: number): SubmitPriorityDeckResult {
  switch (responseCode) {
    case Response_ResponseCode.RespFunctionNotAllowed:
    case Response_ResponseCode.RespInvalidCommand:
      return { kind: 'refused' };
    case Response_ResponseCode.RespTooManyRequests:
      return { kind: 'rate-limited', retryAfterSeconds: 0 };
    case Response_ResponseCode.RespInvalidData:
      return { kind: 'invalid', message: '' };
    default:
      return { kind: 'failed', message: '' };
  }
}

/** Sends Command_SubmitPriorityDeck (registered users only). Always resolves; never rejects. */
export function submitPriorityDeck(args: SubmitPriorityDeckArgs): Promise<SubmitPriorityDeckResult> {
  return new Promise((resolve) => {
    WebClient.instance.protobuf.sendSessionCommand(
      Command_SubmitPriorityDeck_ext,
      buildSubmitPriorityDeck(args),
      {
        responseExt: Response_SubmitPriorityDeck_ext,
        onSuccess: (resp) => resolve(toSubmitResult(resp)),
        onError: (responseCode) => resolve(toSubmitFailure(responseCode)),
      },
    );
  });
}
