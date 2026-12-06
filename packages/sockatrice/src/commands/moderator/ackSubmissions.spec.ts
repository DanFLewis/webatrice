vi.mock('../../WebClient');

import { create } from '@bufbuild/protobuf';
import { WebClient } from '../../WebClient';
import {
  Command_AckSubmissions_ext,
  Response_AckSubmissions_ext,
  Response_AckSubmissionsSchema,
  Response_ResponseCode,
} from '../../generated';
import { ackSubmissions, buildAckSubmissions, toAckSubmissionsFailure } from './ackSubmissions';

type Options = { responseExt: unknown; onSuccess: (resp: unknown) => void; onError: (code: number) => void };
const send = () => vi.mocked(WebClient.instance.protobuf.sendModeratorCommand);
const lastOptions = () => send().mock.calls[send().mock.calls.length - 1][2] as unknown as Options;

describe('ackSubmissions', () => {
  beforeEach(() => send().mockReset());

  it('builds the id list', () => {
    expect(buildAckSubmissions(['a', 'b']).ids).toEqual(['a', 'b']);
  });

  it('sends the moderator extension 1020 and resolves from the 1115 response', async () => {
    const p = ackSubmissions(['deck-1']);
    expect(send().mock.calls[0][0]).toBe(Command_AckSubmissions_ext);
    expect(lastOptions().responseExt).toBe(Response_AckSubmissions_ext);
    lastOptions().onSuccess(create(Response_AckSubmissionsSchema, { acked: 1, ignored: 2 }));
    await expect(p).resolves.toEqual({ kind: 'ok', acked: 1, ignored: 2 });
  });

  it('maps a refusal to unavailable and other codes to failed', async () => {
    const p = ackSubmissions(['x']);
    lastOptions().onError(Response_ResponseCode.RespFunctionNotAllowed);
    await expect(p).resolves.toEqual({ kind: 'unavailable' });
    expect(toAckSubmissionsFailure(Response_ResponseCode.RespInternalError)).toEqual({
      kind: 'failed',
      responseCode: Response_ResponseCode.RespInternalError,
    });
  });
});
