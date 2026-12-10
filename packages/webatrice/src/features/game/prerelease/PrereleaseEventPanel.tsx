import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { generatePath, useNavigate } from 'react-router-dom';
import { create } from '@bufbuild/protobuf';
import { ArrowRight, Eye, Loader2, PackageOpen, Play } from 'lucide-react';

import { Button } from '@app/components';
import { useWebClient } from '@cockatrice/datatrice/react';
import { ServerInfo_GameSchema } from '@cockatrice/sockatrice/generated';
import { useJoinGame, useNavigateOnGameJoined } from '@app/hooks';
import { RouteEnum } from '@app/types';

import { useCurrentGame } from '../hooks/useCurrentGame';

/** Decks page parameters that open the event's kit (kept in step with features/decks/Decks.tsx). */
const PRERELEASE_EVENT_PARAM = 'prereleaseEvent';
const RETURN_GAME_PARAM = 'game';

const HEADING_CLASS = 'text-xs font-semibold uppercase tracking-widest text-text-muted text-center';
const CELL = 'px-2 py-1.5';

const percent = (value: number) => `${Math.round(value * 1000) / 10}%`;

/**
 * The lobby of a prerelease event (webatrice#268). The event lobby never starts: players open their kit and build a
 * deck from here, the host starts each round, and every player is sent on to their own match table.
 */
export function PrereleaseEventPanel({ gameId }: { gameId: number }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const webClient = useWebClient();
  const { game, localPlayer, isHost } = useCurrentGame(gameId);
  const join = useJoinGame();
  useNavigateOnGameJoined();
  const [starting, setStarting] = useState(false);
  const [startFailed, setStartFailed] = useState(false);
  const joinedRound = useRef(0);

  const roomId = game?.info.roomId ?? -1;
  // The server names an event by its lobby's game id (match games carry it as prereleaseEventId).
  const eventId = gameId;
  const pairings = game?.prereleasePairings;
  const standings = game?.prereleaseStandings;
  const myName = localPlayer?.properties.userInfo?.name ?? '';
  const myTable = pairings?.tables.find((table) => myName !== '' && (table.playerA === myName || table.playerB === myName));
  const finished = standings?.finished ?? false;

  const goToTable = (tableGameId: number, asSpectator: boolean) => {
    join.beginJoin(roomId, create(ServerInfo_GameSchema, { gameId: tableGameId, roomId, maxPlayers: 2 }), asSpectator, false);
  };

  // A new round sends every paired player to their table once; a bye has no game to go to.
  useEffect(() => {
    if (!pairings || !myTable || myTable.gameId <= 0 || joinedRound.current >= pairings.round) {
      return;
    }
    joinedRound.current = pairings.round;
    goToTable(myTable.gameId, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per round, when the pairings arrive
  }, [pairings?.round, myTable?.gameId]);

  if (!game) {
    return null;
  }

  const startNextRound = () => {
    setStarting(true);
    setStartFailed(false);
    void webClient.request.rooms.prereleaseNextRound(roomId, eventId).then((result) => {
      setStarting(false);
      setStartFailed(!result.ok);
    });
  };

  const openKit = () => {
    const params = new URLSearchParams({ [PRERELEASE_EVENT_PARAM]: String(eventId), [RETURN_GAME_PARAM]: String(gameId) });
    navigate(`${generatePath(RouteEnum.DECKS)}?${params.toString()}`);
  };

  const round = pairings?.round ?? 0;
  const maxRounds = pairings?.maxRounds ?? 0;

  return (
    <section className="border-t border-border-strong pt-6 space-y-6" aria-label={t('PrereleaseEventPanel.heading')}>
      <div className="space-y-2 text-center">
        <div className={HEADING_CLASS}>{t('PrereleaseEventPanel.heading')}</div>
        <p className="text-sm text-text-secondary" role="status">
          {finished
            ? t('PrereleaseEventPanel.finished')
            : round === 0
              ? t('PrereleaseEventPanel.notStarted')
              : t('PrereleaseEventPanel.round', { round, max: maxRounds })}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {!finished && (
            <Button size="sm" icon={<PackageOpen size={13} aria-hidden />} onClick={openKit}>
              {t('PrereleaseEventPanel.openKit')}
            </Button>
          )}
          {isHost && !finished && (
            <Button
              size="sm"
              icon={starting ? <Loader2 size={13} className="board-motion animate-spin" aria-hidden /> : <Play size={13} aria-hidden />}
              onClick={startNextRound}
              disabled={starting}
            >
              {t('PrereleaseEventPanel.startRound', { round: round + 1 })}
            </Button>
          )}
        </div>
        {startFailed && (
          <p role="alert" className="text-xs text-danger">{t('PrereleaseEventPanel.startFailed')}</p>
        )}
        {myTable && myTable.gameId > 0 && (
          <Button size="sm" icon={<ArrowRight size={13} aria-hidden />} onClick={() => goToTable(myTable.gameId, false)}>
            {t('PrereleaseEventPanel.goToTable', { table: myTable.table })}
          </Button>
        )}
        {myTable && myTable.gameId <= 0 && (
          <p className="text-xs text-text-muted">{t('PrereleaseEventPanel.bye')}</p>
        )}
      </div>

      {pairings && pairings.tables.length > 0 && (
        <div className="space-y-2">
          <div className={HEADING_CLASS}>{t('PrereleaseEventPanel.pairings', { round })}</div>
          <table className="w-full text-sm text-text-secondary">
            <thead className="text-xs text-text-muted">
              <tr>
                <th className={`${CELL} text-left`}>{t('PrereleaseEventPanel.table')}</th>
                <th className={`${CELL} text-left`}>{t('PrereleaseEventPanel.players')}</th>
                <th className={CELL}><span className="sr-only">{t('PrereleaseEventPanel.watch')}</span></th>
              </tr>
            </thead>
            <tbody>
              {pairings.tables.map((table) => (
                <tr key={table.table} className={table === myTable ? 'text-text-primary font-semibold' : undefined}>
                  <td className={CELL}>{table.table}</td>
                  <td className={CELL}>
                    {table.playerB
                      ? t('PrereleaseEventPanel.versus', { a: table.playerA, b: table.playerB })
                      : t('PrereleaseEventPanel.byeFor', { name: table.playerA })}
                  </td>
                  <td className={`${CELL} text-right`}>
                    {table.gameId > 0 && table !== myTable && (
                      <Button
                        size="sm"
                        icon={<Eye size={12} aria-hidden />}
                        onClick={() => goToTable(table.gameId, true)}
                        aria-label={t('PrereleaseEventPanel.watchTable', { table: table.table })}
                      >
                        {t('PrereleaseEventPanel.watch')}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {standings && standings.standings.length > 0 && (
        <div className="space-y-2">
          <div className={HEADING_CLASS}>{t('PrereleaseEventPanel.standings')}</div>
          <table className="w-full text-sm text-text-secondary">
            <thead className="text-xs text-text-muted">
              <tr>
                <th className={`${CELL} text-left`}>#</th>
                <th className={`${CELL} text-left`}>{t('PrereleaseEventPanel.player')}</th>
                <th className={`${CELL} text-right`}>{t('PrereleaseEventPanel.points')}</th>
                <th className={`${CELL} text-right`}>{t('PrereleaseEventPanel.played')}</th>
                <th className={`${CELL} text-right`} title={t('PrereleaseEventPanel.omwTitle')}>{t('PrereleaseEventPanel.omw')}</th>
                <th className={`${CELL} text-right`} title={t('PrereleaseEventPanel.gwTitle')}>{t('PrereleaseEventPanel.gw')}</th>
                <th className={`${CELL} text-right`} title={t('PrereleaseEventPanel.ogwTitle')}>{t('PrereleaseEventPanel.ogw')}</th>
              </tr>
            </thead>
            <tbody>
              {standings.standings.map((row) => (
                <tr key={row.name} className={row.name === myName ? 'text-text-primary font-semibold' : undefined}>
                  <td className={CELL}>{row.rank}</td>
                  <td className={CELL}>
                    {row.name}
                    {row.dropped && <span className="ml-1 text-xs text-text-muted">{t('PrereleaseEventPanel.dropped')}</span>}
                  </td>
                  <td className={`${CELL} text-right`}>{row.matchPoints}</td>
                  <td className={`${CELL} text-right`}>{row.matchesPlayed}</td>
                  <td className={`${CELL} text-right`}>{percent(row.opponentMatchWinPercent)}</td>
                  <td className={`${CELL} text-right`}>{percent(row.gameWinPercent)}</td>
                  <td className={`${CELL} text-right`}>{percent(row.opponentGameWinPercent)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
