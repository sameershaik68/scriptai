import { useEffect, useState } from 'react';
import {
  Check,
  X,
  Edit3,
  BookmarkCheck,
  Sparkles,
  History,
  Save,
  AlertCircle,
} from 'lucide-react';
import type { ContradictionIssue, CorrectionHistoryEntry } from '../shared/types';
import { SeverityText, StatusText } from '../components/UiPrimitives';

interface CorrectionStudioViewProps {
  issues: ContradictionIssue[];
  history: CorrectionHistoryEntry[];
  selectedIssueId: string | null;
  onSelectIssue: (id: string) => void;
  onApplyAction: (
    issueId: string,
    payload: {
      action:
        | 'Accept Suggestion'
        | 'Reject Suggestion'
        | 'Edit Suggestion'
        | 'Mark as Intentional'
        | 'Request Further Analysis';
      note?: string;
      suggestionText?: string;
    }
  ) => Promise<void>;
}

export function CorrectionStudioView({
  issues,
  history,
  selectedIssueId,
  onSelectIssue,
  onApplyAction,
}: CorrectionStudioViewProps) {
  const active =
    issues.find((i) => i.issue_id === selectedIssueId) || issues[0] || null;

  const [editing, setEditing] = useState(false);
  const [draftSuggestion, setDraftSuggestion] = useState('');
  const [note, setNote] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (active) {
      setDraftSuggestion(active.editedSuggestion || active.recommendation);
      setEditing(false);
      setNote('');
    }
  }, [active?.issue_id]);

  const runAction = async (
    action:
      | 'Accept Suggestion'
      | 'Reject Suggestion'
      | 'Edit Suggestion'
      | 'Mark as Intentional'
      | 'Request Further Analysis'
  ) => {
    if (!active) return;
    setBusyAction(action);
    setFeedback(null);
    try {
      await onApplyAction(active.issue_id, {
        action,
        note: note.trim() || undefined,
        suggestionText: action === 'Edit Suggestion' ? draftSuggestion.trim() : undefined,
      });
      setEditing(false);
      setNote('');
      setFeedback({
        type: 'ok',
        text: `${action} recorded for ${active.issue_id}. Original script remains untouched.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save correction action.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  if (issues.length === 0) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          AI Correction Studio
        </h1>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-10 text-center text-sm text-slate-500">
          No flagged contradictions available for review yet.
        </div>
      </div>
    );
  }

  const issueHistory = active
    ? history.filter((h) => h.issueId === active.issue_id)
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          AI Correction Studio
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Review recommendations and log decisions. Original scripts are never modified automatically.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Queue selector */}
        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
          <div className="border-b border-slate-200 dark:border-slate-800 px-4 py-3 text-xs font-medium text-slate-500 dark:text-slate-400">
            Review Queue ({issues.length})
          </div>
          <div className="max-h-[650px] divide-y divide-slate-200/70 dark:divide-slate-800/60 overflow-y-auto">
            {issues.map((iss) => {
              const selected = active?.issue_id === iss.issue_id;
              return (
                <button
                  key={iss.issue_id}
                  type="button"
                  onClick={() => {
                    onSelectIssue(iss.issue_id);
                    setFeedback(null);
                  }}
                  className={`w-full px-4 py-3 text-left transition-colors ${
                    selected ? 'bg-blue-600/10' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {iss.issue_id}
                    </span>
                    <StatusText status={iss.status} />
                  </div>
                  <p className="mt-1 truncate text-xs text-slate-600 dark:text-slate-400">
                    {iss.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Workspace */}
        {active && (
          <div className="lg:col-span-8 space-y-6">
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">
                      {active.issue_id}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{active.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {Math.round(active.confidence * 100)}% confidence
                    </span>
                  </div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    {active.description}
                  </h2>
                </div>
                <div className="flex items-center gap-3">
                  <SeverityText severity={active.severity} />
                  <StatusText status={active.status} />
                </div>
              </div>

              {feedback && (
                <div
                  className={`flex items-start gap-2 rounded-lg border px-4 py-3 text-xs ${
                    feedback.type === 'ok'
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{feedback.text}</span>
                </div>
              )}

              {/* Evidence */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F19] p-3.5">
                  <div className="font-mono text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                    Original Evidence · Ep {active.scene_a.episode}, {active.scene_a.scene}
                  </div>
                  <p className="mt-1.5 font-mono text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    “{active.scene_a.evidence}”
                  </p>
                </div>
                <div className="rounded-lg border border-rose-500/30 bg-rose-500/5 p-3.5">
                  <div className="font-mono text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                    Conflicting Evidence · Ep {active.scene_b.episode}, {active.scene_b.scene}
                  </div>
                  <p className="mt-1.5 font-mono text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    “{active.scene_b.evidence}”
                  </p>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  AI Explanation
                </h3>
                <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">{active.reasoning}</p>
              </div>

              {/* Suggestion / Inline Editor */}
              <div className="rounded-lg border border-blue-500/25 bg-blue-500/5 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                    {active.editedSuggestion ? 'Edited Suggestion' : 'Suggested Correction'}
                  </h3>
                  {!editing && (
                    <button
                      type="button"
                      onClick={() => setEditing(true)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>
                  )}
                </div>

                {editing ? (
                  <div className="space-y-3">
                    <textarea
                      rows={3}
                      value={draftSuggestion}
                      onChange={(e) => setDraftSuggestion(e.target.value)}
                      className="w-full rounded-lg border border-blue-500/40 bg-white dark:bg-[#0B0F19] p-3 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditing(false)}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => runAction('Edit Suggestion')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
                      >
                        <Save className="h-3.5 w-3.5" />
                        Save Revised Suggestion
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                    {active.editedSuggestion || active.recommendation}
                  </p>
                )}
              </div>

              {/* Optional editorial note */}
              <div>
                <label htmlFor="review-note" className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
                  Review Note (optional)
                </label>
                <input
                  id="review-note"
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Add context for writers room audit log..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3 py-2 text-xs text-slate-900 dark:text-white"
                />
              </div>

              {/* 5 Required Actions */}
              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => runAction('Accept Suggestion')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-60"
                >
                  <Check className="h-3.5 w-3.5" />
                  Accept Suggestion
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => runAction('Reject Suggestion')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/60 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60"
                >
                  <X className="h-3.5 w-3.5" />
                  Reject Suggestion
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => setEditing(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/60 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit Suggestion
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => runAction('Mark as Intentional')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/10 px-3.5 py-2 text-xs font-medium text-violet-700 dark:text-violet-300 hover:bg-violet-500/20 disabled:opacity-60"
                >
                  <BookmarkCheck className="h-3.5 w-3.5" />
                  Mark as Intentional
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => runAction('Request Further Analysis')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/40 bg-blue-500/10 px-3.5 py-2 text-xs font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-500/20 disabled:opacity-60"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {busyAction === 'Request Further Analysis'
                    ? 'Analyzing...'
                    : 'Request Further Analysis'}
                </button>
              </div>
            </section>

            {/* Audit History */}
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <History className="h-4 w-4 text-slate-400" />
                Correction History for {active.issue_id}
              </div>
              {issueHistory.length === 0 ? (
                <p className="text-xs text-slate-500">No review decisions logged yet for this issue.</p>
              ) : (
                <div className="space-y-3">
                  {issueHistory.map((h) => (
                    <div
                      key={h.id}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F19] p-3 text-xs space-y-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-800 dark:text-slate-100">
                          {h.action} ({h.previousStatus} → {h.newStatus})
                        </span>
                        <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                          {new Date(h.timestamp).toLocaleString()}
                        </span>
                      </div>
                      <p className="leading-relaxed text-slate-600 dark:text-slate-300">{h.note}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
