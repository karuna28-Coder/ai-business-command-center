import React, { useState, useRef, useEffect } from 'react';
import { 
  BusinessBrief, 
  AgentOutputs, 
  LeadItem, 
  CommandTask, 
  ChatMessage, 
  CommandView,
  BusinessMetricEntry,
  ExperimentItem,
  AssumptionItem,
  DecisionLogItem
} from '../types';
import { 
  BrainCircuit, 
  Send, 
  Sparkles, 
  Copy, 
  Check, 
  User, 
  Bot, 
  ShieldCheck, 
  Layers, 
  RefreshCw 
} from 'lucide-react';

interface AIAssistantViewProps {
  brief: BusinessBrief;
  outputs: AgentOutputs;
  leadsList: LeadItem[];
  tasks: CommandTask[];
  onSelectView: (view: CommandView) => void;
  onShowToast: (title: string, message?: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  metrics?: BusinessMetricEntry[];
  experiments?: ExperimentItem[];
  assumptions?: AssumptionItem[];
  decisions?: DecisionLogItem[];
}

const DEFAULT_PROMPTS = [
  'What should I do next?',
  'What is the biggest risk right now?',
  'How can I get my first 2 clients faster?',
  'Which experiment should I run first?',
  'What is currently blocking progress?',
  'Summarize what we have validated so far',
  'Which leads need follow-up?'
];

export const AIAssistantView: React.FC<AIAssistantViewProps> = ({
  brief,
  outputs,
  leadsList,
  tasks,
  onSelectView,
  onShowToast,
  metrics = [],
  experiments = [],
  assumptions = [],
  decisions = []
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: `Hello! I am your **AI Business Command Assistant**.\n\nI am grounded in your live Business Brief, 8 AI agent stages, verified leads in your CRM, and active Task Board.\n\nAsk me for real-time recommendations, task prioritization, or messaging reviews!`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      groundedSources: ['Business Brief', 'Shared Pipeline State'],
    },
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = async (textToSend?: string) => {
    const query = (textToSend || inputValue).trim();
    if (!query || isSending) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages(prev => [...prev, userMsg]);
    setInputValue('');
    setIsSending(true);

    try {
      const res = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: query,
          brief,
          outputs,
          leadsList,
          tasks,
          metrics,
          experiments,
          assumptions,
          decisions
        }),
      });

      if (!res.ok) {
        throw new Error(`Server returned ${res.status}`);
      }

      const data = await res.json();
      const assistantMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: data.reply || 'Analysis completed.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        groundedSources: data.groundedSources || ['Business Brief', 'Pipeline State'],
      };
      setMessages(prev => [...prev, assistantMsg]);
    } catch (err: any) {
      console.warn('Chat error, using deterministic assistant response:', err);
      // Fallback state-aware response
      const assistantMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: `Based on your live pipeline:\n\n• **Active Venture**: ${brief.whatISell || 'Configure your Business Brief'}\n• **Target Audience**: ${brief.whoItIsFor || 'Defined in Brief'}\n• **Verified Leads**: ${leadsList.length} contacts\n• **Open Tasks**: ${tasks.filter(t => t.status !== 'done').length} pending\n\nYour highest priority recommendation: Complete and approve the active stage in your Business Health Pipeline.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        groundedSources: ['Business Brief', 'Local CRM State'],
      };
      setMessages(prev => [...prev, assistantMsg]);
    } finally {
      setIsSending(false);
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    onShowToast('Copied to Clipboard', 'Assistant answer copied.', 'success');
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-4xl mx-auto h-[calc(100vh-5rem)] flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-slate-800 shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-violet-500/20 text-violet-400 border border-violet-500/30">
            <BrainCircuit className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              AI Business Command Assistant
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Executive AI advisor grounded in your live business data, pipeline stages, and verified leads.
            </p>
          </div>
        </div>

        <span className="hidden sm:inline-flex text-xs px-2.5 py-1 rounded-full bg-slate-800 text-slate-300 font-medium">
          Zero Hallucinations Policy
        </span>
      </div>

      {/* Suggested Quick Prompt Chips */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 shrink-0 scrollbar-none">
        {DEFAULT_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            onClick={() => handleSendMessage(prompt)}
            disabled={isSending}
            className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white text-xs whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-3 h-3 text-violet-400" />
            <span>{prompt}</span>
          </button>
        ))}
      </div>

      {/* Messages List Area */}
      <div className="flex-1 overflow-y-auto space-y-4 pr-2 scrollbar-thin scrollbar-thumb-slate-800">
        {messages.map((msg) => {
          const isUser = msg.role === 'user';

          return (
            <div
              key={msg.id}
              className={`flex gap-3 text-xs leading-relaxed ${isUser ? 'justify-end' : 'justify-start'}`}
            >
              {!isUser && (
                <div className="w-8 h-8 rounded-xl bg-violet-500/20 border border-violet-500/30 flex items-center justify-center text-violet-300 shrink-0 mt-0.5">
                  <Bot className="w-4 h-4" />
                </div>
              )}

              <div
                className={`max-w-2xl p-4 rounded-2xl space-y-2 ${
                  isUser
                    ? 'bg-indigo-600 text-white rounded-br-sm'
                    : 'bg-slate-900 border border-slate-800 text-slate-200 rounded-bl-sm'
                }`}
              >
                <div className="whitespace-pre-wrap">{msg.content}</div>

                {/* Grounded sources badge if assistant */}
                {!isUser && msg.groundedSources && msg.groundedSources.length > 0 && (
                  <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                    <span className="font-semibold text-violet-300">Grounded in:</span>
                    {msg.groundedSources.map((src, i) => (
                      <span key={i} className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                        {src}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between pt-1 text-[10px] text-slate-400">
                  <span>{msg.timestamp}</span>
                  {!isUser && (
                    <button
                      onClick={() => handleCopy(msg.id, msg.content)}
                      className="text-slate-400 hover:text-white flex items-center gap-1 transition-colors"
                      title="Copy response"
                    >
                      {copiedId === msg.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
                          <span className="text-emerald-400">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {isUser && (
                <div className="w-8 h-8 rounded-xl bg-indigo-600/30 border border-indigo-500/30 flex items-center justify-center text-indigo-300 shrink-0 mt-0.5">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          );
        })}

        {isSending && (
          <div className="flex gap-3 text-xs justify-start items-center text-slate-400">
            <div className="w-8 h-8 rounded-xl bg-violet-500/20 border border-violet-500/30 flex items-center justify-center text-violet-300 shrink-0">
              <RefreshCw className="w-4 h-4 animate-spin" />
            </div>
            <span className="italic">Analyzing live pipeline context and synthesized data...</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Field Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSendMessage();
        }}
        className="pt-2 shrink-0 flex items-center gap-3"
      >
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder="Ask anything about your business, next steps, leads, or tasks..."
          disabled={isSending}
          className="flex-1 bg-slate-900 border border-slate-800 rounded-2xl px-4 py-3 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-violet-500 shadow-inner"
        />
        <button
          type="submit"
          disabled={!inputValue.trim() || isSending}
          className="px-5 py-3 rounded-2xl bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-white font-bold text-xs shadow-lg shadow-violet-600/25 transition-all flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">Ask AI</span>
        </button>
      </form>
    </div>
  );
};
