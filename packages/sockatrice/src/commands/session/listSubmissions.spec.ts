vi.mock('../../WebClient');

import { create } from '@bufbuild/protobuf';
import { WebClient } from '../../WebClient';
import {
  Command_ListSubmissions_ext,
  Command_ListSubmissions_StatusFilter,
  Response_ListSubmissions_ext,
  Response_ListSubmissions_Kind,
  Response_ListSubmissions_Status,
  Response_ListSubmissionsSchema,
  Response_ResponseCode,
} from '../../generated';
import { buildListSubmissions, listSubmissions, toListSubmissionsFailure, toListSubmissionsResult } from './listSubmissions';

type Options = { responseExt: unknown; onSuccess: (resp: unknown) => void; onError: (code: number) => void };
const send = () => vi.mocked(WebClient.instance.protobuf.sendSessionCommand);
const lastOptions = () => send().mock.calls[send().mock.calls.length - 1][2] as unknown as Options;

describe('listSubmissions', () => {
  beforeEach(() => send().mockReset());

  it('builds an empty command by default and a paged, filtered one on request', () => {
    const bare = buildListSubmissions();
    expect(Object.hasOwn(bare, 'limit')).toBe(false);
    expect(Object.hasOwn(bare, 'offset')).toBe(false);
    expect(Object.hasOwn(bare, 'kind')).toBe(false);
    const cmd = buildListSubmissions({ limit: 50, offset: 100, kind: 'gap', status: 'any', since: 1000 });
    expect(cmd).toMatchObject({
      limit: 50,
      offset: 100,
      kind: Response_ListSubmissions_Kind.GAP_REPORT,
      status: Command_ListSubmissions_StatusFilter.ANY,
      since: 1000n,
    });
  });

  it('clamps the limit to the server maximum (50)', () => {
    expect(buildListSubmissions({ limit: 9999 }).limit).toBe(50);
    expect(buildListSubmissions({ limit: 0 }).limit).toBe(1);
  });

  it('sends extension 1041 and resolves from the 1114 response', async () => {
    const p = listSubmissions({ kind: 'deck' });
    expect(send().mock.calls[0][0]).toBe(Command_ListSubmissions_ext);
    expect(lastOptions().responseExt).toBe(Response_ListSubmissions_ext);
    lastOptions().onSuccess(create(Response_ListSubmissionsSchema, { items: [], more: 0, total: 0 }));
    await expect(p).resolves.toEqual({ kind: 'ok', items: [], more: 0, total: 0 });
  });

  it('maps items; moderator-only fields stay null when the server omits them', () => {
    const result = toListSubmissionsResult(
      create(Response_ListSubmissionsSchema, {
        total: 3,
        more: 1,
        items: [
          { id: 'issue-1', kind: Response_ListSubmissions_Kind.ISSUE_REPORT, created: 1700000000n, payloadJson: '{}' },
          {
            id: 'deck-2',
            kind: Response_ListSubmissions_Kind.PRIORITY_DECK,
            created: 5n,
            submitter: 'alice',
            payloadJson: '{"a":1}',
            status: Response_ListSubmissions_Status.HANDLED,
            handledBy: 'mod',
            handledAt: 9n,
          },
        ],
      }),
    );
    expect(result).toEqual({
      kind: 'ok',
      total: 3,
      more: 1,
      items: [
        {
          id: 'issue-1', kind: 'issue', created: 1700000000, submitter: null, payloadJson: '{}', status: 'pending',
          handledBy: null, handledAt: null,
        },
        {
          id: 'deck-2', kind: 'deck', created: 5, submitter: 'alice', payloadJson: '{"a":1}', status: 'handled',
          handledBy: 'mod', handledAt: 9,
        },
      ],
    });
  });

  it('maps RespFunctionNotAllowed to unavailable and others to failed', async () => {
    const p = listSubmissions();
    lastOptions().onError(Response_ResponseCode.RespFunctionNotAllowed);
    await expect(p).resolves.toEqual({ kind: 'unavailable' });
    expect(toListSubmissionsFailure(Response_ResponseCode.RespLoginNeeded)).toEqual({
      kind: 'failed',
      responseCode: Response_ResponseCode.RespLoginNeeded,
    });
  });
});
