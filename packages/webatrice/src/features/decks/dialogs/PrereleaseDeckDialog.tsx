import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PackageOpen, X } from 'lucide-react';

import { BASIC_LANDS, type BasicLandName } from '../prerelease/basicPrintings';
import {
  boosterKindFor, kitCards, openPrereleaseKit, PACKS_PER_KIT, seededRng, type PrereleaseKit, type SealedCard,
} from '../prerelease/collation';
import { defaultBasicPrintings, NO_BASICS, packArt, type BasicCounts } from '../prerelease/sealedBuild';
import { sealedPoolCod } from '../prerelease/sealedCod';
import { fetchPrereleaseSets, fetchSetPool, poolSize, type PrereleaseSet } from '../prerelease/setPool';
import { SELECT_CHEVRON_BACKGROUND } from '../selectChevron';
import { DeckDialogFrame } from './DeckDialogFrame';
import { PackShelf } from './prerelease/PackShelf';
import { SealedBuildScreen } from './prerelease/SealedBuildScreen';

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
  | {
    kind: 'reveal';
    /** Opening packs, then building the deck from what they held. */
    phase: 'packs' | 'build';
    set: PrereleaseSet;
    kit: PrereleaseKit;
    art: (string | undefined)[];
    basicPrintings: Partial<Record<BasicLandName, SealedCard>>;
  };

const inputClass = [
  'mt-1 w-full bg-bg-base border border-border-subtle rounded-md px-3 py-2',
  'text-sm text-text-primary placeholder:text-text-muted',
  'focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-colors',
].join(' ');

const ERROR_TEXT_KEYS = {
  sets: 'PrereleaseDeckDialog.error.sets',
  pool: 'PrereleaseDeckDialog.error.pool',
  empty: 'PrereleaseDeckDialog.error.empty',
} as const;

const LABEL_CLASS = 'text-xs font-medium text-text-secondary uppercase tracking-wider';
const SELECT_STYLE = { backgroundImage: SELECT_CHEVRON_BACKGROUND, backgroundRepeat: 'no-repeat', backgroundPosition: 'right 10px center' };
const QUIET_BUTTON_CLASS = [
  'px-3 py-1.5 rounded-md text-sm font-medium text-text-secondary',
  'hover:text-text-primary hover:bg-bg-elevated transition-colors',
].join(' ');

function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0];
}

export function PrereleaseDeckDialog({ open, onClose, onCreate, seed }: PrereleaseDeckDialogProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const [sets, setSets] = useState<PrereleaseSet[] | null>(null);
  const [setCode, setSetCode] = useState('');
  const [step, setStep] = useState<Step>({ kind: 'pick' });
  const [opened, setOpened] = useState<ReadonlySet<number>>(new Set());
  const [inDeck, setInDeck] = useState<ReadonlySet<number>>(new Set());
  const [basics, setBasics] = useState<BasicCounts>(NO_BASICS);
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
  const allCards = step.kind === 'reveal' ? kitCards(step.kit) : [];
  const toggleCard = (index: number) => setInDeck((current) => {
    const next = new Set(current);
    if (!next.delete(index)) {
      next.add(index);
    }
    return next;
  });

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
      const rng = seededRng(seed ?? randomSeed());
      const kit = openPrereleaseKit(pool, boosterKindFor(chosen.releasedAt), rng);
      setName(t('PrereleaseDeckDialog.defaultName', { set: chosen.name }));
      setOpened(new Set());
      setInDeck(new Set());
      setBasics(NO_BASICS);
      setStep({
        kind: 'reveal',
        phase: 'packs',
        set: chosen,
        kit,
        art: packArt(pool, kit.packs.length, rng),
        basicPrintings: defaultBasicPrintings(pool),
      });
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
    const sent = onCreate(sealedPoolCod(deckName, description, step.kit, step.set.code, {
      inDeck,
      basics: BASIC_LANDS.map((land) => ({ name: land, count: basics[land], printing: step.basicPrintings[land] })),
    }));
    setSaveFailed(!sent);
    if (sent) {
      setStep({ kind: 'pick' });
    }
  };

  return (
    <DeckDialogFrame onClose={onClose} titleId={titleId}>
      <div
        className={[
          'relative w-full rounded-xl bg-bg-surface border border-border-subtle shadow-glow overflow-hidden flex flex-col',
          step.kind === 'reveal' ? 'max-w-[1400px] h-[94vh]' : 'max-w-md',
        ].join(' ')}
      >
        <div className="px-5 py-4 border-b border-border-subtle flex items-center justify-between">
          <h2 id={titleId} className="font-modern text-lg font-semibold text-text-primary">
            {step.kind !== 'reveal'
              ? t('PrereleaseDeckDialog.title')
              : step.phase === 'packs'
                ? t('PrereleaseDeckDialog.revealTitle', { set: step.set.name })
                : t('PrereleaseDeckDialog.buildTitle', { set: step.set.name })}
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

        {step.kind === 'reveal' && step.phase === 'packs' && (
          <PackShelf
            set={step.set}
            kit={step.kit}
            art={step.art}
            opened={opened}
            onOpen={(indices) => setOpened((current) => new Set([...current, ...indices]))}
            onBuild={() => setStep({ ...step, phase: 'build' })}
          />
        )}
        {step.kind === 'reveal' && step.phase === 'build' && (
          <SealedBuildScreen
            cards={allCards}
            inDeck={inDeck}
            basics={basics}
            basicPrintings={step.basicPrintings}
            onToggle={toggleCard}
            onBasic={(land, delta) => setBasics((b) => ({ ...b, [land]: Math.max(0, b[land] + delta) }))}
            onBack={() => setStep({ ...step, phase: 'packs' })}
            footer={(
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
            )}
          />
        )}
        {step.kind !== 'reveal' && (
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
