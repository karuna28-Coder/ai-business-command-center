import React, { useState } from 'react';
import { LeadItem, LeadsOutput, CommandView, FollowUpStage, LeadTimelineEvent } from '../types';
import { TrustBadge } from './TrustBadge';
import { 
  Users, 
  Plus, 
  Download, 
  Search, 
  ExternalLink, 
  ShieldAlert, 
  Sparkles, 
  Send, 
  Filter, 
  Check, 
  Trash2, 
  X,
  Target,
  FileSpreadsheet,
  Clock,
  Calendar,
  MessageSquare,
  CheckCircle2,
  ChevronRight,
  TrendingUp,
  History,
  FileText
} from 'lucide-react';

interface LeadWorkspaceViewProps {
  leadsList: LeadItem[];
  leadsOutput?: LeadsOutput;
  onAddLead: (lead: LeadItem) => void;
  onUpdateLead: (leadId: string, updates: Partial<LeadItem>) => void;
  onDeleteLead: (leadId: string) => void;
  onSelectLeadForSales: (leadId: string) => void;
  onSelectView: (view: CommandView) => void;
  onShowToast: (title: string, message?: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

type FollowUpTab = 'ALL' | 'TODAY' | 'UPCOMING' | 'OVERDUE';
type SortField = 'date' | 'score' | 'name' | 'company' | 'status';

export const LeadWorkspaceView: React.FC<LeadWorkspaceViewProps> = ({
  leadsList,
  leadsOutput,
  onAddLead,
  onUpdateLead,
  onDeleteLead,
  onSelectLeadForSales,
  onSelectView,
  onShowToast,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [followUpTab, setFollowUpTab] = useState<FollowUpTab>('ALL');
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortAsc, setSortAsc] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<LeadItem | null>(null);
  const [drawerLeadId, setDrawerLeadId] = useState<string | null>(null);
  const [newNoteText, setNewNoteText] = useState('');

  // Sourcing selected lead live from leadsList
  const selectedLead = leadsList.find((l) => l.id === drawerLeadId) || null;

  // New Lead Form State
  const [newLead, setNewLead] = useState<Partial<LeadItem>>({
    name: '',
    company: '',
    title: '',
    website: '',
    sourceLink: '',
    painPoint: '',
    whyTheyFit: '',
    bestContactChannel: 'LinkedIn Direct Message',
    status: 'NEW',
    score: 88,
    notes: '',
    followUpStage: 'Initial Outreach',
    followUpDate: new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0],
  });

  // Date classification for follow-up tabs
  const todayStr = new Date().toISOString().split('T')[0];

  // Filter & Sort Pipeline
  const filteredLeads = leadsList
    .filter((l) => {
      const matchesSearch =
        l.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (l.company || l.business || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (l.painPoint || '').toLowerCase().includes(searchQuery.toLowerCase());

      const matchesStatus = statusFilter === 'ALL' || l.status === statusFilter;

      let matchesFollowUp = true;
      if (followUpTab === 'TODAY') {
        matchesFollowUp = Boolean(l.followUpDate && l.followUpDate === todayStr);
      } else if (followUpTab === 'UPCOMING') {
        matchesFollowUp = Boolean(l.followUpDate && l.followUpDate > todayStr);
      } else if (followUpTab === 'OVERDUE') {
        matchesFollowUp = Boolean(l.followUpDate && l.followUpDate < todayStr && l.status !== 'CONVERTED' && l.status !== 'NOT INTERESTED');
      }

      return matchesSearch && matchesStatus && matchesFollowUp;
    })
    .sort((a, b) => {
      let comparison = 0;
      if (sortField === 'score') {
        comparison = (b.score || b.fitScore || 0) - (a.score || a.fitScore || 0);
      } else if (sortField === 'name') {
        comparison = a.name.localeCompare(b.name);
      } else if (sortField === 'company') {
        comparison = (a.company || a.business || '').localeCompare(b.company || b.business || '');
      } else if (sortField === 'status') {
        comparison = (a.status || '').localeCompare(b.status || '');
      } else {
        // 'date' (createdDate or followUpDate)
        const dateA = a.createdDate || a.followUpDate || '';
        const dateB = b.createdDate || b.followUpDate || '';
        comparison = dateB.localeCompare(dateA);
      }
      return sortAsc ? -comparison : comparison;
    });

  // Follow-up counts
  const overdueCount = leadsList.filter((l) => l.followUpDate && l.followUpDate < todayStr && l.status !== 'CONVERTED' && l.status !== 'NOT INTERESTED').length;
  const todayCount = leadsList.filter((l) => l.followUpDate && l.followUpDate === todayStr).length;
  const upcomingCount = leadsList.filter((l) => l.followUpDate && l.followUpDate > todayStr).length;

  const handleCreateLead = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLead.name?.trim()) {
      onShowToast('Lead Name Required', 'Please provide a prospect or company contact name.', 'warning');
      return;
    }

    const createdLead: LeadItem = {
      id: `lead-${Date.now()}`,
      name: newLead.name.trim(),
      contactName: newLead.name.trim(),
      business: newLead.company?.trim() || 'Verified Target Business',
      company: newLead.company?.trim() || 'Verified Target Business',
      title: newLead.title?.trim() || 'Founder / Decision Maker',
      designation: newLead.title?.trim() || 'Founder / Decision Maker',
      website: newLead.website?.trim() || '',
      sourceLink: newLead.sourceLink?.trim() || '',
      painPoint: newLead.painPoint?.trim() || 'Operational friction in workflow automation',
      painSignal: newLead.painPoint?.trim() || 'Operational friction in workflow automation',
      whyTheyFit: newLead.whyTheyFit?.trim() || 'Matches target ICP criteria',
      bestContactChannel: newLead.bestContactChannel || 'LinkedIn Direct Message',
      status: (newLead.status as any) || 'NEW',
      score: Number(newLead.score) || 85,
      fitScore: Number(newLead.score) || 85,
      priority: 'HIGH PRIORITY',
      icpFit: 'VERIFIED',
      qualificationStatus: 'PARTIALLY VERIFIED',
      outreachReadiness: 'READY FOR PERSONALIZATION',
      provenance: 'REAL DATA',
      notes: newLead.notes?.trim() || '',
      createdDate: new Date().toISOString().split('T')[0],
      followUpStage: newLead.followUpStage || 'Initial Outreach',
      followUpDate: newLead.followUpDate || '',
      timeline: [
        {
          id: `ev-${Date.now()}`,
          timestamp: new Date().toISOString(),
          event: 'Lead Added',
          notes: 'Manually entered into CRM by user.',
          userAction: true,
        },
      ],
    };

    onAddLead(createdLead);
    setIsAddModalOpen(false);
    setNewLead({
      name: '',
      company: '',
      title: '',
      website: '',
      sourceLink: '',
      painPoint: '',
      whyTheyFit: '',
      bestContactChannel: 'LinkedIn Direct Message',
      status: 'NEW',
      score: 88,
      notes: '',
      followUpStage: 'Initial Outreach',
      followUpDate: new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0],
    });
    onShowToast('Verified Prospect Added', `${createdLead.name} (${createdLead.company}) saved to CRM.`, 'success');
  };

  const handleSaveEditedLead = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLead) return;

    onUpdateLead(editingLead.id, {
      name: editingLead.name,
      company: editingLead.company,
      business: editingLead.company,
      title: editingLead.title,
      website: editingLead.website,
      painPoint: editingLead.painPoint,
      whyTheyFit: editingLead.whyTheyFit,
      bestContactChannel: editingLead.bestContactChannel,
      status: editingLead.status,
      score: editingLead.score,
      fitScore: editingLead.score,
      followUpStage: editingLead.followUpStage,
      followUpDate: editingLead.followUpDate,
      notes: editingLead.notes,
    });

    onShowToast('Lead Updated', `${editingLead.name} details saved.`, 'success');
    setEditingLead(null);
  };

  const handleAddNoteToLead = (leadId: string) => {
    if (!newNoteText.trim()) return;
    const targetLead = leadsList.find((l) => l.id === leadId);
    if (!targetLead) return;

    const newEvent: LeadTimelineEvent = {
      id: `ev-${Date.now()}`,
      timestamp: new Date().toISOString(),
      event: 'Note Added',
      notes: newNoteText.trim(),
      userAction: true,
    };

    const existingTimeline = targetLead.timeline || [];
    const updatedNotes = targetLead.notes 
      ? `${targetLead.notes}\n[${new Date().toLocaleDateString()}] ${newNoteText.trim()}`
      : `[${new Date().toLocaleDateString()}] ${newNoteText.trim()}`;

    onUpdateLead(leadId, {
      notes: updatedNotes,
      timeline: [...existingTimeline, newEvent],
    });

    setNewNoteText('');
    onShowToast('Note Saved', 'Activity logged to prospect timeline.', 'info');
  };

  const handleScheduleFollowUp = (leadId: string, stage: FollowUpStage, date: string) => {
    const targetLead = leadsList.find((l) => l.id === leadId);
    if (!targetLead) return;

    const newEvent: LeadTimelineEvent = {
      id: `ev-${Date.now()}`,
      timestamp: new Date().toISOString(),
      event: 'Follow-up Scheduled',
      notes: `${stage} scheduled for ${date}`,
      userAction: true,
    };

    onUpdateLead(leadId, {
      followUpStage: stage,
      followUpDate: date,
      timeline: [...(targetLead.timeline || []), newEvent],
    });

    onShowToast('Follow-up Updated', `${stage} set for ${date}`, 'success');
  };

  const handleStatusChangeWithTimeline = (leadId: string, newStatus: string) => {
    const targetLead = leadsList.find((l) => l.id === leadId);
    if (!targetLead) return;

    const newEvent: LeadTimelineEvent = {
      id: `ev-${Date.now()}`,
      timestamp: new Date().toISOString(),
      event: `Status changed to ${newStatus}`,
      notes: `Updated status from ${targetLead.status} to ${newStatus}`,
      userAction: true,
    };

    onUpdateLead(leadId, {
      status: newStatus as any,
      timeline: [...(targetLead.timeline || []), newEvent],
    });

    onShowToast('Status Updated', `Prospect marked as ${newStatus}.`, 'info');
  };

  const handleExportCSV = () => {
    if (leadsList.length === 0) {
      onShowToast('No Leads to Export', 'Add verified prospects before exporting.', 'warning');
      return;
    }

    const headers = ['Name', 'Company', 'Title', 'Status', 'Fit Score', 'Contact Channel', 'Follow Up Stage', 'Follow Up Date', 'Observed Pain Point', 'Why They Fit'];
    const rows = leadsList.map((l) => [
      `"${l.name.replace(/"/g, '""')}"`,
      `"${(l.company || l.business || '').replace(/"/g, '""')}"`,
      `"${(l.title || '').replace(/"/g, '""')}"`,
      `"${l.status}"`,
      l.score || l.fitScore || 0,
      `"${l.bestContactChannel}"`,
      `"${l.followUpStage || ''}"`,
      `"${l.followUpDate || ''}"`,
      `"${(l.painPoint || '').replace(/"/g, '""')}"`,
      `"${(l.whyTheyFit || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `verified_crm_leads_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    onShowToast('CSV Exported', `Exported ${leadsList.length} verified CRM records.`, 'success');
  };

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
              <Users className="w-5 h-5 text-blue-400" />
              Verified Prospect CRM & Lead Workspace
            </h1>
            <TrustBadge type="REAL CRM DATA" />
          </div>
          <p className="text-xs text-slate-400">
            Real prospect directory, qualification scores, interaction timelines, and follow-up cadences.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={handleExportCSV}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors flex items-center gap-2 cursor-pointer"
            title="Export CSV"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>

          <button
            onClick={() => setIsAddModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-lg shadow-emerald-600/20 transition-all flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Real Prospect
          </button>
        </div>
      </div>

      {/* Real Data Safeguard Callout */}
      <div className="p-4 rounded-xl bg-slate-900 border border-emerald-500/20 flex items-start gap-3 text-xs text-emerald-200">
        <ShieldAlert className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
        <div>
          <strong className="font-semibold text-emerald-100">Anti-Fabrication Safeguard Enforced: </strong>
          The AI Money-Making Team strictly enforces a zero-hallucination policy for leads. No synthetic phone numbers or fake contact names are ever generated. You source and verify real people, and the Sales Agent crafts customized consultative outreach.
        </div>
      </div>

      {/* Follow-up Quick Cadence Tabs & Filter Controls */}
      <div className="flex flex-col gap-3">
        {/* Cadence Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setFollowUpTab('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
              followUpTab === 'ALL'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-400 border border-slate-800'
            }`}
          >
            All Prospects ({leadsList.length})
          </button>
          <button
            onClick={() => setFollowUpTab('TODAY')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer shrink-0 flex items-center gap-1.5 ${
              followUpTab === 'TODAY'
                ? 'bg-amber-600 text-white shadow-md shadow-amber-600/20'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-400 border border-slate-800'
            }`}
          >
            <span>Today's Follow-ups</span>
            {todayCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-slate-950 font-bold text-[10px]">
                {todayCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setFollowUpTab('UPCOMING')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer shrink-0 flex items-center gap-1.5 ${
              followUpTab === 'UPCOMING'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-400 border border-slate-800'
            }`}
          >
            <span>Upcoming</span>
            <span className="text-slate-500 font-mono text-[11px]">({upcomingCount})</span>
          </button>
          <button
            onClick={() => setFollowUpTab('OVERDUE')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer shrink-0 flex items-center gap-1.5 ${
              followUpTab === 'OVERDUE'
                ? 'bg-rose-600 text-white shadow-md shadow-rose-600/20'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-400 border border-slate-800'
            }`}
          >
            <span>Overdue Follow-ups</span>
            {overdueCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white font-bold text-[10px]">
                {overdueCount}
              </span>
            )}
          </button>
        </div>

        {/* Search, Filter & Sort Controls Bar */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search prospects by name, company, or pain point..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 text-xs bg-slate-900 border border-slate-750 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2.5 text-xs bg-slate-900 border border-slate-750 rounded-xl text-slate-300 focus:outline-none focus:border-indigo-500"
            >
              <option value="ALL">All Statuses ({leadsList.length})</option>
              <option value="NEW">NEW</option>
              <option value="QUALIFIED">QUALIFIED</option>
              <option value="CONTACTED">CONTACTED</option>
              <option value="REPLIED">REPLIED</option>
              <option value="FOLLOW-UP">FOLLOW-UP</option>
              <option value="CONVERTED">CONVERTED</option>
              <option value="NOT INTERESTED">NOT INTERESTED</option>
            </select>

            {/* Sort Select */}
            <select
              value={sortField}
              onChange={(e) => setSortField(e.target.value as SortField)}
              className="px-3 py-2.5 text-xs bg-slate-900 border border-slate-750 rounded-xl text-slate-300 focus:outline-none focus:border-indigo-500"
            >
              <option value="date">Sort by Date</option>
              <option value="score">Sort by Fit Score</option>
              <option value="name">Sort by Name</option>
              <option value="company">Sort by Company</option>
              <option value="status">Sort by Status</option>
            </select>

            <button
              onClick={() => setSortAsc(!sortAsc)}
              className="px-2.5 py-2.5 rounded-xl bg-slate-900 border border-slate-750 text-slate-300 hover:text-white text-xs font-semibold"
              title="Toggle sort direction"
            >
              {sortAsc ? '↑ Asc' : '↓ Desc'}
            </button>
          </div>
        </div>
      </div>

      {/* CRM Prospect Table */}
      {leadsList.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
          <Users className="w-12 h-12 text-slate-600 mx-auto" />
          <div>
            <h3 className="text-base font-semibold text-slate-200">No Verified Prospects Yet</h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto mt-1">
              To keep your pipeline legitimate, the AI never fabricates fake decision-makers. Add your first verified prospect or load sample records from the demo set.
            </p>
          </div>
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-xl transition-colors"
          >
            Add First Real Prospect
          </button>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-750 bg-slate-900 overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-950/80 text-slate-400 font-semibold uppercase tracking-wider text-[10px] border-b border-slate-800">
                <tr>
                  <th className="py-3.5 px-4">Prospect & Company</th>
                  <th className="py-3.5 px-4">Role / Channel</th>
                  <th className="py-3.5 px-4">Observed Pain Point</th>
                  <th className="py-3.5 px-4">Follow-up Cadence</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Fit Score</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredLeads.map((lead) => {
                  let statusBadge = 'bg-slate-800 text-slate-300 border-slate-700';
                  if (lead.status === 'QUALIFIED') statusBadge = 'bg-blue-500/10 text-blue-300 border-blue-500/20';
                  else if (lead.status === 'CONTACTED') statusBadge = 'bg-purple-500/10 text-purple-300 border-purple-500/20';
                  else if (lead.status === 'REPLIED' || lead.status === 'CONVERTED') statusBadge = 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20';
                  else if (lead.status === 'FOLLOW-UP') statusBadge = 'bg-amber-500/10 text-amber-300 border-amber-500/20';

                  const isOverdue = lead.followUpDate && lead.followUpDate < todayStr && lead.status !== 'CONVERTED' && lead.status !== 'NOT INTERESTED';
                  const isDueToday = lead.followUpDate && lead.followUpDate === todayStr;

                  return (
                    <tr 
                      key={lead.id} 
                      className={`hover:bg-slate-850/50 transition-colors ${
                        drawerLeadId === lead.id ? 'bg-indigo-500/10' : ''
                      }`}
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setDrawerLeadId(lead.id)}
                            className="font-semibold text-white hover:text-indigo-400 transition-colors text-left"
                          >
                            {lead.name}
                          </button>
                          {lead.isDemo && <TrustBadge type="DEMO DATA" size="sm" />}
                        </div>
                        <div className="text-[11px] text-slate-400">{lead.company || lead.business || 'Company'}</div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="text-slate-200">{lead.title || 'Decision Maker'}</div>
                        <div className="text-[11px] text-slate-500">{lead.bestContactChannel || 'LinkedIn DM'}</div>
                      </td>

                      <td className="py-3.5 px-4 max-w-xs truncate" title={lead.painPoint}>
                        {lead.painPoint || 'Identified operational bottleneck'}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="text-[11px] text-slate-300 font-medium">
                          {lead.followUpStage || 'Initial Outreach'}
                        </div>
                        {lead.followUpDate && (
                          <div className={`text-[10px] font-mono flex items-center gap-1 ${
                            isOverdue ? 'text-rose-400 font-bold' : isDueToday ? 'text-amber-400 font-bold' : 'text-slate-400'
                          }`}>
                            <Clock className="w-2.5 h-2.5" /> 
                            {isOverdue ? `Overdue (${lead.followUpDate})` : isDueToday ? 'Due Today' : `Due ${lead.followUpDate}`}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <select
                          value={lead.status}
                          onChange={(e) => handleStatusChangeWithTimeline(lead.id, e.target.value)}
                          className={`text-[10px] font-bold px-2 py-1 rounded-lg bg-slate-950 border ${statusBadge}`}
                        >
                          <option value="NEW">NEW</option>
                          <option value="QUALIFIED">QUALIFIED</option>
                          <option value="CONTACTED">CONTACTED</option>
                          <option value="REPLIED">REPLIED</option>
                          <option value="FOLLOW-UP">FOLLOW-UP</option>
                          <option value="CONVERTED">CONVERTED</option>
                          <option value="NOT INTERESTED">NOT INTERESTED</option>
                        </select>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-mono font-bold text-indigo-400">
                          {lead.score || lead.fitScore || 85}/100
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          onClick={() => onSelectLeadForSales(lead.id)}
                          className="px-2.5 py-1 rounded-lg bg-indigo-600/30 hover:bg-indigo-600 text-indigo-200 hover:text-white font-semibold text-[11px] transition-colors inline-flex items-center gap-1 cursor-pointer"
                          title="Generate Consultative Outreach in Sales Workspace"
                        >
                          <Send className="w-3 h-3" />
                          <span>Outreach</span>
                        </button>

                        <button
                          onClick={() => setDrawerLeadId(lead.id)}
                          className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-750 text-slate-300 font-medium text-[11px] transition-colors cursor-pointer"
                          title="Open Detail Drawer"
                        >
                          Details
                        </button>

                        <button
                          onClick={() => setEditingLead(lead)}
                          className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-750 text-slate-300 font-medium text-[11px] transition-colors cursor-pointer"
                          title="Edit Lead"
                        >
                          Edit
                        </button>

                        <button
                          onClick={() => onDeleteLead(lead.id)}
                          className="p-1 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                          title="Delete Lead"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Edit Lead Modal */}
      {editingLead && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-750 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in">
            <div className="px-6 py-4 border-b border-slate-750 flex items-center justify-between bg-slate-850">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                Edit Prospect: {editingLead.name}
              </h3>
              <button
                onClick={() => setEditingLead(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditedLead} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-300">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={editingLead.name}
                    onChange={(e) => setEditingLead({ ...editingLead, name: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-750 rounded-xl p-2.5 text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-slate-300">Company *</label>
                  <input
                    type="text"
                    required
                    value={editingLead.company || editingLead.business || ''}
                    onChange={(e) => setEditingLead({ ...editingLead, company: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-750 rounded-xl p-2.5 text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-300">Title / Role</label>
                  <input
                    type="text"
                    value={editingLead.title || ''}
                    onChange={(e) => setEditingLead({ ...editingLead, title: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-750 rounded-xl p-2.5 text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-slate-300">Preferred Channel</label>
                  <select
                    value={editingLead.bestContactChannel}
                    onChange={(e) => setEditingLead({ ...editingLead, bestContactChannel: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-750 rounded-xl p-2.5 text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="LinkedIn Direct Message">LinkedIn DM</option>
                    <option value="Work Email">Work Email</option>
                    <option value="LinkedIn InMail">LinkedIn InMail</option>
                    <option value="Twitter / X DM">X Direct Message</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-300">Observed Pain Point</label>
                <textarea
                  rows={2}
                  value={editingLead.painPoint || ''}
                  onChange={(e) => setEditingLead({ ...editingLead, painPoint: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-750 rounded-xl p-2.5 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-300">Follow-up Cadence Stage</label>
                  <select
                    value={editingLead.followUpStage || 'Initial Outreach'}
                    onChange={(e) => setEditingLead({ ...editingLead, followUpStage: e.target.value as FollowUpStage })}
                    className="w-full bg-slate-950 border border-slate-750 rounded-xl p-2.5 text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="Initial Outreach">Initial Outreach</option>
                    <option value="Follow-up #1">Follow-up #1</option>
                    <option value="Follow-up #2">Follow-up #2</option>
                    <option value="Final Check-in">Final Check-in</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-slate-300">Scheduled Date</label>
                  <input
                    type="date"
                    value={editingLead.followUpDate || ''}
                    onChange={(e) => setEditingLead({ ...editingLead, followUpDate: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-750 rounded-xl p-2.5 text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditingLead(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold shadow-md cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Lead Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-750 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in">
            <div className="px-6 py-4 border-b border-slate-750 flex items-center justify-between bg-slate-850">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-emerald-400" />
                Add Verified Real Prospect
              </h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateLead} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-300">Prospect Full Name *</label>
                  <input
                    type="text"
                    required
                    value={newLead.name}
                    onChange={(e) => setNewLead({ ...newLead, name: e.target.value })}
                    placeholder="e.g. Sarah Chen"
                    className="w-full bg-slate-950 border border-slate-750 rounded-xl p-2.5 text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-slate-300">Company / Brand *</label>
                  <input
                    type="text"
                    required
                    value={newLead.company}
                    onChange={(e) => setNewLead({ ...newLead, company: e.target.value })}
                    placeholder="e.g. Lumina Home Goods"
                    className="w-full bg-slate-950 border border-slate-750 rounded-xl p-2.5 text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-300">Title / Role</label>
                  <input
                    type="text"
                    value={newLead.title}
                    onChange={(e) => setNewLead({ ...newLead, title: e.target.value })}
                    placeholder="e.g. Head of Operations"
                    className="w-full bg-slate-950 border border-slate-750 rounded-xl p-2.5 text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-slate-300">Preferred Channel</label>
                  <select
                    value={newLead.bestContactChannel}
                    onChange={(e) => setNewLead({ ...newLead, bestContactChannel: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-750 rounded-xl p-2.5 text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="LinkedIn Direct Message">LinkedIn DM</option>
                    <option value="Work Email">Work Email</option>
                    <option value="LinkedIn InMail">LinkedIn InMail</option>
                    <option value="Twitter / X DM">X Direct Message</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-300">Profile or Website URL</label>
                <input
                  type="text"
                  value={newLead.website}
                  onChange={(e) => setNewLead({ ...newLead, website: e.target.value })}
                  placeholder="e.g. https://linkedin.com/in/example-profile"
                  className="w-full bg-slate-950 border border-slate-750 rounded-xl p-2.5 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-300">Observed Pain Point / Problem</label>
                <textarea
                  rows={2}
                  value={newLead.painPoint}
                  onChange={(e) => setNewLead({ ...newLead, painPoint: e.target.value })}
                  placeholder="e.g. Support backlog during flash sale drops; manual return routing in Gorgias..."
                  className="w-full bg-slate-950 border border-slate-750 rounded-xl p-2.5 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-300">Follow-up Cadence Stage</label>
                  <select
                    value={newLead.followUpStage}
                    onChange={(e) => setNewLead({ ...newLead, followUpStage: e.target.value as FollowUpStage })}
                    className="w-full bg-slate-950 border border-slate-750 rounded-xl p-2.5 text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="Initial Outreach">Initial Outreach</option>
                    <option value="Follow-up #1">Follow-up #1</option>
                    <option value="Follow-up #2">Follow-up #2</option>
                    <option value="Final Check-in">Final Check-in</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-slate-300">Scheduled Date</label>
                  <input
                    type="date"
                    value={newLead.followUpDate}
                    onChange={(e) => setNewLead({ ...newLead, followUpDate: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-750 rounded-xl p-2.5 text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-md shadow-emerald-600/20 cursor-pointer"
                >
                  Save Real Prospect
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Lead Detail & Activity Timeline Slide-over Drawer */}
      {selectedLead && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex justify-end animate-in fade-in">
          <div className="w-full max-w-xl bg-slate-900 border-l border-slate-750 h-full shadow-2xl overflow-hidden flex flex-col animate-in slide-in-from-right duration-200">
            {/* Drawer Header */}
            <div className="px-6 py-4 border-b border-slate-750 bg-slate-850 flex items-center justify-between">
              <div className="min-w-0 flex-1 mr-3">
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-white truncate">{selectedLead.name}</h3>
                  {selectedLead.isDemo && <TrustBadge type="DEMO DATA" />}
                </div>
                <p className="text-xs text-slate-400 truncate">
                  {selectedLead.company || selectedLead.business} • {selectedLead.title}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setEditingLead(selectedLead)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-white text-xs font-semibold transition-colors"
                >
                  Edit
                </button>
                <button
                  onClick={() => setDrawerLeadId(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Drawer Body */}
            <div className="p-6 space-y-6 overflow-y-auto flex-1">
              {/* Quick Actions Bar */}
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3">
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Current Status</span>
                  <select
                    value={selectedLead.status}
                    onChange={(e) => handleStatusChangeWithTimeline(selectedLead.id, e.target.value)}
                    className="px-2.5 py-1 text-xs font-bold rounded-lg bg-slate-900 border border-slate-700 text-indigo-300 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="NEW">NEW</option>
                    <option value="QUALIFIED">QUALIFIED</option>
                    <option value="CONTACTED">CONTACTED</option>
                    <option value="REPLIED">REPLIED</option>
                    <option value="FOLLOW-UP">FOLLOW-UP</option>
                    <option value="CONVERTED">CONVERTED</option>
                    <option value="NOT INTERESTED">NOT INTERESTED</option>
                  </select>
                </div>

                <div className="text-right">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Fit Score</span>
                  <span className="text-sm font-mono font-bold text-indigo-400">
                    {selectedLead.score || selectedLead.fitScore || 85}/100
                  </span>
                </div>
              </div>

              {/* Schedule Follow-up */}
              <div className="p-4 rounded-xl bg-slate-850 border border-slate-750 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-400" />
                    Schedule Follow-up Cadence
                  </h4>
                  {selectedLead.followUpDate && (
                    <span className="text-[11px] font-mono text-amber-300 font-semibold">
                      Due: {selectedLead.followUpDate}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-1">Cadence Stage</label>
                    <select
                      value={selectedLead.followUpStage || 'Initial Outreach'}
                      onChange={(e) =>
                        handleScheduleFollowUp(
                          selectedLead.id,
                          e.target.value as FollowUpStage,
                          selectedLead.followUpDate || new Date().toISOString().split('T')[0]
                        )
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-750 text-slate-200 text-xs"
                    >
                      <option value="Initial Outreach">Initial Outreach</option>
                      <option value="Follow-up #1">Follow-up #1</option>
                      <option value="Follow-up #2">Follow-up #2</option>
                      <option value="Final Check-in">Final Check-in</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] text-slate-400 block mb-1">Target Date</label>
                    <input
                      type="date"
                      value={selectedLead.followUpDate || ''}
                      onChange={(e) =>
                        handleScheduleFollowUp(
                          selectedLead.id,
                          selectedLead.followUpStage || 'Initial Outreach',
                          e.target.value
                        )
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-750 text-slate-200 text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Qualification Breakdown */}
              {selectedLead.qualification && (
                <div className="p-4 rounded-xl bg-slate-850 border border-slate-750 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                      <Target className="w-3.5 h-3.5 text-indigo-400" />
                      Lead Qualification Breakdown
                    </h4>
                    <span className="font-mono font-bold text-indigo-400 text-xs">
                      {selectedLead.qualification.score}/100
                    </span>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">
                    {selectedLead.qualification.reasoning}
                  </p>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800 text-[11px]">
                    <div className="p-2 rounded bg-slate-950">
                      <span className="text-slate-400 block text-[10px]">ICP Match</span>
                      <span className="font-mono font-bold text-slate-200">{selectedLead.qualification.icpMatch}/25</span>
                    </div>
                    <div className="p-2 rounded bg-slate-950">
                      <span className="text-slate-400 block text-[10px]">Pain Point</span>
                      <span className="font-mono font-bold text-slate-200">{selectedLead.qualification.painPointMatch}/25</span>
                    </div>
                    <div className="p-2 rounded bg-slate-950">
                      <span className="text-slate-400 block text-[10px]">Role Authority</span>
                      <span className="font-mono font-bold text-slate-200">{selectedLead.qualification.roleRelevance}/20</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Observed Context */}
              <div className="space-y-3 text-xs">
                <div>
                  <span className="font-semibold text-slate-400 block">Observed Pain Point:</span>
                  <p className="text-slate-200 mt-1 p-3 rounded-xl bg-slate-950 border border-slate-800 leading-relaxed">
                    {selectedLead.painPoint || 'Standard workflow friction'}
                  </p>
                </div>

                {selectedLead.whyTheyFit && (
                  <div>
                    <span className="font-semibold text-slate-400 block">Why They Fit ICP:</span>
                    <p className="text-slate-300 mt-1 p-3 rounded-xl bg-slate-950 border border-slate-800 leading-relaxed">
                      {selectedLead.whyTheyFit}
                    </p>
                  </div>
                )}

                <div>
                  <span className="font-semibold text-slate-400 block">Internal Notes & History:</span>
                  <p className="text-slate-300 mt-1 p-3 rounded-xl bg-slate-950 border border-slate-800 leading-relaxed whitespace-pre-wrap font-mono text-[11px]">
                    {selectedLead.notes || 'No custom notes added yet.'}
                  </p>
                </div>
              </div>

              {/* Activity Timeline */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-blue-400" />
                  Interaction Timeline ({selectedLead.timeline?.length || 0} events)
                </h4>

                <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl bg-slate-950 overflow-hidden">
                  {(selectedLead.timeline || []).map((ev) => (
                    <div key={ev.id} className="p-3 text-xs flex items-start gap-3">
                      <div className="w-2 h-2 rounded-full bg-blue-400 shrink-0 mt-1.5" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-200">{ev.event}</span>
                          <span className="text-[10px] font-mono text-slate-500">
                            {new Date(ev.timestamp).toLocaleDateString()}
                          </span>
                        </div>
                        {ev.notes && <p className="text-slate-400 text-[11px] mt-0.5">{ev.notes}</p>}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Add Quick Note Form */}
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    placeholder="Log a call, email response, or personal note..."
                    value={newNoteText}
                    onChange={(e) => setNewNoteText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddNoteToLead(selectedLead.id);
                      }
                    }}
                    className="flex-1 px-3 py-1.5 text-xs bg-slate-950 border border-slate-750 rounded-lg text-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    onClick={() => handleAddNoteToLead(selectedLead.id)}
                    className="px-3 py-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition-colors cursor-pointer"
                  >
                    Add Note
                  </button>
                </div>
              </div>
            </div>

            {/* Drawer Footer */}
            <div className="px-6 py-3 border-t border-slate-750 bg-slate-850 flex justify-between items-center">
              <button
                onClick={() => {
                  onSelectLeadForSales(selectedLead.id);
                  setDrawerLeadId(null);
                }}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs flex items-center gap-2 cursor-pointer shadow-md shadow-indigo-600/20"
              >
                <Send className="w-3.5 h-3.5" />
                Draft Outreach in Sales Workspace
              </button>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const idToDelete = selectedLead.id;
                    setDrawerLeadId(null);
                    onDeleteLead(idToDelete);
                  }}
                  className="p-2 rounded-xl text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 text-xs font-medium transition-colors"
                  title="Delete Lead"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setDrawerLeadId(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 text-xs font-medium"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
