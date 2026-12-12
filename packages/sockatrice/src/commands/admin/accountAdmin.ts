import { create } from '@bufbuild/protobuf';
import {
  Command_DownloadAccountDeck_ext,
  Command_DownloadAccountDeckSchema,
  Command_GetAccountDetail_ext,
  Command_GetAccountDetailSchema,
  Command_GetAdminLog_ext,
  Command_GetAdminLogSchema,
  Command_ResendAccountActivation_ext,
  Command_ResendAccountActivationSchema,
  Command_SetAccountDisabled_ext,
  Command_SetAccountDisabledSchema,
  Command_SetAccountEmail_ext,
  Command_SetAccountEmailSchema,
  Response_AccountDetail_ext,
  Response_AdminLog_ext,
  Response_DeckDownload_ext,
  type Response_AccountDetail,
  type Response_AdminLog,
} from '../../generated';
import type { CommandFailure } from '../../types/CommandFailure';
import { WebClient } from '../../WebClient';

type OnFailure = (responseCode: number, failure?: CommandFailure) => void;

/** Admin only: one account's details, sessions, bans, warnings, replay count and decks. */
export function getAccountDetail(
  userName: string,
  onDetail: (detail: Response_AccountDetail) => void,
  onFailure?: OnFailure,
  sessionLimit = 20,
): void {
  WebClient.instance.protobuf.sendAdminCommand(
    Command_GetAccountDetail_ext,
    create(Command_GetAccountDetailSchema, { userName: userName.trim(), sessionLimit }),
    {
      responseExt: Response_AccountDetail_ext,
      onSuccess: (response) => onDetail(response),
      onError: (responseCode, _raw, failure) => onFailure?.(responseCode, failure),
    },
  );
}

/** Admin only: one of an account's decks, as deck-file text. Nothing on the account changes. */
export function downloadAccountDeck(
  userName: string,
  deckId: number,
  onDeck: (deckText: string) => void,
  onFailure?: OnFailure,
): void {
  WebClient.instance.protobuf.sendAdminCommand(
    Command_DownloadAccountDeck_ext,
    create(Command_DownloadAccountDeckSchema, { userName: userName.trim(), deckId }),
    {
      responseExt: Response_DeckDownload_ext,
      onSuccess: (response) => onDeck(response.deck),
      onError: (responseCode, _raw, failure) => onFailure?.(responseCode, failure),
    },
  );
}

/** Admin only: queue the activation e-mail again for an account that isn't activated. */
export function resendAccountActivation(userName: string, onDone?: () => void, onFailure?: OnFailure): void {
  WebClient.instance.protobuf.sendAdminCommand(
    Command_ResendAccountActivation_ext,
    create(Command_ResendAccountActivationSchema, { userName: userName.trim() }),
    {
      onSuccess: () => onDone?.(),
      onError: (responseCode, _raw, failure) => onFailure?.(responseCode, failure),
    },
  );
}

/** Admin only: change an account's e-mail. */
export function setAccountEmail(userName: string, email: string, onDone?: () => void, onFailure?: OnFailure): void {
  WebClient.instance.protobuf.sendAdminCommand(
    Command_SetAccountEmail_ext,
    create(Command_SetAccountEmailSchema, { userName: userName.trim(), email: email.trim() }),
    {
      onSuccess: () => onDone?.(),
      onError: (responseCode, _raw, failure) => onFailure?.(responseCode, failure),
    },
  );
}

/** Admin only: disable or re-enable an account; the reason goes in the admin log. */
export function setAccountDisabled(
  userName: string,
  disabled: boolean,
  reason: string,
  onDone?: () => void,
  onFailure?: OnFailure,
): void {
  WebClient.instance.protobuf.sendAdminCommand(
    Command_SetAccountDisabled_ext,
    create(Command_SetAccountDisabledSchema, { userName: userName.trim(), disabled, reason: reason.trim() }),
    {
      onSuccess: () => onDone?.(),
      onError: (responseCode, _raw, failure) => onFailure?.(responseCode, failure),
    },
  );
}

/** Admin only: a page of the admin log, newest first, optionally for one account. */
export function getAdminLog(
  query: { targetName?: string; offset?: number; limit?: number },
  onLog: (log: Response_AdminLog) => void,
  onFailure?: OnFailure,
): void {
  const targetName = query.targetName?.trim();
  WebClient.instance.protobuf.sendAdminCommand(
    Command_GetAdminLog_ext,
    create(Command_GetAdminLogSchema, {
      ...(targetName ? { targetName } : {}),
      offset: Math.max(0, Math.floor(query.offset ?? 0)),
      limit: Math.min(200, Math.max(1, Math.floor(query.limit ?? 50))),
    }),
    {
      responseExt: Response_AdminLog_ext,
      onSuccess: (response) => onLog(response),
      onError: (responseCode, _raw, failure) => onFailure?.(responseCode, failure),
    },
  );
}
