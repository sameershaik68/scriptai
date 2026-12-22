import { useCallback, useEffect, useState } from 'react';
import { MotionConfig, AnimatePresence, motion } from 'framer-motion';
import { api, type ProjectDetailResponse } from './lib/api';
import type { AppSettings, ChatMessage, NavRoute, ProjectRecord } from './shared/types';
import { DEFAULT_SETTINGS } from './shared/sampleProject';
import { CinematicIntro } from './components/CinematicIntro';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { OverviewView } from './views/OverviewView';
import { ProjectsView } from './views/ProjectsView';
import { UploadView } from './views/UploadView';
import { AnalyzerView } from './views/AnalyzerView';
import { CharactersView } from './views/CharactersView';
import { TimelineView } from './views/TimelineView';
import { ContradictionsView } from './views/ContradictionsView';
import { CorrectionStudioView } from './views/CorrectionStudioView';
import { KnowledgeGraphView } from './views/KnowledgeGraphView';
import { ReportsView } from './views/ReportsView';
import { AssistantView } from './views/AssistantView';
import { SettingsView } from './views/SettingsView';

const INTRO_SEEN_KEY = 'scriptguard_intro_seen_v1';

export default function App() {
  const [showIntro, setShowIntro] = useState(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return false;
    return window.localStorage.getItem(INTRO_SEEN_KEY) !== '1';
  });

  const [activeRoute, setActiveRoute] = useState<NavRoute>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [counts, setCounts] = useState<Record<string, { episodes: number; scenes: number; issues: number }>>({});
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [geminiConfigured, setGeminiConfigured] = useState(false);

  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [projectData, setProjectData] = useState<ProjectDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);

  const [selectedSceneId, setSelectedSceneId] = useState<string | null>(null);
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);
  const [selectedCharacterName, setSelectedCharacterName] = useState<string | null>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  };

  const loadProject = useCallback(async (projectId: string) => {
    const detail = await api.getProject(projectId);
    setProjectData(detail);
    setGeminiConfigured(detail.geminiConfigured);
    setCounts((prev) => ({
      ...prev,
      [projectId]: {
        episodes: detail.episodes.length,
        scenes: detail.scenes.length,
        issues: detail.issues.length,
      },
    }));
  }, []);

  const refreshBootstrapAndActive = useCallback(
    async (preferredId?: string) => {
      const boot = await api.bootstrap();
      setProjects(boot.projects);
      setCounts(boot.counts);
      setSettings(boot.settings);
      setGeminiConfigured(boot.geminiConfigured);

      const nextId =
        (preferredId && boot.projects.some((p) => p.id === preferredId) && preferredId) ||
        (activeProjectId && boot.projects.some((p) => p.id === activeProjectId) && activeProjectId) ||
        boot.projects[0]?.id ||
        null;

      setActiveProjectId(nextId);
      if (nextId) {
        await loadProject(nextId);
      } else {
        setProjectData(null);
      }
    },
    [activeProjectId, loadProject]
  );

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        setLoading(true);
        const boot = await api.bootstrap();
        if (!mounted) return;
        setProjects(boot.projects);
        setCounts(boot.counts);
        setSettings(boot.settings);
        setGeminiConfigured(boot.geminiConfigured);
        const firstId = boot.projects[0]?.id ?? null;
        setActiveProjectId(firstId);
        if (firstId) {
          const detail = await api.getProject(firstId);
          if (!mounted) return;
          setProjectData(detail);
        }
      } catch (err) {
        if (!mounted) return;
        setBootError(
          err instanceof Error ? err.message : 'Unable to load workspace from server.'
        );
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Keyboard shortcut Cmd/Ctrl+K for search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleCompleteIntro = () => {
    try {
      window.localStorage.setItem(INTRO_SEEN_KEY, '1');
    } catch {
      // ignore storage failure
    }
    setShowIntro(false);
  };

  const handleSelectProject = async (id: string, navigateToOverview = false) => {
    setActiveProjectId(id);
    setSelectedSceneId(null);
    setSelectedIssueId(null);
    setSelectedCharacterName(null);
    setAnalysisError(null);
    try {
      await loadProject(id);
      if (navigateToOverview) setActiveRoute('overview');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load project.');
    }
  };

  const handleCreateProject = async (payload: {
    name: string;
    genre: string;
    description: string;
  }) => {
    const res = await api.createProject(payload);
    await refreshBootstrapAndActive(res.project.id);
    setActiveRoute('upload');
    showToast(`Created workspace "${res.project.name}".`);
  };

  const handleDeleteProject = async (id: string) => {
    await api.deleteProject(id);
    await refreshBootstrapAndActive();
    showToast('Project removed.');
  };

  const handleResetDemo = async () => {
    const res = await api.resetDemo();
    await refreshBootstrapAndActive(res.projectId);
    setActiveRoute('overview');
    showToast('Restored "The Last Signal – Season 1" demo project.');
  };

  const handleRunAnalysis = async (mode: 'demo' | 'gemini') => {
    if (!activeProjectId) return;
    setAnalyzing(true);
    setAnalysisError(null);
    try {
      const res = await api.analyzeProject(activeProjectId, mode);
      await loadProject(activeProjectId);
      setActiveRoute('contradictions');
      setSelectedIssueId(res.issues[0]?.issue_id ?? null);
      showToast(
        `Analysis complete: ${res.issues.length} potential issue${res.issues.length === 1 ? '' : 's'} flagged across ${res.scenesAnalyzed} scenes.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Analysis request failed.';
      setAnalysisError(msg);
      showToast(msg);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleUpdateSettings = async (patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
    try {
      const res = await api.updateSettings(patch);
      setSettings(res.settings);
    } catch {
      showToast('Failed to persist settings.');
    }
  };

  const handleJumpToScene = (sceneId: string) => {
    setSelectedSceneId(sceneId);
    setActiveRoute('analyzer');
  };

  const handleOpenIssue = (issueId: string) => {
    setSelectedIssueId(issueId);
    setActiveRoute('contradictions');
  };

  const handleOpenCorrectionStudio = (issueId: string) => {
    setSelectedIssueId(issueId);
    setActiveRoute('corrections');
  };

  const handleJumpToCharacter = (name: string) => {
    setSelectedCharacterName(name);
    setActiveRoute('characters');
  };

  const handleApplyIssueAction = async (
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
  ) => {
    if (!activeProjectId) return;
    await api.updateIssue(activeProjectId, issueId, payload);
    await loadProject(activeProjectId);
  };

  const handleChatMessagesChange = (messages: ChatMessage[]) => {
    setProjectData((prev) => (prev ? { ...prev, chatMessages: messages } : prev));
  };

  const openIssueCount =
    projectData?.issues.filter((i) => i.status === 'Needs Review').length ?? 0;

  return (
    <MotionConfig reducedMotion="user">
      {showIntro && <CinematicIntro onComplete={handleCompleteIntro} />}

      <div className="min-h-screen flex bg-slate-50 text-slate-900 dark:bg-[#0B0F19] dark:text-slate-100">
        <Sidebar
          activeRoute={activeRoute}
          onSelect={setActiveRoute}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          openIssueCount={openIssueCount}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar
            projects={projects}
            activeProjectId={activeProjectId}
            onSelectProject={(id) => handleSelectProject(id, false)}
            onOpenSearch={() => setSearchOpen(true)}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            theme={settings.theme}
            onToggleTheme={() =>
              handleUpdateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
            }
            issues={projectData?.issues ?? []}
            onOpenIssue={handleOpenIssue}
            onNavigate={setActiveRoute}
          />

          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
            {loading ? (
              <div className="space-y-4">
                <div className="h-32 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800/70" />
                <div className="grid grid-cols-2 gap-4 md:grid-cols-6">
                  {Array.from({ length: 6 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="h-20 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800/70"
                    />
                  ))}
                </div>
              </div>
            ) : bootError ? (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-700 dark:text-rose-300">
                {bootError}
              </div>
            ) : !projectData ? (
              <ProjectsView
                projects={projects}
                counts={counts}
                activeProjectId={activeProjectId}
                onSelectProject={handleSelectProject}
                onCreateProject={handleCreateProject}
                onDeleteProject={handleDeleteProject}
                onResetDemo={handleResetDemo}
              />
            ) : (
              <AnimatePresence mode="wait">
                <motion.div
                  key={`${activeRoute}-${projectData.project.id}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                >
                  {activeRoute === 'overview' && (
                    <OverviewView
                      totalProjects={projects.length}
                      data={projectData}
                      onNavigate={setActiveRoute}
                      onOpenIssue={handleOpenIssue}
                      onRunAnalysis={handleRunAnalysis}
                      analyzing={analyzing}
                    />
                  )}
                  {activeRoute === 'projects' && (
                    <ProjectsView
                      projects={projects}
                      counts={counts}
                      activeProjectId={activeProjectId}
                      onSelectProject={handleSelectProject}
                      onCreateProject={handleCreateProject}
                      onDeleteProject={handleDeleteProject}
                      onResetDemo={handleResetDemo}
                    />
                  )}
                  {activeRoute === 'upload' && (
                    <UploadView
                      projectId={projectData.project.id}
                      projectName={projectData.project.name}
                      episodes={projectData.episodes}
                      onRefresh={() => loadProject(projectData.project.id)}
                      onNavigate={setActiveRoute}
                    />
                  )}
                  {activeRoute === 'analyzer' && (
                    <AnalyzerView
                      project={projectData.project}
                      episodes={projectData.episodes}
                      scenes={projectData.scenes}
                      selectedSceneId={selectedSceneId}
                      onSelectScene={setSelectedSceneId}
                      onRunAnalysis={handleRunAnalysis}
                      analyzing={analyzing}
                      analysisError={analysisError}
                    />
                  )}
                  {activeRoute === 'characters' && (
                    <CharactersView
                      projectId={projectData.project.id}
                      characters={projectData.characters}
                      issues={projectData.issues}
                      initialCharacterName={selectedCharacterName}
                      onJumpToScene={handleJumpToScene}
                      onOpenIssue={handleOpenIssue}
                    />
                  )}
                  {activeRoute === 'timeline' && (
                    <TimelineView
                      episodes={projectData.episodes}
                      scenes={projectData.scenes}
                      issues={projectData.issues}
                      onJumpToScene={handleJumpToScene}
                      onOpenIssue={handleOpenIssue}
                    />
                  )}
                  {activeRoute === 'contradictions' && (
                    <ContradictionsView
                      issues={projectData.issues}
                      selectedIssueId={selectedIssueId}
                      onSelectIssue={setSelectedIssueId}
                      onOpenCorrectionStudio={handleOpenCorrectionStudio}
                      onJumpToScene={handleJumpToScene}
                    />
                  )}
                  {activeRoute === 'corrections' && (
                    <CorrectionStudioView
                      issues={projectData.issues}
                      history={projectData.correctionHistory}
                      selectedIssueId={selectedIssueId}
                      onSelectIssue={setSelectedIssueId}
                      onApplyAction={handleApplyIssueAction}
                    />
                  )}
                  {activeRoute === 'graph' && (
                    <KnowledgeGraphView
                      episodes={projectData.episodes}
                      scenes={projectData.scenes}
                      onJumpToScene={handleJumpToScene}
                    />
                  )}
                  {activeRoute === 'reports' && <ReportsView data={projectData} />}
                  {activeRoute === 'assistant' && (
                    <AssistantView
                      projectId={projectData.project.id}
                      projectName={projectData.project.name}
                      messages={projectData.chatMessages}
                      voiceEnabled={settings.voiceEnabled}
                      onToggleVoice={() =>
                        handleUpdateSettings({ voiceEnabled: !settings.voiceEnabled })
                      }
                      onMessagesChange={handleChatMessagesChange}
                      onJumpToScene={handleJumpToScene}
                    />
                  )}
                  {activeRoute === 'settings' && (
                    <SettingsView
                      settings={settings}
                      geminiConfigured={geminiConfigured}
                      onUpdateSettings={handleUpdateSettings}
                      onReplayIntro={() => setShowIntro(true)}
                      onResetDemo={handleResetDemo}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            )}
          </main>
        </div>
      </div>

      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        projectId={activeProjectId}
        issues={projectData?.issues ?? []}
        characters={projectData?.characters ?? []}
        onJumpToScene={handleJumpToScene}
        onJumpToIssue={handleOpenIssue}
        onJumpToCharacter={handleJumpToCharacter}
      />

      {/* Subtle transient feedback toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="fixed bottom-5 right-5 z-50 max-w-sm rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-xl"
            role="status"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
