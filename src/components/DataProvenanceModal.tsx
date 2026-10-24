import React, { useState } from 'react';
import { DataProvenanceItem } from '../types';
import { TrustBadge } from './TrustBadge';
import { X, ShieldCheck, Database, Search, Filter, ExternalLink, CheckCircle } from 'lucide-react';

interface DataProvenanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  provenanceItems: DataProvenanceItem[];
  onVerifyItem?: (id: string) => void;
}

export const DataProvenanceModal: React.FC<DataProvenanceModalProps> = ({
  isOpen,
  onClose,
  provenanceItems,
  onVerifyItem,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<string>('ALL');

  if (!isOpen) return null;

  const filteredItems = provenanceItems.filter(item => {
    const matchesSearch = item.claimOrMetric.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          item.sourceRecord.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filterType === 'ALL' || item.sourceType === filterType;
    return matchesSearch && matchesFilter;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div className="bg-slate-900 border border-slate-750 rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-6 relative overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-teal-500/10 text-teal-400 border border-teal-500/20">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-100">Data Provenance & Verification Audit</h3>
              <p className="text-xs text-slate-400">Strict origin tracking: All claims, metrics, and figures tied to verifiable records</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row items-center gap-3 shrink-0">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" />
            <input
              type="text"
              placeholder="Search claim, metric, or source record..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-950/80 border border-slate-750 rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="bg-slate-950/80 border border-slate-750 rounded-xl px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-indigo-500 w-full sm:w-auto"
            >
              <option value="ALL">All Source Types</option>
              <option value="USER ENTERED">User Entered</option>
              <option value="CRM DATA">CRM Data</option>
              <option value="TASK DATA">Task Data</option>
              <option value="EXPERIMENT RESULT">Experiment Result</option>
              <option value="CONTENT DATA">Content Data</option>
              <option value="CAMPAIGN DATA">Campaign Data</option>
              <option value="AI GENERATED">AI Generated</option>
            </select>
          </div>
        </div>

        {/* Records List */}
        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {filteredItems.length === 0 ? (
            <div className="text-center py-10 text-slate-500 text-xs">
              No provenance records matching your criteria.
            </div>
          ) : (
            filteredItems.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-xl bg-slate-950/50 border border-slate-800 hover:border-slate-700 transition-colors space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <TrustBadge type={item.sourceType as any} />
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                      item.verificationStatus === 'USER PROVIDED' || item.verificationStatus === 'CRM RECORD' || item.verificationStatus === 'EXPERIMENT RESULT'
                        ? 'bg-teal-500/10 text-teal-300 border border-teal-500/20'
                        : item.verificationStatus === 'NEEDS VERIFICATION'
                        ? 'bg-amber-500/10 text-amber-300 border border-amber-500/20'
                        : 'bg-indigo-500/10 text-indigo-300 border border-indigo-500/20'
                    }`}>
                      {item.verificationStatus}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-slate-500">
                    Recorded: {item.createdDate}
                  </span>
                </div>

                <div className="text-xs font-semibold text-slate-200">
                  {item.claimOrMetric}
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-slate-850">
                  <div className="flex items-center gap-1.5 truncate max-w-md">
                    <Database className="w-3 h-3 text-slate-500 shrink-0" />
                    <span>Source: <strong className="text-slate-300">{item.sourceRecord}</strong></span>
                  </div>

                  {item.verificationStatus === 'NEEDS VERIFICATION' && onVerifyItem && (
                    <button
                      onClick={() => onVerifyItem(item.id)}
                      className="px-2.5 py-1 rounded-lg bg-teal-500/10 hover:bg-teal-500/20 text-teal-300 border border-teal-500/30 text-[10px] font-bold flex items-center gap-1 transition-all"
                    >
                      <CheckCircle className="w-3 h-3" />
                      Verify Record
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400 shrink-0">
          <span>Total Tracked Items: <strong className="text-slate-200">{filteredItems.length}</strong></span>
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 rounded-xl transition-colors"
          >
            Close Audit
          </button>
        </div>
      </div>
    </div>
  );
};
