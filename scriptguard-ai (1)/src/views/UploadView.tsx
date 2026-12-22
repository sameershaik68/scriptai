import { useRef, useState } from 'react';
import { UploadCloud, FileText, Trash2, CheckCircle2, AlertCircle, ArrowRight } from 'lucide-react';
import { api } from '../lib/api';
import type { EpisodeRecord, NavRoute } from '../shared/types';
import { AiScanningOverlay } from '../components/UiPrimitives';

interface StagedFile {
  id: string;
  file: File;
  season: number;
  episodeNumber: number;
  title: string;
  description: string;
}

interface UploadViewProps {
  projectId: string;
  projectName: string;
  episodes: EpisodeRecord[];
  onRefresh: () => Promise<void>;
  onNavigate: (route: NavRoute) => void;
}

const PIPELINE_STEPS = [
  '1. Validate uploaded script files',
  '2. Extract raw text (TXT / PDF / DOCX)',
  '3. Identify episode boundaries & scene headings',
  '4. Extract dialogue, speakers & characters',
  '5. Detect objects, locations & timeline dates',
  '6. Chunk scenes & index embeddings',
];

export function UploadView({
  projectId,
  projectName,
  episodes,
  onRefresh,
  onNavigate,
}: UploadViewProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [staged, setStaged] = useState<StagedFile[]>([]);
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [activeStage, setActiveStage] = useState(0);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const nextEpisodeBase =
    episodes.reduce((max, e) => Math.max(max, e.episodeNumber), 0) + 1;

  const addFiles = (fileList: FileList | File[]) => {
    setError(null);
    setResultMsg(null);
    const arr = Array.from(fileList);
    const valid: StagedFile[] = [];
    const rejected: string[] = [];

    arr.forEach((file, idx) => {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      if (!['txt', 'pdf', 'docx', 'fountain', 'md'].includes(ext)) {
        rejected.push(`Unsupported format: ${file.name}`);
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        rejected.push(`File exceeds 10 MB limit: ${file.name}`);
        return;
      }
      const cleanTitle = file.name
        .replace(/\.[^.]+$/, '')
        .replace(/[_-]+/g, ' ')
        .trim();
      valid.push({
        id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        file,
        season: 1,
        episodeNumber: nextEpisodeBase + staged.length + valid.length,
        title: cleanTitle || `Episode ${nextEpisodeBase + staged.length + valid.length}`,
        description: '',
      });
    });

    if (rejected.length > 0) {
      setError(rejected.join(' · '));
    }
    if (valid.length > 0) {
      setStaged((prev) => [...prev, ...valid]);
    }
  };

  const updateStaged = (id: string, patch: Partial<StagedFile>) => {
    setStaged((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const removeStaged = (id: string) => {
    setStaged((prev) => prev.filter((s) => s.id !== id));
  };

  const handleProcess = async () => {
    if (staged.length === 0) return;
    setProcessing(true);
    setActiveStage(0);
    setError(null);
    setWarnings([]);
    setResultMsg(null);

    const timer = window.setInterval(() => {
      setActiveStage((prev) => (prev < PIPELINE_STEPS.length - 1 ? prev + 1 : prev));
    }, 320);

    try {
      const response = await api.uploadScripts(
        projectId,
        staged.map((s) => s.file),
        staged.map((s) => ({
          season: s.season,
          episodeNumber: s.episodeNumber,
          title: s.title,
          description: s.description,
        }))
      );
      window.clearInterval(timer);
      setActiveStage(PIPELINE_STEPS.length);
      setStaged([]);
      setWarnings(response.warnings || []);
      setResultMsg(
        `Processed ${response.episodesAdded.length} episode${response.episodesAdded.length === 1 ? '' : 's'} and indexed ${response.scenesAdded.length} scenes${response.embeddingsGenerated ? ' with semantic embeddings.' : ' into the lexical RAG index.'}`
      );
      await onRefresh();
    } catch (err) {
      window.clearInterval(timer);
      setError(err instanceof Error ? err.message : 'Script processing failed.');
    } finally {
      setProcessing(false);
    }
  };

  const handleDeleteEpisode = async (epId: string) => {
    try {
      await api.deleteEpisode(projectId, epId);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete episode.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Script Upload &amp; Indexing
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Add episode scripts to <span className="font-medium text-slate-800 dark:text-slate-200">{projectName}</span>. Supports TXT, PDF, DOCX, Fountain, and Markdown up to 10 MB each.
        </p>
      </div>

      {/* Drag and drop zone */}
      {processing ? (
        <AiScanningOverlay
          title="Processing Uploaded Scripts"
          stage={PIPELINE_STEPS[Math.min(activeStage, PIPELINE_STEPS.length - 1)]}
          steps={PIPELINE_STEPS}
          activeIndex={activeStage}
        />
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
          }}
          className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-10 text-center transition-colors ${
            dragging
              ? 'border-blue-500 bg-blue-500/10'
              : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] hover:border-blue-500/60'
          }`}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400">
            <UploadCloud className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
            Drop screenplay files here
          </h2>
          <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            Multi-episode files are automatically split at <span className="font-mono">EPISODE N:</span> markers while preserving scene, dialogue, and line references.
          </p>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept=".txt,.pdf,.docx,.fountain,.md"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) {
                addFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="mt-5 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-500"
          >
            Select Files
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {warnings.length > 0 && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-300 space-y-1">
          {warnings.map((w) => (
            <p key={w}>{w}</p>
          ))}
        </div>
      )}

      {resultMsg && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-300">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{resultMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('analyzer')}
            className="inline-flex items-center gap-1 font-semibold hover:underline whitespace-nowrap"
          >
            Open Script Analyzer
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Staged files queue */}
      {staged.length > 0 && !processing && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Staged Queue ({staged.length})
            </h2>
            <button
              type="button"
              onClick={handleProcess}
              className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-500"
            >
              Process Scripts
            </button>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {staged.map((item) => (
              <div key={item.id} className="py-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText className="h-4 w-4 text-blue-500 shrink-0" />
                    <span className="truncate text-sm font-medium text-slate-900 dark:text-white">
                      {item.file.name}
                    </span>
                    <span className="font-mono text-xs text-slate-500 shrink-0 tabular-nums">
                      {(item.file.size / 1024).toFixed(1)} KB
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeStaged(item.id)}
                    aria-label={`Remove ${item.file.name}`}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-500">Season</label>
                    <input
                      type="number"
                      min={1}
                      value={item.season}
                      onChange={(e) =>
                        updateStaged(item.id, { season: Math.max(1, Number(e.target.value) || 1) })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-500">Episode #</label>
                    <input
                      type="number"
                      min={1}
                      value={item.episodeNumber}
                      onChange={(e) =>
                        updateStaged(item.id, {
                          episodeNumber: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white tabular-nums"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="mb-1 block text-[11px] text-slate-500">Episode Title</label>
                    <input
                      type="text"
                      value={item.title}
                      onChange={(e) => updateStaged(item.id, { title: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">
                    Description (optional)
                  </label>
                  <input
                    type="text"
                    value={item.description}
                    onChange={(e) => updateStaged(item.id, { description: e.target.value })}
                    placeholder="Key arc notes or episode logline..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Indexed Episodes Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
        <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Indexed Episodes ({episodes.length})
          </h2>
        </div>

        {episodes.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No episodes uploaded to this project yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="px-5 py-3">Episode</th>
                  <th className="px-4 py-3">Source File</th>
                  <th className="px-4 py-3">Format</th>
                  <th className="px-4 py-3 text-right">Scenes</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/60">
                {episodes.map((ep) => (
                  <tr key={ep.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900 dark:text-white">
                        S{String(ep.season).padStart(2, '0')}E{String(ep.episodeNumber).padStart(2, '0')} · {ep.title}
                      </div>
                      <div className="mt-0.5 max-w-md truncate text-xs text-slate-500 dark:text-slate-400">
                        {ep.description}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500 dark:text-slate-400">
                      {ep.sourceFile}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300">
                      {ep.fileType}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                      {ep.sceneIds.length}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteEpisode(ep.id)}
                        aria-label={`Remove Episode ${ep.episodeNumber} ${ep.title}`}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
