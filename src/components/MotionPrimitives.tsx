import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { motion, useReducedMotion } from 'motion/react';

export const PREMIUM_EASE = [0.16, 1, 0.3, 1] as const;

interface AnimatedNumberProps {
  value: number;
  format?: (val: number) => string;
  duration?: number;
  className?: string;
}

export function AnimatedNumber({
  value,
  format = (v) => Math.round(v).toLocaleString('ms-MY'),
  duration = 520,
  className,
}: AnimatedNumberProps) {
  const prefersReduced = useReducedMotion();
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    if (prefersReduced) {
      prevRef.current = value;
      setDisplay(value);
      return;
    }

    const from = prevRef.current;
    const to = value;
    if (from === to) return;

    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(from + (to - from) * eased);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevRef.current = to;
        setDisplay(to);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      prevRef.current = value;
    };
  }, [value, duration, prefersReduced]);

  return <span className={className}>{format(display)}</span>;
}

type SpotlightTone = 'blue' | 'magenta' | 'amber' | 'emerald' | 'rose';

const TONE_SPOTLIGHT: Record<SpotlightTone, string> = {
  blue: 'rgba(37, 99, 235, 0.13)',
  magenta: 'rgba(192, 38, 211, 0.12)',
  amber: 'rgba(217, 119, 6, 0.13)',
  emerald: 'rgba(5, 150, 105, 0.13)',
  rose: 'rgba(225, 29, 72, 0.12)',
};

interface SpotlightCardProps {
  children: ReactNode;
  tone?: SpotlightTone;
  onClick?: () => void;
  className?: string;
  delay?: number;
}

export function SpotlightCard({
  children,
  tone = 'blue',
  onClick,
  className = '',
  delay = 0,
}: SpotlightCardProps) {
  const prefersReduced = useReducedMotion();
  const cardRef = useRef<HTMLDivElement | HTMLButtonElement | null>(null);

  const handleMouseMove = (e: MouseEvent<HTMLElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
    el.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
  };

  const spotStyle = {
    '--spot-color': TONE_SPOTLIGHT[tone],
  } as CSSProperties;

  const baseClass = `spotlight-surface bg-white/80 dark:bg-[#0C1322]/74 backdrop-blur-md border border-slate-200/80 dark:border-slate-700/60 shadow-[0_2px_12px_-6px_rgba(15,23,42,0.08)] dark:shadow-[0_4px_18px_-8px_rgba(0,0,0,0.45)] rounded-xl ${className}`;

  if (onClick) {
    return (
      <motion.button
        ref={(node) => {
          cardRef.current = node;
        }}
        type="button"
        onClick={onClick}
        onMouseMove={handleMouseMove}
        style={spotStyle}
        initial={prefersReduced ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, delay, ease: PREMIUM_EASE }}
        whileHover={prefersReduced ? undefined : { y: -2 }}
        whileTap={prefersReduced ? undefined : { scale: 0.99 }}
        className={`text-left w-full ${baseClass}`}
      >
        <div className="relative z-10">{children}</div>
      </motion.button>
    );
  }

  return (
    <motion.div
      ref={(node) => {
        cardRef.current = node;
      }}
      onMouseMove={handleMouseMove}
      style={spotStyle}
      initial={prefersReduced ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay, ease: PREMIUM_EASE }}
      className={baseClass}
    >
      <div className="relative z-10">{children}</div>
    </motion.div>
  );
}

interface StudioPanelProps {
  children: ReactNode;
  className?: string;
  delay?: number;
}

export function StudioPanel({ children, className = '', delay = 0 }: StudioPanelProps) {
  const prefersReduced = useReducedMotion();
  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, delay, ease: PREMIUM_EASE }}
      className={`studio-panel bg-white/80 dark:bg-[#0C1322]/74 backdrop-blur-md border border-slate-200/80 dark:border-slate-700/60 shadow-[0_2px_12px_-6px_rgba(15,23,42,0.08)] dark:shadow-[0_4px_18px_-8px_rgba(0,0,0,0.45)] rounded-xl ${className}`}
    >
      {children}
    </motion.div>
  );
}

export function StudioTooltipContainer({
  label,
  rows,
}: {
  label?: string;
  rows: { name: string; value: string; color?: string }[];
}) {
  return (
    <div className="rounded-xl border border-white/20 bg-slate-950/78 backdrop-blur-xl px-3.5 py-2.5 shadow-[0_14px_34px_-10px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.2)] text-xs text-slate-100 min-w-[150px]">
      {label && (
        <p className="font-semibold text-slate-200 mb-1.5 border-b border-slate-800 pb-1">
          {label}
        </p>
      )}
      <div className="space-y-1">
        {rows.map((row) => (
          <div key={row.name} className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              {row.color && (
                <span
                  className="w-2 h-2 rounded-xs shrink-0"
                  style={{ backgroundColor: row.color }}
                />
              )}
              {row.name}
            </span>
            <span className="font-mono-tabular font-semibold text-white">{row.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
