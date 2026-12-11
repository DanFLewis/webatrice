import { useTranslation } from 'react-i18next';

import { games, ScryfallImageSize } from '@cockatrice/datatrice';
import { Button, CardImage } from '@app/components';
import { DialogShell } from '@app/dialogs';
import { useArtPacks } from '@app/hooks';
import { cardImageUrlByIdOrExactName, cleanScryfallName } from '@app/services';
import { useAppDispatch, useAppSelector } from '@app/store';

import { useCardPreviewActions } from '../../components/ui/CardPreviewContext';
import { useGameId } from '../../components/ui/GameIdContext';
import { zoneLabel } from '../shared/zoneLabels';

/**
 * DIG-REVEAL (cockatrice-commander#636): shows the cards a reveal-until effect (Discover, Cascade, Dig Until)
 * turned up, top first, with the card it found marked. The reveal is public, so every client shows it; closing it
 * only hides it here.
 */
export default function DigRevealDialog() {
  const { t } = useTranslation();
  const gameId = useGameId();
  const dispatch = useAppDispatch();
  const artPacks = useArtPacks();
  const { setHoveredCard } = useCardPreviewActions();
  const reveal = useAppSelector((state) => (gameId == null ? undefined : games.Selectors.getDigReveal(state, gameId)));
  const playerName = useAppSelector((state) =>
    reveal && gameId != null
      ? games.Selectors.getPlayer(state, gameId, reveal.playerId)?.properties.userInfo?.name
      : undefined,
  );
  if (!reveal || gameId == null) {
    return null;
  }

  const close = () => {
    setHoveredCard(null);
    dispatch(games.Actions.digRevealDismissed({ gameId }));
  };
  const found = reveal.cards.find((card) => card.id === reveal.foundId);
  const player = playerName ?? t('DigRevealDialog.somePlayer');

  return (
    <DialogShell
      isOpen
      handleClose={close}
      title={t('DigRevealDialog.title', { player, number: reveal.cards.length })}
      footer={<Button variant="primary" onClick={close} data-autofocus>{t('Common.action.close')}</Button>}
    >
      <p className="mb-3 text-[13px] text-text-secondary" data-testid="dig-reveal-outcome">
        {found
          ? t('DigRevealDialog.found', { name: found.name, zone: zoneLabel(t, reveal.foundZone, 'inline') })
          : t('DigRevealDialog.noneFound')}
      </p>
      <ol className="grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-2" aria-label={t('DigRevealDialog.listLabel')}>
        {reveal.cards.map((card) => {
          const isFound = card.id === reveal.foundId;
          const src = cardImageUrlByIdOrExactName(
            { scryfallId: card.providerId, name: cleanScryfallName(card.name) || card.name },
            ScryfallImageSize.Normal,
            artPacks,
          );
          return (
            <li
              key={card.id}
              className="flex flex-col items-center gap-1"
              data-testid="dig-reveal-card"
              data-found={isFound || undefined}
              onMouseEnter={() => setHoveredCard({ name: card.name, scryfallId: card.providerId })}
              onMouseLeave={() => setHoveredCard(null)}
            >
              <CardImage
                src={src}
                name={card.name}
                className={`aspect-[5/7] w-full rounded-md object-cover ${
                  isFound ? 'ring-2 ring-accent' : 'opacity-75'
                }`}
              />
              <span
                className={`w-full truncate text-center text-[11px] ${isFound ? 'font-semibold text-text-primary' : 'text-text-muted'}`}
              >
                {isFound ? t('DigRevealDialog.foundBadge', { name: card.name }) : card.name}
              </span>
            </li>
          );
        })}
      </ol>
    </DialogShell>
  );
}
