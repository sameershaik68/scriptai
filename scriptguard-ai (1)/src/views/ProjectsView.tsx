import { useState } from 'react';
import { FolderPlus, RotateCcw, Trash2, ArrowRight, Film } from 'lucide-react';
import type { ProjectRecord } from '../shared/types';

interface ProjectsViewProps {
  projects: ProjectRecord[];
  counts: Record<string, { episodes: number; scenes: number; issues: number }>;
  activeProjectId: string | null;
  onSelectProject: (id: string, navigateToOverview?: boolean) => void;
  onCreateProject: (payload: {
    name: string;
    genre: string;
    description: string;
  }) => Promise<void>;
  onDeleteProject: (id: string) => Promise<void>;
  onResetDemo: () => Promise<void>;
}

const FALLBACK_DESK = '/src/assets/images/empty_script_desk_1797861025966.jpg';

export function ProjectsView({
  projects,
  counts,
  activeProjectId,
  onSelectProject,
  onCreateProject,
  onDeleteProject,
  onResetDemo,
}: ProjectsViewProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [genre, setGenre] = useState('Drama');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError('Enter a project title with at least 2 characters.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onCreateProject({
        name: name.trim(),
        genre: genre.trim() || 'Drama',
        description: description.trim(),
      });
      setName('');
      setDescription('');
      setShowCreate(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create project.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Projects
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Organize multi-episode television series, feature films, and web series workspaces.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onResetDemo}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] px-3.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Demo Project
          </button>
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-600 px-4 text-xs font-medium text-white hover:bg-blue-500 whitespace-nowrap shrink-0"
          >
            <FolderPlus className="h-4 w-4" />
            New Project
          </button>
        </div>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4"
        >
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Create Continuity Workspace
          </h2>
          {error && <p className="text-xs text-rose-500">{error}</p>}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="md:col-span-2">
              <label htmlFor="proj-name" className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Project Name
              </label>
              <input
                id="proj-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Harborline – Season 2"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="proj-genre" className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Genre
              </label>
              <select
                id="proj-genre"
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
              >
                <option>Sci-Fi Thriller</option>
                <option>Drama</option>
                <option>Mystery</option>
                <option>Feature Film</option>
                <option>Web Series</option>
                <option>Historical Fiction</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="proj-desc" className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Description
            </label>
            <textarea
              id="proj-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief premise or continuity notes for this series..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-60"
            >
              {saving ? 'Creating...' : 'Create Project'}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
        {projects.map((proj) => {
          const stats = counts[proj.id] || { episodes: 0, scenes: 0, issues: 0 };
          const active = proj.id === activeProjectId;
          const imgSrc = proj.coverImage || FALLBACK_DESK;
          const imgFailed = brokenImages[proj.id];

          return (
            <article
              key={proj.id}
              className={`flex flex-col overflow-hidden rounded-xl border bg-white dark:bg-[#111827] transition-colors ${
                active
                  ? 'border-blue-500/70'
                  : 'border-slate-200 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-900">
                {!imgFailed ? (
                  <img
                    src={imgSrc}
                    alt={`${proj.name} visual cover`}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setBrokenImages((prev) => ({ ...prev, [proj.id]: true }))
                    }
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-900 to-blue-950 text-blue-300">
                    <Film className="h-10 w-10 opacity-70" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent" />
                <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs text-slate-200">
                  <span>{proj.genre}</span>
                  <span>{proj.isDemo ? 'Demo Data' : 'Custom Project'}</span>
                </div>
              </div>

              <div className="flex flex-1 flex-col p-5">
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                  {proj.name}
                </h2>
                <p className="mt-1.5 flex-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {proj.description || proj.tagline}
                </p>

                <div className="mt-4 flex items-center gap-3 border-t border-slate-200/70 dark:border-slate-800/70 pt-3 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  <span>{stats.episodes} ep</span>
                  <span aria-hidden="true">·</span>
                  <span>{stats.scenes} scenes</span>
                  <span aria-hidden="true">·</span>
                  <span>{stats.issues} issues</span>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectProject(proj.id, true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-500 whitespace-nowrap"
                  >
                    {active ? 'Open Overview' : 'Switch Project'}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  {projects.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteProject(proj.id)}
                      aria-label={`Delete project ${proj.name}`}
                      className="rounded-lg p-2 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
