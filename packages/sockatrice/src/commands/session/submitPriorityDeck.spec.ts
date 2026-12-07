vi.mock('../../WebClient');

import { create } from '@bufbuild/protobuf';
import { WebClient } from '../../WebClient';
import {
  Command_SubmitPriorityDeck_ext,
  Response_ResponseCode,
  Response_SubmitPriorityDeck_ext,
  Response_SubmitPriorityDeck_Status,
  Response_SubmitPriorityDeckSchema,
} from '../../generated';
import { buildSubmitPriorityDeck, submitPriorityDeck, toSubmitFailure, toSubmitResult } from './submitPriorityDeck';

type Options = { responseExt: unknown; onSuccess: (resp: unknown) => void; onError: (code: number) => void };
const send = () => vi.mocked(WebClient.instance.protobuf.sendSessionCommand);
const lastOptions = () => send().mock.calls[send().mock.calls.length - 1][2] as unknown as Options;
const resp = (init: Parameters<typeof create<typeof Response_SubmitPriorityDeckSchema>>[1]) =>
  create(Response_SubmitPriorityDeckSchema, init);

describe('submitPriorityDeck', () => {
  beforeEach(() => send().mockReset());

  it('builds the command, dropping blank url and notes', () => {
    const cmd = buildSubmitPriorityDeck({ deckName: ' A ', commander: 'B + C', url: ' ', notes: '', decklist: '1 X' });
    expect(cmd.deckName).toBe('A');
    expect(cmd.commander).toBe('B + C');
    expect(cmd.decklist).toBe('1 X');
    expect(cmd.url).toBe('');
    expect(cmd.$typeName).toBe('Command_SubmitPriorityDeck');
    expect(Object.hasOwn(cmd, 'url')).toBe(false);
    expect(Object.hasOwn(cmd, 'notes')).toBe(false);
    expect(Object.hasOwn(cmd, 'bannerCard')).toBe(false);
    expect(buildSubmitPriorityDeck({ deckName: 'A', commander: 'B', url: 'https://u', notes: 'n', decklist: '1 X' }))
      .toMatchObject({ url: 'https://u', notes: 'n' });
  });

  it('sends the banner card and leaves the commander out when blank', () => {
    const cmd = buildSubmitPriorityDeck({ deckName: 'A', commander: ' ', bannerCard: ' Sol Ring ', decklist: '1 Sol Ring' });
    expect(cmd.bannerCard).toBe('Sol Ring');
    expect(Object.hasOwn(cmd, 'commander')).toBe(false);
    expect(buildSubmitPriorityDeck({ deckName: 'A', decklist: '1 X' }).commander).toBe('');
  });

  it('sends extension 1039 and resolves from the 1110 response', async () => {
    const p = submitPriorityDeck({ deckName: 'A', commander: 'B', decklist: '1 X' });
    expect(send().mock.calls[0][0]).toBe(Command_SubmitPriorityDeck_ext);
    expect(lastOptions().responseExt).toBe(Response_SubmitPriorityDeck_ext);
    lastOptions().onSuccess(resp({ status: Response_SubmitPriorityDeck_Status.OK, cardLines: 7, itemId: 'deck-1' }));
    await expect(p).resolves.toEqual({ kind: 'ok', cardLines: 7, itemId: 'deck-1' });
  });

  it('resolves from the outer response code on error', async () => {
    const p = submitPriorityDeck({ deckName: 'A', commander: 'B', decklist: '1 X' });
    lastOptions().onError(Response_ResponseCode.RespFunctionNotAllowed);
    await expect(p).resolves.toEqual({ kind: 'refused' });
  });

  it('maps every status', () => {
    const S = Response_SubmitPriorityDeck_Status;
    expect(toSubmitResult(resp({ status: S.NOT_CONFIGURED }))).toEqual({ kind: 'not-configured' });
    expect(toSubmitResult(resp({ status: S.RATE_LIMITED, retryAfterSeconds: 5400 })))
      .toEqual({ kind: 'rate-limited', retryAfterSeconds: 5400 });
    expect(toSubmitResult(resp({ status: S.INVALID, message: 'bad url' }))).toEqual({ kind: 'invalid', message: 'bad url' });
    expect(toSubmitResult(resp({ status: S.FAILED, message: 'disk' }))).toEqual({ kind: 'failed', message: 'disk' });
  });

  it('maps outer response codes', () => {
    const C = Response_ResponseCode;
    expect(toSubmitFailure(C.RespFunctionNotAllowed)).toEqual({ kind: 'refused' });
    expect(toSubmitFailure(C.RespTooManyRequests)).toEqual({ kind: 'rate-limited', retryAfterSeconds: 0 });
    expect(toSubmitFailure(C.RespInvalidData)).toEqual({ kind: 'invalid', message: '' });
    expect(toSubmitFailure(C.RespInternalError)).toEqual({ kind: 'failed', message: '' });
    expect(toSubmitFailure(C.RespNotConnected)).toEqual({ kind: 'failed', message: '' });
  });
});
