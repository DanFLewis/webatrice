import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PackageOpen, Sparkles, X } from 'lucide-react';

import {
  boosterKindFor, kitCards, openPrereleaseKit, PACKS_PER_KIT, seededRng, type OpenedCard, type PrereleaseKit,
} from '../prerelease/collation';
import { sealedPoolCod } from '../prerelease/sealedCod';
import { fetchPrereleaseSets, fetchSetPool, poolSize, type PrereleaseSet } from '../prerelease/setPool';
import { SELECT_CHEVRON_BACKGROUND } from '../selectChevron';
import { DeckDialogFrame } from './DeckDialogFrame';

export interface PrereleaseDeckDialogProps {
  open: boolean;
  onClose: () => void;
  /** Receives the finished `.cod`; returns whether it was sent to the server. */
  onCreate: (xml: string) => boolean;
  /** Seed for the pack RNG; tests pin it, the app leaves it random. */
  seed?: number;
}

type Step =
  | { kind: 'pick' }
  | { kind: 'opening' }
  | { kind: 'error'; reason: 'sets' | 'pool' | 'empty' }
  | { kind: 'reveal'; set: PrereleaseSet; kit: PrereleaseKit };

type Shown = number | 'promo' | 'all';

const inputClass = [
  'mt-1 w-full bg-bg-base border border-border-subtle rounded-md px-3 py-2',
  'text-sm text-text-primary placeholder:text-text-muted',
  'focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-colors',
].join(' ');

const RARITY_LABEL_KEYS = {
  common: 'PrereleaseDeckDialog.rarity.common',
  uncommon: 'PrereleaseDeckDialog.rarity.uncommon',
  rare: 'PrereleaseDeckDialog.rarity.rare',
  mythic: 'PrereleaseDeckDialog.rarity.mythic',
} as const;

const ERROR_TEXT_KEYS = {
  sets: 'PrereleaseDeckDialog.error.sets',
  pool: 'PrereleaseDeckDialog.error.pool',
  empty: 'PrereleaseDeckDialog.error.empty',
} as const;

const PLACEHOLDER_CLASS = [
  'flex aspect-[488/680] w-full items-center justify-center rounded-md border border-border-subtle',
  'bg-bg-base p-2 text-center text-xs text-text-secondary',
].join(' ');
const LABEL_CLASS = 'text-xs font-medium text-text-secondary uppercase tracking-wider';
const SELECT_STYLE = { backgroundImage: SELECT_CHEVRON_BACKGROUND, backgroundRepeat: 'no-repeat', backgroundPosition: 'right 10px center' };
const QUIET_BUTTON_CLASS = [
  'px-3 py-1.5 rounded-md text-sm font-medium text-text-secondary',
  'hover:text-text-primary hover:bg-bg-elevated transition-colors',
].join(' ');

const RARITY_DOT: Record<OpenedCard['rarity'], string> = {
  common: 'bg-text-muted',
  uncommon: 'bg-slate-300',
  rare: 'bg-amber-400',
  mythic: 'bg-orange-500',
};

function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0];
}

function OpenedCardTile({ card }: { card: OpenedCard }) {
  const { t } = useTranslation();
  return (
    <li className="relative flex flex-col gap-1" data-rarity={card.rarity}>
      {card.imageUri ? (
        <img src={card.imageUri} alt={card.name} loading="lazy" className="aspect-[488/680] w-full rounded-md object-cover" />
      ) : (
        <div className={PLACEHOLDER_CLASS}>
          {card.name}
        </div>
      )}
      <span className="flex items-center gap-1 text-[11px] text-text-secondary">
        <span className={`h-2 w-2 shrink-0 rounded-full ${RARITY_DOT[card.rarity]}`} title={t(RARITY_LABEL_KEYS[card.rarity])} />
        <span className="truncate">{card.name}</span>
        {card.foil && (
          <span className="ml-auto inline-flex items-center gap-0.5 text-accent">
            <Sparkles size={11} aria-hidden /> {t('PrereleaseDeckDialog.foil')}
          </span>
        )}
      </span>
    </li>
  );
}

export function PrereleaseDeckDialog({ open, onClose, onCreate, seed }: PrereleaseDeckDialogProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const [sets, setSets] = useState<PrereleaseSet[] | null>(null);
  const [setCode, setSetCode] = useState('');
  const [step, setStep] = useState<Step>({ kind: 'pick' });
  const [shown, setShown] = useState<Shown>(0);
  const [name, setName] = useState('');
  const [saveFailed, setSaveFailed] = useState(false);
  /** Bumped on every open and close so a pool fetch from an earlier opening is ignored. */
  const session = useRef(0);
  const poolFetch = useRef<AbortController | null>(null);

  useEffect(() => {
    session.current += 1;
    if (!open) {
      return;
    }
    // An opened but unsaved kit survives closing, so a pool can't be rerolled by reopening.
    setStep((current) => (current.kind === 'reveal' ? current : { kind: 'pick' }));
    setSaveFailed(false);
    const controller = new AbortController();
    fetchPrereleaseSets(controller.signal).then((list) => {
      setSets(list);
      setSetCode((code) => code || list[0]?.code || '');
    }, (error: unknown) => {
      if (!controller.signal.aborted && (error as { name?: string })?.name !== 'AbortError') {
        setStep({ kind: 'error', reason: 'sets' });
      }
    });
    return () => {
      controller.abort();
      poolFetch.current?.abort();
      session.current += 1;
    };
  }, [open]);

  if (!open) {
    return null;
  }

  const chosen = sets?.find((s) => s.code === setCode);

  const openKit = async () => {
    if (!chosen) {
      return;
    }
    setStep({ kind: 'opening' });
    const mine = session.current;
    const controller = new AbortController();
    poolFetch.current = controller;
    try {
      const pool = await fetchSetPool(chosen.code, controller.signal);
      if (mine !== session.current) {
        return;
      }
      if (poolSize(pool) === 0) {
        setStep({ kind: 'error', reason: 'empty' });
        return;
      }
      const kit = openPrereleaseKit(pool, boosterKindFor(chosen.releasedAt), seededRng(seed ?? randomSeed()));
      setName(t('PrereleaseDeckDialog.defaultName', { set: chosen.name }));
      setShown(0);
      setStep({ kind: 'reveal', set: chosen, kit });
    } catch {
      if (mine === session.current) {
        setStep({ kind: 'error', reason: 'pool' });
      }
    }
  };

  const create = () => {
    if (step.kind !== 'reveal') {
      return;
    }
    const deckName = name.trim() || t('PrereleaseDeckDialog.defaultName', { set: step.set.name });
    const description = t('PrereleaseDeckDialog.description', {
      set: step.set.name, code: step.set.code.toUpperCase(), packs: step.kit.packs.length,
    });
    const sent = onCreate(sealedPoolCod(deckName, description, step.kit, step.set.code));
    setSaveFailed(!sent);
    if (sent) {
      setStep({ kind: 'pick' });
    }
  };

  const shownCards = (kit: PrereleaseKit): OpenedCard[] => {
    if (shown === 'all') {
      return kitCards(kit);
    }
    if (shown === 'promo') {
      return kit.promo ? [kit.promo] : [];
    }
    return kit.packs[shown] ?? [];
  };

  const tabClass = (active: boolean) => [
    'px-2.5 py-1 rounded-md text-xs font-medium transition-colors',
    active ? 'bg-accent text-on-accent' : 'text-text-secondary hover:text-text-primary hover:bg-bg-elevated',
  ].join(' ');

  return (
    <DeckDialogFrame onClose={onClose} titleId={titleId}>
      <div
        className={[
          'relative w-full rounded-xl bg-bg-surface border border-border-subtle shadow-glow overflow-hidden flex flex-col',
          step.kind === 'reveal' ? 'max-w-4xl max-h-[90vh]' : 'max-w-md',
        ].join(' ')}
      >
        <div className="px-5 py-4 border-b border-border-subtle flex items-center justify-between">
          <h2 id={titleId} className="font-modern text-lg font-semibold text-text-primary">
            {step.kind === 'reveal'
              ? t('PrereleaseDeckDialog.revealTitle', { set: step.set.name })
              : t('PrereleaseDeckDialog.title')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-text-muted hover:text-text-primary hover:bg-bg-elevated transition-colors"
            aria-label={t('Common.action.close')}
          >
            <X size={16} />
          </button>
        </div>

        {step.kind === 'reveal' ? (
          <>
            <div className="px-5 pt-3 flex flex-wrap gap-1" role="group" aria-label={t('PrereleaseDeckDialog.packs')}>
              {step.kit.packs.map((_, i) => (
                <button key={i} type="button" className={tabClass(shown === i)} aria-pressed={shown === i} onClick={() => setShown(i)}>
                  {t('PrereleaseDeckDialog.pack', { number: i + 1 })}
                </button>
              ))}
              {step.kit.promo && (
                <button
                  type="button"
                  className={tabClass(shown === 'promo')}
                  aria-pressed={shown === 'promo'}
                  onClick={() => setShown('promo')}
                >
                  {t('PrereleaseDeckDialog.promo')}
                </button>
              )}
              <button type="button" className={tabClass(shown === 'all')} aria-pressed={shown === 'all'} onClick={() => setShown('all')}>
                {t('PrereleaseDeckDialog.wholePool')}
              </button>
            </div>
            <ul
              className="grid min-h-0 flex-1 grid-cols-3 gap-3 overflow-y-auto px-5 py-3 sm:grid-cols-5"
              aria-label={t('PrereleaseDeckDialog.cards')}
            >
              {shownCards(step.kit).map((card, i) => <OpenedCardTile key={`${card.scryfallId}-${i}`} card={card} />)}
            </ul>
            <div className="px-5 py-3 border-t border-border-subtle flex flex-wrap items-end gap-3">
              <label className="block min-w-[240px] flex-1">
                <span className={LABEL_CLASS}>{t('PrereleaseDeckDialog.deckName')}</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      create();
                    }
                  }}
                  maxLength={80}
                  className={inputClass}
                />
              </label>
              {saveFailed ? (
                <p role="alert" className="text-xs text-danger basis-full sm:basis-auto sm:max-w-xs">
                  {t('PrereleaseDeckDialog.error.save')}
                </p>
              ) : (
                <p className="text-xs text-text-muted basis-full sm:basis-auto sm:max-w-xs">{t('PrereleaseDeckDialog.poolHint')}</p>
              )}
              <button
                type="button"
                onClick={create}
                className={[
                  'inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md text-sm font-semibold bg-accent text-on-accent',
                  'hover:bg-accent-hover shadow-glow transition-colors',
                ].join(' ')}
              >
                {t('PrereleaseDeckDialog.createDeck')}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="px-5 py-4 space-y-3">
              <p className="text-sm text-text-secondary">{t('PrereleaseDeckDialog.intro', { packs: PACKS_PER_KIT })}</p>
              {step.kind === 'error' ? (
                <p role="alert" className="text-sm text-danger">{t(ERROR_TEXT_KEYS[step.reason])}</p>
              ) : (
                <label className="block">
                  <span className={LABEL_CLASS}>{t('PrereleaseDeckDialog.set')}</span>
                  <select
                    value={setCode}
                    onChange={(e) => setSetCode(e.target.value)}
                    disabled={!sets || step.kind === 'opening'}
                    className={`${inputClass} appearance-none pr-8`}
                    style={SELECT_STYLE}
                  >
                    {!sets && <option value="">{t('PrereleaseDeckDialog.loadingSets')}</option>}
                    {sets?.map((s) => (
                      <option key={s.code} value={s.code}>{`${s.name} (${s.code.toUpperCase()})`}</option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            <div className="px-5 py-3 border-t border-border-subtle flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className={QUIET_BUTTON_CLASS}
              >
                {t('Common.action.cancel')}
              </button>
              {step.kind === 'error' && step.reason !== 'sets' ? (
                <button
                  type="button"
                  onClick={() => setStep({ kind: 'pick' })}
                  className="px-3 py-1.5 rounded-md text-sm font-medium text-text-primary hover:bg-bg-elevated transition-colors"
                >
                  {t('Common.action.back')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void openKit()}
                  disabled={!chosen || step.kind !== 'pick'}
                  className={[
                    'inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md text-sm font-semibold bg-accent text-on-accent',
                    'hover:bg-accent-hover shadow-glow disabled:opacity-40 disabled:cursor-not-allowed transition-colors',
                  ].join(' ')}
                >
                  <PackageOpen size={14} />
                  {step.kind === 'opening' ? t('PrereleaseDeckDialog.opening') : t('PrereleaseDeckDialog.open')}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </DeckDialogFrame>
  );
}
