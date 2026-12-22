import { useEffect, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, MinusCircle } from 'lucide-react';
import type { IssueSeverity, IssueStatus } from '../shared/types';

export function BrandMark({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="2"
        y="2"
        width="32"
        height="32"
        rx="8"
        className="fill-slate-900 dark:fill-[#0F172A] stroke-blue-500/60"
        strokeWidth="1.5"
      />
      <circle
        cx="18"
        cy="18"
        r="9.5"
        stroke="url(#sg-grad)"
        strokeWidth="1.5"
        strokeDasharray="4 2.5"
      />
      <path
        d="M12.5 18L18 11.5L23.5 18L18 24.5L12.5 18Z"
        stroke="#60A5FA"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="18" cy="18" r="2.2" fill="#3B82F6" />
      <defs>
        <linearGradient id="sg-grad" x1="8" y1="8" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop stopColor="#3B82F6" />
          <stop offset="1" stopColor="#7C3AED" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function AnimatedCounter({
  value,
  suffix = '',
  duration = 650,
}: {
  value: number;
  suffix?: string;
  duration?: number;
}) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setDisplay(value);
      return;
    }

    const start = performance.now();
    const from = 0;
    let frame = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(from + (value - from) * eased));
      if (t < 1) {
        frame = requestAnimationFrame(tick);
      }
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);

  return (
    <span className="tabular-nums">
      {display}
      {suffix}
    </span>
  );
}

export function SeverityText({ severity }: { severity: IssueSeverity }) {
  if (severity === 'High') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        High
      </span>
    );
  }
  if (severity === 'Medium') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        Medium
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400">
      <Info className="w-3.5 h-3.5 shrink-0" />
      Low
    </span>
  );
}

export function StatusText({ status }: { status: IssueStatus }) {
  if (status === 'Accepted' || status === 'Edited') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        {status}
      </span>
    );
  }
  if (status === 'Rejected' || status === 'Intentional') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
        <MinusCircle className="w-3.5 h-3.5 shrink-0" />
        {status}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-600 dark:text-violet-400">
      Needs Review
    </span>
  );
}

export function AiScanningOverlay({
  title,
  stage,
  steps,
  activeIndex,
}: {
  title: string;
  stage: string;
  steps?: string[];
  activeIndex?: number;
}) {
  return (
    <div
      className="relative overflow-hidden rounded-xl border border-blue-500/30 bg-white/95 dark:bg-[#111827]/95 p-8 text-center shadow-lg"
      role="status"
      aria-live="polite"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-blue-500/15 to-transparent animate-scan-sweep" />
      <div className="relative mx-auto mb-5 flex h-24 w-24 items-center justify-center">
        <div className="absolute inset-0 rounded-full border border-blue-500/25 border-t-blue-500 animate-spin" />
        <div
          className="absolute inset-2.5 rounded-full border border-violet-500/25 border-b-violet-500 animate-spin"
          style={{ animationDirection: 'reverse', animationDuration: '2.6s' }}
        />
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-500/10 text-blue-500">
          <BrandMark className="h-7 w-7" />
        </div>
      </div>
      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
      <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">{stage}</p>
      {steps && steps.length > 0 && (
        <div className="mx-auto mt-5 max-w-md space-y-1.5 text-left">
          {steps.map((label, idx) => {
            const done = (activeIndex ?? 0) > idx;
            const current = (activeIndex ?? 0) === idx;
            return (
              <div
                key={label}
                className={`flex items-center justify-between text-xs ${
                  done
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : current
                    ? 'font-medium text-blue-600 dark:text-blue-400'
                    : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                <span className="truncate">{label}</span>
                <span className="ml-3 shrink-0 font-mono text-[11px]">
                  {done ? 'Done' : current ? 'Active' : 'Pending'}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Safe inline Markdown renderer (bold, inline code, bullet lists, paragraphs).
 * Never uses dangerouslySetInnerHTML.
 */
export function SafeMarkdown({ content }: { content: string }) {
  const lines = content.split(/\r?\n/);

  const renderInline = (text: string, keyPrefix: string) => {
    const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={`${keyPrefix}-${idx}`} className="font-semibold text-slate-900 dark:text-white">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith('`') && part.endsWith('`')) {
        return (
          <code
            key={`${keyPrefix}-${idx}`}
            className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-[12px] text-blue-600 dark:text-blue-300"
          >
            {part.slice(1, -1)}
          </code>
        );
      }
      if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
        return (
          <em key={`${keyPrefix}-${idx}`} className="italic">
            {part.slice(1, -1)}
          </em>
        );
      }
      return <span key={`${keyPrefix}-${idx}`}>{part}</span>;
    });
  };

  return (
    <div className="space-y-2 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return null;
        if (trimmed.startsWith('### ')) {
          return (
            <h4 key={i} className="pt-1 font-semibold text-slate-900 dark:text-white">
              {renderInline(trimmed.slice(4), `h3-${i}`)}
            </h4>
          );
        }
        if (trimmed.startsWith('## ')) {
          return (
            <h3 key={i} className="pt-1 text-base font-semibold text-slate-900 dark:text-white">
              {renderInline(trimmed.slice(3), `h2-${i}`)}
            </h3>
          );
        }
        if (/^[-*•]\s+/.test(trimmed)) {
          return (
            <div key={i} className="flex gap-2 pl-1">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />
              <p className="flex-1">{renderInline(trimmed.replace(/^[-*•]\s+/, ''), `li-${i}`)}</p>
            </div>
          );
        }
        if (/^\d+\.\s+/.test(trimmed)) {
          const match = trimmed.match(/^(\d+\.)\s+(.*)$/);
          return (
            <div key={i} className="flex gap-2 pl-1">
              <span className="shrink-0 font-mono text-xs text-blue-500 pt-0.5">{match?.[1]}</span>
              <p className="flex-1">{renderInline(match?.[2] ?? trimmed, `ol-${i}`)}</p>
            </div>
          );
        }
        return <p key={i}>{renderInline(trimmed, `p-${i}`)}</p>;
      })}
    </div>
  );
}
