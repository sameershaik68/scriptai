import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Volume2, VolumeX, ArrowRight } from 'lucide-react';
import { BrandMark } from './UiPrimitives';

interface IntroProps {
  onComplete: () => void;
}

const NODE_LABELS = [
  'Characters',
  'Episodes',
  'Scenes',
  'Timeline',
  'Objects',
  'Dialogue',
  'Locations',
  'Plot Arcs',
];

export function CinematicIntro({ onComplete }: IntroProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const [scenePhase, setScenePhase] = useState<1 | 2 | 3 | 4>(1);
  const [muted, setMuted] = useState(true);
  const [exiting, setExiting] = useState(false);

  const finishIntro = () => {
    if (exiting) return;
    setExiting(true);
    setScenePhase(4);
    try {
      audioCtxRef.current?.close();
    } catch {
      // ignore
    }
    window.setTimeout(() => {
      onComplete();
    }, 520);
  };

  // Optional gentle ambient chord when user unmutes
  const toggleAudio = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    if (!nextMuted) {
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(110, ctx.currentTime);
          osc.frequency.exponentialRampToValueAtTime(146.83, ctx.currentTime + 1.8);
          gain.gain.setValueAtTime(0.001, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + 0.6);
          gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 2.8);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + 2.9);
        }
      } catch {
        // browser blocked audio
      }
    } else {
      try {
        audioCtxRef.current?.close();
      } catch {
        // ignore
      }
    }
  };

  // Respect prefers-reduced-motion
  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setScenePhase(3);
      const t = window.setTimeout(finishIntro, 1800);
      return () => window.clearTimeout(t);
    }

    const t1 = window.setTimeout(() => setScenePhase(2), 1100);
    const t2 = window.setTimeout(() => setScenePhase(3), 3100);
    const t3 = window.setTimeout(finishIntro, 5600);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, []);

  // Lightweight 60fps pseudo-3D holographic sphere & particle field
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    // Generate ambient dust particles
    const particles = Array.from({ length: 65 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.25,
      vy: (Math.random() - 0.5) * 0.25,
      r: Math.random() * 1.6 + 0.5,
      alpha: Math.random() * 0.45 + 0.15,
    }));

    // Fibonacci sphere points
    const spherePoints: Array<{ x: number; y: number; z: number; label?: string }> = [];
    const total = 44;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < total; i++) {
      const y = 1 - (i / (total - 1)) * 2;
      const radiusAtY = Math.sqrt(1 - y * y);
      const theta = goldenAngle * i;
      spherePoints.push({
        x: Math.cos(theta) * radiusAtY,
        y,
        z: Math.sin(theta) * radiusAtY,
        label: i % 5 === 0 ? NODE_LABELS[Math.floor(i / 5) % NODE_LABELS.length] : undefined,
      });
    }

    let angle = 0;
    let sweep = -0.2;

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      // Deep radial volumetric glow
      const cx = width / 2;
      const cy = height / 2;
      const grad = ctx.createRadialGradient(cx, cy, 20, cx, cy, Math.max(width, height) * 0.55);
      grad.addColorStop(0, 'rgba(59, 130, 246, 0.14)');
      grad.addColorStop(0.42, 'rgba(124, 58, 237, 0.06)');
      grad.addColorStop(1, 'rgba(7, 10, 18, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Travelling faint blue beam during Scene 1
      if (sweep < 1.25) {
        const bx = sweep * width;
        const beam = ctx.createLinearGradient(bx - 160, 0, bx + 160, 0);
        beam.addColorStop(0, 'rgba(59, 130, 246, 0)');
        beam.addColorStop(0.5, 'rgba(96, 165, 250, 0.16)');
        beam.addColorStop(1, 'rgba(59, 130, 246, 0)');
        ctx.fillStyle = beam;
        ctx.fillRect(bx - 160, 0, 320, height);
        sweep += 0.012;
      }

      // Particles
      for (const p of particles) {
        if (!reduced) {
          p.x = (p.x + p.vx + width) % width;
          p.y = (p.y + p.vy + height) % height;
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(147, 197, 253, ${p.alpha})`;
        ctx.fill();
      }

      // 3D holographic sphere
      const R = Math.min(width, height) * 0.25;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const tilt = 0.28;
      const cosT = Math.cos(tilt);
      const sinT = Math.sin(tilt);

      const projected = spherePoints.map((pt) => {
        const rx = pt.x * cosA - pt.z * sinA;
        const rz = pt.x * sinA + pt.z * cosA;
        const ry = pt.y * cosT - rz * sinT;
        const fz = pt.y * sinT + rz * cosT;
        const scale = 3.2 / (3.2 - fz * 0.85);
        return {
          sx: cx + rx * R * scale,
          sy: cy + ry * R * scale,
          z: fz,
          scale,
          label: pt.label,
        };
      });

      // Outer scanning ring
      ctx.save();
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.18, angle * 1.4, angle * 1.4 + Math.PI * 1.2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(139, 92, 246, 0.2)';
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.32, -angle * 0.9, -angle * 0.9 + Math.PI * 0.85);
      ctx.stroke();
      ctx.restore();

      // Dynamic connections between nearby nodes
      for (let i = 0; i < projected.length; i++) {
        for (let j = i + 1; j < projected.length; j++) {
          const a = projected[i];
          const b = projected[j];
          const dist = Math.hypot(a.sx - b.sx, a.sy - b.sy);
          if (dist < R * 0.72) {
            const depthAlpha = Math.max(0, (a.z + b.z + 2) / 4);
            const alpha = (1 - dist / (R * 0.72)) * 0.34 * depthAlpha;
            ctx.beginPath();
            ctx.moveTo(a.sx, a.sy);
            ctx.lineTo(b.sx, b.sy);
            ctx.strokeStyle = i % 3 === 0
              ? `rgba(139, 92, 246, ${alpha})`
              : `rgba(59, 130, 246, ${alpha})`;
            ctx.lineWidth = 0.9;
            ctx.stroke();
          }
        }
      }

      // Draw nodes and front labels
      for (const p of projected) {
        const depth = (p.z + 1) / 2;
        const radius = (p.label ? 3.2 : 1.7) * p.scale;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, radius, 0, Math.PI * 2);
        ctx.fillStyle = p.label
          ? `rgba(96, 165, 250, ${0.35 + depth * 0.65})`
          : `rgba(148, 163, 184, ${0.2 + depth * 0.5})`;
        ctx.fill();

        if (p.label && p.z > 0.25 && scenePhase === 2) {
          ctx.font = '500 11px "JetBrains Mono", monospace';
          ctx.fillStyle = `rgba(191, 219, 254, ${Math.min(0.85, depth)})`;
          ctx.fillText(p.label, p.sx + 9, p.sy + 3.5);
        }
      }

      if (!reduced) {
        angle += 0.0055;
      }
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
    };
  }, [scenePhase]);

  return (
    <motion.div
      data-testid="cinematic-intro"
      initial={{ opacity: 1 }}
      animate={{ opacity: exiting ? 0 : 1, scale: exiting ? 1.04 : 1 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#070A12] text-white"
    >
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />

      {/* Top utility controls */}
      <div className="absolute right-6 top-6 z-20 flex items-center gap-3">
        <button
          type="button"
          onClick={toggleAudio}
          aria-label={muted ? 'Unmute intro audio' : 'Mute intro audio'}
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700/70 bg-slate-900/70 text-slate-300 backdrop-blur transition-colors hover:border-blue-500/60 hover:text-white"
        >
          {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>
        <button
          type="button"
          onClick={finishIntro}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-700/70 bg-slate-900/70 px-4 text-xs font-medium text-slate-200 backdrop-blur transition-colors hover:border-blue-500/60 hover:text-white whitespace-nowrap shrink-0"
        >
          Skip Intro
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Center reveal */}
      <div className="relative z-10 flex flex-col items-center px-6 text-center">
        <AnimatePresence mode="wait">
          {scenePhase === 1 && (
            <motion.p
              key="p1"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.45 }}
              className="font-mono text-xs tracking-[0.22em] text-blue-300/80 uppercase"
            >
              Initializing Narrative Index
            </motion.p>
          )}

          {scenePhase === 2 && (
            <motion.div
              key="p2"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.45 }}
              className="space-y-2"
            >
              <p className="font-mono text-xs tracking-[0.2em] text-blue-300/90 uppercase">
                Mapping Characters · Scenes · Timelines
              </p>
              <p className="text-sm text-slate-400">
                Cross-episode retrieval matrix ready
              </p>
            </motion.div>
          )}

          {scenePhase >= 3 && (
            <motion.div
              key="p3"
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-col items-center"
            >
              <BrandMark className="mb-5 h-14 w-14" />
              <div className="relative overflow-hidden px-4 py-1">
                <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl md:text-6xl">
                  SCRIPTGUARD AI
                </h1>
                <div className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-transparent via-blue-400/35 to-transparent animate-logo-sweep" />
              </div>
              <p className="mt-4 max-w-lg text-base text-slate-300 sm:text-lg">
                Every Detail Connected. Every Story Consistent.
              </p>
              <button
                type="button"
                onClick={finishIntro}
                className="mt-8 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-500 whitespace-nowrap shrink-0"
              >
                Enter Dashboard
                <ArrowRight className="h-4 w-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
