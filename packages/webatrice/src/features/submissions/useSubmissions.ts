import { useCallback, useEffect, useRef, useState } from 'react';

import type { SubmissionItem, SubmissionKind, SubmissionStatusFilter } from '@cockatrice/sockatrice';
import { useWebClient } from '@cockatrice/datatrice/react';
import { useUserCapabilities } from '@app/hooks';

export const SUBMISSIONS_PAGE_SIZE = 25;

export type SubmissionsLoadState = 'loading' | 'ready' | 'unavailable' | 'failed';
export type AckState = 'idle' | 'busy' | 'failed' | 'unavailable';

export interface Submissions {
  items: SubmissionItem[];
  total: number;
  more: number;
  /** Zero-based page index. */
  page: number;
  pageCount: number;
  loadState: SubmissionsLoadState;
  kind: SubmissionKind;
  status: SubmissionStatusFilter;
  canAck: boolean;
  ackState: AckState;
  setKind: (kind: SubmissionKind) => void;
  setStatus: (status: SubmissionStatusFilter) => void;
  goToPage: (page: number) => void;
  refresh: () => void;
  ack: (ids: string[]) => Promise<void>;
}

/** One list page: the server pages (limit/offset); `kinds` are the kinds this page may show. */
export function useSubmissions(kinds: readonly SubmissionKind[]): Submissions {
  const webClient = useWebClient();
  const { isModerator, isAdmin } = useUserCapabilities();
  const [kind, setKindState] = useState<SubmissionKind>(kinds[0]);
  const [status, setStatusState] = useState<SubmissionStatusFilter>('pending');
  const [page, setPage] = useState(0);
  const [reload, setReload] = useState(0);
  const [items, setItems] = useState<SubmissionItem[]>([]);
  const [total, setTotal] = useState(0);
  const [more, setMore] = useState(0);
  const [loadState, setLoadState] = useState<SubmissionsLoadState>('loading');
  const [ackState, setAckState] = useState<AckState>('idle');
  const latest = useRef(0);

  useEffect(() => {
    const request = ++latest.current;
    setLoadState('loading');
    void webClient.request.session
      .listSubmissions({ kind, status, limit: SUBMISSIONS_PAGE_SIZE, offset: page * SUBMISSIONS_PAGE_SIZE })
      .then((result) => {
        if (request !== latest.current) {
          return;
        }
        if (result.kind === 'ok') {
          setItems(result.items);
          setTotal(result.total);
          setMore(result.more);
          setLoadState('ready');
        } else {
          setItems([]);
          setTotal(0);
          setMore(0);
          setLoadState(result.kind === 'unavailable' ? 'unavailable' : 'failed');
        }
      });
  }, [webClient, kind, status, page, reload]);

  const setKind = useCallback((next: SubmissionKind) => {
    setKindState(next);
    setPage(0);
  }, []);
  const setStatus = useCallback((next: SubmissionStatusFilter) => {
    setStatusState(next);
    setPage(0);
  }, []);
  const refresh = useCallback(() => setReload((n) => n + 1), []);

  const canAck = isModerator || isAdmin;
  const ack = useCallback(async (ids: string[]) => {
    if (!canAck || ids.length === 0) {
      return;
    }
    setAckState('busy');
    const result = await webClient.request.moderator.ackSubmissions(ids);
    if (result.kind === 'ok') {
      setAckState('idle');
      refresh();
    } else {
      setAckState(result.kind === 'unavailable' ? 'unavailable' : 'failed');
    }
  }, [webClient, canAck, refresh]);

  return {
    items,
    total,
    more,
    page,
    pageCount: Math.max(1, Math.ceil(total / SUBMISSIONS_PAGE_SIZE)),
    loadState,
    kind,
    status,
    canAck,
    ackState,
    setKind,
    setStatus,
    goToPage: (next) => setPage(Math.max(0, next)),
    refresh,
    ack,
  };
}
