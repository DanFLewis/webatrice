import { create } from '@bufbuild/protobuf';
import { WebClient } from '../../WebClient';
import {
  Command_FetchExternalDeck_ext,
  Command_FetchExternalDeckSchema,
  Response_FetchExternalDeck_ext,
  Response_FetchExternalDeck_Status,
  Response_ResponseCode,
  type Response_FetchExternalDeck,
} from '../../generated';

/**
 * What the server said about fetching a deck by link.
 * - `ok`: the deck came back as decklist text (`commanders` are names; `sourceUpdatedAt` may be empty).
 * - `unsupported` / `blocked` / `not-found` / `failed`: the provider or link did not work; `message` may explain.
 * - `rate-limited`: try again after `retryAfterSeconds`.
 * - `unavailable`: the server does not know the command (older server) or refuses it for this user.
 */
export type FetchExternalDeckResult =
  | {
      kind: 'ok';
      provider: string;
      deckName: string;
      decklist: string;
      commanders: string[];
      sourceUpdatedAt: string;
    }
  | { kind: 'unsupported' }
  | { kind: 'blocked'; message: string }
  | { kind: 'not-found' }
  | { kind: 'rate-limited'; retryAfterSeconds: number }
  | { kind: 'failed'; message: string }
  | { kind: 'unavailable' };

export function buildFetchExternalDeck(url: string) {
  return create(Command_FetchExternalDeckSchema, { url: url.trim() });
}

export function toFetchResult(resp: Response_FetchExternalDeck): FetchExternalDeckResult {
  const message = resp.message ?? '';
  switch (resp.status) {
    case Response_FetchExternalDeck_Status.OK:
      return {
        kind: 'ok',
        provider: resp.provider ?? '',
        deckName: resp.deckName ?? '',
        decklist: resp.decklist ?? '',
        commanders: [...resp.commanders],
        sourceUpdatedAt: resp.sourceUpdatedAt ?? '',
      };
    case Response_FetchExternalDeck_Status.UNSUPPORTED_URL:
      return { kind: 'unsupported' };
    case Response_FetchExternalDeck_Status.BLOCKED:
      return { kind: 'blocked', message };
    case Response_FetchExternalDeck_Status.NOT_FOUND:
      return { kind: 'not-found' };
    case Response_FetchExternalDeck_Status.RATE_LIMITED:
      return { kind: 'rate-limited', retryAfterSeconds: resp.retryAfterSeconds ?? 0 };
    default:
      return { kind: 'failed', message };
  }
}

export function toFetchFailure(responseCode: number): FetchExternalDeckResult {
  switch (responseCode) {
    case Response_ResponseCode.RespFunctionNotAllowed:
    case Response_ResponseCode.RespInvalidCommand:
      return { kind: 'unavailable' };
    case Response_ResponseCode.RespTooManyRequests:
      return { kind: 'rate-limited', retryAfterSeconds: 0 };
    default:
      return { kind: 'failed', message: '' };
  }
}

/** Sends Command_FetchExternalDeck. Always resolves; never rejects. */
export function fetchExternalDeck(url: string): Promise<FetchExternalDeckResult> {
  return new Promise((resolve) => {
    WebClient.instance.protobuf.sendSessionCommand(Command_FetchExternalDeck_ext, buildFetchExternalDeck(url), {
      responseExt: Response_FetchExternalDeck_ext,
      onSuccess: (resp) => resolve(toFetchResult(resp)),
      onError: (responseCode) => resolve(toFetchFailure(responseCode)),
    });
  });
}
