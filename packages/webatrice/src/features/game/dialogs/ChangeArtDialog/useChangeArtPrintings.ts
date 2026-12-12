import { useEffect, useState } from 'react';

import { loadCardPrintings, type PrintingSummary } from '@app/services';

export interface ChangeArtPrintings {
  printings: PrintingSummary[];
  loading: boolean;
  failed: boolean;
}

/** The printings a card can be shown with: art packs first, then Scryfall's. */
export function useChangeArtPrintings(cardName: string | undefined): ChangeArtPrintings {
  const [state, setState] = useState<ChangeArtPrintings>({ printings: [], loading: false, failed: false });

  useEffect(() => {
    if (!cardName) {
      return;
    }
    setState({ printings: [], loading: true, failed: false });
    const controller = new AbortController();
    loadCardPrintings(cardName, controller.signal)
      .then(({ printings }) => {
        if (!controller.signal.aborted) {
          setState({ printings: printings.filter((p) => p.scryfallId), loading: false, failed: false });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setState({ printings: [], loading: false, failed: true });
        }
      });
    return () => controller.abort();
  }, [cardName]);

  return state;
}
