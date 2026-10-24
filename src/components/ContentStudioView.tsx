import React, { useState, useMemo } from 'react';
import { ContentOutput, ContentStudioItem, CommandView, AgentId, ContentPerformance } from '../types';
import { TrustBadge } from './TrustBadge';
import { 
  PenTool, 
  Copy, 
  Check, 
  ShieldCheck, 
  Calendar as CalendarIcon, 
  Filter, 
  BarChart2,
  Sparkles,
  ThumbsUp,
  Eye,
  X,
  Edit3,
  RotateCcw,
  Send,
  Search,
  CheckCircle2,
  Clock,
  Layers,
  ChevronRight,
  Plus
} from 'lucide-react';

interface ContentStudioViewProps {
  contentOutput?: ContentOutput;
  onSelectView: (view: CommandView) => void;
  onShowToast: (title: string, message?: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  onApproveStage?: (stageId: AgentId, feedback?: string) => void;
}

const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const DEFAULT_CONTENT_TYPES = [
  'Authority Teardown',
  'Case Study Breakdown',
  'Contrarian Perspective',
  'Step-by-Step Framework',
  'Pain Diagnostic',
  'Mistake Analysis',
  'Client Transformation'
];

const ALTERNATIVE_HOOKS = [
  '90% of founders solve the wrong bottleneck first. Here is the diagnostic matrix:',
  'The reason your conversion rate stalled has nothing to do with ad spend:',
  'We audited 24 B2B sales pipelines last month. 3 recurring leaks stood out:',
  'Stop pitching before discovery. Use this 3-question consultative diagnostic instead:',
  'If you want 2-3 enterprise clients in the next 30 days, do NOT send cold spam:',
  'How one minor offer repositioning doubled qualified replies in 72 hours:'
];

export const ContentStudioView: React.FC<ContentStudioViewProps> = ({
  contentOutput,
  onSelectView,
  onShowToast,
  onApproveStage,
}) => {
  // Calendar weekly dates generator
  const weekDays = useMemo(() => {
    const curr = new Date();
    const currentDay = curr.getDay(); // 0 = Sun, 1 = Mon ...
    const distanceToMon = currentDay === 0 ? -6 : 1 - currentDay;
    const mon = new Date(curr);
    mon.setDate(curr.getDate() + distanceToMon);

    return DAYS_OF_WEEK.map((dayName, idx) => {
      const d = new Date(mon);
      d.setDate(mon.getDate() + idx);
      return {
        dayName,
        dateStr: d.toISOString().split('T')[0],
        formattedDate: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        dayNumber: idx + 1,
      };
    });
  }, []);

  // Internal state of rich ContentStudioItems
  const [items, setItems] = useState<ContentStudioItem[]>(() => {
    const rawList = contentOutput?.calendar || contentOutput?.sevenDayPlan || [];
    if (rawList.length > 0) {
      return rawList.map((raw: any, idx: number) => {
        const dayInfo = weekDays[idx % 7] || weekDays[0];
        const hookText = raw.hook || raw.title || 'Why most operators fail at this step:';
        const topicText = raw.topic || raw.title || `Day ${idx + 1} Strategic Asset`;
        const ctaText = raw.cta || 'Comment "PLAYBOOK" or reply for the breakdown.';
        const bodyContent = raw.content || raw.caption || `${hookText}\n\nHere are the 3 non-obvious factors that separate winners:\n1. Precision targeting\n2. Frictionless execution\n3. High-integrity follow-through\n\n${ctaText}`;

        return {
          id: raw.id || `content-item-${idx + 1}`,
          date: raw.date || dayInfo.dateStr,
          day: dayInfo.dayName,
          dayNumber: idx + 1,
          platform: raw.platform || (idx % 2 === 0 ? 'LinkedIn' : 'X'),
          contentType: raw.contentType || DEFAULT_CONTENT_TYPES[idx % DEFAULT_CONTENT_TYPES.length],
          topic: topicText,
          hook: hookText,
          content: bodyContent,
          cta: ctaText,
          status: (raw.status as any) || (idx === 0 ? 'APPROVED' : idx < 3 ? 'READY' : 'DRAFT'),
          performance: idx === 0 ? { views: 1420, likes: 88, comments: 24, shares: 12, clicks: 45, leads: 3 } : undefined,
        };
      });
    }

    // Default 7-day starter items matching Mon-Sun
    return weekDays.map((dayInfo, idx) => ({
      id: `content-item-${idx + 1}`,
      date: dayInfo.dateStr,
      day: dayInfo.dayName,
      dayNumber: idx + 1,
      platform: idx % 2 === 0 ? 'LinkedIn' : 'X',
      contentType: DEFAULT_CONTENT_TYPES[idx % DEFAULT_CONTENT_TYPES.length],
      topic: `${dayInfo.dayName} High-Intent Authority Play`,
      hook: ALTERNATIVE_HOOKS[idx % ALTERNATIVE_HOOKS.length],
      content: `${ALTERNATIVE_HOOKS[idx % ALTERNATIVE_HOOKS.length]}\n\nIn our client benchmarks, teams waste weeks optimizing peripheral metrics while ignoring their primary constraint.\n\n3 principles for execution:\n• Focus on real problems\n• Zero fabricated claims\n• Direct one-to-one consultative value\n\nComment below to get the diagnostic breakdown.`,
      cta: 'Comment "AUDIT" or DM for the free 1-page assessment.',
      status: idx === 0 ? 'APPROVED' : idx < 3 ? 'READY' : 'DRAFT',
      performance: idx === 0 ? { views: 1180, likes: 64, comments: 19, shares: 8, clicks: 32, leads: 2 } : undefined,
    }));
  });

  // Filters & Search
  const [platformFilter, setPlatformFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [contentTypeFilter, setContentTypeFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewMode, setViewMode] = useState<'calendar' | 'grid'>('calendar');

  // Interactive Edit & Modal states
  const [editingItem, setEditingItem] = useState<ContentStudioItem | null>(null);
  const [activeItemDetails, setActiveItemDetails] = useState<ContentStudioItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Performance Logger Modal
  const [activePerformanceModalId, setActivePerformanceModalId] = useState<string | null>(null);

  // Filtered Items
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (platformFilter !== 'ALL' && item.platform.toLowerCase() !== platformFilter.toLowerCase()) {
        return false;
      }
      if (statusFilter !== 'ALL' && item.status !== statusFilter) {
        return false;
      }
      if (contentTypeFilter !== 'ALL' && item.contentType !== contentTypeFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          item.topic.toLowerCase().includes(q) ||
          item.hook.toLowerCase().includes(q) ||
          item.content.toLowerCase().includes(q) ||
          item.cta.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [items, platformFilter, statusFilter, contentTypeFilter, searchQuery]);

  // Actions
  const handleCopyPost = (item: ContentStudioItem) => {
    const formatted = `[${item.platform.toUpperCase()}] ${item.topic}\n\nHook:\n${item.hook}\n\nContent:\n${item.content}\n\nCTA:\n${item.cta}`;
    navigator.clipboard.writeText(formatted);
    setCopiedId(item.id);
    onShowToast('Post Copied to Clipboard', 'Ready to paste directly into your publishing scheduler.', 'success');
    setTimeout(() => setCopiedId(null), 2500);
  };

  const handleApprove = (itemId: string) => {
    setItems((prev) =>
      prev.map((it) => (it.id === itemId ? { ...it, status: 'APPROVED' } : it))
    );
    onApproveStage?.('content', 'Content post approved in Content Studio');
    onShowToast('Content Approved', 'Post marked as APPROVED and ready for scheduled release.', 'success');
  };

  const handleMarkPublished = (itemId: string) => {
    setItems((prev) =>
      prev.map((it) => (it.id === itemId ? { ...it, status: 'PUBLISHED' } : it))
    );
    onShowToast('Marked as Published', 'Post recorded as published manually on your channel.', 'success');
  };

  const handleRegenerateHook = (itemId: string) => {
    const randomHook = ALTERNATIVE_HOOKS[Math.floor(Math.random() * ALTERNATIVE_HOOKS.length)];
    setItems((prev) =>
      prev.map((it) => {
        if (it.id === itemId) {
          const updatedContent = `${randomHook}\n\n${it.content.split('\n\n').slice(1).join('\n\n') || it.content}`;
          return {
            ...it,
            hook: randomHook,
            content: updatedContent,
            status: it.status === 'APPROVED' ? 'READY' : it.status,
          };
        }
        return it;
      })
    );
    onShowToast('Hook Re-Crafted', 'Alternative high-converting angle applied.', 'info');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;

    setItems((prev) =>
      prev.map((it) => (it.id === editingItem.id ? editingItem : it))
    );
    setEditingItem(null);
    onShowToast('Post Saved', 'Your edits have been successfully committed.', 'success');
  };

  const handleUpdatePerformance = (itemId: string, perf: Partial<ContentPerformance>) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id === itemId) {
          return {
            ...it,
            performance: {
              ...(it.performance || { views: 0, likes: 0, comments: 0, shares: 0, clicks: 0, leads: 0 }),
              ...perf,
            },
          };
        }
        return it;
      })
    );
    onShowToast('Performance Logged', 'Actual post analytics updated.', 'success');
  };

  // Status badge styling helper
  const getStatusBadge = (status: ContentStudioItem['status']) => {
    switch (status) {
      case 'PUBLISHED':
        return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30';
      case 'APPROVED':
        return 'bg-teal-500/20 text-teal-300 border-teal-500/30';
      case 'READY':
        return 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30';
      case 'DRAFT':
        return 'bg-amber-500/20 text-amber-300 border-amber-500/30';
      case 'IDEA':
      default:
        return 'bg-slate-800 text-slate-300 border-slate-700';
    }
  };

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Safety Notice: Zero Automated Posting */}
      <div className="p-4 rounded-2xl bg-sky-500/10 border border-sky-500/30 flex items-start gap-3 text-xs text-sky-200">
        <ShieldCheck className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold text-sky-300">
            Publishing Guardrail: Controlled Manual Distribution
          </p>
          <p className="leading-relaxed text-sky-200/90">
            The Content Studio engineers authoritative organic hooks, pain teardowns, and case studies. Posts are never automatically blasted to external APIs without your manual review and publishing.
          </p>
        </div>
      </div>

      {/* Header & Mode Switch */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-xl md:text-2xl font-bold text-white flex items-center gap-2.5">
              <PenTool className="w-6 h-6 text-sky-400" />
              Content Studio & Weekly Editorial Calendar
            </h1>
            <TrustBadge type="AI-GENERATED" />
          </div>
          <p className="text-xs text-slate-400">
            Mon–Sun weekly content engine designed to build compounding authority and drive qualified discovery.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="bg-slate-900 border border-slate-750 p-1 rounded-xl flex items-center gap-1">
            <button
              onClick={() => setViewMode('calendar')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'calendar'
                  ? 'bg-sky-600 text-white shadow-md shadow-sky-600/20'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <CalendarIcon className="w-3.5 h-3.5" />
              <span>Mon–Sun Calendar</span>
            </button>
            <button
              onClick={() => setViewMode('grid')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-sky-600 text-white shadow-md shadow-sky-600/20'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Card Grid</span>
            </button>
          </div>

          <button
            onClick={() => onSelectView('content')}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 border border-slate-700 text-slate-300 hover:text-white text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-sky-400" />
            <span>Content Agent</span>
          </button>
        </div>
      </div>

      {/* KPI Overview Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-750">
          <span className="text-[11px] font-semibold text-slate-400">Total Posts</span>
          <div className="text-xl font-bold text-white mt-1">{items.length}</div>
        </div>
        <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-750">
          <span className="text-[11px] font-semibold text-slate-400">Approved</span>
          <div className="text-xl font-bold text-teal-400 mt-1">
            {items.filter((i) => i.status === 'APPROVED').length}
          </div>
        </div>
        <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-750">
          <span className="text-[11px] font-semibold text-slate-400">Published</span>
          <div className="text-xl font-bold text-emerald-400 mt-1">
            {items.filter((i) => i.status === 'PUBLISHED').length}
          </div>
        </div>
        <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-750">
          <span className="text-[11px] font-semibold text-slate-400">Ready for Review</span>
          <div className="text-xl font-bold text-indigo-400 mt-1">
            {items.filter((i) => i.status === 'READY').length}
          </div>
        </div>
        <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-750 col-span-2 sm:col-span-1">
          <span className="text-[11px] font-semibold text-slate-400">Drafts / Ideas</span>
          <div className="text-xl font-bold text-amber-400 mt-1">
            {items.filter((i) => i.status === 'DRAFT' || i.status === 'IDEA').length}
          </div>
        </div>
      </div>

      {/* Search & Filters Bar */}
      <div className="p-4 rounded-2xl bg-slate-900 border border-slate-750 space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by topic, hook, content, or CTA..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs bg-slate-950 border border-slate-800 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 text-xs text-slate-400">
              <Filter className="w-3.5 h-3.5" />
              <span>Platform:</span>
            </div>
            <select
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-slate-950 border border-slate-800 rounded-xl text-slate-200 focus:outline-none focus:border-sky-500"
            >
              <option value="ALL">All Platforms</option>
              <option value="LinkedIn">LinkedIn</option>
              <option value="X">X (Twitter)</option>
              <option value="Instagram">Instagram</option>
              <option value="YouTube">YouTube</option>
              <option value="Email">Email</option>
            </select>

            <div className="flex items-center gap-1 text-xs text-slate-400 ml-2">
              <span>Status:</span>
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-slate-950 border border-slate-800 rounded-xl text-slate-200 focus:outline-none focus:border-sky-500"
            >
              <option value="ALL">All Statuses</option>
              <option value="IDEA">IDEA</option>
              <option value="DRAFT">DRAFT</option>
              <option value="READY">READY</option>
              <option value="APPROVED">APPROVED</option>
              <option value="PUBLISHED">PUBLISHED</option>
            </select>

            <div className="flex items-center gap-1 text-xs text-slate-400 ml-2">
              <span>Type:</span>
            </div>
            <select
              value={contentTypeFilter}
              onChange={(e) => setContentTypeFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-slate-950 border border-slate-800 rounded-xl text-slate-200 focus:outline-none focus:border-sky-500"
            >
              <option value="ALL">All Types</option>
              {DEFAULT_CONTENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 1. WEEKLY MON-SUN CALENDAR VIEW */}
      {viewMode === 'calendar' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
            {weekDays.map((dayInfo) => {
              const dayItems = filteredItems.filter(
                (it) => it.date === dayInfo.dateStr || it.day === dayInfo.dayName
              );

              return (
                <div
                  key={dayInfo.dayName}
                  className="rounded-2xl bg-slate-900 border border-slate-750 flex flex-col min-h-[380px] overflow-hidden"
                >
                  {/* Day Header */}
                  <div className="p-3 bg-slate-850/80 border-b border-slate-750 flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                        {dayInfo.dayName.slice(0, 3)}
                      </h4>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {dayInfo.formattedDate}
                      </span>
                    </div>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-sky-400 font-bold font-mono">
                      {dayItems.length}
                    </span>
                  </div>

                  {/* Day Posts List */}
                  <div className="p-2 space-y-2 flex-1 overflow-y-auto">
                    {dayItems.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center p-4 text-center text-slate-500 text-[11px] italic">
                        No posts scheduled
                      </div>
                    ) : (
                      dayItems.map((item) => (
                        <div
                          key={item.id}
                          onClick={() => setActiveItemDetails(item)}
                          className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-sky-500/40 transition-all cursor-pointer space-y-2 group shadow-sm"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] font-bold text-sky-400 uppercase tracking-wider">
                              {item.platform}
                            </span>
                            <span
                              className={`text-[9px] px-1.5 py-0.2 rounded font-bold border uppercase tracking-wider ${getStatusBadge(
                                item.status
                              )}`}
                            >
                              {item.status}
                            </span>
                          </div>

                          <h5 className="text-xs font-semibold text-slate-100 line-clamp-2 group-hover:text-sky-300 transition-colors">
                            {item.topic}
                          </h5>

                          <p className="text-[11px] text-slate-400 italic line-clamp-2">
                            "{item.hook}"
                          </p>

                          {/* Quick action buttons on card */}
                          <div className="pt-2 border-t border-slate-850 flex items-center justify-between">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingItem(item);
                              }}
                              className="text-[10px] text-slate-400 hover:text-white flex items-center gap-1"
                              title="Edit post"
                            >
                              <Edit3 className="w-3 h-3 text-sky-400" />
                              <span>Edit</span>
                            </button>

                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCopyPost(item);
                              }}
                              className="text-[10px] text-slate-400 hover:text-white flex items-center gap-1"
                              title="Copy post text"
                            >
                              {copiedId === item.id ? (
                                <Check className="w-3 h-3 text-emerald-400" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                              <span>Copy</span>
                            </button>

                            {item.status !== 'APPROVED' && item.status !== 'PUBLISHED' && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleApprove(item.id);
                                }}
                                className="text-[10px] text-teal-400 hover:text-teal-300 font-bold"
                              >
                                Approve
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. CARD GRID VIEW */}
      {viewMode === 'grid' && (
        <div className="space-y-4">
          {filteredItems.length === 0 ? (
            <div className="p-12 rounded-2xl bg-slate-900 border border-dashed border-slate-800 text-center space-y-3">
              <CalendarIcon className="w-10 h-10 text-slate-500 mx-auto" />
              <h3 className="text-base font-semibold text-slate-200">No Matching Content Items</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Adjust your platform, status, or search filters to view scheduled posts.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  className="p-5 rounded-2xl bg-slate-900 border border-slate-750 flex flex-col justify-between hover:border-slate-700 transition-all shadow-md space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-sky-400">
                          {item.day || 'Scheduled'} • {item.date}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-medium">
                          {item.platform}
                        </span>
                      </div>
                      <span
                        className={`text-[9px] px-2 py-0.5 rounded font-bold border uppercase tracking-wider ${getStatusBadge(
                          item.status
                        )}`}
                      >
                        {item.status}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                        {item.contentType}
                      </span>
                      <h4 className="text-sm font-bold text-white mt-1">
                        {item.topic}
                      </h4>
                    </div>

                    {/* Hook Box */}
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Opening Hook:</span>
                      <p className="text-xs text-slate-200 font-medium leading-relaxed italic">
                        "{item.hook}"
                      </p>
                    </div>

                    {/* Content Preview */}
                    <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Content Draft:</span>
                      <p className="text-xs text-slate-300 leading-relaxed line-clamp-3 whitespace-pre-line">
                        {item.content}
                      </p>
                    </div>

                    {/* CTA Box */}
                    <div className="p-2.5 rounded-xl bg-slate-950/40 border border-slate-800 text-[11px] text-slate-300">
                      <span className="font-bold text-sky-300">CTA: </span>
                      {item.cta}
                    </div>

                    {/* Performance Badge if present */}
                    {item.performance && (
                      <div className="p-2 rounded-xl bg-slate-850 border border-slate-800 text-[11px] flex items-center justify-between text-slate-300">
                        <span className="flex items-center gap-1 text-slate-400">
                          <Eye className="w-3 h-3" /> {item.performance.views} views
                        </span>
                        <span className="font-bold text-emerald-400">
                          +{item.performance.leads} Leads
                        </span>
                      </div>
                    )}
                  </div>

                  {/* REQUIRED BUTTONS: Edit, Regenerate, Copy, Approve, Mark Published */}
                  <div className="pt-3 border-t border-slate-800 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => setEditingItem(item)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white text-xs font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3 text-sky-400" />
                        <span>Edit</span>
                      </button>

                      <button
                        onClick={() => handleRegenerateHook(item.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white text-xs font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                        title="Re-craft hook angle"
                      >
                        <RotateCcw className="w-3 h-3 text-amber-400" />
                        <span>Regenerate</span>
                      </button>

                      <button
                        onClick={() => handleCopyPost(item)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white text-xs font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        {copiedId === item.id ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedId === item.id ? 'Copied' : 'Copy'}</span>
                      </button>

                      {item.status !== 'APPROVED' && item.status !== 'PUBLISHED' && (
                        <button
                          onClick={() => handleApprove(item.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-teal-600/25 hover:bg-teal-600 text-teal-200 hover:text-white text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer"
                        >
                          <ThumbsUp className="w-3 h-3" />
                          <span>Approve</span>
                        </button>
                      )}

                      {item.status !== 'PUBLISHED' && (
                        <button
                          onClick={() => handleMarkPublished(item.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600/25 hover:bg-emerald-600 text-emerald-200 hover:text-white text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer ml-auto"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Mark Published</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* DETAIL MODAL (WHEN CLICKING POST IN CALENDAR) */}
      {activeItemDetails && (
        <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="w-full max-w-2xl bg-slate-900 border border-slate-750 rounded-2xl shadow-2xl overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-bold text-sky-400">
                  {activeItemDetails.day} • {activeItemDetails.date}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-medium">
                  {activeItemDetails.platform}
                </span>
                <span
                  className={`text-[9px] px-2 py-0.5 rounded font-bold border uppercase tracking-wider ${getStatusBadge(
                    activeItemDetails.status
                  )}`}
                >
                  {activeItemDetails.status}
                </span>
              </div>
              <button
                onClick={() => setActiveItemDetails(null)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  {activeItemDetails.contentType}
                </span>
                <h3 className="text-lg font-bold text-white mt-0.5">
                  {activeItemDetails.topic}
                </h3>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Opening Hook:</span>
                <p className="text-sm text-sky-300 font-semibold italic">
                  "{activeItemDetails.hook}"
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Full Post Content:</span>
                <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-line">
                  {activeItemDetails.content}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-950/40 border border-slate-800 text-xs text-slate-300">
                <span className="font-bold text-sky-400">Call to Action: </span>
                {activeItemDetails.cta}
              </div>
            </div>

            {/* Modal Controls */}
            <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setEditingItem(activeItemDetails);
                    setActiveItemDetails(null);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5 text-sky-400" />
                  <span>Edit Content</span>
                </button>

                <button
                  onClick={() => handleRegenerateHook(activeItemDetails.id)}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                  <span>Regenerate Hook</span>
                </button>

                <button
                  onClick={() => handleCopyPost(activeItemDetails)}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                {activeItemDetails.status !== 'APPROVED' && activeItemDetails.status !== 'PUBLISHED' && (
                  <button
                    onClick={() => {
                      handleApprove(activeItemDetails.id);
                      setActiveItemDetails((prev) => (prev ? { ...prev, status: 'APPROVED' } : null));
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                    <span>Approve</span>
                  </button>
                )}

                {activeItemDetails.status !== 'PUBLISHED' && (
                  <button
                    onClick={() => {
                      handleMarkPublished(activeItemDetails.id);
                      setActiveItemDetails((prev) => (prev ? { ...prev, status: 'PUBLISHED' } : null));
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Mark Published</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EDIT MODAL */}
      {editingItem && (
        <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="w-full max-w-2xl bg-slate-900 border border-slate-750 rounded-2xl shadow-2xl overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-sky-400" />
                Edit Content Item ({editingItem.id})
              </h3>
              <button
                onClick={() => setEditingItem(null)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-slate-400 font-medium">Platform</label>
                  <select
                    value={editingItem.platform}
                    onChange={(e) => setEditingItem({ ...editingItem, platform: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  >
                    <option value="LinkedIn">LinkedIn</option>
                    <option value="X">X (Twitter)</option>
                    <option value="Instagram">Instagram</option>
                    <option value="YouTube">YouTube</option>
                    <option value="Email">Email</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-slate-400 font-medium">Content Type</label>
                  <select
                    value={editingItem.contentType}
                    onChange={(e) => setEditingItem({ ...editingItem, contentType: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  >
                    {DEFAULT_CONTENT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-slate-400 font-medium">Scheduled Date</label>
                  <input
                    type="date"
                    value={editingItem.date}
                    onChange={(e) => setEditingItem({ ...editingItem, date: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2 text-white"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-slate-400 font-medium">Topic / Strategic Theme</label>
                <input
                  type="text"
                  value={editingItem.topic}
                  onChange={(e) => setEditingItem({ ...editingItem, topic: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2 text-white"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-slate-400 font-medium">Opening Hook</label>
                <textarea
                  rows={2}
                  value={editingItem.hook}
                  onChange={(e) => setEditingItem({ ...editingItem, hook: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white resize-none"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-slate-400 font-medium">Post Content / Body Draft</label>
                <textarea
                  rows={5}
                  value={editingItem.content}
                  onChange={(e) => setEditingItem({ ...editingItem, content: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white resize-none"
                  required
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-slate-400 font-medium">Call to Action (CTA)</label>
                  <input
                    type="text"
                    value={editingItem.cta}
                    onChange={(e) => setEditingItem({ ...editingItem, cta: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2 text-white"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-slate-400 font-medium">Status</label>
                  <select
                    value={editingItem.status}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        status: e.target.value as ContentStudioItem['status'],
                      })
                    }
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  >
                    <option value="IDEA">IDEA</option>
                    <option value="DRAFT">DRAFT</option>
                    <option value="READY">READY</option>
                    <option value="APPROVED">APPROVED</option>
                    <option value="PUBLISHED">PUBLISHED</option>
                  </select>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
