vi.mock('../../WebClient');

import { WebClient } from '../../WebClient';
import { Command_PrereleaseNextRound_ext, Command_PrereleaseSetResult_ext, Response_ResponseCode } from '../../generated';
import { prereleaseNextRound, prereleaseSetResult } from './prereleaseEvent';

type Options = { onSuccess: () => void; onError: (code: number) => void };
const send = () => vi.mocked(WebClient.instance.protobuf.sendRoomCommand);
const lastCall = () => send().mock.calls[send().mock.calls.length - 1];
const lastOptions = () => lastCall()[3] as unknown as Options;

describe('prerelease host commands', () => {
  beforeEach(() => send().mockReset());

  it('pairs the next round in the event room', async () => {
    const p = prereleaseNextRound(3, 41);
    expect(lastCall()[0]).toBe(3);
    expect(lastCall()[1]).toBe(Command_PrereleaseNextRound_ext);
    expect(lastCall()[2]).toEqual(expect.objectContaining({ eventId: 41 }));
    lastOptions().onSuccess();
    await expect(p).resolves.toEqual({ ok: true, responseCode: Response_ResponseCode.RespOk });
  });

  it('passes a refusal through', async () => {
    const p = prereleaseNextRound(3, 41);
    lastOptions().onError(Response_ResponseCode.RespContextError);
    await expect(p).resolves.toEqual({ ok: false, responseCode: Response_ResponseCode.RespContextError });
  });

  it('sends a table result correction', async () => {
    const p = prereleaseSetResult(3, { eventId: 41, round: 2, table: 1, winsA: 1, winsB: 2, draws: 0, agreedDraw: false });
    expect(lastCall()[1]).toBe(Command_PrereleaseSetResult_ext);
    expect(lastCall()[2]).toEqual(expect.objectContaining({ eventId: 41, round: 2, table: 1, winsA: 1, winsB: 2 }));
    lastOptions().onSuccess();
    await expect(p).resolves.toMatchObject({ ok: true });
  });
});
