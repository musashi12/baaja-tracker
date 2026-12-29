import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, X, Send, ArrowUpRight, ExternalLink } from 'lucide-react';
import { sendChat, type ChatApiResponse, type ChatMessageInput } from '../lib/api';

interface AiChatDrawerProps {
  onSelectProjectId: (projectId: string) => void;
}

interface UiMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  matchedProjects?: ChatApiResponse['matchedProjects'];
  matchedFilings?: ChatApiResponse['matchedFilings'];
  mode?: ChatApiResponse['mode'];
}

const STARTER_PROMPTS = [
  'How does §2107 affect AI data centers?',
  'What projects are tracked in Texas?',
  'Which nuclear projects benefit from §1501?',
  'What are the next FERC and NEPA deadlines?',
];

function renderFormattedText(text: string) {
  return text.split('\n').map((line, i) => {
    const parts = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
    return (
      <p key={i} className={line.trim() === '' ? 'h-2' : 'leading-relaxed'}>
        {parts.map((part, j) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return (
              <strong key={j} className="font-semibold text-[#111315]">
                {part.slice(2, -2)}
              </strong>
            );
          }
          if (part.startsWith('*') && part.endsWith('*')) {
            return (
              <em key={j} className="italic text-[#4B5056]">
                {part.slice(1, -1)}
              </em>
            );
          }
          return <React.Fragment key={j}>{part}</React.Fragment>;
        })}
      </p>
    );
  });
}

export const AiChatDrawer: React.FC<AiChatDrawerProps> = ({ onSelectProjectId }) => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, loading]);

  const ask = async (question: string) => {
    const trimmed = question.trim();
    if (!trimmed || loading) return;

    const userMsg: UiMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const apiMessages: ChatMessageInput[] = nextHistory.map((m) => ({
        role: m.role,
        content: m.content,
      }));
      const res = await sendChat(apiMessages);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.reply,
          matchedProjects: res.matchedProjects,
          matchedFilings: res.matchedFilings,
          mode: res.mode,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content: 'Unable to reach the analyst API right now. Please try again in a moment.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Minimal Floating Trigger */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-6 right-6 z-40 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#111315] text-white text-xs font-medium shadow-lg hover:bg-[#23272B] transition-all cursor-pointer"
          aria-label="Open AI data analyst chat"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#5EEAD4]" />
          <span>Ask AI</span>
        </button>
      )}

      {/* Clean Slide-Over Chat Sheet */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/20 backdrop-blur-[1px]"
          onClick={() => setOpen(false)}
        >
          <aside
            className="w-full max-w-md bg-white h-full border-l border-[#EAE9E4] shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
            aria-label="BAAJA AI Data Analyst"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-[#EFECE6] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#0F766E]" />
                <span className="text-sm font-semibold text-[#111315]">
                  Ask BAAJA Data
                </span>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg text-[#666A70] hover:text-[#111315] hover:bg-[#F3F2EE] transition-colors cursor-pointer"
                aria-label="Close AI chat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Messages */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
              {messages.length === 0 ? (
                <div className="space-y-5 pt-4">
                  <div className="space-y-1.5">
                    <p className="font-serif-editorial text-xl font-medium text-[#111315]">
                      Ask anything about the dataset.
                    </p>
                    <p className="text-xs text-[#666A70] leading-relaxed">
                      Grounded in all 47 tracked projects, BAAJA statutory sections, and live
                      Federal Register filings.
                    </p>
                  </div>

                  <div className="space-y-2">
                    {STARTER_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        onClick={() => void ask(prompt)}
                        className="w-full text-left px-3.5 py-2.5 rounded-xl bg-[#F8F8F6] border border-[#ECEBE6] text-xs text-[#111315] hover:border-[#111315]/30 transition-colors cursor-pointer"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.role === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs space-y-1 ${
                        msg.role === 'user'
                          ? 'bg-[#111315] text-white'
                          : 'bg-[#F8F8F6] border border-[#ECEBE6] text-[#2A2E33]'
                      }`}
                    >
                      {msg.role === 'user' ? (
                        <p className="leading-relaxed">{msg.content}</p>
                      ) : (
                        renderFormattedText(msg.content)
                      )}
                    </div>

                    {/* Clickable Project References */}
                    {msg.role === 'assistant' &&
                      msg.matchedProjects &&
                      msg.matchedProjects.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-2 max-w-[92%]">
                          {msg.matchedProjects.map((p) => (
                            <button
                              key={p.id}
                              onClick={() => {
                                setOpen(false);
                                onSelectProjectId(p.id);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#E5E4DF] text-[11px] font-medium text-[#111315] hover:border-[#0F766E] hover:text-[#0F766E] transition-colors cursor-pointer"
                            >
                              <span>{p.name}</span>
                              <ArrowUpRight className="w-3 h-3 opacity-60" />
                            </button>
                          ))}
                        </div>
                      )}

                    {/* Official Filing Citations */}
                    {msg.role === 'assistant' &&
                      msg.matchedFilings &&
                      msg.matchedFilings.length > 0 && (
                        <div className="mt-1.5 space-y-1 max-w-[92%]">
                          {msg.matchedFilings.slice(0, 2).map((f) => (
                            <a
                              key={f.documentNumber}
                              href={f.htmlUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="flex items-center gap-1.5 text-[11px] text-[#666A70] hover:text-[#0F766E]"
                            >
                              <ExternalLink className="w-3 h-3 shrink-0" />
                              <span className="font-mono-tabular shrink-0">
                                {f.publicationDate}
                              </span>
                              <span className="truncate">{f.title}</span>
                            </a>
                          ))}
                        </div>
                      )}
                  </div>
                ))
              )}

              {loading && (
                <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-[#F8F8F6] border border-[#ECEBE6] text-xs text-[#666A70]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0F766E] animate-pulse" />
                  Analyzing live data…
                </div>
              )}
            </div>

            {/* Input Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void ask(input);
              }}
              className="p-3.5 border-t border-[#EFECE6] bg-white"
            >
              <div className="flex items-center gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask about a state, sector, project, or section…"
                  className="flex-1 px-3.5 py-2 text-xs bg-[#F8F8F6] border border-[#EAE9E4] rounded-xl text-[#111315] placeholder:text-[#8A8E94] focus:outline-none focus:border-[#111315] focus:bg-white transition-colors"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || loading}
                  className="p-2 rounded-xl bg-[#111315] text-white hover:bg-[#23272B] disabled:opacity-35 transition-colors cursor-pointer"
                  aria-label="Send question"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          </aside>
        </div>
      )}
    </>
  );
};
