import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { matchPath, useLocation } from 'react-router-dom';

import { RouteEnum } from '@app/types';

import ReportIssueDialog from './ReportIssueDialog';
import type { IssueKind } from './issueReport';

export interface OpenReportIssueParams {
  gameId?: number | null;
  defaultKind?: IssueKind;
  cardName?: string;
}

export interface ReportIssueActions {
  openReportIssue: (params?: OpenReportIssueParams) => void;
}

const NOOP_ACTIONS: ReportIssueActions = {
  openReportIssue: () => undefined,
};

const ReportIssueContext = createContext<ReportIssueActions>(NOOP_ACTIONS);

export function useReportIssue(): ReportIssueActions {
  return useContext(ReportIssueContext);
}

export function ReportIssueProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const [request, setRequest] = useState<OpenReportIssueParams | null>(null);

  const openReportIssue = useCallback((params: OpenReportIssueParams = {}) => {
    setRequest(params);
  }, []);

  const close = useCallback(() => setRequest(null), []);

  const routeGameId = useMemo(() => {
    const match = matchPath({ path: RouteEnum.GAME, end: true }, pathname);
    const raw = match?.params.gameId;
    if (!raw) {
      return null;
    }
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  }, [pathname]);

  const value = useMemo<ReportIssueActions>(() => ({ openReportIssue }), [openReportIssue]);

  return (
    <ReportIssueContext.Provider value={value}>
      {children}
      <ReportIssueDialog
        isOpen={request !== null}
        onClose={close}
        gameId={request?.gameId ?? routeGameId}
        defaultKind={request?.defaultKind}
        cardName={request?.cardName}
      />
    </ReportIssueContext.Provider>
  );
}
