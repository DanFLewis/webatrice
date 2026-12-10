import type { OpenedCard } from '../../prerelease/collation';

/** A card face for the pack reveal and the build screen: the Scryfall image, or the name on a blank card. */
export function SealedCardImage({ card, className = '' }: { card: Pick<OpenedCard, 'name' | 'imageUri' | 'foil'>; className?: string }) {
  return (
    <span className={`block ${card.foil ? 'sealed-foil' : ''} ${className}`}>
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
    </span>
  );
}
