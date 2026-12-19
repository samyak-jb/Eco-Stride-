import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Leaf,
  Loader2,
  MessageSquare,
} from 'lucide-react';
import { ChatMessage } from '../types/commute';

interface ChatPanelProps {
  messages: ChatMessage[];
  isSending: boolean;
  onSendMessage: (text: string) => void;
  hasRoutes: boolean;
  isExpanded?: boolean;
  onToggleExpand?: (expanded: boolean) => void;
  forceExpanded?: boolean;
}

const STARTER_PROMPTS = [
  'Compare ways to get from Secunderabad Station to Hitech City on a student budget',
  'Which option saves the most CO2 compared to a car?',
  'Load a demo trip from IIIT Hyderabad to Charminar',
];

export function ChatPanel({
  messages,
  isSending,
  onSendMessage,
  hasRoutes,
  isExpanded,
  onToggleExpand,
  forceExpanded = false,
}: ChatPanelProps) {
  const [input, setInput] = useState('');
  const [internalExpanded, setInternalExpanded] = useState(false);
  const [hasUnread, setHasUnread] = useState(false);
  const prevMsgCountRef = useRef(messages.length);
  const bottomRef = useRef<HTMLDivElement>(null);

  const controlled = typeof isExpanded === 'boolean';
  const expanded = forceExpanded || (controlled ? isExpanded : internalExpanded);

  const setExpanded = (next: boolean) => {
    if (next) setHasUnread(false);
    if (onToggleExpand) {
      onToggleExpand(next);
    }
    if (!controlled) {
      setInternalExpanded(next);
    }
  };

  // Clear unread when expanded (including forceExpanded)
  useEffect(() => {
    if (expanded) {
      setHasUnread(false);
    }
  }, [expanded]);

  // Flag unread assistant reply if collapsed
  useEffect(() => {
    if (messages.length > prevMsgCountRef.current) {
      const latest = messages[messages.length - 1];
      if (latest?.role === 'assistant' && !expanded) {
        setHasUnread(true);
      }
    }
    prevMsgCountRef.current = messages.length;
  }, [messages, expanded]);

  useEffect(() => {
    if (expanded) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages, isSending, expanded]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSending) return;
    setInput('');
    if (!expanded) setExpanded(true);
    onSendMessage(trimmed);
  }

  // Compact rectangular bar when not in use
  if (!expanded) {
    const latestAssistant =
      messages.length > 1 && messages[messages.length - 1]?.role === 'assistant'
        ? messages[messages.length - 1]
        : null;

    return (
      <form
        onSubmit={handleSubmit}
        className="glass-card sheen-once enter-rail-3 shrink-0 rounded-[18px]! px-2.5 py-2 text-white"
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/18 bg-white/12 text-white hover:bg-white/22 transition-colors"
            aria-label="Expand Commute Assistant"
            title="Expand Commute Assistant"
          >
            {isSending ? (
              <Loader2 className="h-4 w-4 animate-spin text-emerald-300" strokeWidth={2} />
            ) : (
              <MessageSquare className="h-4 w-4 text-white/90" strokeWidth={2} />
            )}
            {hasUnread && !isSending && (
              <span
                className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[#082433]"
                aria-label="New reply"
              />
            )}
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onFocus={() => {
              if (hasUnread) setHasUnread(false);
            }}
            placeholder={
              isSending
                ? 'Analyzing commute options...'
                : hasUnread && latestAssistant
                ? 'New eco tip — click arrow to read'
                : 'Ask Commute Assistant...'
            }
            disabled={isSending}
            className="w-full min-w-0 bg-transparent text-[13px] font-medium text-white placeholder:text-white/65 focus:outline-none disabled:opacity-60"
            aria-label="Message Commute Assistant"
          />

          {input.trim() ? (
            <button
              type="submit"
              disabled={isSending}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/28 bg-white/22 text-white hover:bg-white/32 disabled:opacity-40 transition-colors"
              aria-label="Send message"
              title="Send message"
            >
              <ArrowUp className="h-4 w-4" strokeWidth={2.2} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/16 bg-white/10 text-white/85 hover:bg-white/20 hover:text-white transition-colors"
              aria-label="Open chat history"
              title="Open Commute Assistant"
            >
              <ChevronUp className="h-4 w-4" strokeWidth={2.2} />
            </button>
          )}
        </div>
      </form>
    );
  }

  return (
    <div className="glass-card sheen-once enter-rail-3 flex h-full min-h-[260px] flex-col text-white">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-white/15 px-4 py-2.5 shrink-0">
        <div className="flex items-center gap-2 text-[14px] font-semibold text-white">
          <MessageSquare className="h-4 w-4 text-white/90" strokeWidth={2} />
          <span>Commute Assistant</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1 text-[11px] font-medium text-white/75">
            <Leaf className="h-3.5 w-3.5 text-emerald-300" strokeWidth={2} />
            <span>Eco Advice</span>
          </span>
          {!forceExpanded && (
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white/80 hover:bg-white/20 hover:text-white transition-colors"
              aria-label="Minimize Commute Assistant"
              title="Minimize to compact bar"
            >
              <ChevronDown className="h-4 w-4" strokeWidth={2.2} />
            </button>
          )}
        </div>
      </div>

      {/* Message thread */}
      <div className="flex-1 overflow-y-auto custom-scroll px-4 py-3 space-y-2.5">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-white/22 border border-white/30 text-white'
                  : msg.isError
                  ? 'glass-warn text-white'
                  : 'bg-white/10 border border-white/14 text-white/95'
              }`}
            >
              <p className="whitespace-pre-wrap">{msg.content}</p>
              {msg.meta && (
                <p
                  className={`mt-1.5 text-[11px] font-medium tabular-nums ${
                    msg.role === 'user' ? 'text-white/75' : 'text-emerald-200/90'
                  }`}
                >
                  {msg.meta}
                </p>
              )}
            </div>
          </div>
        ))}

        {isSending && (
          <div className="flex justify-start">
            <div className="flex items-center gap-2 rounded-2xl border border-white/14 bg-white/10 px-3.5 py-2.5 text-[13px] text-white/85">
              <Loader2 className="h-4 w-4 animate-spin text-white/90" strokeWidth={2} />
              <span>Analyzing commute options...</span>
            </div>
          </div>
        )}

        {messages.length <= 1 && !hasRoutes && (
          <div className="pt-1 space-y-2">
            <p className="text-[11px] font-medium text-white/65">Try asking:</p>
            <div className="flex flex-col gap-1.5">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => onSendMessage(prompt)}
                  className="glass-row px-3 py-2 text-left text-[12px] font-medium text-white/90 hover:text-white"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-white/15 px-3 py-2.5 shrink-0"
      >
        <div className="flex items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-3 py-1.5 focus-within:border-white/50 focus-within:bg-white/14 transition-colors">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask e.g. Secunderabad Station to Hitech City..."
            disabled={isSending}
            className="w-full min-w-0 bg-transparent text-[13px] font-medium text-white placeholder:text-white/55 focus:outline-none disabled:opacity-60"
            aria-label="Message Commute Assistant"
          />
          <button
            type="submit"
            disabled={!input.trim() || isSending}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/18 text-white hover:bg-white/28 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            aria-label="Send message"
          >
            <ArrowUp className="h-4 w-4" strokeWidth={2.2} />
          </button>
        </div>
      </form>
    </div>
  );
}
