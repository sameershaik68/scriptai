import { useEffect, useRef, useState } from 'react';
import { Bell, Menu, Moon, Search, Sun } from 'lucide-react';
import type { ContradictionIssue, NavRoute, ProjectRecord } from '../shared/types';
import { SeverityText } from './UiPrimitives';

interface TopBarProps {
  projects: ProjectRecord[];
  activeProjectId: string | null;
  onSelectProject: (id: string) => void;
  onOpenSearch: () => void;
  onOpenMobileMenu: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  issues: ContradictionIssue[];
  onOpenIssue: (issueId: string) => void;
  onNavigate: (route: NavRoute) => void;
}

const AVATAR_URL = '/src/assets/images/avatar_showrunner_1797861026156.jpg';

export function TopBar({
  projects,
  activeProjectId,
  onSelectProject,
  onOpenSearch,
  onOpenMobileMenu,
  theme,
  onToggleTheme,
  issues,
  onOpenIssue,
  onNavigate,
}: TopBarProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const notifRef = useRef<HTMLDivElement | null>(null);

  const activeAlerts = issues.filter(
    (i) => i.status === 'Needs Review' && (i.severity === 'High' || i.severity === 'Medium')
  );

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 sm:gap-4 border-b border-slate-200 dark:border-slate-800/80 bg-white/90 dark:bg-[#0B0F19]/90 px-3 sm:px-6 backdrop-blur">
      {/* Left: Mobile menu + Project selector */}
      <div className="flex flex-1 items-center gap-2 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="flex lg:hidden h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
        >
          <Menu className="h-4 w-4" />
        </button>

        <label htmlFor="project-selector" className="sr-only">
          Active Project
        </label>
        <select
          id="project-selector"
          value={activeProjectId ?? ''}
          onChange={(e) => onSelectProject(e.target.value)}
          className="w-full max-w-[300px] min-w-0 truncate rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111827] px-2.5 sm:px-3 py-2 text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
        >
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {/* Right: Search, Notifications, Theme, Profile */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenSearch}
          className="inline-flex h-9 w-9 md:w-auto sm:h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111827] md:px-3 text-sm text-slate-500 dark:text-slate-400 transition-colors hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap shrink-0"
          aria-label="Global script search"
        >
          <Search className="h-4 w-4 shrink-0" />
          <span className="hidden md:inline">Search scripts</span>
        </button>

        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label={`Continuity alerts (${activeAlerts.length} pending)`}
            className="relative flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111827] text-slate-600 dark:text-slate-300 transition-colors hover:text-slate-900 dark:hover:text-white"
          >
            <Bell className="h-4 w-4" />
            {activeAlerts.length > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 font-mono text-[10px] font-semibold text-white tabular-nums">
                {activeAlerts.length}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-3 shadow-xl">
              <div className="mb-2 flex items-center justify-between px-1">
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Pending Continuity Alerts
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    onNavigate('contradictions');
                  }}
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  View all
                </button>
              </div>
              {activeAlerts.length === 0 ? (
                <p className="px-1 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                  No open high or medium alerts.
                </p>
              ) : (
                <div className="max-h-64 space-y-1 overflow-y-auto">
                  {activeAlerts.slice(0, 5).map((issue) => (
                    <button
                      key={issue.issue_id}
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        onOpenIssue(issue.issue_id);
                      }}
                      className="w-full rounded-lg p-2 text-left transition-colors hover:bg-slate-100 dark:hover:bg-slate-800/70"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {issue.issue_id} · {issue.category}
                        </span>
                        <SeverityText severity={issue.severity} />
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-700 dark:text-slate-200">
                        {issue.description}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111827] text-slate-600 dark:text-slate-300 transition-colors hover:text-slate-900 dark:hover:text-white"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={() => onNavigate('settings')}
          aria-label="Open workspace settings"
          className="flex h-9 w-9 overflow-hidden rounded-full border border-slate-300 dark:border-slate-700 bg-slate-800 shrink-0"
        >
          {!avatarError ? (
            <img
              src={AVATAR_URL}
              alt="Script supervisor profile"
              referrerPolicy="no-referrer"
              onError={() => setAvatarError(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="flex h-full w-full items-center justify-center text-xs font-semibold text-white">
              SG
            </span>
          )}
        </button>
      </div>
    </header>
  );
}
