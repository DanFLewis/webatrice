import { create, fromBinary, getExtension, hasExtension, setExtension, toBinary } from '@bufbuild/protobuf';
import { WebClient } from '../../WebClient';
import {
  CommandContainerSchema,
  Command_ListSubmissions_ext,
  Command_ListSubmissions_StatusFilter,
  Command_ListSubmissionsSchema,
  Response_ListSubmissions_ext,
  Response_ListSubmissions_Kind,
  Response_ListSubmissions_Status,
  Response_ResponseCode,
  ServerMessage_MessageType,
  ServerMessageSchema,
  SessionCommandSchema,
  type Response_ListSubmissions,
} from '../../generated';
import { DEFAULT_COMMAND_TIMEOUT_MS } from '../../services/ProtobufService';
import type { ConnectTarget } from '../../types/WebClientConfig';
import { buildWebSocketUrl } from '../../utils/buildWebSocketUrl';
import { terminateSocket } from '../../utils/terminateSocket';

export type SubmissionKind = 'deck' | 'issue' | 'gap';
export type SubmissionStatus = 'pending' | 'handled';
export type SubmissionStatusFilter = SubmissionStatus | 'any';

export const SUBMISSIONS_MAX_LIMIT = 50;

export interface ListSubmissionsArgs {
  limit?: number;
  offset?: number;
  /** Absent = every kind. */
  kind?: SubmissionKind;
  status?: SubmissionStatusFilter;
  /** Epoch seconds; only items created at or after this. */
  since?: number;
  /** Keyset cursor ("<created>:<id>") from a previous nextCursor or item.cursor; returns only strictly newer items. */
  after?: string;
}

export interface SubmissionItem {
  id: string;
  kind: SubmissionKind;
  /** Epoch seconds. */
  created: number;
  /** Stable keyset cursor ("<created>:<id>") for incremental fetching. */
  cursor: string;
  /** Only present when the server sent it (moderators). */
  submitter: string | null;
  payloadJson: string;
  status: SubmissionStatus;
  /** Moderators and admins only. */
  handledBy: string | null;
  handledAt: number | null;
}

export type ListSubmissionsResult =
  | { kind: 'ok'; items: SubmissionItem[]; more: number; total: number; nextCursor: string | null }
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
  const after = args.after?.trim();
  return create(Command_ListSubmissionsSchema, {
    ...(args.limit != null ? { limit: Math.min(Math.max(1, Math.floor(args.limit)), SUBMISSIONS_MAX_LIMIT) } : {}),
    ...(args.offset ? { offset: Math.max(0, Math.floor(args.offset)) } : {}),
    ...(args.kind ? { kind: KIND_TO_WIRE[args.kind] } : {}),
    ...(args.status ? { status: STATUS_TO_WIRE[args.status] } : {}),
    ...(args.since != null ? { since: BigInt(Math.max(0, Math.floor(args.since))) } : {}),
    ...(after ? { after } : {}),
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
  const items: SubmissionItem[] = resp.items.map((item) => {
    const id = item.id ?? '';
    const created = Number(item.created ?? 0n);
    return {
      id,
      kind: kindFromWire(item.kind),
      created,
      cursor: item.cursor || `${created}:${id}`,
      submitter: item.submitter || null,
      payloadJson: item.payloadJson ?? '',
      status: item.status === Response_ListSubmissions_Status.HANDLED ? 'handled' : 'pending',
      handledBy: item.handledBy || null,
      handledAt: item.handledAt ? Number(item.handledAt) : null,
    };
  });
  return {
    kind: 'ok',
    items,
    more: resp.more ?? 0,
    total: resp.total ?? resp.items.length,
    nextCursor: resp.nextCursor || (items.length > 0 ? items[items.length - 1].cursor : null),
  };
}

export function toListSubmissionsFailure(responseCode: number): ListSubmissionsResult {
  return responseCode === Response_ResponseCode.RespFunctionNotAllowed
    ? { kind: 'unavailable' }
    : { kind: 'failed', responseCode };
}

/** Sends Command_ListSubmissions over the active session. Always resolves; never rejects. */
export function listSubmissions(args: ListSubmissionsArgs = {}): Promise<ListSubmissionsResult> {
  return new Promise((resolve) => {
    WebClient.instance.protobuf.sendSessionCommand(Command_ListSubmissions_ext, buildListSubmissions(args), {
      responseExt: Response_ListSubmissions_ext,
      onSuccess: (resp) => resolve(toListSubmissionsResult(resp)),
      onError: (responseCode) => resolve(toListSubmissionsFailure(responseCode)),
    });
  });
}

/**
 * Fetches public read-only submissions over a transient unauthenticated WebSocket without
 * modifying WebClient.instance or Redux connection state. Always resolves; never rejects.
 */
export function listSubmissionsPublic(
  target: ConnectTarget,
  args: ListSubmissionsArgs = {},
  timeoutMs = DEFAULT_COMMAND_TIMEOUT_MS,
): Promise<ListSubmissionsResult> {
  return new Promise((resolve) => {
    const cmdId = 1n;
    let settled = false;
    let socket: WebSocket;
    try {
      socket = new WebSocket(buildWebSocketUrl(target.host, target.port));
    } catch {
      resolve({ kind: 'failed', responseCode: Response_ResponseCode.RespInternalError });
      return;
    }
    socket.binaryType = 'arraybuffer';

    const finish = (result: ListSubmissionsResult): void => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      socket.onopen = socket.onmessage = socket.onerror = socket.onclose = null;
      terminateSocket(socket);
      resolve(result);
    };

    const failInternal = (): void => {
      finish({ kind: 'failed', responseCode: Response_ResponseCode.RespInternalError });
    };

    const timer = setTimeout(failInternal, timeoutMs);

    socket.onopen = () => {
      try {
        const sessionCmd = create(SessionCommandSchema);
        setExtension(sessionCmd, Command_ListSubmissions_ext, buildListSubmissions(args));
        const container = create(CommandContainerSchema, {
          cmdId,
          sessionCommand: [sessionCmd],
        });
        socket.send(toBinary(CommandContainerSchema, container));
      } catch {
        failInternal();
      }
    };

    socket.onmessage = (event: MessageEvent) => {
      try {
        const bytes = event.data instanceof ArrayBuffer
          ? new Uint8Array(event.data)
          : new Uint8Array(event.data as ArrayBufferLike);
        const msg = fromBinary(ServerMessageSchema, bytes);
        if (msg.messageType !== ServerMessage_MessageType.RESPONSE || msg.response?.cmdId !== cmdId) {
          return;
        }
        const resp = msg.response;
        if (resp.responseCode === Response_ResponseCode.RespOk && hasExtension(resp, Response_ListSubmissions_ext)) {
          finish(toListSubmissionsResult(getExtension(resp, Response_ListSubmissions_ext)));
        } else {
          finish(toListSubmissionsFailure(resp.responseCode ?? Response_ResponseCode.RespInternalError));
        }
      } catch {
        failInternal();
      }
    };

    socket.onerror = failInternal;
    socket.onclose = failInternal;
  });
}
