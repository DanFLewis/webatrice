import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { matchPath, useLocation } from 'react-router-dom';

import { server } from '@cockatrice/datatrice';
import { useAppSelector } from '@app/store';
import { RouteEnum } from '@app/types';

import { bugReportTarget } from '../SubmitBugReportDialog/bugReport';
import SubmitBugReportDialog from '../SubmitBugReportDialog/SubmitBugReportDialog';
import ReportIssueDialog from './ReportIssueDialog';
import type { IssueKind } from './issueReport';

export interface OpenReportIssueParams {
  gameId?: number | null;
  defaultKind?: IssueKind;
  cardName?: string;
}

export interface ReportIssueActions {
  openReportIssue: (params?: OpenReportIssueParams) => void;
  /** The single "Report a bug" entry: the server form when it can take reports, else the GitHub flow. */
  openBugReport: (params?: { gameId?: number | null }) => void;
}

const NOOP_ACTIONS: ReportIssueActions = {
  openReportIssue: () => undefined,
  openBugReport: () => undefined,
};

const ReportIssueContext = createContext<ReportIssueActions>(NOOP_ACTIONS);

export function useReportIssue(): ReportIssueActions {
  return useContext(ReportIssueContext);
}

export function ReportIssueProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const [request, setRequest] = useState<OpenReportIssueParams | null>(null);
  const [serverReport, setServerReport] = useState<{ gameId: number | null } | null>(null);
  const [refusedBy, setRefusedBy] = useState<string | null>(null);
  const userLevel = useAppSelector(server.Selectors.getUser)?.userLevel;
  const accountKey = `${useAppSelector(server.Selectors.getName) ?? ''}|${useAppSelector(server.Selectors.getUser)?.name ?? ''}`;

  const openReportIssue = useCallback((params: OpenReportIssueParams = {}) => {
    setRequest(params);
  }, []);

  const close = useCallback(() => setRequest(null), []);
  const closeServerReport = useCallback(() => setServerReport(null), []);

  const openBugReport = useCallback((params: { gameId?: number | null } = {}) => {
    if (bugReportTarget(userLevel, refusedBy === accountKey) === 'server') {
      setServerReport({ gameId: params.gameId ?? null });
    } else {
      setRequest({ gameId: params.gameId });
    }
  }, [userLevel, refusedBy, accountKey]);

  const handleUnsupported = useCallback((gameId: number | null) => {
    setRefusedBy(accountKey);
    setServerReport(null);
    setRequest({ gameId });
  }, [accountKey]);

  const routeGameId = useMemo(() => {
    const match = matchPath({ path: RouteEnum.GAME, end: true }, pathname);
    const raw = match?.params.gameId;
    if (!raw) {
      return null;
    }
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  }, [pathname]);

  const value = useMemo<ReportIssueActions>(() => ({ openReportIssue, openBugReport }), [openReportIssue, openBugReport]);

  return (
    <ReportIssueContext.Provider value={value}>
      {children}
      <SubmitBugReportDialog
        isOpen={serverReport !== null}
        onClose={closeServerReport}
        gameId={serverReport?.gameId ?? routeGameId}
        onUnsupported={handleUnsupported}
      />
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
