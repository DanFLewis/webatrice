vi.mock('../../WebClient');

import { create } from '@bufbuild/protobuf';
import { WebClient } from '../../WebClient';
import {
  Command_FetchExternalDeck_ext,
  Response_FetchExternalDeck_ext,
  Response_FetchExternalDeck_Status as Status,
  Response_FetchExternalDeckSchema,
  Response_ResponseCode,
} from '../../generated';
import { buildFetchExternalDeck, fetchExternalDeck, toFetchFailure, toFetchResult } from './fetchExternalDeck';

type Options = { responseExt: unknown; onSuccess: (resp: unknown) => void; onError: (code: number) => void };
const send = () => vi.mocked(WebClient.instance.protobuf.sendSessionCommand);
const lastOptions = () => send().mock.calls[send().mock.calls.length - 1][2] as unknown as Options;
const resp = (init: Parameters<typeof create<typeof Response_FetchExternalDeckSchema>>[1]) =>
  create(Response_FetchExternalDeckSchema, init);

describe('fetchExternalDeck', () => {
  beforeEach(() => send().mockReset());

  it('trims the url into the command', () => {
    expect(buildFetchExternalDeck(' https://moxfield.com/decks/a ').url).toBe('https://moxfield.com/decks/a');
  });

  it('sends extension 1050 and answers from the 1120 response', async () => {
    const p = fetchExternalDeck('https://moxfield.com/decks/a');
    expect(send().mock.calls[0][0]).toBe(Command_FetchExternalDeck_ext);
    expect(lastOptions().responseExt).toBe(Response_FetchExternalDeck_ext);
    lastOptions().onSuccess(resp({ status: Status.OK, provider: 'moxfield', deckName: 'D', decklist: '1 X', commanders: ['X'] }));
    await expect(p).resolves.toEqual({
      kind: 'ok', provider: 'moxfield', deckName: 'D', decklist: '1 X', commanders: ['X'], sourceUpdatedAt: '',
    });
  });

  it('maps each status', () => {
    expect(toFetchResult(resp({ status: Status.UNSUPPORTED_URL }))).toEqual({ kind: 'unsupported' });
    expect(toFetchResult(resp({ status: Status.BLOCKED, message: 'cf' }))).toEqual({ kind: 'blocked', message: 'cf' });
    expect(toFetchResult(resp({ status: Status.NOT_FOUND }))).toEqual({ kind: 'not-found' });
    expect(toFetchResult(resp({ status: Status.RATE_LIMITED, retryAfterSeconds: 30 })))
      .toEqual({ kind: 'rate-limited', retryAfterSeconds: 30 });
    expect(toFetchResult(resp({ status: Status.FAILED, message: 'x' }))).toEqual({ kind: 'failed', message: 'x' });
  });

  it('treats an unknown command as unavailable', async () => {
    expect(toFetchFailure(Response_ResponseCode.RespInvalidCommand)).toEqual({ kind: 'unavailable' });
    expect(toFetchFailure(Response_ResponseCode.RespFunctionNotAllowed)).toEqual({ kind: 'unavailable' });
    expect(toFetchFailure(Response_ResponseCode.RespTooManyRequests)).toEqual({ kind: 'rate-limited', retryAfterSeconds: 0 });
    expect(toFetchFailure(Response_ResponseCode.RespInternalError)).toEqual({ kind: 'failed', message: '' });
    const p = fetchExternalDeck('u');
    lastOptions().onError(Response_ResponseCode.RespInvalidCommand);
    await expect(p).resolves.toEqual({ kind: 'unavailable' });
  });
});
