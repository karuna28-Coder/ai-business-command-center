import React, { useState, useEffect } from 'react';
import { LeadItem, SalesOutput, CommandView, FollowUpStage, LeadTimelineEvent, AgentId } from '../types';
import { TrustBadge } from './TrustBadge';
import { 
  Briefcase, 
  Send, 
  Copy, 
  Check, 
  UserCheck, 
  Sparkles, 
  ExternalLink, 
  Clock, 
  ShieldCheck, 
  MessageSquare, 
  HelpCircle, 
  Plus,
  Edit3,
  ThumbsUp,
  AlertTriangle,
  RotateCcw,
  Calendar,
  X
} from 'lucide-react';

interface SalesWorkspaceViewProps {
  leadsList: LeadItem[];
  selectedLeadId?: string;
  onSelectLead: (id: string) => void;
  salesOutput?: SalesOutput;
  onRunSalesForLead: (lead: LeadItem) => void;
  isRunning: boolean;
  onUpdateLead: (leadId: string, updates: Partial<LeadItem>) => void;
  onSelectView: (view: CommandView) => void;
  onShowToast: (title: string, message?: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  onApproveStage?: (stageId: AgentId, feedback?: string) => void;
}

export const SalesWorkspaceView: React.FC<SalesWorkspaceViewProps> = ({
  leadsList,
  selectedLeadId,
  onSelectLead,
  salesOutput,
  onRunSalesForLead,
  isRunning,
  onUpdateLead,
  onSelectView,
  onShowToast,
  onApproveStage,
}) => {
  const [copiedSection, setCopiedSection] = useState<string | null>(null);
  const [outreachTone, setOutreachTone] = useState<'concise' | 'advisory' | 'proof'>('advisory');
  const [selectedObjectionTab, setSelectedObjectionTab] = useState<number>(0);
  const [isEditingMessages, setIsEditingMessages] = useState(false);
  const [isFollowUpModalOpen, setIsFollowUpModalOpen] = useState(false);

  // Active Lead Selection
  const activeLead = leadsList.find(l => l.id === selectedLeadId) || leadsList[0];

  // Local editable message state
  const [editedFirstMsg, setEditedFirstMsg] = useState('');
  const [editedFu1, setEditedFu1] = useState('');
  const [editedFu2, setEditedFu2] = useState('');
  const [editedObjection, setEditedObjection] = useState('');

  // Follow-up scheduling form state
  const [followUpDateInput, setFollowUpDateInput] = useState('');
  const [followUpMsgInput, setFollowUpMsgInput] = useState('');
  const [followUpNotesInput, setFollowUpNotesInput] = useState('');

  const objectionTabs = [
    {
      title: "No Budget Right Now",
      rebuttal: "Understood completely. We typically run a 5-day pilot scoped specifically to prove ROI before any commercial commitment. If you're open to seeing the sample deliverable with zero obligation, I can send over the 2-page brief.",
    },
    {
      title: "Just Send Me An Email",
      rebuttal: "Will do. To make sure I only send what's actually relevant to your workflow: are you currently managing this internally via spreadsheets or using an off-the-shelf SaaS tool?",
    },
    {
      title: "Already Have A Vendor",
      rebuttal: "Great that you already have coverage there! Most of our clients keep their existing setup and use us specifically for specialized overflow or speed audits. Would it make sense to connect next quarter when you do your vendor review?",
    },
    {
      title: "Too Busy To Implement",
      rebuttal: "That's exactly why we built this as a 'done-for-you' execution asset rather than another dashboard your team has to learn. We require less than 45 minutes of total founder time across the entire first 30 days.",
    }
  ];

  // Sync editable messages whenever salesOutput or activeLead changes
  useEffect(() => {
    if (salesOutput) {
      setEditedFirstMsg(salesOutput.firstContactMessage || '');
      setEditedFu1(salesOutput.followUpSequence?.[0]?.message || 'Quick follow up sharing our 1-page automation checklist.');
      setEditedFu2(salesOutput.followUpSequence?.[1]?.message || 'Closing loop with a zero-pressure permission check.');
      setEditedObjection(objectionTabs[selectedObjectionTab]?.rebuttal || '');
    } else if (activeLead) {
      // Fallback personalized draft if output not generated yet
      const pain = activeLead.painPoint ? `noticed your team's focus on ${activeLead.painPoint}` : 'wanted to connect regarding operational efficiency';
      setEditedFirstMsg(`Hi ${activeLead.name},\n\nCame across your work at ${activeLead.company || activeLead.business || 'your company'} and ${pain}.\n\nWe recently documented a lean framework addressing this exact friction without adding software overhead. Would you be open to a 2-sentence summary here? No pitch.`);
      setEditedFu1(`Hi ${activeLead.name}, sharing the 1-page checklist on resolving ${activeLead.painPoint || 'this bottleneck'} in under 48 hours in case helpful.`);
      setEditedFu2(`Hi ${activeLead.name}, assuming this isn't a current priority. I'll pause follow-ups here. Wishing you and ${activeLead.company || 'the team'} great momentum!`);
      setEditedObjection(objectionTabs[selectedObjectionTab]?.rebuttal || '');
    }
  }, [salesOutput, activeLead?.id, selectedObjectionTab]);

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSection(key);
    onShowToast('Copied to Clipboard', 'Outreach message copied.', 'success');
    setTimeout(() => setCopiedSection(null), 2500);
  };

  const handleApproveOutreach = () => {
    if (!activeLead) return;
    const now = new Date().toISOString();
    const event: LeadTimelineEvent = {
      id: `ev-${Date.now()}`,
      timestamp: now,
      event: 'OUTREACH APPROVED',
      notes: 'Outreach copy reviewed and approved by user.',
      userAction: true,
    };

    onUpdateLead(activeLead.id, {
      timeline: [...(activeLead.timeline || []), event],
    });
    onApproveStage?.('sales', `1-to-1 consultative outreach sequence approved for ${activeLead.name} (${activeLead.company})`);
    onShowToast('Outreach Approved', 'Sequence is approved for outreach.', 'success');
  };

  const handleMarkAsSent = () => {
    if (!activeLead) return;
    const now = new Date();
    const nextDate = new Date(now.getTime() + 3 * 86400000).toISOString().split('T')[0];

    const event: LeadTimelineEvent = {
      id: `ev-${Date.now()}`,
      timestamp: now.toISOString(),
      event: 'OUTREACH SENT',
      notes: 'Marked as sent by user',
      userAction: true,
    };

    onUpdateLead(activeLead.id, { 
      status: 'CONTACTED', 
      followUpStage: 'Follow-up #1',
      followUpDate: nextDate,
      lastContact: now.toLocaleDateString(),
      timeline: [...(activeLead.timeline || []), event]
    });
    onShowToast('Outreach Marked as Sent', `Marked as sent by user. Follow-up scheduled for ${nextDate}.`, 'success');
  };

  const handleScheduleFollowUpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLead || !followUpDateInput) return;

    const event: LeadTimelineEvent = {
      id: `ev-${Date.now()}`,
      timestamp: new Date().toISOString(),
      event: 'Follow-up Scheduled',
      notes: `${followUpMsgInput ? `Message: "${followUpMsgInput}". ` : ''}${followUpNotesInput ? `Notes: ${followUpNotesInput}` : ''}`,
      userAction: true,
    };

    onUpdateLead(activeLead.id, {
      followUpDate: followUpDateInput,
      status: 'FOLLOW-UP',
      timeline: [...(activeLead.timeline || []), event],
    });

    setIsFollowUpModalOpen(false);
    setFollowUpDateInput('');
    setFollowUpMsgInput('');
    setFollowUpNotesInput('');
    onShowToast('Follow-up Scheduled', `Follow-up set for ${followUpDateInput}`, 'success');
  };

  // Check if lead lacks context
  const isMissingContext = !activeLead?.painPoint || activeLead.painPoint.trim().length < 5;

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Sourcing Safety Banner */}
      <div className="p-4 rounded-2xl bg-teal-500/10 border border-teal-500/30 flex items-start gap-3 text-xs text-teal-200">
        <ShieldCheck className="w-5 h-5 text-teal-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold text-teal-300">
            Consultative Sales CRM: Zero Cold Spam / High-Respect Outreach
          </p>
          <p className="leading-relaxed text-teal-200/90">
            Messages generated below are tailored 1-to-1 to each verified prospect's observed operational pain point. No automated blast emails are sent from this system.
          </p>
        </div>
      </div>

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-xl md:text-2xl font-bold text-white flex items-center gap-2.5">
              <Briefcase className="w-6 h-6 text-teal-400" />
              Consultative Sales Workspace & 1-to-1 Outreach Engine
            </h1>
            <TrustBadge type="AI-GENERATED" />
          </div>
          <p className="text-xs text-slate-400">
            Personalized discovery angles, zero-pressure outreach, and objection mitigation for verified leads.
          </p>
        </div>

        <button
          onClick={() => onSelectView('leads-crm')}
          className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 border border-slate-700 text-slate-300 hover:text-white text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4 text-emerald-400" />
          Manage Lead CRM ({leadsList.length})
        </button>
      </div>

      {leadsList.length === 0 ? (
        <div className="p-12 rounded-2xl bg-slate-900 border border-dashed border-slate-800 text-center space-y-4">
          <UserCheck className="w-12 h-12 text-slate-500 mx-auto" />
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-slate-200">No Real Prospects in Workspace</h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
              Add a real verified contact in your Lead Workspace to craft a personalized 1-to-1 message sequence.
            </p>
          </div>
          <button
            onClick={() => onSelectView('leads-crm')}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white transition-colors cursor-pointer"
          >
            Go to Lead Workspace
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Lead Selector Sidebar (4 Cols) */}
          <div className="lg:col-span-4 p-4 rounded-2xl bg-slate-900 border border-slate-750 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Verified Prospects ({leadsList.length})
              </span>
              <span className="text-[10px] text-teal-400 font-mono">1-to-1 Target</span>
            </div>

            <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
              {leadsList.map((lead) => {
                const isSelected = activeLead?.id === lead.id;
                return (
                  <button
                    key={lead.id}
                    onClick={() => onSelectLead(lead.id)}
                    className={`w-full p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-teal-500/15 border-teal-500/40 shadow-sm'
                        : 'bg-slate-950/60 border-slate-800/80 hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-xs text-white truncate">{lead.name}</span>
                      <span className="text-[10px] font-mono text-teal-400 font-bold">
                        {lead.score || 85}/100
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">
                      {lead.company || lead.business || 'Target Venture'}
                    </div>
                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-850">
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                        {lead.status || 'NEW'}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {lead.bestContactChannel || 'LinkedIn'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Column: Active Prospect & AI Sales Assistant (8 Cols) */}
          {activeLead && (
            <div className="lg:col-span-8 space-y-6">
              {/* SELECTED PROSPECT: Header Card */}
              <div className="p-6 rounded-2xl bg-slate-900 border border-slate-750 space-y-4 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-teal-400 block mb-1">
                      SELECTED PROSPECT
                    </span>
                    <h3 className="text-xl font-bold text-white flex items-center gap-2">
                      {activeLead.name}
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-teal-500/20 text-teal-300 font-semibold">
                        {activeLead.status}
                      </span>
                      {activeLead.isDemo && <TrustBadge type="DEMO DATA" size="sm" />}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setIsFollowUpModalOpen(true)}
                      className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <Calendar className="w-3.5 h-3.5 text-amber-400" />
                      <span>Schedule Follow-up</span>
                    </button>
                    <button
                      onClick={() => onSelectView('leads-crm')}
                      className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 text-xs font-medium"
                    >
                      CRM Profile
                    </button>
                  </div>
                </div>

                {/* Selected Prospect Required Fields: Name, Company, Role, Pain Point, URL */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-slate-950 border border-slate-800/80 space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Company</span>
                    <p className="text-slate-100 font-semibold">{activeLead.company || activeLead.business || 'Not provided'}</p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-950 border border-slate-800/80 space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Role</span>
                    <p className="text-slate-100 font-semibold">{activeLead.title || 'Decision Maker'}</p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-950 border border-slate-800/80 space-y-1 md:col-span-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Pain Point</span>
                    <p className="text-slate-200 leading-relaxed font-normal">
                      {activeLead.painPoint || (
                        <span className="text-amber-400 italic">No verified pain point supplied yet.</span>
                      )}
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-950 border border-slate-800/80 space-y-1 md:col-span-2 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">URL / Contact Channel</span>
                      <span className="text-slate-300 font-medium">
                        {activeLead.bestContactChannel || 'LinkedIn Direct Message'}
                      </span>
                    </div>
                    {activeLead.website ? (
                      <a
                        href={activeLead.website}
                        target="_blank"
                        rel="noreferrer"
                        className="text-teal-400 hover:underline inline-flex items-center gap-1.5 font-mono text-xs bg-teal-500/10 px-2.5 py-1 rounded-lg border border-teal-500/20"
                      >
                        {activeLead.website}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <span className="text-slate-500 text-[11px] italic">No URL provided</span>
                    )}
                  </div>
                </div>

                {/* Sourcing Boundary Notice: No Hallucination / Strictly Available Data */}
                {isMissingContext ? (
                  <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3 text-xs text-amber-200">
                    <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="font-bold text-amber-300">
                        Insufficient information — add more lead context.
                      </p>
                      <p className="text-amber-200/90 leading-relaxed">
                        The AI must only use information available about this lead. Do not invent company facts, achievements, personal information, relationships, or pain points.
                      </p>
                      <button
                        onClick={() => onSelectView('leads-crm')}
                        className="mt-2 px-3 py-1 bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold rounded-lg text-xs"
                      >
                        Open Lead CRM to Add Context
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>

              {/* AI OUTREACH SECTION */}
              <div className="p-6 rounded-2xl bg-slate-900 border border-slate-750 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-base font-bold text-white flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-teal-400" />
                        AI Outreach Sequence
                      </h4>
                      <TrustBadge type="AI-GENERATED" size="sm" />
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Personalized to {activeLead.name}'s verified role & pain point.
                    </p>
                  </div>

                  {/* Required Action Buttons: Generate, Regenerate, Edit, Copy, Approve, Mark Sent */}
                  <div className="flex flex-wrap items-center gap-2">
                    {salesOutput ? (
                      <button
                        onClick={() => onRunSalesForLead(activeLead)}
                        disabled={isRunning}
                        className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        title="Regenerate Outreach Sequence"
                      >
                        <RotateCcw className={`w-3.5 h-3.5 ${isRunning ? 'animate-spin' : ''}`} />
                        <span>Regenerate</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => onRunSalesForLead(activeLead)}
                        disabled={isRunning}
                        className="px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow-md shadow-teal-600/20 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{isRunning ? 'Generating...' : 'Generate'}</span>
                      </button>
                    )}

                    <button
                      onClick={() => setIsEditingMessages(!isEditingMessages)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer ${
                        isEditingMessages
                          ? 'bg-teal-600 text-white'
                          : 'bg-slate-800 hover:bg-slate-750 text-slate-200'
                      }`}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{isEditingMessages ? 'Done Editing' : 'Edit'}</span>
                    </button>

                    <button
                      onClick={() => handleCopy('all', `INITIAL MESSAGE:\n${editedFirstMsg}\n\nFOLLOW-UP #1:\n${editedFu1}\n\nFOLLOW-UP #2:\n${editedFu2}\n\nOBJECTION REBUTTAL:\n${editedObjection}`)}
                      className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy All</span>
                    </button>

                    <button
                      onClick={handleApproveOutreach}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600/30 hover:bg-emerald-600 text-emerald-200 hover:text-white text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      <span>Approve</span>
                    </button>

                    <button
                      onClick={handleMarkAsSent}
                      className="px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow-md shadow-teal-600/20 transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Mark Sent</span>
                    </button>
                  </div>
                </div>

                {/* Tone Filter */}
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-400 font-medium">Outreach Tone:</span>
                  {(['advisory', 'concise', 'proof'] as const).map((tone) => (
                    <button
                      key={tone}
                      onClick={() => setOutreachTone(tone)}
                      className={`px-2.5 py-1 rounded-lg capitalize transition-colors ${
                        outreachTone === tone
                          ? 'bg-teal-500/20 text-teal-300 font-bold border border-teal-500/30'
                          : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {tone === 'advisory' ? 'Warm & Advisory' : tone === 'concise' ? 'Direct & Concise' : 'Data & Proof Driven'}
                    </button>
                  ))}
                </div>

                {/* 1. Initial Message */}
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold uppercase tracking-wider text-teal-400 flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5" />
                      Initial Message
                    </span>
                    <button
                      onClick={() => handleCopy('initial', editedFirstMsg)}
                      className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-750 text-slate-300 text-[11px] flex items-center gap-1 cursor-pointer"
                    >
                      {copiedSection === 'initial' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedSection === 'initial' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  {isEditingMessages ? (
                    <textarea
                      rows={4}
                      value={editedFirstMsg}
                      onChange={(e) => setEditedFirstMsg(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-750 rounded-lg p-2.5 text-white focus:outline-none focus:border-teal-500 text-xs font-mono"
                    />
                  ) : (
                    <p className="text-slate-200 leading-relaxed whitespace-pre-wrap">
                      {editedFirstMsg}
                    </p>
                  )}
                </div>

                {/* Follow-up #1 and Follow-up #2 Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Follow-up #1 */}
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-indigo-400" />
                        Follow-up #1 (+3 Days)
                      </span>
                      <button
                        onClick={() => handleCopy('fu1', editedFu1)}
                        className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-750 text-slate-300 text-[11px] flex items-center gap-1 cursor-pointer"
                      >
                        {copiedSection === 'fu1' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedSection === 'fu1' ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                    {isEditingMessages ? (
                      <textarea
                        rows={3}
                        value={editedFu1}
                        onChange={(e) => setEditedFu1(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-750 rounded-lg p-2 text-white focus:outline-none focus:border-teal-500 text-xs font-mono"
                      />
                    ) : (
                      <p className="text-slate-300 leading-relaxed whitespace-pre-wrap">
                        {editedFu1}
                      </p>
                    )}
                  </div>

                  {/* Follow-up #2 */}
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-purple-400" />
                        Follow-up #2 (+7 Days)
                      </span>
                      <button
                        onClick={() => handleCopy('fu2', editedFu2)}
                        className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-750 text-slate-300 text-[11px] flex items-center gap-1 cursor-pointer"
                      >
                        {copiedSection === 'fu2' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedSection === 'fu2' ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                    {isEditingMessages ? (
                      <textarea
                        rows={3}
                        value={editedFu2}
                        onChange={(e) => setEditedFu2(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-750 rounded-lg p-2 text-white focus:outline-none focus:border-teal-500 text-xs font-mono"
                      />
                    ) : (
                      <p className="text-slate-300 leading-relaxed whitespace-pre-wrap">
                        {editedFu2}
                      </p>
                    )}
                  </div>
                </div>

                {/* Objection Response */}
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                      <HelpCircle className="w-3.5 h-3.5 text-amber-400" />
                      Objection Response
                    </span>
                    <button
                      onClick={() => handleCopy('obj', editedObjection)}
                      className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-750 text-slate-300 text-[11px] flex items-center gap-1 cursor-pointer"
                    >
                      {copiedSection === 'obj' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedSection === 'obj' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {objectionTabs.map((obj, i) => (
                      <button
                        key={i}
                        onClick={() => setSelectedObjectionTab(i)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                          selectedObjectionTab === i
                            ? 'bg-amber-600 text-white font-bold'
                            : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
                        }`}
                      >
                        {obj.title}
                      </button>
                    ))}
                  </div>

                  {isEditingMessages ? (
                    <textarea
                      rows={3}
                      value={editedObjection}
                      onChange={(e) => setEditedObjection(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-750 rounded-lg p-2 text-white focus:outline-none focus:border-teal-500 text-xs font-mono"
                    />
                  ) : (
                    <p className="text-slate-200 leading-relaxed italic p-3 rounded-lg bg-slate-900/80 border border-slate-800">
                      "{editedObjection}"
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Schedule Follow-up Modal */}
      {isFollowUpModalOpen && activeLead && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-750 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in">
            <div className="px-6 py-4 border-b border-slate-750 flex items-center justify-between bg-slate-850">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-amber-400" />
                Schedule Follow-up: {activeLead.name}
              </h3>
              <button
                onClick={() => setIsFollowUpModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleScheduleFollowUpSubmit} className="p-6 space-y-4 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-slate-300">Follow-up Date *</label>
                <input
                  type="date"
                  required
                  value={followUpDateInput}
                  onChange={(e) => setFollowUpDateInput(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-750 rounded-xl p-2.5 text-white focus:outline-none focus:border-teal-500"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-300">Follow-up Message Draft</label>
                <textarea
                  rows={3}
                  placeholder="Optional note on what to send or discussion angle..."
                  value={followUpMsgInput}
                  onChange={(e) => setFollowUpMsgInput(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-750 rounded-xl p-2.5 text-white focus:outline-none focus:border-teal-500"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-300">Internal Follow-up Notes</label>
                <input
                  type="text"
                  placeholder="e.g., Check if reviewed demo brief or replied to LinkedIn DM"
                  value={followUpNotesInput}
                  onChange={(e) => setFollowUpNotesInput(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-750 rounded-xl p-2.5 text-white focus:outline-none focus:border-teal-500"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsFollowUpModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold shadow-md cursor-pointer"
                >
                  Save Schedule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
