export type IssueCategory =
  | 'Character Consistency'
  | 'Object Continuity'
  | 'Dialogue Consistency'
  | 'Timeline Consistency'
  | 'Storyline Consistency'
  | 'Location Consistency';

export type IssueSeverity = 'High' | 'Medium' | 'Low';

export type IssueStatus =
  | 'Needs Review'
  | 'Accepted'
  | 'Rejected'
  | 'Intentional'
  | 'Edited';

export interface SceneEvidenceRef {
  episode: number;
  scene: string;
  sceneId: string;
  evidence: string;
}

export interface ContradictionIssue {
  issue_id: string;
  projectId: string;
  category: IssueCategory;
  severity: IssueSeverity;
  confidence: number;
  description: string;
  scene_a: SceneEvidenceRef;
  scene_b: SceneEvidenceRef;
  reasoning: string;
  recommendation: string;
  status: IssueStatus;
  editedSuggestion?: string;
  isDemo?: boolean;
  classification?: 'Confirmed Contradiction' | 'Potential Inconsistency' | 'Plot Twist Candidate';
  createdAt: string;
  updatedAt: string;
}

export interface CorrectionHistoryEntry {
  id: string;
  projectId: string;
  issueId: string;
  action: 'Accept Suggestion' | 'Reject Suggestion' | 'Edit Suggestion' | 'Mark as Intentional' | 'Request Further Analysis';
  previousStatus: IssueStatus;
  newStatus: IssueStatus;
  note: string;
  suggestionText?: string;
  timestamp: string;
}

export interface DialogueLine {
  character: string;
  line: string;
  parenthetical?: string;
  lineNumber: number;
}

export interface SceneRecord {
  id: string;
  projectId: string;
  season: number;
  episodeNumber: number;
  episodeTitle: string;
  sceneNumber: number;
  sceneLabel: string;
  heading: string;
  location: string;
  timeOfDay: string;
  isFlashback: boolean;
  timelineReferences: string[];
  characters: string[];
  objects: string[];
  events: string[];
  dialogue: DialogueLine[];
  rawText: string;
  sourceFile: string;
  lineStart: number;
  lineEnd: number;
  pageNumber?: number;
  embedding?: number[];
}

export interface EpisodeRecord {
  id: string;
  projectId: string;
  season: number;
  episodeNumber: number;
  title: string;
  description: string;
  sourceFile: string;
  fileType: string;
  rawText: string;
  sceneIds: string[];
  uploadedAt: string;
  isDemo?: boolean;
}

export interface CharacterFact {
  fact: string;
  episode: number;
  sceneLabel: string;
  sceneId: string;
  evidence: string;
}

export interface CharacterProfile {
  name: string;
  firstAppearance: { episode: number; sceneLabel: string; sceneId: string };
  lastAppearance: { episode: number; sceneLabel: string; sceneId: string };
  episodes: number[];
  sceneCount: number;
  dialogueCount: number;
  relationships: Array<{ target: string; type: string; sharedScenes: number }>;
  importantEvents: Array<{ episode: number; sceneLabel: string; event: string; sceneId: string }>;
  dialogueHistory: Array<{ episode: number; sceneLabel: string; line: string; sceneId: string }>;
  knownFacts: CharacterFact[];
  background: string;
  timeline: Array<{ episode: number; sceneLabel: string; dateRef: string; isFlashback: boolean; summary: string; sceneId: string }>;
  issueIds: string[];
}

export interface ChatCitation {
  episode: number;
  episodeTitle: string;
  sceneLabel: string;
  sceneId: string;
  heading: string;
  snippet: string;
  score: number;
}

export interface ChatMessage {
  id: string;
  projectId: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: ChatCitation[];
  attachmentName?: string;
  timestamp: string;
  isError?: boolean;
}

export interface ProjectRecord {
  id: string;
  name: string;
  tagline: string;
  description: string;
  genre: string;
  seasonCount: number;
  isDemo: boolean;
  coverImage?: string;
  createdAt: string;
  updatedAt: string;
  lastAnalyzedAt?: string;
  analysisMode?: 'demo' | 'gemini' | 'none';
}

export interface AppSettings {
  model: 'gemini-helium' | 'gemini-3.5-flash-lite';
  topK: number;
  minScore: number;
  theme: 'dark' | 'light';
  voiceEnabled: boolean;
  autoSkipIntro: boolean;
}

export interface HealthScoreBreakdown {
  score: number;
  totalIssues: number;
  activeIssues: number;
  resolvedOrIntentional: number;
  highSeverityActive: number;
  mediumSeverityActive: number;
  lowSeverityActive: number;
  sceneCount: number;
  penalty: number;
  formulaDescription: string;
  label: 'Strong' | 'Moderate' | 'Needs Attention' | 'Critical';
}

export interface ProjectBundle {
  project: ProjectRecord;
  episodes: EpisodeRecord[];
  scenes: SceneRecord[];
  issues: ContradictionIssue[];
  correctionHistory: CorrectionHistoryEntry[];
  chatMessages: ChatMessage[];
}

export interface StoreState {
  projects: ProjectRecord[];
  episodes: EpisodeRecord[];
  scenes: SceneRecord[];
  issues: ContradictionIssue[];
  correctionHistory: CorrectionHistoryEntry[];
  chatMessages: ChatMessage[];
  settings: AppSettings;
}

export interface RetrievalResult {
  scene: SceneRecord;
  score: number;
  lexicalScore: number;
  semanticScore: number;
  matchedTerms: string[];
}

export type NavRoute =
  | 'overview'
  | 'projects'
  | 'upload'
  | 'analyzer'
  | 'characters'
  | 'timeline'
  | 'contradictions'
  | 'corrections'
  | 'graph'
  | 'reports'
  | 'assistant'
  | 'settings';
