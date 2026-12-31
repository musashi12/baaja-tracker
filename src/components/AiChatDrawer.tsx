import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X, ArrowUp, ArrowUpRight, ExternalLink } from 'lucide-react';
import { IMPACT_META, type ImpactType } from '../../shared/baajaCatalog';
import {
  sendChat,
  streamChat,
  type ChatApiResponse,
  type ChatMessageInput,
} from '../lib/api';
import { MOTION } from '../lib/motion';
import { CopyButton, Kbd, StatusDot, TextShimmer } from './ui/Primitives';

interface AiChatDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pendingQuestion: string | null;
  onConsumePendingQuestion: () => void;
  projectCount: number;
  onSelectProjectId: (projectId: string) => void;
  onNotify?: (title: string, detail?: string) => void;
}

interface UiMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  matchedProjects?: ChatApiResponse['matchedProjects'];
  matchedFilings?: ChatApiResponse['matchedFilings'];
  mode?: ChatApiResponse['mode'];
  model?: string;
  streaming?: boolean;
}

const STARTER_PROMPTS = [
  {
    label: 'AI data centers & §2107',
    prompt: 'How does §2107 affect AI data centers and ratepayer protection?',
  },
  {
    label: 'Texas tracked projects',
    prompt: 'What projects are tracked in Texas and how does BAAJA impact them?',
  },
  {
    label: 'Nuclear & §1501 caps',
    prompt: 'Which nuclear projects benefit from §1501 and Title I NEPA caps?',
  },
  {
    label: 'Upcoming FERC & NEPA deadlines',
    prompt: 'What are the next major FERC and NEPA statutory deadlines?',
  },
];

const SLASH_COMMANDS = [
  {
    cmd: '/datacenters',
    title: 'AI Data Centers (§2107)',
    prompt: 'How does §2107 affect AI data centers and grid cost allocation?',
  },
  {
    cmd: '/texas',
    title: 'Texas Projects Overview',
    prompt: 'Summarize all tracked BAAJA projects in Texas and their latest filings.',
  },
  {
    cmd: '/nuclear',
    title: 'Nuclear & SMR Pipeline',
    prompt: 'Which nuclear and SMR projects are tracked and how does BAAJA speed them up?',
  },
  {
    cmd: '/transmission',
    title: 'Interstate Transmission (§2101)',
    prompt: 'Which transmission corridors benefit from FERC §2101 backstop siting?',
  },
  {
    cmd: '/deadlines',
    title: 'Statutory Rollout Deadlines',
    prompt: 'List the next upcoming statutory deadlines and agency rulemakings under BAAJA.',
  },
  {
    cmd: '/litigation',
    title: '150-Day Litigation Cap',
    prompt: 'Which tracked projects are most affected by the 150-day litigation cap and Title IV?',
  },
];

function renderInlineSpans(text: string): React.ReactNode[] {
  // Highlight bold, italic, and statutory section citations (§2107, P.L. 119-155)
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|§\s?\d+[a-z0-9\-]*|P\.L\.\s?\d+-\d+)/gi);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-[#111315]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic text-[#4B5056]">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (/^(§\s?\d+|P\.L\.\s?\d+-\d+)/i.test(part)) {
      return (
        <span
          key={idx}
          className="inline-block font-mono-tabular text-[11px] font-medium px-1.5 py-0.5 mx-0.5 rounded bg-[#0F766E]/[0.08] text-[#0F766E] align-baseline"
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function renderEditorialAnswer(text: string) {
  const lines = text.split('\n');
  const blocks: React.ReactNode[] = [];
  let bulletBuffer: string[] = [];

  const flushBullets = (keyPrefix: string) => {
    if (bulletBuffer.length === 0) return;
    blocks.push(
      <ul key={`ul-${keyPrefix}`} className="space-y-1.5 my-2 pl-0.5">
        {bulletBuffer.map((item, idx) => (
          <li key={idx} className="flex items-start gap-2 text-[12.5px] leading-relaxed text-[#2A2E33]">
            <span className="w-1 h-1 rounded-full bg-[#0F766E] mt-2 shrink-0" />
            <span className="flex-1">{renderInlineSpans(item)}</span>
          </li>
        ))}
      </ul>
    );
    bulletBuffer = [];
  };

  lines.forEach((rawLine, i) => {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushBullets(`empty-${i}`);
      return;
    }

    const bulletMatch = trimmed.match(/^[-•*]\s+(.+)$/);
    if (bulletMatch) {
      bulletBuffer.push(bulletMatch[1]);
      return;
    }

    flushBullets(`line-${i}`);

    const headingMatch = trimmed.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch) {
      blocks.push(
        <h4
          key={`h-${i}`}
          className="font-serif-editorial text-[15px] font-medium text-[#111315] mt-3 mb-1 first:mt-0"
        >
          {headingMatch[1]}
        </h4>
      );
      return;
    }

    blocks.push(
      <p key={`p-${i}`} className="text-[12.5px] leading-[1.65] text-[#2A2E33] my-1.5 first:mt-0 last:mb-0">
        {renderInlineSpans(trimmed)}
      </p>
    );
  });

  flushBullets('end');
  return blocks;
}

export const AiChatDrawer: React.FC<AiChatDrawerProps> = ({
  open,
  onOpenChange,
  pendingQuestion,
  onConsumePendingQuestion,
  projectCount,
  onSelectProjectId,
  onNotify,
}) => {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [slashIndex, setSlashIndex] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const slashOpen = input.startsWith('/') && !input.includes(' ');
  const filteredSlash = useMemo(() => {
    if (!slashOpen) return [];
    const q = input.toLowerCase();
    return SLASH_COMMANDS.filter(
      (c) =>
        c.cmd.toLowerCase().includes(q) || c.title.toLowerCase().includes(q)
    );
  }, [slashOpen, input]);

  useEffect(() => {
    setSlashIndex(0);
  }, [input]);

  // Auto-grow composer textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [input, open]);

  useEffect(() => {
    if (open) {
      const t = window.setTimeout(() => textareaRef.current?.focus(), 90);
      return () => window.clearTimeout(t);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onOpenChange]);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: loading ? 'auto' : 'smooth',
    });
  }, [messages, loading]);

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const ask = useCallback(
    async (question: string, baseHistory?: UiMessage[]) => {
      const trimmed = question.trim();
      if (!trimmed || loading) return;

      const history = baseHistory ?? messages;
      const now = Date.now();
      const userMsg: UiMessage = {
        id: `u-${now}`,
        role: 'user',
        content: trimmed,
      };
      const assistantId = `a-${now}`;
      const placeholderAssistant: UiMessage = {
        id: assistantId,
        role: 'assistant',
        content: '',
        streaming: true,
      };

      const nextHistory = [...history, userMsg];
      setMessages([...nextHistory, placeholderAssistant]);
      setInput('');
      setLoading(true);

      const apiMessages: ChatMessageInput[] = nextHistory.map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const controller = new AbortController();
      abortRef.current = controller;
      let receivedAnyToken = false;

      try {
        await streamChat(
          apiMessages,
          {
            onMeta: (meta) => {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        mode: meta.mode,
                        model: meta.model,
                        matchedProjects: meta.matchedProjects,
                        matchedFilings: meta.matchedFilings,
                      }
                    : m
                )
              );
            },
            onToken: (delta) => {
              receivedAnyToken = true;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, content: m.content + delta } : m
                )
              );
            },
            onDone: () => {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, streaming: false } : m
                )
              );
            },
          },
          controller.signal
        );
      } catch {
        if (controller.signal.aborted) {
          setMessages((prev) =>
            receivedAnyToken
              ? prev.map((m) =>
                  m.id === assistantId ? { ...m, streaming: false } : m
                )
              : prev.filter((m) => m.id !== assistantId)
          );
        } else if (!receivedAnyToken) {
          try {
            const res = await sendChat(apiMessages);
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? {
                      ...m,
                      content: res.reply,
                      matchedProjects: res.matchedProjects,
                      matchedFilings: res.matchedFilings,
                      mode: res.mode,
                      model: res.model,
                      streaming: false,
                    }
                  : m
              )
            );
          } catch {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? {
                      ...m,
                      content:
                        'Unable to reach the analyst API right now. Please try again in a moment.',
                      streaming: false,
                    }
                  : m
              )
            );
          }
        } else {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, streaming: false } : m
            )
          );
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId && m.streaming ? { ...m, streaming: false } : m
          )
        );
        setLoading(false);
      }
    },
    [loading, messages]
  );

  // Trigger programmatically dispatched questions (from ⌘K or Project Drawer)
  useEffect(() => {
    if (open && pendingQuestion && !loading) {
      const q = pendingQuestion;
      onConsumePendingQuestion();
      void ask(q);
    }
  }, [open, pendingQuestion, loading, onConsumePendingQuestion, ask]);

  const handleRetryLast = () => {
    if (loading || messages.length === 0) return;
    const lastUserIdx = [...messages]
      .reverse()
      .findIndex((m) => m.role === 'user');
    if (lastUserIdx === -1) return;
    const actualIdx = messages.length - 1 - lastUserIdx;
    const prompt = messages[actualIdx].content;
    const prior = messages.slice(0, actualIdx);
    void ask(prompt, prior);
  };

  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (slashOpen && filteredSlash.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashIndex((i) => (i + 1) % filteredSlash.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashIndex((i) => (i - 1 + filteredSlash.length) % filteredSlash.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        const picked = filteredSlash[slashIndex];
        if (picked) void ask(picked.prompt);
        return;
      }
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void ask(input);
    }
  };

  const activeStreamingMsg = useMemo(
    () => messages.find((m) => m.streaming),
    [messages]
  );

  const followUpSuggestions = useMemo(() => {
    const lastAssistant = [...messages]
      .reverse()
      .find((m) => m.role === 'assistant');
    if (!lastAssistant) return [];
    const firstProj = lastAssistant.matchedProjects?.[0];
    const suggestions: string[] = [];
    if (firstProj) {
      suggestions.push(`Compare ${firstProj.name} before & after BAAJA`);
    }
    suggestions.push('What are the next FERC deadlines?');
    suggestions.push('Which states have the most potential-acceleration projects?');
    return suggestions.slice(0, 2);
  }, [messages]);

  return (
    <>
      {/* Refined Floating Trigger Pill */}
      <AnimatePresence>
        {!open && (
          <motion.button
            initial={{ opacity: 0, y: 12, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.94 }}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.97 }}
            transition={MOTION.snappy}
            onClick={() => onOpenChange(true)}
            className="fixed bottom-6 right-6 z-40 inline-flex items-center gap-2.5 px-4 py-2.5 rounded-full bg-[#111315] text-white text-xs font-medium shadow-[0_12px_32px_rgba(17,19,21,0.24)] border border-white/10 hover:bg-[#1C2024] transition-colors cursor-pointer"
            aria-label="Open AI data analyst chat"
          >
            <span>Ask BAAJA AI</span>
            <kbd className="hidden sm:inline-flex items-center justify-center px-1.5 h-4 rounded bg-white/12 font-mono-tabular text-[10px] text-white/75">
              ⌘J
            </kbd>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Spring-Animated Slide-Over Analyst Sheet */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex justify-end bg-[#111315]/22 backdrop-blur-[2px]"
            onClick={() => onOpenChange(false)}
          >
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={MOTION.smooth}
              className="w-full max-w-[460px] bg-white h-full border-l border-[#E6E4DD] shadow-[-16px_0_48px_rgba(17,19,21,0.12)] flex flex-col"
              onClick={(e) => e.stopPropagation()}
              aria-label="BAAJA AI Data Analyst"
            >
              {/* Header */}
              <div className="px-5 py-4 border-b border-[#EFECE6] flex items-center justify-between gap-3 bg-white">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#111315] leading-tight">
                    BAAJA Data Analyst
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-[#666A70] mt-0.5">
                    <StatusDot status={loading ? 'syncing' : 'live'} />
                    <span className="truncate">
                      {loading
                        ? activeStreamingMsg?.content
                          ? 'Streaming live analysis'
                          : 'Querying live catalog'
                        : `Grounded in ${projectCount} projects & filings`}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {messages.length > 0 && (
                    <motion.button
                      whileTap={{ scale: 0.94 }}
                      transition={MOTION.snappy}
                      onClick={() => {
                        abortRef.current?.abort();
                        setLoading(false);
                        setMessages([]);
                      }}
                      title="New conversation"
                      className="px-2 py-1.5 rounded-lg text-[11px] font-medium text-[#666A70] hover:text-[#111315] hover:bg-[#F3F2EE] transition-colors cursor-pointer"
                    >
                      Clear
                    </motion.button>
                  )}
                  <button
                    onClick={() => onOpenChange(false)}
                    className="p-1.5 rounded-lg text-[#666A70] hover:text-[#111315] hover:bg-[#F3F2EE] transition-colors cursor-pointer"
                    aria-label="Close AI chat"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Conversation Thread */}
              <div
                ref={scrollRef}
                className="flex-1 overflow-y-auto editorial-scroll px-5 py-5 space-y-6"
              >
                {messages.length === 0 ? (
                  <div className="space-y-6 pt-3">
                    <div className="space-y-2">
                      <p className="font-serif-editorial text-[24px] font-medium text-[#111315] leading-snug tracking-tight">
                        Ask anything about the BAAJA dataset.
                      </p>
                      <p className="text-xs text-[#666A70] leading-relaxed">
                        Every answer cites specific tracked infrastructure projects,
                        enacted statutory sections (P.L. 119-155), and live Federal
                        Register notices.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <div className="text-[11px] font-medium text-[#8A8E94]">
                        Suggested research prompts
                      </div>
                      {STARTER_PROMPTS.map((item, idx) => (
                        <motion.button
                          key={item.label}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ ...MOTION.gentle, delay: idx * 0.04 }}
                          whileHover={{ x: 2 }}
                          whileTap={{ scale: 0.99 }}
                          onClick={() => void ask(item.prompt)}
                          className="group w-full text-left px-3.5 py-3 rounded-xl bg-[#FAFAF8] border border-[#EAE8E2] hover:border-[#111315]/25 hover:bg-white transition-all cursor-pointer flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-[#111315]">
                              {item.label}
                            </div>
                            <div className="text-[11px] text-[#666A70] truncate mt-0.5">
                              {item.prompt}
                            </div>
                          </div>
                          <ArrowUpRight className="w-3.5 h-3.5 text-[#8A8E94] group-hover:text-[#0F766E] transition-colors shrink-0" />
                        </motion.button>
                      ))}
                    </div>

                    <p className="pt-2 text-[11px] text-[#8A8E94]">
                      Tip: type <span className="font-mono-tabular text-[#575B61]">/</span> in
                      the box below for quick sector commands.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {messages.map((msg, idx) => {
                      const isLastAssistant =
                        msg.role === 'assistant' && idx === messages.length - 1;

                      if (msg.role === 'user') {
                        return (
                          <motion.div
                            key={msg.id}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={MOTION.snappy}
                            className="flex justify-end"
                          >
                            <div className="max-w-[86%] rounded-2xl rounded-br-md bg-[#111315] text-white px-3.5 py-2.5 text-[12.5px] leading-relaxed shadow-xs">
                              {msg.content}
                            </div>
                          </motion.div>
                        );
                      }

                      if (msg.streaming && !msg.content) {
                        return (
                          <motion.div
                            key={msg.id}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={MOTION.gentle}
                            className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#FAFAF8] border border-[#ECEAE4] text-xs w-fit"
                          >
                            <StatusDot status="syncing" />
                            <TextShimmer>
                              Scanning projects, statutes &amp; Federal Register filings…
                            </TextShimmer>
                          </motion.div>
                        );
                      }

                      return (
                        <motion.div
                          key={msg.id}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={MOTION.gentle}
                          className="space-y-3"
                        >
                          {/* Editorial Answer Card */}
                          <div className="rounded-2xl bg-[#FAFAF8] border border-[#ECEAE4] px-4 py-3.5">
                            <div className="space-y-1">
                              {renderEditorialAnswer(msg.content)}
                            </div>

                            {/* Answer Utility Strip */}
                            <div className="mt-3 pt-2.5 border-t border-[#ECEAE4] flex items-center justify-between gap-2">
                              <span className="font-mono-tabular text-[10.5px] text-[#8A8E94]">
                                {msg.mode === 'llm' && msg.model
                                  ? msg.streaming
                                    ? `${msg.model} · streaming`
                                    : msg.model
                                  : msg.streaming
                                  ? 'Streaming grounded analysis'
                                  : 'Grounded dataset analysis'}
                              </span>
                              {!msg.streaming && (
                                <div className="flex items-center gap-1">
                                  <CopyButton
                                    value={msg.content}
                                    label="Copy"
                                    onCopied={() => onNotify?.('Copied analyst brief')}
                                  />
                                  {isLastAssistant && !loading && (
                                    <button
                                      type="button"
                                      onClick={handleRetryLast}
                                      className="rounded-md px-1.5 py-1 text-[11px] font-medium text-[#666A70] hover:text-[#111315] hover:bg-[#F3F2EE] transition-colors cursor-pointer"
                                    >
                                      Retry
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Cited Project Source Cards */}
                          {msg.matchedProjects && msg.matchedProjects.length > 0 && (
                            <div className="space-y-1.5">
                              <div className="text-[10.5px] font-medium text-[#8A8E94] px-0.5">
                                Referenced projects ({msg.matchedProjects.length})
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                {msg.matchedProjects.map((p) => {
                                  const impact =
                                    IMPACT_META[p.impactType as ImpactType];
                                  return (
                                    <motion.button
                                      key={p.id}
                                      whileHover={{ y: -1 }}
                                      whileTap={{ scale: 0.98 }}
                                      transition={MOTION.snappy}
                                      onClick={() => {
                                        onOpenChange(false);
                                        onSelectProjectId(p.id);
                                      }}
                                      className="group flex items-start justify-between gap-2 p-2.5 rounded-xl bg-white border border-[#E6E4DD] hover:border-[#0F766E]/45 hover:shadow-[0_2px_10px_rgba(15,118,110,0.08)] text-left transition-all cursor-pointer"
                                    >
                                      <div className="min-w-0">
                                        <div className="flex items-center gap-1.5">
                                          <span
                                            className="w-1.5 h-1.5 rounded-full shrink-0"
                                            style={{
                                              backgroundColor:
                                                impact?.color ?? '#0F766E',
                                            }}
                                          />
                                          <span className="text-[11.5px] font-medium text-[#111315] group-hover:text-[#0F766E] truncate transition-colors">
                                            {p.name}
                                          </span>
                                        </div>
                                        <div className="font-mono-tabular text-[10px] text-[#8A8E94] mt-0.5 pl-3">
                                          {p.states.join(', ')}
                                          {impact ? ` · ${impact.shortLabel}` : ''}
                                        </div>
                                      </div>
                                      <ArrowUpRight className="w-3.5 h-3.5 text-[#8A8E94] group-hover:text-[#0F766E] shrink-0 mt-0.5 transition-colors" />
                                    </motion.button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* Official Federal Register Citation Cards */}
                          {msg.matchedFilings && msg.matchedFilings.length > 0 && (
                            <div className="space-y-1.5">
                              <div className="text-[10.5px] font-medium text-[#8A8E94] px-0.5">
                                Official Federal Register sources
                              </div>
                              <div className="space-y-1.5">
                                {msg.matchedFilings.slice(0, 3).map((f) => (
                                  <a
                                    key={f.documentNumber}
                                    href={f.htmlUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="group flex items-start justify-between gap-2.5 p-2.5 rounded-xl bg-white border border-[#E6E4DD] hover:border-[#0F766E]/45 transition-colors"
                                  >
                                    <div className="min-w-0">
                                      <p className="text-[11.5px] font-medium text-[#111315] group-hover:text-[#0F766E] line-clamp-1">
                                        {f.title}
                                      </p>
                                      <div className="font-mono-tabular text-[10px] text-[#8A8E94] mt-0.5">
                                        {f.publicationDate} · FR {f.documentNumber}
                                      </div>
                                    </div>
                                    <ExternalLink className="w-3 h-3 text-[#8A8E94] group-hover:text-[#0F766E] shrink-0 mt-0.5" />
                                  </a>
                                ))}
                              </div>
                            </div>
                          )}
                        </motion.div>
                      );
                    })}

                    {/* Follow-up chips */}
                    {!loading && followUpSuggestions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {followUpSuggestions.map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => void ask(s)}
                            className="px-2.5 py-1.5 rounded-full bg-white border border-[#E6E4DD] hover:border-[#111315]/30 text-[11px] text-[#575B61] hover:text-[#111315] transition-colors cursor-pointer"
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Elevated Multi-Line Composer + Slash Command Menu */}
              <div className="relative p-3.5 border-t border-[#EFECE6] bg-white">
                <AnimatePresence>
                  {slashOpen && filteredSlash.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.98 }}
                      transition={MOTION.snappy}
                      className="absolute bottom-full left-3.5 right-3.5 mb-2 rounded-xl bg-white border border-[#E4E1DA] shadow-[0_12px_32px_rgba(17,19,21,0.12)] p-1.5 z-20"
                    >
                      <div className="px-2 py-1 text-[10px] font-medium text-[#8A8E94]">
                        Quick research commands
                      </div>
                      {filteredSlash.map((item, idx) => (
                        <button
                          key={item.cmd}
                          type="button"
                          onMouseEnter={() => setSlashIndex(idx)}
                          onClick={() => void ask(item.prompt)}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                            idx === slashIndex
                              ? 'bg-[#F4F3EE] text-[#111315]'
                              : 'text-[#575B61] hover:bg-[#FAFAF8]'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="font-mono-tabular text-[11px] font-semibold text-[#0F766E]">
                              {item.cmd}
                            </span>
                            <span className="text-xs font-medium text-[#111315] ml-2">
                              {item.title}
                            </span>
                          </div>
                          <ArrowUpRight className="w-3 h-3 text-[#8A8E94] shrink-0" />
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void ask(input);
                  }}
                  className="rounded-2xl bg-[#F8F8F6] border border-[#E6E4DD] focus-within:border-[#111315]/50 focus-within:bg-white transition-all p-2"
                >
                  <textarea
                    ref={textareaRef}
                    rows={1}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleComposerKeyDown}
                    placeholder="Ask about a project, state, §2107, or type /…"
                    className="w-full resize-none bg-transparent px-2 py-1 text-xs text-[#111315] placeholder:text-[#8A8E94] focus:outline-none leading-relaxed"
                  />
                  <div className="flex items-center justify-between gap-2 pt-1 px-1">
                    <div className="flex items-center gap-2 text-[10.5px] text-[#8A8E94]">
                      <span className="inline-flex items-center gap-1">
                        <Kbd>/</Kbd>
                        <span>Commands</span>
                      </span>
                      <span className="hidden sm:inline-flex items-center gap-1">
                        <Kbd>↵</Kbd>
                        <span>Send</span>
                      </span>
                    </div>

                    {loading ? (
                      <motion.button
                        key="stop-btn"
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        transition={MOTION.snappy}
                        onClick={handleStop}
                        className="h-7 px-2.5 rounded-xl bg-[#111315] text-white text-[11px] font-medium hover:bg-[#23272B] transition-colors cursor-pointer shrink-0"
                        aria-label="Stop generating"
                      >
                        Stop
                      </motion.button>
                    ) : (
                      <motion.button
                        key="send-btn"
                        type="submit"
                        whileTap={{ scale: 0.92 }}
                        transition={MOTION.snappy}
                        disabled={!input.trim()}
                        className="w-7 h-7 rounded-xl bg-[#111315] text-white flex items-center justify-center hover:bg-[#23272B] disabled:opacity-30 transition-opacity cursor-pointer shrink-0"
                        aria-label="Send question"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </motion.button>
                    )}
                  </div>
                </form>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
