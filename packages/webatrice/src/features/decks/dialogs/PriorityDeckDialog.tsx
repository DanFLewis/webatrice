import { useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Copy, ExternalLink, X } from 'lucide-react';

import { buildGitHubIssueUrl } from '@app/dialogs';

import {
  PRIORITY_COMMANDER_SEPARATOR,
  PRIORITY_DECK_LABEL,
  PRIORITY_DECK_REPO_URL,
  parseCommanderField,
  priorityCardCount,
  priorityDeckFromDeck,
  priorityDeckFromText,
  priorityDeckProblems,
  type PriorityDeckProblem,
  priorityIssueBody,
  priorityIssueTitle,
} from '../priorityDeck';
import type { HydratedDeck } from '../types';
import { DeckDialogFrame } from './DeckDialogFrame';

type Source = 'saved' | 'paste';
const SOURCES: readonly Source[] = ['saved', 'paste'];

const SOURCE_LABEL_KEYS: Record<Source, string> = {
  saved: 'PriorityDeckDialog.source.saved',
  paste: 'PriorityDeckDialog.source.paste',
};

const PROBLEM_KEYS: Record<PriorityDeckProblem, string> = {
  'no-cards': 'PriorityDeckDialog.problem.no-cards',
  'no-name': 'PriorityDeckDialog.problem.no-name',
  'no-commander': 'PriorityDeckDialog.problem.no-commander',
};

const INPUT_CLASS = [
  'w-full bg-bg-base border border-border-subtle rounded-md px-3 py-2 text-sm text-text-primary',
  'focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent',
].join(' ');

export interface PriorityDeckDialogProps {
  open: boolean;
  onClose: () => void;
  deck: HydratedDeck;
}

export function PriorityDeckDialog({ open, onClose, deck }: PriorityDeckDialogProps) {
  if (!open) {
    return null;
  }
  return <PriorityDeckForm onClose={onClose} deck={deck} />;
}

function PriorityDeckForm({ onClose, deck }: { onClose: () => void; deck: HydratedDeck }) {
  const { t } = useTranslation();
  const titleId = useId();
  const saved = useMemo(() => priorityDeckFromDeck(deck), [deck]);
  const hasSaved = saved.cards.length > 0;

  const [source, setSource] = useState<Source>(hasSaved ? 'saved' : 'paste');
  const [name, setName] = useState(deck.name);
  const [commander, setCommander] = useState(saved.commanders.join(PRIORITY_COMMANDER_SEPARATOR));
  const [pasted, setPasted] = useState('');
  const [url, setUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [copied, setCopied] = useState(false);

  const pastedDeck = useMemo(() => priorityDeckFromText(pasted), [pasted]);

  const submission = useMemo(() => {
    const cards = source === 'saved' ? saved.cards : pastedDeck.cards;
    const typed = parseCommanderField(commander);
    const commanders = typed.length > 0 ? typed : source === 'saved' ? saved.commanders : pastedDeck.commanders;
    return { name: name.trim(), commanders, cards };
  }, [source, saved, pastedDeck, name, commander]);

  const problems = priorityDeckProblems(submission);
  const body = useMemo(() => priorityIssueBody(submission, { url, notes }), [submission, url, notes]);
  const issue = useMemo(
    () => buildGitHubIssueUrl({
      baseUrl: (import.meta.env as Record<string, string | undefined>).VITE_PRIORITY_DECK_REPO_URL
        ?? PRIORITY_DECK_REPO_URL,
      title: priorityIssueTitle(submission.name),
      body,
      labels: [PRIORITY_DECK_LABEL],
    }),
    [submission.name, body],
  );

  const pick = (next: Source) => {
    setSource(next);
    if (next === 'paste' && !commander && pastedDeck.commanders.length > 0) {
      setCommander(pastedDeck.commanders.join(PRIORITY_COMMANDER_SEPARATOR));
    }
  };

  const onPaste = (text: string) => {
    setPasted(text);
    const parsed = priorityDeckFromText(text);
    if (parsed.name && !name.trim()) {
      setName(parsed.name);
    }
    if (parsed.commanders.length > 0 && !commander.trim()) {
      setCommander(parsed.commanders.join(PRIORITY_COMMANDER_SEPARATOR));
    }
  };

  const copyList = async () => {
    try {
      await navigator.clipboard.writeText(body);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard denied; the user can still copy from the GitHub issue form.
    }
  };

  const submit = () => {
    window.open(issue.url, '_blank', 'noopener,noreferrer');
    onClose();
  };

  const ready = problems.length === 0;

  return (
    <DeckDialogFrame onClose={onClose} titleId={titleId}>
      <div
        className={[
          'relative w-full max-w-xl rounded-xl bg-bg-surface border',
          'border-border-subtle shadow-glow p-6 max-h-[calc(100vh-2rem)] flex flex-col',
        ].join(' ')}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 p-1 rounded text-text-muted hover:text-text-primary hover:bg-bg-elevated transition-colors"
          aria-label={t('Common.action.close')}
        >
          <X size={18} />
        </button>
        <h2 id={titleId} className="font-modern text-xl font-bold text-text-primary">{t('PriorityDeckDialog.title')}</h2>
        <p className="text-xs text-text-muted mt-1 mb-4">{t('PriorityDeckDialog.intro')}</p>

        <div data-dialog-content className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-3">
          <div role="radiogroup" aria-label={t('PriorityDeckDialog.source.label')} className="grid grid-cols-2 gap-2">
            {SOURCES.map((id) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={source === id}
                disabled={id === 'saved' && !hasSaved}
                onClick={() => pick(id)}
                className={[
                  'px-3 py-2 rounded-md border text-sm transition-colors disabled:opacity-50',
                  source === id
                    ? 'bg-accent/15 border-accent text-text-primary'
                    : 'bg-bg-elevated border-border-subtle text-text-secondary hover:text-text-primary',
                ].join(' ')}
              >
                {t(SOURCE_LABEL_KEYS[id])}
              </button>
            ))}
          </div>

          <label className="flex flex-col gap-1 text-xs text-text-secondary">
            {t('PriorityDeckDialog.name')}
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} className={INPUT_CLASS} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-text-secondary">
            {t('PriorityDeckDialog.commander')}
            <input
              type="text"
              value={commander}
              onChange={(e) => setCommander(e.target.value)}
              placeholder={t('PriorityDeckDialog.commanderHint')}
              className={INPUT_CLASS}
            />
          </label>
          {source === 'paste' && (
            <label className="flex flex-col gap-1 text-xs text-text-secondary">
              {t('PriorityDeckDialog.decklist')}
              <textarea
                value={pasted}
                onChange={(e) => onPaste(e.target.value)}
                placeholder={t('PriorityDeckDialog.decklistPlaceholder')}
                rows={8}
                className={`${INPUT_CLASS} font-mono text-xs`}
              />
            </label>
          )}
          <label className="flex flex-col gap-1 text-xs text-text-secondary">
            {t('PriorityDeckDialog.url')}
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder={t('PriorityDeckDialog.urlPlaceholder')}
              className={INPUT_CLASS}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-text-secondary">
            {t('PriorityDeckDialog.notes')}
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t('PriorityDeckDialog.notesPlaceholder')}
              rows={3}
              className={INPUT_CLASS}
            />
          </label>
        </div>

        <div className="mt-3 text-xs" role="status">
          {ready ? (
            <span className="text-success">
              {t('PriorityDeckDialog.ready', { count: priorityCardCount(submission) })}
            </span>
          ) : (
            <span className="text-warning">
              {problems.map((p) => t(PROBLEM_KEYS[p])).join(' ')}
            </span>
          )}
          {ready && issue.truncated && (
            <p className="mt-1 text-warning">{t('PriorityDeckDialog.truncated')}</p>
          )}
        </div>

        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => void copyList()}
            disabled={!ready}
            className={[
              'flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-bg-elevated',
              'hover:bg-border-subtle text-text-primary text-sm font-medium border border-border-strong',
              'transition-colors disabled:opacity-50',
            ].join(' ')}
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? t('Common.status.copied') : t('PriorityDeckDialog.copyList')}
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={!ready}
            className={[
              'flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-accent',
              'hover:bg-accent-hover text-on-accent text-sm font-semibold shadow-glow transition-colors',
              'disabled:opacity-50',
            ].join(' ')}
          >
            <ExternalLink size={14} /> {t('PriorityDeckDialog.open')}
          </button>
        </div>
      </div>
    </DeckDialogFrame>
  );
}
