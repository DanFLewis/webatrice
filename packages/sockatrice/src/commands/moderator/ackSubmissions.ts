import { create } from '@bufbuild/protobuf';
import { WebClient } from '../../WebClient';
import {
  Command_AckSubmissions_ext,
  Command_AckSubmissionsSchema,
  Response_AckSubmissions_ext,
  Response_ResponseCode,
  type Response_AckSubmissions,
} from '../../generated';

export type AckSubmissionsResult =
  | { kind: 'ok'; acked: number; ignored: number }
  /** RespFunctionNotAllowed: no submission store, or the caller is not a moderator. */
  | { kind: 'unavailable' }
  | { kind: 'failed'; responseCode: number };

export function buildAckSubmissions(ids: readonly string[]) {
  return create(Command_AckSubmissionsSchema, { ids: [...ids] });
}

export function toAckSubmissionsResult(resp: Response_AckSubmissions): AckSubmissionsResult {
  return { kind: 'ok', acked: resp.acked ?? 0, ignored: resp.ignored ?? 0 };
}

export function toAckSubmissionsFailure(responseCode: number): AckSubmissionsResult {
  return responseCode === Response_ResponseCode.RespFunctionNotAllowed
    ? { kind: 'unavailable' }
    : { kind: 'failed', responseCode };
}

/** Sends Command_AckSubmissions (moderators and admins only). Always resolves; never rejects. */
export function ackSubmissions(ids: readonly string[]): Promise<AckSubmissionsResult> {
  return new Promise((resolve) => {
    WebClient.instance.protobuf.sendModeratorCommand(Command_AckSubmissions_ext, buildAckSubmissions(ids), {
      responseExt: Response_AckSubmissions_ext,
      onSuccess: (resp) => resolve(toAckSubmissionsResult(resp)),
      onError: (responseCode) => resolve(toAckSubmissionsFailure(responseCode)),
    });
  });
}
