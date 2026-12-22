import { useState } from 'react';
import { Play, RotateCcw, Moon, Sun, CheckCircle2, Info } from 'lucide-react';
import type { AppSettings } from '../shared/types';

interface SettingsViewProps {
  settings: AppSettings;
  geminiConfigured: boolean;
  onUpdateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  onReplayIntro: () => void;
  onResetDemo: () => Promise<void>;
}

export function SettingsView({
  settings,
  geminiConfigured,
  onUpdateSettings,
  onReplayIntro,
  onResetDemo,
}: SettingsViewProps) {
  const [savedNotice, setSavedNotice] = useState(false);

  const handlePatch = async (patch: Partial<AppSettings>) => {
    await onUpdateSettings(patch);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Settings
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Configure reasoning model selection, RAG retrieval thresholds, theme, and intro playback.
          </p>
        </div>
        {savedNotice && (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Preferences saved
          </span>
        )}
      </div>

      {/* Model & RAG Configuration */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-5">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          AI Reasoning &amp; RAG Retrieval
        </h2>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="model-select" className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Gemini Reasoning Model
            </label>
            <select
              id="model-select"
              value={settings.model}
              onChange={(e) =>
                handlePatch({ model: e.target.value as AppSettings['model'] })
              }
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3 py-2 text-sm text-slate-900 dark:text-white"
            >
              <option value="gemini-helium">gemini-helium (Default reasoning)</option>
              <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Fast draft scan)</option>
            </select>
          </div>

          <div>
            <label htmlFor="topk-input" className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Retrieval Limit (Top-K Scenes): <span className="font-mono">{settings.topK}</span>
            </label>
            <input
              id="topk-input"
              type="range"
              min={2}
              max={10}
              value={settings.topK}
              onChange={(e) => handlePatch({ topK: Number(e.target.value) })}
              className="w-full accent-blue-600"
            />
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F19] p-4 flex items-start gap-3">
          <Info className="mt-0.5 h-4 w-4 text-blue-500 shrink-0" />
          <div className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 space-y-1">
            <p className="font-medium text-slate-900 dark:text-white">
              Server Connection:{' '}
              {geminiConfigured
                ? 'Gemini server integration is active with hybrid semantic + BM25 retrieval.'
                : 'Local BM25 retrieval and demo dataset are ready. Attach GEMINI_API_KEY in Settings > Secrets for live Gemini analysis and chat.'}
            </p>
            <p>
              All AI calls execute securely on the backend server via the official SDK. Keys are never sent to the browser.
            </p>
          </div>
        </div>
      </section>

      {/* Experience & Appearance */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          Interface &amp; Intro
        </h2>

        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <div className="text-sm font-medium text-slate-900 dark:text-white">Theme Mode</div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Switch between dark cinema slate and crisp light studio workspace.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              handlePatch({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
            }
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3.5 text-xs font-medium text-slate-800 dark:text-slate-200"
          >
            {settings.theme === 'dark' ? (
              <>
                <Sun className="h-3.5 w-3.5" /> Switch to Light
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5" /> Switch to Dark
              </>
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <div className="text-sm font-medium text-slate-900 dark:text-white">
              Cinematic Intro Animation
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Preview the holographic opening sequence or skip automatically on return visits.
            </p>
          </div>
          <button
            type="button"
            onClick={onReplayIntro}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-xs font-medium text-white hover:bg-blue-500"
          >
            <Play className="h-3.5 w-3.5" />
            Replay Intro
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-slate-900 dark:text-white">
              Reset Demo Dataset
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Restore &ldquo;The Last Signal – Season 1&rdquo; sample episodes and initial contradictions.
            </p>
          </div>
          <button
            type="button"
            onClick={onResetDemo}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restore Demo Data
          </button>
        </div>
      </section>

      {/* Architecture Notes */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
          RAG Architecture Overview
        </h2>
        <p>
          This web runtime executes a full-stack TypeScript pipeline: multi-format script ingestion (<span className="font-mono">TXT / PDF / DOCX</span>), structural scene and dialogue extraction, hybrid vector-plus-BM25 retrieval (<span className="font-mono">gemini-embedding-2</span> when attached), metadata filtering, and structured JSON contradiction reasoning via the server-side Gemini Interactions API.
        </p>
        <p>
          Every flagged inconsistency preserves verbatim scene citations, line references, flashback exemptions, and non-destructive correction history so writers keep full editorial control.
        </p>
      </section>
    </div>
  );
}
