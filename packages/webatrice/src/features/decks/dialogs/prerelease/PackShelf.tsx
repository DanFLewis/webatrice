import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Layers, PackageOpen } from 'lucide-react';

import type { OpenedCard, PrereleaseKit } from '../../prerelease/collation';
import type { PrereleaseSet } from '../../prerelease/setPool';
import { SealedCardImage } from './SealedCardImage';
import './PackOpening.css';

export interface PackShelfProps {
  set: PrereleaseSet;
  kit: PrereleaseKit;
  /** Art per pack (same order as kit.packs). */
  art: readonly (string | undefined)[];
  /** Opened packs by index; the promo is index kit.packs.length. */
  opened: ReadonlySet<number>;
  onOpen: (indices: number[]) => void;
  onBuild: () => void;
}

/** How long the tear takes before the cards come out; skipped when motion is reduced. */
export const TEAR_MS = 520;
const DEAL_STAGGER_MS = 70;
const QUIET_BUTTON_CLASS = [
  'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-text-secondary',
  'transition-colors hover:bg-bg-elevated hover:text-text-primary',
].join(' ');

function reducedMotion(): boolean {
  return typeof window.matchMedia !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Commons first and the rare or mythic last, the way a pack is fanned. */
const RARITY_ORDER = { common: 0, uncommon: 1, rare: 2, mythic: 3 } as const;

export function PackShelf({ set, kit, art, opened, onOpen, onBuild }: PackShelfProps) {
  const { t } = useTranslation();
  const promoIndex = kit.packs.length;
  const total = kit.packs.length + (kit.promo ? 1 : 0);
  const [tearing, setTearing] = useState<number | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) {
      clearTimeout(timer.current);
    }
  }, []);

  const open = (index: number) => {
    if (opened.has(index)) {
      setActive(index);
      return;
    }
    if (tearing !== null) {
      return;
    }
    if (reducedMotion()) {
      onOpen([index]);
      setActive(index);
      return;
    }
    setTearing(index);
    timer.current = setTimeout(() => {
      setTearing(null);
      onOpen([index]);
      setActive(index);
    }, TEAR_MS);
  };

  const openAll = () => {
    const rest = Array.from({ length: total }, (_, i) => i).filter((i) => !opened.has(i));
    onOpen(rest);
    setActive(null);
  };

  const allOpen = opened.size >= total;
  const shown: OpenedCard[] = active === null
    ? []
    : active === promoIndex
      ? (kit.promo ? [kit.promo] : [])
      : [...kit.packs[active]].sort((a, b) => RARITY_ORDER[a.rarity] - RARITY_ORDER[b.rarity]);

  const packLabel = (index: number) => (index === promoIndex ? t('PackShelf.promo') : t('PackShelf.pack', { number: index + 1 }));

  const packButton = (index: number, isPromo: boolean) => {
    const kind = isPromo ? 'promo' : 'booster';
    const state = tearing === index ? 'tearing' : opened.has(index) ? 'open' : 'sealed';
    const label = packLabel(index);
    const artUri = kind === 'promo' ? kit.promo?.artUri : art[index];
    return (
      <li key={index} className="w-[clamp(84px,12vw,132px)]">
        <button
          type="button"
          className="sealed-pack"
          data-state={state}
          data-kind={kind}
          data-active={active === index && state === 'open'}
          onClick={() => open(index)}
          aria-label={state === 'open' ? t('PackShelf.show', { pack: label }) : t('PackShelf.openOne', { pack: label })}
        >
          <span className="sealed-pack__crimp sealed-pack__crimp--top" aria-hidden />
          <span className="sealed-pack__body" aria-hidden>
            {artUri && <img className="sealed-pack__art" src={artUri} alt="" draggable={false} />}
            <span className="sealed-pack__label">{label}</span>
            <span className="sealed-pack__brand">
              {set.iconSvgUri && <img className="sealed-pack__icon" src={set.iconSvgUri} alt="" />}
              <span className="text-[11px] font-semibold leading-tight">{set.name}</span>
              <span className="text-[9px] uppercase tracking-widest opacity-80">
                {kind === 'promo' ? t('PackShelf.promoTag') : t('PackShelf.boosterTag')}
              </span>
            </span>
          </span>
          <span className="sealed-pack__crimp sealed-pack__crimp--bottom" aria-hidden />
        </button>
      </li>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ul className="flex flex-wrap items-end justify-center gap-4 px-5 pt-5 pb-3" aria-label={t('PackShelf.packs')}>
        {kit.packs.map((_, i) => packButton(i, false))}
        {kit.promo && packButton(promoIndex, true)}
      </ul>
      <p className="px-5 text-center text-xs text-text-muted" aria-live="polite">
        {allOpen ? t('PackShelf.allOpen') : t('PackShelf.progress', { opened: opened.size, total })}
      </p>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3">
        {active !== null && (
          <ul
            key={active}
            className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-7 [perspective:900px]"
            aria-label={t('PackShelf.cardsOf', { pack: packLabel(active) })}
          >
            {shown.map((card, i) => (
              <li
                key={`${card.scryfallId}-${i}`}
                className="sealed-dealt"
                data-rarity={card.rarity}
                style={{ animationDelay: `${i * DEAL_STAGGER_MS + (card.rarity === 'rare' || card.rarity === 'mythic' ? 200 : 0)}ms` }}
              >
                <SealedCardImage card={card} />
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border-subtle px-5 py-3">
        {!allOpen && (
          <button
            type="button"
            onClick={openAll}
            className={QUIET_BUTTON_CLASS}
          >
            <PackageOpen size={14} />
            {t('PackShelf.openAll')}
          </button>
        )}
        <button
          type="button"
          onClick={onBuild}
          disabled={!allOpen}
          title={allOpen ? undefined : t('PackShelf.openFirst')}
          className={[
            'inline-flex items-center gap-1.5 rounded-md bg-accent px-4 py-1.5 text-sm font-semibold text-on-accent shadow-glow',
            'transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40',
          ].join(' ')}
        >
          <Layers size={14} />
          {t('PackShelf.build')}
        </button>
      </div>
    </div>
  );
}
