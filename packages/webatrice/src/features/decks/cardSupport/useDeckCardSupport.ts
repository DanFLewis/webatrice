import { createContext, useContext, useEffect, useMemo, useState } from 'react';

import { server } from '@cockatrice/datatrice';
import { useWebClient } from '@cockatrice/datatrice/react';
import type { DeckCardSupport } from '@cockatrice/sockatrice';
import { useAppSelector } from '@app/store';

/** Verdicts already fetched this session, by card name: the scripts don't change while connected. */
const cache = new Map<string, DeckCardSupport>();

/** Forgets the cached verdicts (tests, or a reconnect to another server). */
export function clearDeckCardSupportCache() {
  cache.clear();
}

const DEBOUNCE_MS = 400;

/**
 * How far the server automates each card of the deck (cockatrice-commander#656), keyed by name, or null while
 * offline, before the first answer, or when the server can't answer. Only names not asked before are sent.
 */
export function useDeckCardSupport(names: readonly string[], enabled = true): ReadonlyMap<string, DeckCardSupport> | null {
  const webClient = useWebClient();
  const isConnected = useAppSelector(server.Selectors.getIsConnected);
  const key = useMemo(() => [...new Set(names)].sort().join('\u0000'), [names]);
  const [version, setVersion] = useState(0);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    if (!enabled || !isConnected || !key) {
      return;
    }
    const missing = key.split('\u0000').filter((name) => !cache.has(name));
    if (missing.length === 0) {
      return;
    }
    let live = true;
    const timer = setTimeout(() => {
      void webClient.request.session.queryCardSupportBatch(missing).then((result) => {
        if (!live) {
          return;
        }
        if (!result) {
          setUnavailable(true);
          return;
        }
        result.forEach((support, name) => cache.set(name, support));
        setVersion((v) => v + 1);
      });
    }, DEBOUNCE_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [enabled, isConnected, key, webClient]);

  return useMemo(() => {
    if (!enabled || !isConnected || unavailable || !key) {
      return null;
    }
    const known = new Map<string, DeckCardSupport>();
    for (const name of key.split('\u0000')) {
      const support = cache.get(name);
      if (support) {
        known.set(name, support);
      }
    }
    return known.size > 0 ? known : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `version` re-reads the cache after an answer
  }, [enabled, isConnected, unavailable, key, version]);
}

export const DeckCardSupportContext = createContext<ReadonlyMap<string, DeckCardSupport> | null>(null);

/** The verdict for one card of the deck being edited, if the server gave one. */
export function useCardSupportOf(name: string): DeckCardSupport | undefined {
  return useContext(DeckCardSupportContext)?.get(name);
}
