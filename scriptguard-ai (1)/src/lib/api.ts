import type {
  AppSettings,
  CharacterProfile,
  ChatCitation,
  ChatMessage,
  ContradictionIssue,
  CorrectionHistoryEntry,
  EpisodeRecord,
  HealthScoreBreakdown,
  ProjectRecord,
  RetrievalResult,
  SceneRecord,
} from '../shared/types';

export interface BootstrapResponse {
  projects: ProjectRecord[];
  settings: AppSettings;
  geminiConfigured: boolean;
  counts: Record<string, { episodes: number; scenes: number; issues: number }>;
}

export interface ProjectDetailResponse {
  project: ProjectRecord;
  episodes: EpisodeRecord[];
  scenes: SceneRecord[];
  issues: ContradictionIssue[];
  correctionHistory: CorrectionHistoryEntry[];
  chatMessages: ChatMessage[];
  health: HealthScoreBreakdown;
  characters: CharacterProfile[];
  duplicates: Array<{ sceneAId: string; sceneBId: string; similarity: number }>;
  geminiConfigured: boolean;
}

async function handleJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(
      typeof data?.error === 'string' ? data.error : `Request failed (${res.status})`
    ) as Error & { status?: number; retrievedCitations?: ChatCitation[] };
    err.status = res.status;
    if (Array.isArray(data?.retrievedCitations)) {
      err.retrievedCitations = data.retrievedCitations;
    }
    throw err;
  }
  return data as T;
}

export const api = {
  async bootstrap(): Promise<BootstrapResponse> {
    const res = await fetch('/api/bootstrap');
    return handleJson<BootstrapResponse>(res);
  },

  async getProject(projectId: string): Promise<ProjectDetailResponse> {
    const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}`);
    return handleJson<ProjectDetailResponse>(res);
  },

  async createProject(payload: {
    name: string;
    description: string;
    genre: string;
    tagline?: string;
  }): Promise<{ project: ProjectRecord }> {
    const res = await fetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return handleJson<{ project: ProjectRecord }>(res);
  },

  async deleteProject(projectId: string): Promise<{ deleted: boolean }> {
    const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}`, {
      method: 'DELETE',
    });
    return handleJson<{ deleted: boolean }>(res);
  },

  async resetDemo(): Promise<{ ok: boolean; projectId: string; projects: ProjectRecord[] }> {
    const res = await fetch('/api/demo/reset', { method: 'POST' });
    return handleJson<{ ok: boolean; projectId: string; projects: ProjectRecord[] }>(res);
  },

  async uploadScripts(
    projectId: string,
    files: File[],
    metadata: Array<{ season: number; episodeNumber: number; title: string; description: string }>
  ): Promise<{
    episodesAdded: EpisodeRecord[];
    scenesAdded: SceneRecord[];
    embeddingsGenerated: boolean;
    warnings: string[];
  }> {
    const form = new FormData();
    for (const file of files) {
      form.append('files', file);
    }
    form.append('metadata', JSON.stringify(metadata));
    const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}/upload`, {
      method: 'POST',
      body: form,
    });
    return handleJson(res);
  },

  async deleteEpisode(projectId: string, episodeId: string): Promise<void> {
    const res = await fetch(
      `/api/projects/${encodeURIComponent(projectId)}/episodes/${encodeURIComponent(episodeId)}`,
      { method: 'DELETE' }
    );
    await handleJson(res);
  },

  async analyzeProject(
    projectId: string,
    mode: 'demo' | 'gemini'
  ): Promise<{
    mode: 'demo' | 'gemini';
    issues: ContradictionIssue[];
    health: HealthScoreBreakdown;
    characters: CharacterProfile[];
    scenesAnalyzed: number;
  }> {
    const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode }),
    });
    return handleJson(res);
  },

  async searchScenes(
    projectId: string,
    payload: {
      query: string;
      episodeFilter?: number | null;
      characterFilter?: string | null;
      locationFilter?: string | null;
      topK?: number;
    }
  ): Promise<{ results: RetrievalResult[]; semanticEnabled: boolean }> {
    const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return handleJson(res);
  },

  async updateIssue(
    projectId: string,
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
  ): Promise<{
    issue: ContradictionIssue;
    historyEntry: CorrectionHistoryEntry;
    health: HealthScoreBreakdown;
  }> {
    const res = await fetch(
      `/api/projects/${encodeURIComponent(projectId)}/issues/${encodeURIComponent(issueId)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    );
    return handleJson(res);
  },

  async sendChat(
    projectId: string,
    payload: { question: string; attachmentText?: string; attachmentName?: string }
  ): Promise<{
    userMessage: ChatMessage;
    assistantMessage: ChatMessage;
    retrievalMode: string;
  }> {
    const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return handleJson(res);
  },

  async clearChat(projectId: string): Promise<void> {
    const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}/chat`, {
      method: 'DELETE',
    });
    await handleJson(res);
  },

  async updateSettings(patch: Partial<AppSettings>): Promise<{ settings: AppSettings }> {
    const res = await fetch('/api/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    return handleJson(res);
  },
};
