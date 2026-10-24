import React, { useState } from 'react';
import { AuditEvent, CommandView } from '../types';
import { TrustBadge } from './TrustBadge';
import { 
  History, 
  Search, 
  Filter, 
  CheckCircle2, 
  User, 
  Sparkles, 
  FileText, 
  Calendar, 
  ShieldCheck,
  RotateCcw
} from 'lucide-react';

interface AuditLogViewProps {
  events: AuditEvent[];
  onSelectView: (view: CommandView) => void;
  onClearLog?: () => void;
}

export const AuditLogView: React.FC<AuditLogViewProps> = ({ events, onSelectView, onClearLog }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterEntity, setFilterEntity] = useState<string>('ALL');

  const filteredEvents = events.filter((ev) => {
    const matchesSearch =
      ev.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ev.entity.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ev.details.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesEntity = filterEntity === 'ALL' || ev.entity.toUpperCase().includes(filterEntity);
    return matchesSearch && matchesEntity;
  });

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
              <History className="w-5 h-5 text-indigo-400" />
              Executive Audit & Activity Log
            </h1>
            <TrustBadge type="REAL CRM DATA" />
          </div>
          <p className="text-xs text-slate-400">
            Immutable timeline of actual system actions, stage approvals, CRM modifications, and human governance decisions.
          </p>
        </div>

        {onClearLog && (
          <button
            onClick={onClearLog}
            className="text-xs text-slate-500 hover:text-rose-400 p-2 rounded-xl transition-colors cursor-pointer"
          >
            Clear Log History
          </button>
        )}
      </div>

      {/* Controls */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search audit trail by action or entity..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-xs bg-slate-900 border border-slate-800 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <select
          value={filterEntity}
          onChange={(e) => setFilterEntity(e.target.value)}
          className="px-3 py-2 text-xs bg-slate-900 border border-slate-800 rounded-xl text-slate-300 focus:outline-none focus:border-indigo-500"
        >
          <option value="ALL">All Event Entities</option>
          <option value="AGENT">Agents & Execution</option>
          <option value="APPROVAL">Stage Approvals</option>
          <option value="CRM">CRM & Prospects</option>
          <option value="TASK">Tasks & Sprints</option>
          <option value="DOSSIER">Dossier & Exports</option>
        </select>
      </div>

      {/* Event Timeline Table */}
      <div className="rounded-2xl border border-slate-750 bg-slate-900 overflow-hidden shadow-xl">
        {filteredEvents.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-500 space-y-2">
            <History className="w-8 h-8 text-slate-600 mx-auto" />
            <p>No audit events recorded for current filter criteria.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-800">
            {filteredEvents.map((ev) => {
              const isUser = ev.userAction;

              return (
                <div key={ev.id} className="p-4 hover:bg-slate-850/50 transition-colors flex items-start gap-3.5 text-xs">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 border ${
                      isUser
                        ? 'bg-blue-500/10 border-blue-500/20 text-blue-400'
                        : 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400'
                    }`}
                  >
                    {isUser ? <User className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-200">{ev.action}</span>
                        <span className="px-2 py-0.5 text-[10px] font-mono rounded bg-slate-800 text-slate-400 border border-slate-750">
                          {ev.entity}
                        </span>
                        {isUser ? (
                          <TrustBadge type="USER PROVIDED" size="sm" />
                        ) : (
                          <TrustBadge type="AI GENERATED" size="sm" />
                        )}
                      </div>

                      <span className="text-[11px] font-mono text-slate-500">
                        {new Date(ev.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      </span>
                    </div>

                    <p className="text-xs text-slate-400 leading-relaxed">
                      {ev.details}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
