import React, { useState, useRef } from 'react';
import { BusinessPersistentState, BusinessPersistenceService } from '../services/persistence';
import { 
  X, 
  Download, 
  Upload, 
  RotateCcw, 
  Trash2, 
  FileText, 
  Database, 
  ShieldCheck, 
  AlertTriangle, 
  CheckCircle2,
  HardDrive,
  Sparkles
} from 'lucide-react';

interface DataManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentState: BusinessPersistentState;
  onRestoreState: (state: BusinessPersistentState) => void;
  onResetToDemo: () => void;
  onSwitchToRealWorkspace: () => void;
  onClearAllData: () => void;
}

export const DataManagementModal: React.FC<DataManagementModalProps> = ({
  isOpen,
  onClose,
  currentState,
  onRestoreState,
  onResetToDemo,
  onSwitchToRealWorkspace,
  onClearAllData
}) => {
  const [confirmAction, setConfirmAction] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleExportJSON = () => {
    const json = BusinessPersistenceService.exportBusinessDataJSON(currentState);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const dateStr = new Date().toISOString().split('T')[0];
    link.setAttribute('download', `business_command_center_backup_${dateStr}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportSnapshot = () => {
    const markdown = BusinessPersistenceService.generateBusinessSnapshotMarkdown(currentState);
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const dateStr = new Date().toISOString().split('T')[0];
    link.setAttribute('download', `executive_business_snapshot_${dateStr}.md`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    setImportSuccess(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      const result = BusinessPersistenceService.importBusinessDataJSON(content);
      if (result.success && result.state) {
        onRestoreState(result.state);
        setImportSuccess('Complete business backup successfully validated and restored!');
      } else {
        setImportError(result.error || 'Failed to import backup file.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-750 rounded-3xl overflow-hidden shadow-2xl space-y-6 p-6 md:p-8">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
              <HardDrive className="w-5 h-5 text-indigo-400" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">Business Data & Persistence Management</h2>
              <p className="text-xs text-slate-400">
                Manage your local operating database, export verified snapshots, and switch workspaces.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status Banners */}
        {importSuccess && (
          <div className="p-4 rounded-xl bg-emerald-950/30 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{importSuccess}</span>
          </div>
        )}

        {importError && (
          <div className="p-4 rounded-xl bg-rose-950/30 border border-rose-500/30 text-xs text-rose-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{importError}</span>
          </div>
        )}

        {/* Management Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Export Full JSON Backup */}
          <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 flex flex-col justify-between space-y-3">
            <div>
              <h3 className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <Download className="w-3.5 h-3.5 text-indigo-400" />
                Export Full Business Backup
              </h3>
              <p className="text-[11px] text-slate-400 mt-1">
                Save complete state including CRM leads, tasks, content, metrics, decisions, and audit log in versioned JSON.
              </p>
            </div>
            <button
              onClick={handleExportJSON}
              className="w-full py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download JSON Backup</span>
            </button>
          </div>

          {/* Export Structured Business Snapshot */}
          <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 flex flex-col justify-between space-y-3">
            <div>
              <h3 className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-teal-400" />
                Export Business Snapshot
              </h3>
              <p className="text-[11px] text-slate-400 mt-1">
                Generate an executive Markdown dossier clearly categorizing Facts, Calculations, Assumptions, and AI Recommendations.
              </p>
            </div>
            <button
              onClick={handleExportSnapshot}
              className="w-full py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-750 text-teal-300 border border-teal-500/30 text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Download Snapshot (.md)</span>
            </button>
          </div>

          {/* Restore from JSON Backup */}
          <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 flex flex-col justify-between space-y-3">
            <div>
              <h3 className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5 text-cyan-400" />
                Restore from Backup JSON
              </h3>
              <p className="text-[11px] text-slate-400 mt-1">
                Restore an existing backup file. Schema validation verifies all required fields before updating your active workspace.
              </p>
            </div>
            <div>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileSelect}
                accept=".json,application/json"
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-750 text-cyan-300 border border-cyan-500/30 text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload & Restore Backup</span>
              </button>
            </div>
          </div>

          {/* Load Demo Workspace */}
          <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 flex flex-col justify-between space-y-3">
            <div>
              <h3 className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5 text-amber-400" />
                Demo vs. Real Workspace
              </h3>
              <p className="text-[11px] text-slate-400 mt-1">
                Switch between the rich demonstration scenario (College Expo) and an authentic Real Business workspace.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  if (window.confirm('Load the rich pre-populated demo scenario? This will replace current unsaved items with demo data.')) {
                    onResetToDemo();
                    onClose();
                  }
                }}
                className="flex-1 py-2 px-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Load Demo</span>
              </button>

              <button
                onClick={() => {
                  if (window.confirm('Switch to a clean Real Data workspace? Demo records will be cleared so only real CRM leads and metrics exist.')) {
                    onSwitchToRealWorkspace();
                    onClose();
                  }
                }}
                className="flex-1 py-2 px-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer"
              >
                <ShieldCheck className="w-3 h-3" />
                <span>Real Workspace</span>
              </button>
            </div>
          </div>
        </div>

        {/* Clear Data Danger Zone */}
        <div className="p-4 rounded-2xl bg-rose-950/20 border border-rose-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div>
            <span className="font-bold text-rose-300 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-rose-400" />
              Pristine System Wipe
            </span>
            <span className="text-[11px] text-slate-400 block mt-0.5">
              Permanently clear all local CRM leads, content drafts, metrics, and stage approvals.
            </span>
          </div>

          <button
            onClick={() => {
              if (window.confirm('CRITICAL CONFIRMATION: Are you sure you want to completely wipe all local business data? This action cannot be undone unless you have a JSON backup.')) {
                onClearAllData();
                onClose();
              }
            }}
            className="px-3.5 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 text-xs font-semibold transition-colors shrink-0 cursor-pointer"
          >
            Clear Local Data
          </button>
        </div>
      </div>
    </div>
  );
};
