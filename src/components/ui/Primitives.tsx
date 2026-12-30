import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useSpring } from 'motion/react';
import { Check, Copy, ArrowRight } from 'lucide-react';
import { MOTION } from '../../lib/motion';
import { STATUTES } from '../../../shared/baajaCatalog';

/* -------------------------------------------------------------------------- */
/*  AnimatedNumber — smooth spring-interpolated tabular numerals              */
/* -------------------------------------------------------------------------- */

interface AnimatedNumberProps {
  value: number;
  format?: (n: number) => string;
  className?: string;
}

export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  format = (n) => Math.round(n).toLocaleString(),
  className = '',
}) => {
  const spring = useSpring(value, { stiffness: 180, damping: 28, mass: 0.8 });
  const [display, setDisplay] = useState(() => format(value));

  useEffect(() => {
    spring.set(value);
  }, [spring, value]);

  useEffect(() => {
    return spring.on('change', (latest) => {
      setDisplay(format(latest));
    });
  }, [spring, format]);

  return <span className={`font-mono-tabular ${className}`}>{display}</span>;
};

/* -------------------------------------------------------------------------- */
/*  StatusDot — calm live pulse dot for sync & source health                  */
/* -------------------------------------------------------------------------- */

interface StatusDotProps {
  status: 'live' | 'syncing' | 'fallback' | 'inactive';
  size?: 'sm' | 'md';
}

const STATUS_COLORS: Record<StatusDotProps['status'], string> = {
  live: '#0F766E',
  syncing: '#2563EB',
  fallback: '#D97706',
  inactive: '#C9CDD3',
};

export const StatusDot: React.FC<StatusDotProps> = ({ status, size = 'sm' }) => {
  const dim = size === 'sm' ? 'w-1.5 h-1.5' : 'w-2 h-2';
  const color = STATUS_COLORS[status];
  const shouldPulse = status === 'live' || status === 'syncing';

  return (
    <span className={`relative inline-flex items-center justify-center ${dim} shrink-0`}>
      {shouldPulse && (
        <span
          className="absolute inset-0 rounded-full animate-ping opacity-40"
          style={{
            backgroundColor: color,
            animationDuration: status === 'syncing' ? '1.1s' : '2.8s',
          }}
        />
      )}
      <span
        className={`relative rounded-full ${dim}`}
        style={{ backgroundColor: color }}
      />
    </span>
  );
};

/* -------------------------------------------------------------------------- */
/*  CopyButton — icon morph Copy -> Check with spring confirmation            */
/* -------------------------------------------------------------------------- */

interface CopyButtonProps {
  value: string;
  label?: string;
  onCopied?: () => void;
  className?: string;
  size?: 'xs' | 'sm';
}

export const CopyButton: React.FC<CopyButtonProps> = ({
  value,
  label,
  onCopied,
  className = '',
  size = 'xs',
}) => {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      onCopied?.();
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in insecure contexts
    }
  };

  const iconCls = size === 'xs' ? 'w-3 h-3' : 'w-3.5 h-3.5';

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.94 }}
      transition={MOTION.snappy}
      onClick={handleCopy}
      aria-label={copied ? 'Copied' : label ? `Copy ${label}` : 'Copy'}
      className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
        copied
          ? 'text-[#0F766E] bg-[#0F766E]/[0.08]'
          : 'text-[#666A70] hover:text-[#111315] hover:bg-[#F3F2EE]'
      } ${className}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {copied ? (
          <motion.span
            key="check"
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.6, opacity: 0 }}
            transition={MOTION.snappy}
            className="inline-flex items-center"
          >
            <Check className={iconCls} />
          </motion.span>
        ) : (
          <motion.span
            key="copy"
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.6, opacity: 0 }}
            transition={MOTION.snappy}
            className="inline-flex items-center"
          >
            <Copy className={iconCls} />
          </motion.span>
        )}
      </AnimatePresence>
      {label && <span>{copied ? 'Copied' : label}</span>}
    </motion.button>
  );
};

/* -------------------------------------------------------------------------- */
/*  TextShimmer — calm travelling shimmer for active analysis/sync copy       */
/* -------------------------------------------------------------------------- */

export const TextShimmer: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => <span className={`text-shimmer font-medium ${className}`}>{children}</span>;

/* -------------------------------------------------------------------------- */
/*  Kbd — tactile keycap pill                                                 */
/* -------------------------------------------------------------------------- */

export const Kbd: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => (
  <kbd
    className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-[5px] bg-[#F5F4F0] border border-[#E4E1DA] shadow-[0_1px_0_rgba(17,19,21,0.06)] font-mono-tabular text-[10px] font-medium text-[#575B61] leading-none select-none ${className}`}
  >
    {children}
  </kbd>
);

/* -------------------------------------------------------------------------- */
/*  StatuteHoverPill — citation pill with animated hover preview card         */
/* -------------------------------------------------------------------------- */

interface StatuteHoverPillProps {
  statuteId: string;
  onSelectStatute?: (citation: string) => void;
}

export const StatuteHoverPill: React.FC<StatuteHoverPillProps> = ({
  statuteId,
  onSelectStatute,
}) => {
  const statute = STATUTES[statuteId];
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<number | null>(null);

  if (!statute) return null;

  const handleEnter = () => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    setOpen(true);
  };

  const handleLeave = () => {
    closeTimer.current = window.setTimeout(() => setOpen(false), 120);
  };

  const isImmediate = statute.effectiveTiming.toLowerCase().startsWith('immediate');

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onSelectStatute?.(statute.citation);
        }}
        onFocus={handleEnter}
        onBlur={handleLeave}
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#F6F5F1] border border-[#E8E6DF] hover:border-[#0F766E]/40 hover:bg-[#0F766E]/[0.05] hover:text-[#0F766E] font-mono-tabular text-[10.5px] font-medium text-[#4B5056] transition-colors cursor-pointer"
      >
        {statute.citation}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.97 }}
            transition={MOTION.snappy}
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-full left-0 mb-2 z-50 w-72 rounded-xl bg-white border border-[#E4E1DA] shadow-[0_12px_32px_rgba(17,19,21,0.12)] p-3.5 text-left pointer-events-auto"
          >
            <div className="flex items-center justify-between gap-2 text-[10.5px]">
              <span className="font-mono-tabular font-semibold text-[#0F766E]">
                {statute.citation}
              </span>
              <span className="inline-flex items-center gap-1 font-mono-tabular text-[#8A8E94]">
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: isImmediate ? '#0F766E' : '#D97706' }}
                />
                {statute.effectiveTiming}
              </span>
            </div>
            <p className="text-xs font-medium text-[#111315] mt-1 leading-snug">
              {statute.title}
            </p>
            <p className="text-[11px] text-[#575B61] mt-1 leading-relaxed">
              {statute.summary}
            </p>
            {onSelectStatute && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen(false);
                  onSelectStatute(statute.citation);
                }}
                className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#0F766E] hover:underline cursor-pointer"
              >
                Filter projects by {statute.citation}
                <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </span>
  );
};

/* -------------------------------------------------------------------------- */
/*  HoverExplain — editorial hover/focus provenance card for numbers & facts  */
/* -------------------------------------------------------------------------- */

interface HoverExplainProps {
  children: React.ReactNode;
  content: React.ReactNode;
  align?: 'left' | 'right' | 'center';
  side?: 'top' | 'bottom';
  widthClass?: string;
  className?: string;
}

export const HoverExplain: React.FC<HoverExplainProps> = ({
  children,
  content,
  align = 'left',
  side = 'bottom',
  widthClass = 'w-80',
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (closeTimer.current) window.clearTimeout(closeTimer.current);
    };
  }, []);

  const handleEnter = () => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    setOpen(true);
  };

  const handleLeave = () => {
    closeTimer.current = window.setTimeout(() => setOpen(false), 120);
  };

  const posSide = side === 'top' ? 'bottom-full mb-2' : 'top-full mt-2';
  const posAlign =
    align === 'right'
      ? 'right-0'
      : align === 'center'
      ? 'left-1/2 -translate-x-1/2'
      : 'left-0';

  return (
    <span
      className={`relative inline-flex items-baseline ${className}`}
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
    >
      <span
        tabIndex={0}
        onFocus={handleEnter}
        onBlur={handleLeave}
        className="cursor-help underline decoration-dotted underline-offset-4 decoration-[#C8C5BC] hover:decoration-[#0F766E] transition-colors"
      >
        {children}
      </span>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: side === 'top' ? 5 : -5, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: side === 'top' ? 4 : -4, scale: 0.98 }}
            transition={MOTION.snappy}
            onClick={(e) => e.stopPropagation()}
            role="tooltip"
            className={`absolute ${posSide} ${posAlign} z-50 ${widthClass} max-w-[calc(100vw-2rem)] rounded-xl bg-white border border-[#E4E1DA] shadow-[0_14px_36px_rgba(17,19,21,0.12)] p-3.5 text-left whitespace-normal font-sans font-normal tracking-normal text-[#2A2E33] pointer-events-auto`}
          >
            {content}
          </motion.div>
        )}
      </AnimatePresence>
    </span>
  );
};

/* -------------------------------------------------------------------------- */
/*  ExpandableText — clamped text with smooth Read more / Show less toggle    */
/* -------------------------------------------------------------------------- */

interface ExpandableTextProps {
  text: string;
  threshold?: number;
  className?: string;
}

export const ExpandableText: React.FC<ExpandableTextProps> = ({
  text,
  threshold = 190,
  className = '',
}) => {
  const [expanded, setExpanded] = useState(false);
  const needsToggle = text.length > threshold;

  return (
    <div className={className}>
      <p className={!expanded && needsToggle ? 'line-clamp-2' : ''}>{text}</p>
      {needsToggle && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setExpanded((v) => !v);
          }}
          className="mt-1 text-[11px] font-medium text-[#0F766E] hover:underline cursor-pointer"
        >
          {expanded ? 'Show less' : 'Read full abstract'}
        </button>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*  Editorial Toast Stack                                                     */
/* -------------------------------------------------------------------------- */

export interface ToastMessage {
  id: string;
  title: string;
  detail?: string;
  tone?: 'default' | 'success';
}

export function useToasts() {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3200);
  }, []);

  return { toasts, pushToast };
}

export const ToastStack: React.FC<{ toasts: ToastMessage[] }> = ({ toasts }) => (
  <div
    className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[70] flex flex-col items-center gap-2 pointer-events-none px-4"
    aria-live="polite"
  >
    <AnimatePresence>
      {toasts.map((toast) => (
        <motion.div
          key={toast.id}
          layout
          initial={{ opacity: 0, y: 14, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.96 }}
          transition={MOTION.snappy}
          className="pointer-events-auto flex items-center gap-2.5 px-3.5 py-2 rounded-full bg-[#111315] text-white text-xs shadow-[0_12px_32px_rgba(17,19,21,0.22)] border border-white/10"
        >
          <span
            className="w-1.5 h-1.5 rounded-full shrink-0"
            style={{
              backgroundColor: toast.tone === 'success' ? '#5EEAD4' : '#A1A6AE',
            }}
          />
          <span className="font-medium">{toast.title}</span>
          {toast.detail && (
            <span className="text-white/65 font-mono-tabular text-[11px]">
              {toast.detail}
            </span>
          )}
        </motion.div>
      ))}
    </AnimatePresence>
  </div>
);
