import { create } from '@bufbuild/protobuf';
import {
  Command_ListAccounts_ext,
  Command_ListAccounts_SortKey,
  Command_ListAccountsSchema,
  Response_ListAccounts_ext,
  type ServerInfo_Account,
  type ServerInfo_Account_Status,
} from '../../generated';
import type { CommandFailure } from '../../types/CommandFailure';
import { WebClient } from '../../WebClient';

/** The server's page size cap (servatrice account_listing kMaxLimit). */
export const LIST_ACCOUNTS_MAX_LIMIT = 200;

export interface ListAccountsQuery {
  /** Substring of the name or e-mail; empty or absent matches all. */
  search?: string;
  /** Only accounts in this state; absent matches all. */
  status?: ServerInfo_Account_Status;
  offset?: number;
  limit?: number;
  sort?: Command_ListAccounts_SortKey;
  descending?: boolean;
}

/** Admin only: a page of registered accounts and how many match in all. */
export function listAccounts(
  query: ListAccountsQuery,
  onPage: (accounts: ServerInfo_Account[], total: number) => void,
  onFailure?: (responseCode: number, failure?: CommandFailure) => void,
): void {
  const search = query.search?.trim();
  WebClient.instance.protobuf.sendAdminCommand(
    Command_ListAccounts_ext,
    create(Command_ListAccountsSchema, {
      ...(search ? { search } : {}),
      ...(query.status !== undefined ? { status: query.status } : {}),
      offset: Math.max(0, Math.floor(query.offset ?? 0)),
      limit: Math.min(LIST_ACCOUNTS_MAX_LIMIT, Math.max(1, Math.floor(query.limit ?? 50))),
      sort: query.sort ?? Command_ListAccounts_SortKey.REGISTRATION_DATE,
      descending: query.descending ?? true,
    }),
    {
      responseExt: Response_ListAccounts_ext,
      onSuccess: (response) => onPage(response.accounts, response.total),
      onError: (responseCode, _raw, failure) => onFailure?.(responseCode, failure),
    },
  );
}
