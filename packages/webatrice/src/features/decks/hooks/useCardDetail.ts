import { useEffect, useRef, useState } from 'react';

import { detailTargetKey, fetchScryfallDetail, isFlippableDetail, type DetailTarget, type ScryfallDetail } from '@app/services';

import type { BrowsedCard } from '../cardDetail';
import type { DeckCard } from '../types';

export interface CardDetailState {
  detail: ScryfallDetail | null;
  detailLoading: boolean;
  browsed: BrowsedCard | null;
  pending: DetailTarget | null;
  flipped: boolean;
  canFlip: boolean;
  flip: () => void;
  browse: (next: BrowsedCard) => void;
  back: () => void;
}

export function useCardDetail(snapshot: DeckCard | null): CardDetailState {
  const [detail, setDetail] = useState<ScryfallDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [browsed, setBrowsed] = useState<BrowsedCard | null>(null);
  const [pending, setPending] = useState<DetailTarget | null>(null);
  const [flipped, setFlipped] = useState(false);
  const pendingRef = useRef<DetailTarget | null>(null);
  pendingRef.current = pending;

  const snapshotKey = snapshot ? `${snapshot.name}::${snapshot.category}` : null;
  useEffect(() => {
    setBrowsed(null);
    setFlipped(false);
  }, [snapshotKey]);

  const target: DetailTarget | null = browsed ?? (snapshot
    ? { name: snapshot.name, scryfallId: snapshot.scryfallId }
    : null);
  const targetKey = target ? detailTargetKey(target) : null;

  useEffect(() => {
    setFlipped(false);
    if (!target) {
      setDetail(null);
      return;
    }
    setDetail(null);
    setDetailLoading(true);
    const controller = new AbortController();
    fetchScryfallDetail(target.scryfallId, target.name, controller.signal)
      .then((data) => {
        setDetail(data);
        setDetailLoading(false);
      })
      .catch((e) => {
        if ((e as { name?: string })?.name === 'AbortError') {
          return;
        }
        setDetailLoading(false);
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refetch only when the card identity (`targetKey`) changes
  }, [targetKey]);

  const canFlip = isFlippableDetail(detail);
  const flip = () => setFlipped((was) => !was);

  const browse = (next: BrowsedCard) => {
    if (
      next.kind === 'face'
      && canFlip
      && detail?.card_faces?.some((f) => f.name?.toLowerCase() === next.name.toLowerCase())
    ) {
      setFlipped((was) => !was);
      return;
    }
    setPending({ name: next.name, scryfallId: next.scryfallId });
    void (async () => {
      const fetched = await fetchScryfallDetail(next.scryfallId, next.name);
      const stillCurrent = pendingRef.current?.name === next.name
        && pendingRef.current?.scryfallId === next.scryfallId;
      if (!stillCurrent) {
        return;
      }
      setDetail(fetched);
      setBrowsed(next);
      setFlipped(false);
      setPending(null);
    })();
  };

  return {
    detail,
    detailLoading,
    browsed,
    pending,
    flipped,
    canFlip,
    flip,
    browse,
    back: () => {
      setBrowsed(null);
      setFlipped(false);
    },
  };
}
