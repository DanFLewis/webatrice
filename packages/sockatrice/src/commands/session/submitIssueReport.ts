import { create } from '@bufbuild/protobuf';
import { WebClient } from '../../WebClient';
import {
  Command_SubmitIssueReport_ext,
  Command_SubmitIssueReportSchema,
  Response_ResponseCode,
  Response_SubmitIssueReport_ext,
  Response_SubmitIssueReport_Status,
  type Response_SubmitIssueReport,
} from '../../generated';

export const ISSUE_REPORT_MAX_TITLE = 120;
export const ISSUE_REPORT_MAX_BODY = 8000;

export interface SubmitIssueReportArgs {
  title: string;
  body: string;
  /** Game the report is about; omit to attach nothing. */
  gameId?: number | null;
  clientVersion?: string | null;
}

/**
 * What the server said about a report. Same shape as the deck submission, with `itemId` on success.
 * `refused` covers guests and servers that do not know the command.
 */
export type SubmitIssueReportResult =
  | { kind: 'ok'; itemId: string }
  | { kind: 'not-configured' }
  | { kind: 'refused' }
  | { kind: 'rate-limited'; retryAfterSeconds: number }
  | { kind: 'invalid'; message: string }
  | { kind: 'failed'; message: string };

export function buildSubmitIssueReport(args: SubmitIssueReportArgs) {
  const clientVersion = args.clientVersion?.trim();
  return create(Command_SubmitIssueReportSchema, {
    title: args.title.trim(),
    body: args.body.trim(),
    ...(args.gameId != null ? { gameId: args.gameId } : {}),
    ...(clientVersion ? { clientVersion } : {}),
  });
}

export function toIssueReportResult(resp: Response_SubmitIssueReport): SubmitIssueReportResult {
  const message = resp.message ?? '';
  switch (resp.status) {
    case Response_SubmitIssueReport_Status.OK:
      return { kind: 'ok', itemId: resp.itemId ?? '' };
    case Response_SubmitIssueReport_Status.NOT_CONFIGURED:
      return { kind: 'not-configured' };
    case Response_SubmitIssueReport_Status.RATE_LIMITED:
      return { kind: 'rate-limited', retryAfterSeconds: resp.retryAfterSeconds ?? 0 };
    case Response_SubmitIssueReport_Status.INVALID:
      return { kind: 'invalid', message };
    default:
      return { kind: 'failed', message };
  }
}

/** Outer (non-OK) response codes; RespTooManyRequests carries no retry time, so it reads as rate-limited with 0. */
export function toIssueReportFailure(responseCode: number): SubmitIssueReportResult {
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

/** Sends Command_SubmitIssueReport (registered users only). Always resolves; never rejects. */
export function submitIssueReport(args: SubmitIssueReportArgs): Promise<SubmitIssueReportResult> {
  return new Promise((resolve) => {
    WebClient.instance.protobuf.sendSessionCommand(
      Command_SubmitIssueReport_ext,
      buildSubmitIssueReport(args),
      {
        responseExt: Response_SubmitIssueReport_ext,
        onSuccess: (resp) => resolve(toIssueReportResult(resp)),
        onError: (responseCode) => resolve(toIssueReportFailure(responseCode)),
      },
    );
  });
}
