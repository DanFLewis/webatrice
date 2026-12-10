vi.mock('../../WebClient');

import { create, setExtension } from '@bufbuild/protobuf';
import { WebClient } from '../../WebClient';
import {
  Command_PrereleasePoolClear_ext,
  Command_PrereleasePoolGet_ext,
  Command_PrereleasePoolSubmit_ext,
  PrereleasePoolCardSchema,
  Response_PrereleasePool_ext,
  Response_PrereleasePool_Status as Status,
  Response_PrereleasePoolSchema,
  Response_ResponseCode,
  ResponseSchema,
  type Response,
} from '../../generated';
import {
  buildPrereleasePoolSubmit,
  prereleasePoolClear,
  prereleasePoolGet,
  prereleasePoolSubmit,
  toPoolResult,
} from './prereleasePool';

type Options = { responseExt: unknown; onSuccess: (resp: unknown) => void; onError: (code: number, raw?: Response) => void };
const send = () => vi.mocked(WebClient.instance.protobuf.sendSessionCommand);
const lastCall = () => send().mock.calls[send().mock.calls.length - 1];
const lastOptions = () => lastCall()[2] as unknown as Options;
const pool = (init: Parameters<typeof create<typeof Response_PrereleasePoolSchema>>[1]) =>
  create(Response_PrereleasePoolSchema, init);

describe('prerelease pool commands', () => {
  beforeEach(() => send().mockReset());

  it('builds a submit with every card field and a default count of 1', () => {
    const cmd = buildPrereleasePoolSubmit(7, [
      { name: 'Lightning Strike', set: 'fra', collectorNumber: '150', providerId: 'abc', foil: true, count: 2 },
      { name: 'Forest' },
    ]);
    expect(cmd.eventId).toBe(7);
    expect(cmd.card.map((c) => [c.name, c.set, c.collectorNumber, c.providerId, c.foil, c.count])).toEqual([
      ['Lightning Strike', 'fra', '150', 'abc', true, 2],
      ['Forest', '', '', '', false, 1],
    ]);
  });

  it('submits on extension 1042 and returns the pool the server kept', async () => {
    const p = prereleasePoolSubmit(7, [{ name: 'Forest' }]);
    expect(lastCall()[0]).toBe(Command_PrereleasePoolSubmit_ext);
    expect(lastOptions().responseExt).toBe(Response_PrereleasePool_ext);
    lastOptions().onSuccess(
      pool({ status: Status.OK, card: [create(PrereleasePoolCardSchema, { name: 'Forest', set: 'fra', count: 3 })] })
    );
    await expect(p).resolves.toEqual({ kind: 'ok', cards: [expect.objectContaining({ name: 'Forest', set: 'fra', count: 3 })] });
  });

  it('reads a refused submit from the response it still carries', async () => {
    const p = prereleasePoolSubmit(7, [{ name: 'Forest' }]);
    const raw = create(ResponseSchema, { responseCode: Response_ResponseCode.RespContextError });
    setExtension(raw, Response_PrereleasePool_ext, pool({ status: Status.ALREADY_SUBMITTED, message: 'already' }));
    lastOptions().onError(Response_ResponseCode.RespContextError, raw);
    await expect(p).resolves.toEqual({ kind: 'already-submitted', message: 'already' });
  });

  it('treats a refusal without a pool response as unavailable', async () => {
    const p = prereleasePoolGet(7);
    expect(lastCall()[0]).toBe(Command_PrereleasePoolGet_ext);
    lastOptions().onError(Response_ResponseCode.RespInvalidCommand);
    await expect(p).resolves.toEqual({ kind: 'unavailable' });
  });

  it('maps each status', () => {
    expect(toPoolResult(pool({ status: Status.NO_POOL, message: 'm' }))).toEqual({ kind: 'no-pool', message: 'm' });
    expect(toPoolResult(pool({ status: Status.NO_SUCH_EVENT, message: 'm' }))).toEqual({ kind: 'no-event', message: 'm' });
    expect(toPoolResult(pool({ status: Status.NOT_HOST, message: 'm' }))).toEqual({ kind: 'not-host', message: 'm' });
    expect(toPoolResult(pool({ status: Status.INVALID, message: 'm' }))).toEqual({ kind: 'invalid', message: 'm' });
    expect(toPoolResult(undefined)).toEqual({ kind: 'unavailable' });
  });

  it('clears a player pool for the host', () => {
    void prereleasePoolClear(7, 'p2');
    expect(lastCall()[0]).toBe(Command_PrereleasePoolClear_ext);
    expect(lastCall()[1]).toEqual(expect.objectContaining({ eventId: 7, userName: 'p2' }));
  });
});
