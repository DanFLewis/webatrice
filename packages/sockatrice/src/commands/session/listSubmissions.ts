import { create } from '@bufbuild/protobuf';
import { WebClient } from '../../WebClient';
import {
  Command_ListSubmissions_ext,
  Command_ListSubmissions_StatusFilter,
  Command_ListSubmissionsSchema,
  Response_ListSubmissions_ext,
  Response_ListSubmissions_Kind,
  Response_ListSubmissions_Status,
  Response_ResponseCode,
  type Response_ListSubmissions,
} from '../../generated';

export type SubmissionKind = 'deck' | 'issue' | 'gap';
export type SubmissionStatus = 'pending' | 'handled';
export type SubmissionStatusFilter = SubmissionStatus | 'any';

export const SUBMISSIONS_MAX_LIMIT = 500;

export interface ListSubmissionsArgs {
  limit?: number;
  offset?: number;
  /** Absent = every kind. */
  kind?: SubmissionKind;
  status?: SubmissionStatusFilter;
  /** Epoch seconds; only items created at or after this. */
  since?: number;
}

export interface SubmissionItem {
  id: string;
  kind: SubmissionKind;
  /** Epoch seconds. */
  created: number;
  /** Only present when the server sent it (moderators). */
  submitter: string | null;
  payloadJson: string;
  status: SubmissionStatus;
  /** Moderators and admins only. */
  handledBy: string | null;
  handledAt: number | null;
}

export type ListSubmissionsResult =
  | { kind: 'ok'; items: SubmissionItem[]; more: number; total: number }
  /** RespFunctionNotAllowed: the server has no submission store. */
  | { kind: 'unavailable' }
  | { kind: 'failed'; responseCode: number };

const KIND_TO_WIRE: Record<SubmissionKind, Response_ListSubmissions_Kind> = {
  deck: Response_ListSubmissions_Kind.PRIORITY_DECK,
  issue: Response_ListSubmissions_Kind.ISSUE_REPORT,
  gap: Response_ListSubmissions_Kind.GAP_REPORT,
};

const STATUS_TO_WIRE: Record<SubmissionStatusFilter, Command_ListSubmissions_StatusFilter> = {
  pending: Command_ListSubmissions_StatusFilter.PENDING,
  handled: Command_ListSubmissions_StatusFilter.HANDLED,
  any: Command_ListSubmissions_StatusFilter.ANY,
};

export function buildListSubmissions(args: ListSubmissionsArgs = {}) {
  return create(Command_ListSubmissionsSchema, {
    ...(args.limit != null ? { limit: Math.min(Math.max(1, Math.floor(args.limit)), SUBMISSIONS_MAX_LIMIT) } : {}),
    ...(args.offset ? { offset: Math.max(0, Math.floor(args.offset)) } : {}),
    ...(args.kind ? { kind: KIND_TO_WIRE[args.kind] } : {}),
    ...(args.status ? { status: STATUS_TO_WIRE[args.status] } : {}),
    ...(args.since != null ? { since: BigInt(Math.max(0, Math.floor(args.since))) } : {}),
  });
}

function kindFromWire(kind: Response_ListSubmissions_Kind | undefined): SubmissionKind {
  switch (kind) {
    case Response_ListSubmissions_Kind.ISSUE_REPORT:
      return 'issue';
    case Response_ListSubmissions_Kind.GAP_REPORT:
      return 'gap';
    default:
      return 'deck';
  }
}

export function toListSubmissionsResult(resp: Response_ListSubmissions): ListSubmissionsResult {
  return {
    kind: 'ok',
    items: resp.items.map((item) => ({
      id: item.id ?? '',
      kind: kindFromWire(item.kind),
      created: Number(item.created ?? 0n),
      submitter: item.submitter || null,
      payloadJson: item.payloadJson ?? '',
      status: item.status === Response_ListSubmissions_Status.HANDLED ? 'handled' : 'pending',
      handledBy: item.handledBy || null,
      handledAt: item.handledAt ? Number(item.handledAt) : null,
    })),
    more: resp.more ?? 0,
    total: resp.total ?? resp.items.length,
  };
}

export function toListSubmissionsFailure(responseCode: number): ListSubmissionsResult {
  return responseCode === Response_ResponseCode.RespFunctionNotAllowed
    ? { kind: 'unavailable' }
    : { kind: 'failed', responseCode };
}

/** Sends Command_ListSubmissions (any logged-in user, guests included). Always resolves; never rejects. */
export function listSubmissions(args: ListSubmissionsArgs = {}): Promise<ListSubmissionsResult> {
  return new Promise((resolve) => {
    WebClient.instance.protobuf.sendSessionCommand(Command_ListSubmissions_ext, buildListSubmissions(args), {
      responseExt: Response_ListSubmissions_ext,
      onSuccess: (resp) => resolve(toListSubmissionsResult(resp)),
      onError: (responseCode) => resolve(toListSubmissionsFailure(responseCode)),
    });
  });
}
