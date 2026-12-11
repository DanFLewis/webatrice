import { FoilSurface } from '@app/components';

import type { OpenedCard } from '../../prerelease/collation';

type ImageCard = Pick<OpenedCard, 'name' | 'imageUri' | 'foil' | 'foilFinish'>;

/** A card face for the pack reveal and the build screen: the Scryfall image, or the name on a blank card. */
export function SealedCardImage({ card, className = '' }: { card: ImageCard; className?: string }) {
  return (
    <FoilSurface finish={card.foil ? (card.foilFinish ?? 'traditional') : undefined} className={className}>
      {card.imageUri ? (
        <img
          src={card.imageUri}
          alt={card.name}
          loading="lazy"
          draggable={false}
          className="block aspect-[488/680] w-full rounded-md object-cover"
        />
      ) : (
        <span
          className={[
            'flex aspect-[488/680] w-full items-start justify-center rounded-md border border-border-subtle',
            'bg-bg-base p-2 text-center text-[11px] font-medium text-text-secondary',
          ].join(' ')}
        >
          {card.name}
        </span>
      )}
    </FoilSurface>
  );
}
