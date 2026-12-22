import { useRef, useState } from 'react';
import {
  Send,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Paperclip,
  Trash2,
  X,
  FileText,
  AlertCircle,
} from 'lucide-react';
import { api } from '../lib/api';
import type { ChatCitation, ChatMessage } from '../shared/types';
import { SafeMarkdown } from '../components/UiPrimitives';

interface AssistantViewProps {
  projectId: string;
  projectName: string;
  messages: ChatMessage[];
  voiceEnabled: boolean;
  onToggleVoice: () => void;
  onMessagesChange: (messages: ChatMessage[]) => void;
  onJumpToScene: (sceneId: string) => void;
}

const SUGGESTED_QUESTIONS = [
  "Does Maya's age remain consistent across all episodes?",
  'Find every scene where Maya mentions her father.',
  'Is there any conflict between Episode 2 and Episode 5?',
  'Which objects have continuity issues?',
  'Explain the most serious storyline contradiction.',
];

interface SpeechRecLike {
  lang: string;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function AssistantView({
  projectId,
  projectName,
  messages,
  voiceEnabled,
  onToggleVoice,
  onMessagesChange,
  onJumpToScene,
}: AssistantViewProps) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<{ text: string; citations?: ChatCitation[] } | null>(null);
  const [attachment, setAttachment] = useState<{ name: string; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const recRef = useRef<SpeechRecLike | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const speak = (text: string) => {
    if (!voiceEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const cleaned = text.replace(/[*`#]/g, '').slice(0, 600);
    const utt = new SpeechSynthesisUtterance(cleaned);
    utt.rate = 1.0;
    window.speechSynthesis.speak(utt);
  };

  const sendQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    setLoading(true);
    setError(null);
    setInput('');

    try {
      const res = await api.sendChat(projectId, {
        question: trimmed,
        attachmentText: attachment?.text,
        attachmentName: attachment?.name,
      });
      setAttachment(null);
      onMessagesChange([...messages, res.userMessage, res.assistantMessage]);
      speak(res.assistantMessage.content);
      window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
    } catch (err) {
      const e = err as Error & { retrievedCitations?: ChatCitation[] };
      setError({
        text: e.message || 'Unable to contact AI Assistant.',
        citations: e.retrievedCitations,
      });
    } finally {
      setLoading(false);
    }
  };

  const toggleMic = () => {
    const SR =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecLike }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecLike })
        .webkitSpeechRecognition;
    if (!SR) {
      setError({ text: 'Voice dictation is not supported in this browser.' });
      return;
    }

    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }

    try {
      const rec = new SR();
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript || '';
        if (transcript) {
          setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      recRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const handleAttachFile = async (file: File) => {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!['txt', 'md', 'fountain'].includes(ext)) {
      setError({ text: 'Attach TXT, MD, or Fountain excerpts directly in chat (use Script Upload for PDF/DOCX).' });
      return;
    }
    const text = await file.text();
    setAttachment({ name: file.name, text: text.slice(0, 12000) });
  };

  const handleClear = async () => {
    try {
      await api.clearChat(projectId);
      onMessagesChange([]);
      setError(null);
    } catch {
      setError({ text: 'Failed to clear conversation history.' });
    }
  };

  return (
    <div className="flex h-[calc(100vh-8rem)] min-h-[560px] flex-col space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            AI Assistant
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            RAG-grounded Q&amp;A for <span className="font-medium text-slate-700 dark:text-slate-300">{projectName}</span>. Answers retrieve matching scenes before reasoning.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleVoice}
            aria-label={voiceEnabled ? 'Disable spoken replies' : 'Enable spoken replies'}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium ${
              voiceEnabled
                ? 'border-blue-500 bg-blue-600/10 text-blue-600 dark:text-blue-400'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-300'
            }`}
          >
            {voiceEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            Voice Replies
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] px-3 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-rose-500"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear
          </button>
        </div>
      </div>

      {/* Chat message feed */}
      <div className="flex-1 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-5">
        {messages.length === 0 && (
          <div className="py-10 text-center space-y-4">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Ask a continuity question to retrieve matching scenes and generate a cited answer.
            </p>
            <div className="mx-auto flex max-w-2xl flex-wrap justify-center gap-2">
              {SUGGESTED_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendQuestion(q)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] px-3 py-2 text-xs text-slate-700 dark:text-slate-300 hover:border-blue-500/60 hover:text-blue-600 dark:hover:text-blue-400"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-3xl rounded-xl px-4 py-3 ${
                msg.role === 'user'
                  ? 'bg-blue-600 text-white text-sm'
                  : 'border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F19]'
              }`}
            >
              {msg.attachmentName && (
                <div className="mb-1.5 inline-flex items-center gap-1.5 text-[11px] opacity-85 font-mono">
                  <Paperclip className="h-3 w-3" />
                  {msg.attachmentName}
                </div>
              )}

              {msg.role === 'user' ? (
                <p className="leading-relaxed whitespace-pre-wrap">{msg.content}</p>
              ) : (
                <SafeMarkdown content={msg.content} />
              )}

              {/* Source Citations */}
              {msg.citations && msg.citations.length > 0 && (
                <div className="mt-3 border-t border-slate-200 dark:border-slate-800 pt-2.5 space-y-1.5">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Retrieved Script Sources
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {msg.citations.map((cit, i) => (
                      <button
                        key={`${cit.sceneId}-${i}`}
                        type="button"
                        onClick={() => onJumpToScene(cit.sceneId)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] px-2.5 py-1 font-mono text-[11px] text-blue-600 dark:text-blue-400 hover:border-blue-500"
                      >
                        <FileText className="h-3 w-3" />
                        Ep {cit.episode}, {cit.sceneLabel}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F19] px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
              Retrieving relevant scenes and generating cited response...
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 space-y-2.5 text-xs text-rose-700 dark:text-rose-300">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error.text}</span>
            </div>
            {error.citations && error.citations.length > 0 && (
              <div className="border-t border-rose-500/20 pt-2">
                <p className="mb-1.5 text-[11px] font-medium">
                  Local RAG retrieval still located these relevant scenes:
                </p>
                <div className="flex flex-wrap gap-2">
                  {error.citations.map((cit, i) => (
                    <button
                      key={`${cit.sceneId}-${i}`}
                      type="button"
                      onClick={() => onJumpToScene(cit.sceneId)}
                      className="rounded-md border border-rose-500/30 px-2 py-1 font-mono text-[11px] hover:bg-rose-500/10"
                    >
                      Ep {cit.episode}, {cit.sceneLabel}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Quick suggestions when chat already has messages */}
      {messages.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {SUGGESTED_QUESTIONS.slice(0, 4).map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => sendQuestion(q)}
              className="shrink-0 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-3 py-1.5 text-[11px] text-slate-600 dark:text-slate-300 hover:border-blue-500/60 hover:text-blue-500 whitespace-nowrap"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendQuestion(input);
        }}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-2.5 space-y-2"
      >
        {attachment && (
          <div className="flex items-center justify-between rounded-lg bg-slate-100 dark:bg-slate-800 px-3 py-1.5 text-xs">
            <span className="truncate font-mono text-blue-600 dark:text-blue-400">
              Attached: {attachment.name}
            </span>
            <button
              type="button"
              onClick={() => setAttachment(null)}
              aria-label="Remove attachment"
              className="text-slate-400 hover:text-rose-500"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        <div className="flex items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".txt,.md,.fountain"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleAttachFile(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            aria-label="Attach script excerpt"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
          >
            <Paperclip className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={toggleMic}
            aria-label={listening ? 'Stop voice input' : 'Start voice input'}
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-colors ${
              listening
                ? 'bg-rose-500/15 text-rose-500'
                : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about character ages, props, dates, or episode conflicts..."
            className="flex-1 bg-transparent px-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="Send message"
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-blue-600 px-4 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Send className="h-3.5 w-3.5" />
            Ask
          </button>
        </div>
      </form>
    </div>
  );
}
