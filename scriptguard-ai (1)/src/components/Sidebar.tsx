import {
  LayoutDashboard,
  FolderKanban,
  UploadCloud,
  FileSearch,
  Users,
  GitBranch,
  AlertTriangle,
  Wand2,
  Network,
  BarChart3,
  MessageSquare,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import type { NavRoute } from '../shared/types';
import { BrandMark } from './UiPrimitives';

interface SidebarProps {
  activeRoute: NavRoute;
  onSelect: (route: NavRoute) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  openIssueCount: number;
}

const NAV_ITEMS: Array<{ id: NavRoute; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'projects', label: 'Projects', icon: FolderKanban },
  { id: 'upload', label: 'Script Upload', icon: UploadCloud },
  { id: 'analyzer', label: 'Script Analyzer', icon: FileSearch },
  { id: 'characters', label: 'Character Intelligence', icon: Users },
  { id: 'timeline', label: 'Timeline Explorer', icon: GitBranch },
  { id: 'contradictions', label: 'Contradiction Detection', icon: AlertTriangle },
  { id: 'corrections', label: 'AI Correction Studio', icon: Wand2 },
  { id: 'graph', label: 'Knowledge Graph', icon: Network },
  { id: 'reports', label: 'Reports & Analytics', icon: BarChart3 },
  { id: 'assistant', label: 'AI Assistant', icon: MessageSquare },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar({
  activeRoute,
  onSelect,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  openIssueCount,
}: SidebarProps) {
  const navContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col bg-white dark:bg-[#0D1322] border-r border-slate-200 dark:border-slate-800/80">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between border-b border-slate-200 dark:border-slate-800/80 px-4">
        <button
          type="button"
          onClick={() => {
            onSelect('overview');
            if (isMobile) onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left min-w-0"
          aria-label="Go to Overview"
        >
          <BrandMark className="h-7 w-7 shrink-0" />
          {(!collapsed || isMobile) && (
            <span className="font-display text-sm font-bold tracking-[0.03em] text-slate-900 dark:text-white whitespace-nowrap truncate">
              SCRIPTGUARD AI
            </span>
          )}
        </button>

        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      {/* 12 navigation routes */}
      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelect(item.id);
                if (isMobile) onCloseMobile();
              }}
              title={collapsed && !isMobile ? item.label : undefined}
              className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                active
                  ? 'bg-blue-600/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400 font-medium'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-blue-600 dark:text-blue-400' : ''}`} />
              {(!collapsed || isMobile) && (
                <>
                  <span className="flex-1 truncate text-left whitespace-nowrap">{item.label}</span>
                  {item.id === 'contradictions' && openIssueCount > 0 && (
                    <span className="font-mono text-xs tabular-nums text-rose-600 dark:text-rose-400">
                      {openIssueCount}
                    </span>
                  )}
                </>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop collapsible sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ease-out ${
          collapsed ? 'w-[68px]' : 'w-[264px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{navContent(false)}</div>
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <button
            type="button"
            aria-label="Dismiss menu backdrop"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
          />
          <aside className="relative z-10 w-[264px] max-w-[82vw] h-full shadow-2xl">
            {navContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
