vi.mock('../../WebClient');

import { create } from '@bufbuild/protobuf';
import { WebClient } from '../../WebClient';
import {
  Command_SubmitIssueReport_ext,
  Response_ResponseCode,
  Response_SubmitIssueReport_ext,
  Response_SubmitIssueReport_Status,
  Response_SubmitIssueReportSchema,
} from '../../generated';
import { buildSubmitIssueReport, submitIssueReport, toIssueReportFailure, toIssueReportResult } from './submitIssueReport';

type Options = { responseExt: unknown; onSuccess: (resp: unknown) => void; onError: (code: number) => void };
const send = () => vi.mocked(WebClient.instance.protobuf.sendSessionCommand);
const lastOptions = () => send().mock.calls[send().mock.calls.length - 1][2] as unknown as Options;
const resp = (init: Parameters<typeof create<typeof Response_SubmitIssueReportSchema>>[1]) =>
  create(Response_SubmitIssueReportSchema, init);

describe('submitIssueReport', () => {
  beforeEach(() => send().mockReset());

  it('builds the command, attaching game id and version only when given', () => {
    const cmd = buildSubmitIssueReport({ title: ' T ', body: ' B ', gameId: 7, clientVersion: '4.3.0' });
    expect(cmd).toMatchObject({ title: 'T', body: 'B', gameId: 7, clientVersion: '4.3.0' });
    expect(cmd.$typeName).toBe('Command_SubmitIssueReport');
    const bare = buildSubmitIssueReport({ title: 'T', body: 'B', gameId: null, clientVersion: ' ' });
    expect(Object.hasOwn(bare, 'gameId')).toBe(false);
    expect(Object.hasOwn(bare, 'clientVersion')).toBe(false);
    expect(buildSubmitIssueReport({ title: 'T', body: 'B', gameId: 0 }).gameId).toBe(0);
  });

  it('sends extension 1040 and resolves from the 1111 response', async () => {
    const p = submitIssueReport({ title: 'T', body: 'B' });
    expect(send().mock.calls[0][0]).toBe(Command_SubmitIssueReport_ext);
    expect(lastOptions().responseExt).toBe(Response_SubmitIssueReport_ext);
    lastOptions().onSuccess(resp({ status: Response_SubmitIssueReport_Status.OK, itemId: 'issue-1' }));
    await expect(p).resolves.toEqual({ kind: 'ok', itemId: 'issue-1' });
  });

  it('resolves from the outer response code on error', async () => {
    const p = submitIssueReport({ title: 'T', body: 'B' });
    lastOptions().onError(Response_ResponseCode.RespFunctionNotAllowed);
    await expect(p).resolves.toEqual({ kind: 'refused' });
  });

  it('maps every status', () => {
    const S = Response_SubmitIssueReport_Status;
    expect(toIssueReportResult(resp({ status: S.NOT_CONFIGURED }))).toEqual({ kind: 'not-configured' });
    expect(toIssueReportResult(resp({ status: S.RATE_LIMITED, retryAfterSeconds: 5400 })))
      .toEqual({ kind: 'rate-limited', retryAfterSeconds: 5400 });
    expect(toIssueReportResult(resp({ status: S.INVALID, message: 'too long' }))).toEqual({ kind: 'invalid', message: 'too long' });
    expect(toIssueReportResult(resp({ status: S.FAILED, message: 'disk' }))).toEqual({ kind: 'failed', message: 'disk' });
  });

  it('maps outer response codes', () => {
    const C = Response_ResponseCode;
    expect(toIssueReportFailure(C.RespInvalidCommand)).toEqual({ kind: 'refused' });
    expect(toIssueReportFailure(C.RespTooManyRequests)).toEqual({ kind: 'rate-limited', retryAfterSeconds: 0 });
    expect(toIssueReportFailure(C.RespInvalidData)).toEqual({ kind: 'invalid', message: '' });
    expect(toIssueReportFailure(C.RespInternalError)).toEqual({ kind: 'failed', message: '' });
  });
});
