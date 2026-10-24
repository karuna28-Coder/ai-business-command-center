import React, { useState, useRef, useEffect, useCallback } from 'react';
import { 
  CSVImportType, 
  LeadItem, 
  ContentStudioItem, 
  ExperimentResultEntry, 
  CommandTask, 
  BusinessMetricEntry, 
  ExperimentItem, 
  CommandView,
  BusinessActivityLogEvent,
  AgentId,
  RAGDocumentRecord,
  RAGDocumentType,
  RAGKnowledgeCategory,
  RAGProvenance,
  RAGIngestionStatus,
  RAGContext,
} from '../types';
import { 
  CSV_TEMPLATES, 
  parseCSV, 
  validateLeadsCSV, 
  validateContentCSV, 
  validateExperimentResultsCSV, 
  validateTasksCSV, 
  validateMetricsCSV,
  createActivityLogEvent
} from '../services/persistence';
import { TrustBadge } from './TrustBadge';
import { 
  Upload, 
  FileSpreadsheet, 
  Download, 
  CheckCircle2, 
  AlertCircle, 
  AlertTriangle, 
  X, 
  ArrowRight, 
  Layers, 
  Users, 
  Calendar, 
  FlaskConical, 
  CheckSquare, 
  BarChart3, 
  Sparkles,
  Clipboard,
  FileText,
  Database,
  Search,
  Trash2,
  ShieldCheck,
} from 'lucide-react';

interface DataImportViewProps {
  existingLeads: LeadItem[];
  existingExperiments: ExperimentItem[];
  onImportLeads: (leads: LeadItem[]) => void;
  onImportContent: (items: ContentStudioItem[]) => void;
  onImportExperimentResults: (results: ExperimentResultEntry[]) => void;
  onImportTasks: (tasks: CommandTask[]) => void;
  onImportMetrics: (metrics: BusinessMetricEntry[]) => void;
  onSelectView: (view: CommandView) => void;
  onLogAuditEvent: (event: BusinessActivityLogEvent) => void;
}

export const DataImportView: React.FC<DataImportViewProps> = ({
  existingLeads,
  existingExperiments,
  onImportLeads,
  onImportContent,
  onImportExperimentResults,
  onImportTasks,
  onImportMetrics,
  onSelectView,
  onLogAuditEvent
}) => {
  const [activeTab, setActiveTab] = useState<CSVImportType>('leads');
  const [csvText, setCsvText] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [skipDuplicates, setSkipDuplicates] = useState(true);

  // Validation State
  const [validationResult, setValidationResult] = useState<any | null>(null);
  const [importSuccess, setImportSuccess] = useState<{ count: number; type: CSVImportType; targetView: CommandView } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Stage 2.5: RAG Knowledge Base State (stores browser-safe RAGDocumentRecord metadata only, never raw vectors)
  const [ragWorkspaceId, setRagWorkspaceId] = useState<'real' | 'demo'>('real');
  const [ragDocuments, setRagDocuments] = useState<RAGDocumentRecord[]>([]);
  const [ragTotalChunks, setRagTotalChunks] = useState<number>(0);
  const [ragTitle, setRagTitle] = useState<string>('');
  const [ragContent, setRagContent] = useState<string>('');
  const [ragFilename, setRagFilename] = useState<string>('');
  const [ragDocType, setRagDocType] = useState<RAGDocumentType>('markdown');
  const [ragCategory, setRagCategory] = useState<RAGKnowledgeCategory>('general_business');
  const [ragProvenance, setRagProvenance] = useState<RAGProvenance>('USER PROVIDED');
  const [ragStatus, setRagStatus] = useState<RAGIngestionStatus | 'IDLE'>('IDLE');
  const [ragStatusMessage, setRagStatusMessage] = useState<string>('');
  const [ragQueryText, setRagQueryText] = useState<string>('');
  const [ragQueryAgent, setRagQueryAgent] = useState<AgentId>('research');
  const [ragRetrievalPreview, setRagRetrievalPreview] = useState<RAGContext | null>(null);
  const ragFileInputRef = useRef<HTMLInputElement>(null);

  const fetchRagDocuments = useCallback(async (wsId: 'real' | 'demo') => {
    try {
      const res = await fetch(`/api/rag/documents?workspaceId=${encodeURIComponent(wsId)}`);
      if (!res.ok) return;
      const data = await res.json();
      if (data.success && Array.isArray(data.documents)) {
        setRagDocuments(data.documents);
        setRagTotalChunks(Number(data.totalChunks) || 0);
        try {
          localStorage.setItem(
            `ai_cc_rag_doc_metadata_${wsId}`,
            JSON.stringify(data.documents)
          );
        } catch {
          // Ignore storage quota warnings on metadata cache
        }
      }
    } catch {
      try {
        const cached = localStorage.getItem(`ai_cc_rag_doc_metadata_${wsId}`);
        if (cached) {
          setRagDocuments(JSON.parse(cached));
        }
      } catch {
        // Ignore
      }
    }
  }, []);

  useEffect(() => {
    fetchRagDocuments(ragWorkspaceId);
  }, [ragWorkspaceId, fetchRagDocuments]);

  const handleRagFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRagFilename(file.name);
    if (!ragTitle.trim()) {
      setRagTitle(file.name.replace(/\.[^.]+$/, ''));
    }
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.md') || lower.endsWith('.markdown')) setRagDocType('markdown');
    else if (lower.endsWith('.csv')) setRagDocType('csv');
    else if (lower.endsWith('.json')) setRagDocType('json');
    else setRagDocType('text');

    setRagStatus('PENDING');
    setRagStatusMessage(`File "${file.name}" staged for ingestion.`);

    const reader = new FileReader();
    reader.onload = (ev) => {
      setRagContent(String(ev.target?.result || ''));
    };
    reader.readAsText(file);
  };

  const handleIngestRagDocument = async () => {
    if (!ragContent.trim()) {
      setRagStatus('FAILED');
      setRagStatusMessage('EMPTY_DOCUMENT: Document content cannot be empty.');
      return;
    }
    setRagStatus('PROCESSING');
    setRagStatusMessage('Chunking document deterministically and generating vector embeddings...');
    try {
      const res = await fetch('/api/rag/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: ragTitle.trim() || ragFilename || 'Business Knowledge Document',
          filename: ragFilename || undefined,
          source: ragFilename ? `File Upload (${ragFilename})` : 'Data Import Center',
          content: ragContent,
          documentType: ragDocType,
          knowledgeCategory: ragCategory,
          workspaceId: ragWorkspaceId,
          provenance: ragWorkspaceId === 'demo' ? 'DEMO DATA' : ragProvenance,
          approvalStatus: 'approved',
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setRagStatus('FAILED');
        setRagStatusMessage(`[${json.errorCode || 'INVALID_DOCUMENT'}] ${json.errorMessage || 'Ingestion failed.'}`);
        return;
      }
      setRagStatus('INDEXED');
      setRagStatusMessage(
        `Indexed "${json.documentRecord.title}" into ${json.chunksCreated} deterministic chunk(s) (${json.vectorsStored} vectors stored in "${ragWorkspaceId}" workspace).`
      );
      setRagTitle('');
      setRagContent('');
      setRagFilename('');
      if (ragFileInputRef.current) ragFileInputRef.current.value = '';
      await fetchRagDocuments(ragWorkspaceId);
    } catch (err: any) {
      setRagStatus('FAILED');
      setRagStatusMessage(err?.message || 'Network error during RAG ingestion.');
    }
  };

  const handleDeleteRagDocument = async (documentId: string) => {
    try {
      await fetch(
        `/api/rag/documents/${encodeURIComponent(documentId)}?workspaceId=${encodeURIComponent(ragWorkspaceId)}`,
        { method: 'DELETE' }
      );
      await fetchRagDocuments(ragWorkspaceId);
    } catch {
      // Ignore
    }
  };

  const handleRunRagRetrievalPreview = async () => {
    if (!ragQueryText.trim()) return;
    try {
      const res = await fetch('/api/rag/retrieve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: ragQueryText.trim(),
          agentId: ragQueryAgent,
          workspaceId: ragWorkspaceId,
          topK: 4,
        }),
      });
      const json = await res.json();
      if (json.ragContext) {
        setRagRetrievalPreview(json.ragContext);
      }
    } catch {
      // Ignore
    }
  };

  const handleDownloadTemplate = (type: CSVImportType) => {
    const content = CSV_TEMPLATES[type === 'experiment-results' ? 'experimentResults' : type];
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `template_${type}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleProcessCSV = (rawContent: string, name?: string) => {
    setImportSuccess(null);
    setCsvText(rawContent);
    if (name) setFileName(name);

    const rows = parseCSV(rawContent);
    const batchId = `imp_${activeTab}_${Date.now()}`;

    let result: any = null;
    switch (activeTab) {
      case 'leads':
        result = validateLeadsCSV(rows, existingLeads, batchId);
        break;
      case 'content':
        result = validateContentCSV(rows, batchId);
        break;
      case 'experiment-results':
        result = validateExperimentResultsCSV(rows, existingExperiments, batchId);
        break;
      case 'tasks':
        result = validateTasksCSV(rows, batchId);
        break;
      case 'metrics':
        result = validateMetricsCSV(rows, batchId);
        break;
    }

    setValidationResult(result);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      handleProcessCSV(text, file.name);
    };
    reader.readAsText(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const text = event.target?.result as string;
        handleProcessCSV(text, file.name);
      };
      reader.readAsText(file);
    }
  };

  const handleReset = () => {
    setCsvText('');
    setFileName(null);
    setValidationResult(null);
    setImportSuccess(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleCommitImport = () => {
    if (!validationResult || validationResult.validRows.length === 0) return;

    const count = validationResult.validRows.length;
    let targetView: CommandView = 'leads-crm';

    switch (activeTab) {
      case 'leads': {
        let rowsToImport = validationResult.validRows as LeadItem[];
        if (skipDuplicates && validationResult.duplicates.length > 0) {
          const duplicateIds = new Set(validationResult.duplicates.map((d: any) => d.item.id));
          rowsToImport = rowsToImport.filter(l => !duplicateIds.has(l.id));
        }
        onImportLeads(rowsToImport);
        onLogAuditEvent(
          createActivityLogEvent(
            'USER',
            'lead_imported',
            'LEAD',
            `Imported ${rowsToImport.length} verified leads via CSV upload`,
            { details: `Source file: ${fileName || 'Pasted Text'}` }
          )
        );
        targetView = 'leads-crm';
        setImportSuccess({ count: rowsToImport.length, type: 'leads', targetView });
        break;
      }
      case 'content': {
        const rows = validationResult.validRows as ContentStudioItem[];
        onImportContent(rows);
        onLogAuditEvent(
          createActivityLogEvent(
            'USER',
            'data_imported',
            'CONTENT',
            `Imported ${rows.length} organic content drafts via CSV upload`,
            { details: `Source file: ${fileName || 'Pasted Text'}` }
          )
        );
        targetView = 'content-studio';
        setImportSuccess({ count: rows.length, type: 'content', targetView });
        break;
      }
      case 'experiment-results': {
        const rows = validationResult.validRows as ExperimentResultEntry[];
        onImportExperimentResults(rows);
        onLogAuditEvent(
          createActivityLogEvent(
            'USER',
            'experiment_result_entered',
            'EXPERIMENT',
            `Imported ${rows.length} experiment trial outcomes via CSV`,
            { details: `Source file: ${fileName || 'Pasted Text'}` }
          )
        );
        targetView = 'experiments';
        setImportSuccess({ count: rows.length, type: 'experiment-results', targetView });
        break;
      }
      case 'tasks': {
        const rows = validationResult.validRows as CommandTask[];
        onImportTasks(rows);
        onLogAuditEvent(
          createActivityLogEvent(
            'USER',
            'data_imported',
            'TASK',
            `Imported ${rows.length} commercial sprint tasks via CSV`,
            { details: `Source file: ${fileName || 'Pasted Text'}` }
          )
        );
        targetView = 'task-board';
        setImportSuccess({ count: rows.length, type: 'tasks', targetView });
        break;
      }
      case 'metrics': {
        const rows = validationResult.validRows as BusinessMetricEntry[];
        onImportMetrics(rows);
        onLogAuditEvent(
          createActivityLogEvent(
            'USER',
            'data_imported',
            'METRIC',
            `Imported ${rows.length} operational daily metric records via CSV`,
            { details: `Source file: ${fileName || 'Pasted Text'}` }
          )
        );
        targetView = 'business-metrics';
        setImportSuccess({ count: rows.length, type: 'metrics', targetView });
        break;
      }
    }

    setValidationResult(null);
    setCsvText('');
    setFileName(null);
  };

  return (
    <div className="p-6 md:p-8 space-y-8 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="p-2.5 rounded-2xl bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
              <FileSpreadsheet className="w-6 h-6 text-indigo-400" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-black text-white tracking-tight flex items-center gap-2.5">
                Real Data Import Center
                <TrustBadge type="IMPORTED" />
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                Ingest actual business datasets with strict schema validation, duplicate detection, and provenance tracking.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => handleDownloadTemplate(activeTab)}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors flex items-center gap-2 cursor-pointer shadow-sm"
          >
            <Download className="w-3.5 h-3.5 text-indigo-400" />
            <span>Download CSV Template</span>
          </button>
        </div>
      </div>

      {/* Success Notification */}
      {importSuccess && (
        <div className="p-5 rounded-2xl bg-emerald-950/30 border border-emerald-500/30 flex items-center justify-between gap-4 shadow-xl">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">
                Successfully imported {importSuccess.count} {importSuccess.type} records!
              </h3>
              <p className="text-xs text-emerald-300/80">
                All records tagged with <span className="font-mono font-bold">source = "IMPORTED"</span> and registered in the executive audit trail.
              </p>
            </div>
          </div>

          <button
            onClick={() => onSelectView(importSuccess.targetView)}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-all shadow-md shadow-emerald-600/20 cursor-pointer shrink-0"
          >
            <span>View Imported Records</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Dataset Type Selector Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3">
        {[
          { id: 'leads', label: '1. Lead Roster (CRM)', icon: Users, count: existingLeads.length },
          { id: 'content', label: '2. Content Studio Posts', icon: Calendar },
          { id: 'experiment-results', label: '3. Experiment Results', icon: FlaskConical },
          { id: 'tasks', label: '4. Commercial Sprint Tasks', icon: CheckSquare },
          { id: 'metrics', label: '5. Operational Metrics', icon: BarChart3 },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id as CSVImportType);
                handleReset();
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                  : 'bg-slate-900/80 hover:bg-slate-800 text-slate-300 border border-slate-800'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-indigo-400'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Upload / Ingestion Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Ingestion Zone (5 Cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`p-6 rounded-3xl border-2 border-dashed transition-all text-center flex flex-col items-center justify-center min-h-[220px] ${
              isDragging
                ? 'border-indigo-500 bg-indigo-500/10'
                : 'border-slate-750 bg-slate-900/50 hover:border-slate-700'
            }`}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              accept=".csv,text/csv"
              className="hidden"
            />

            <div className="p-3 rounded-2xl bg-slate-800/80 text-indigo-400 border border-slate-700 mb-3 shadow-inner">
              <Upload className="w-6 h-6" />
            </div>

            <h3 className="text-sm font-bold text-slate-200">
              {fileName ? fileName : `Drop your ${activeTab} CSV here`}
            </h3>
            <p className="text-xs text-slate-400 max-w-xs mt-1">
              Supports standard comma-separated values exported from Excel, Google Sheets, or CRM.
            </p>

            <button
              onClick={() => fileInputRef.current?.click()}
              className="mt-4 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors cursor-pointer"
            >
              Browse CSV Files
            </button>
          </div>

          {/* Paste Raw CSV Alternative */}
          <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                <Clipboard className="w-3.5 h-3.5 text-indigo-400" />
                Or Paste CSV Text
              </span>
              {csvText && (
                <button
                  onClick={handleReset}
                  className="text-slate-500 hover:text-rose-400 transition-colors text-[11px]"
                >
                  Clear
                </button>
              )}
            </div>

            <textarea
              rows={4}
              value={csvText}
              onChange={(e) => handleProcessCSV(e.target.value)}
              placeholder={`Paste raw ${activeTab} CSV text with header row...`}
              className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono placeholder-slate-600 focus:outline-none focus:border-indigo-500 resize-none"
            />
          </div>

          {/* Duplicate Settings (for Leads) */}
          {activeTab === 'leads' && (
            <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center justify-between text-xs">
              <div className="space-y-0.5">
                <div className="font-semibold text-slate-300">Skip Existing Duplicates</div>
                <div className="text-[11px] text-slate-400">Avoid re-importing leads with matching email or name + company</div>
              </div>
              <input
                type="checkbox"
                checked={skipDuplicates}
                onChange={(e) => setSkipDuplicates(e.target.checked)}
                className="w-4 h-4 rounded border-slate-700 bg-slate-800 text-indigo-600 focus:ring-0 cursor-pointer"
              />
            </div>
          )}
        </div>

        {/* Right: Validation & Live Preview (7 Cols) */}
        <div className="lg:col-span-7 space-y-4">
          {!validationResult ? (
            <div className="p-12 rounded-3xl bg-slate-900/40 border border-slate-800/80 text-center flex flex-col items-center justify-center min-h-[350px] space-y-3">
              <FileSpreadsheet className="w-10 h-10 text-slate-700" />
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-slate-300">Ready for Ingestion</h3>
                <p className="text-xs text-slate-500 max-w-sm">
                  Upload or paste a CSV file to inspect validation status, detected headers, and row data previews.
                </p>
              </div>
              <button
                onClick={() => handleDownloadTemplate(activeTab)}
                className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold"
              >
                Inspect sample template headers &rarr;
              </button>
            </div>
          ) : (
            <div className="rounded-3xl bg-slate-900 border border-slate-750 overflow-hidden shadow-2xl space-y-4 p-5">
              {/* Validation Summary Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-xl border ${
                    validationResult.errors.length > 0
                      ? 'bg-amber-500/10 text-amber-300 border-amber-500/20'
                      : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20'
                  }`}>
                    {validationResult.errors.length > 0 ? (
                      <AlertTriangle className="w-4 h-4 text-amber-400" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    )}
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-200">
                      Found {validationResult.totalRows} row(s): {validationResult.validRows.length} valid
                    </h4>
                    <span className="text-[11px] text-slate-400">
                      {validationResult.errors.length} syntax error(s) • {validationResult.duplicates?.length || 0} duplicate(s)
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleReset}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-750 text-slate-400 hover:text-slate-200 text-xs font-medium transition-colors"
                  >
                    Cancel
                  </button>

                  <button
                    onClick={handleCommitImport}
                    disabled={validationResult.validRows.length === 0}
                    className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-bold shadow-md shadow-indigo-600/20 transition-all flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <span>Import {validationResult.validRows.length} Valid</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Validation Errors Notice */}
              {validationResult.errors.length > 0 && (
                <div className="p-3.5 rounded-xl bg-rose-950/20 border border-rose-500/30 text-xs space-y-1.5">
                  <div className="font-bold text-rose-300 flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 text-rose-400" />
                    Validation Errors ({validationResult.errors.length})
                  </div>
                  <div className="max-h-24 overflow-y-auto space-y-1 text-[11px] text-rose-200/90 font-mono">
                    {validationResult.errors.map((err: any, idx: number) => (
                      <div key={idx} className="flex items-start gap-2">
                        <span className="text-rose-400 shrink-0">Row {err.row}:</span>
                        <span>{err.reason}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Duplicates Notice */}
              {validationResult.duplicates?.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-950/20 border border-amber-500/30 text-xs flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-amber-300">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                    <span>
                      {validationResult.duplicates.length} duplicate record(s) detected with existing CRM data.
                    </span>
                  </div>
                  <span className="text-[10px] bg-amber-500/20 text-amber-200 px-2 py-0.5 rounded font-mono font-semibold">
                    {skipDuplicates ? 'Will Skip Duplicates' : 'Will Import Anyway'}
                  </span>
                </div>
              )}

              {/* Preview Rows Table */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  Ingestion Preview ({validationResult.validRows.length} rows staged)
                </span>

                <div className="overflow-x-auto max-h-64 border border-slate-800 rounded-xl">
                  <table className="w-full text-left text-xs text-slate-300 divide-y divide-slate-800">
                    <thead className="bg-slate-950 text-slate-400 text-[11px] uppercase tracking-wider">
                      <tr>
                        <th className="p-2.5">Row</th>
                        <th className="p-2.5">Identifier / Title</th>
                        <th className="p-2.5">Key Attribute</th>
                        <th className="p-2.5">Contact / Channel</th>
                        <th className="p-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-850">
                      {validationResult.validRows.slice(0, 8).map((row: any, i: number) => (
                        <tr key={i} className="hover:bg-slate-850/50">
                          <td className="p-2.5 font-mono text-[11px] text-slate-500">#{i + 1}</td>
                          <td className="p-2.5 font-semibold text-slate-200">
                            {row.name || row.title || row.experimentId || row.date}
                          </td>
                          <td className="p-2.5 text-slate-400 truncate max-w-[150px]">
                            {row.company || row.topic || row.targetValue || row.category || `$${row.revenue || 0} rev`}
                          </td>
                          <td className="p-2.5 text-slate-400">
                            {row.email || row.platform || row.assignedAgent || `${row.impressions || 0} views`}
                          </td>
                          <td className="p-2.5">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                              VALID
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {validationResult.validRows.length > 8 && (
                  <p className="text-[11px] text-slate-500 text-center">
                    + {validationResult.validRows.length - 8} additional rows ready for import
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Stage 2.5: RAG + Vector Knowledge Base Panel */}
      <div className="p-6 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
              <Database className="w-5 h-5 text-cyan-400" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-base font-black text-white">
                  RAG + Vector Knowledge Base
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
                  STAGE 2.5 ACTIVE
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-slate-800 text-slate-300 border border-slate-700">
                  {ragDocuments.length} Docs • {ragTotalChunks} Vectors ({ragWorkspaceId.toUpperCase()})
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Ingest business playbooks, SOPs, pricing sheets, and market briefs (.txt, .md, .csv, .json) with workspace isolation, deterministic chunking, and prompt-injection defense.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-400 font-semibold">Workspace Partition:</span>
            {(['real', 'demo'] as const).map((ws) => (
              <button
                key={ws}
                onClick={() => {
                  setRagWorkspaceId(ws);
                  setRagRetrievalPreview(null);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  ragWorkspaceId === ws
                    ? 'bg-cyan-600 text-white shadow-sm'
                    : 'bg-slate-800 text-slate-400 hover:text-white border border-slate-700'
                }`}
              >
                {ws === 'real' ? 'Real Workspace' : 'Demo Workspace'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Document Ingestion Form */}
          <div className="lg:col-span-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                1. Ingest Knowledge Document
              </h3>
              {ragStatus !== 'IDLE' && (
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                    ragStatus === 'INDEXED'
                      ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                      : ragStatus === 'FAILED'
                      ? 'bg-rose-500/10 text-rose-300 border-rose-500/30'
                      : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                  }`}
                >
                  STATUS: {ragStatus}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Document Title
                </label>
                <input
                  type="text"
                  value={ragTitle}
                  onChange={(e) => setRagTitle(e.target.value)}
                  placeholder="e.g., 2026 Pilot Pricing & SLA Playbook"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-cyan-500/50"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Knowledge Category (Agent Permission Scope)
                </label>
                <select
                  value={ragCategory}
                  onChange={(e) => setRagCategory(e.target.value as RAGKnowledgeCategory)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-cyan-500/50"
                >
                  <option value="general_business">general_business (All Agents)</option>
                  <option value="market_research">market_research (Research, Product, Content, Ads, Auditor)</option>
                  <option value="product_strategy">product_strategy (Product, Leads, Content, Ads, Sales, Ops, Auditor)</option>
                  <option value="lead_intelligence">lead_intelligence (Leads, Sales, Auditor)</option>
                  <option value="content_assets">content_assets (Content, Auditor)</option>
                  <option value="ads_playbook">ads_playbook (Ads, Auditor)</option>
                  <option value="sales_playbook">sales_playbook (Sales, Operations, Auditor)</option>
                  <option value="operations_sop">operations_sop (Operations, Auditor)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Document Format
                </label>
                <select
                  value={ragDocType}
                  onChange={(e) => setRagDocType(e.target.value as RAGDocumentType)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-cyan-500/50"
                >
                  <option value="markdown">Markdown (.md)</option>
                  <option value="text">Plain Text (.txt)</option>
                  <option value="csv">Structured CSV (.csv)</option>
                  <option value="json">Structured JSON (.json)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Provenance Tag
                </label>
                <select
                  value={ragWorkspaceId === 'demo' ? 'DEMO DATA' : ragProvenance}
                  disabled={ragWorkspaceId === 'demo'}
                  onChange={(e) => setRagProvenance(e.target.value as RAGProvenance)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-cyan-500/50"
                >
                  <option value="USER PROVIDED">USER PROVIDED</option>
                  <option value="IMPORTED">IMPORTED</option>
                  <option value="VERIFIED">VERIFIED</option>
                  <option value="DEMO DATA">DEMO DATA</option>
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-semibold text-slate-400">
                  Document Content {ragFilename ? `(${ragFilename})` : ''}
                </label>
                <button
                  type="button"
                  onClick={() => ragFileInputRef.current?.click()}
                  className="text-[11px] font-semibold text-cyan-400 hover:text-cyan-300 cursor-pointer flex items-center gap-1"
                >
                  <Upload className="w-3 h-3" />
                  <span>Upload .txt / .md / .csv / .json</span>
                </button>
                <input
                  ref={ragFileInputRef}
                  type="file"
                  accept=".txt,.md,.markdown,.csv,.json"
                  onChange={handleRagFileUpload}
                  className="hidden"
                />
              </div>
              <textarea
                value={ragContent}
                onChange={(e) => {
                  setRagContent(e.target.value);
                  if (ragStatus === 'IDLE' && e.target.value.trim()) {
                    setRagStatus('PENDING');
                  }
                }}
                rows={4}
                placeholder="Paste your SOP, pricing sheet, competitor dossier, or sales objection playbook here..."
                className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 font-mono focus:outline-none focus:border-cyan-500/50"
              />
            </div>

            {ragStatusMessage && (
              <div
                className={`p-3 rounded-xl text-xs border ${
                  ragStatus === 'FAILED'
                    ? 'bg-rose-950/30 border-rose-500/30 text-rose-300'
                    : ragStatus === 'INDEXED'
                    ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-300'
                    : 'bg-slate-950 border-slate-800 text-slate-300'
                }`}
              >
                {ragStatusMessage}
              </div>
            )}

            <button
              type="button"
              onClick={handleIngestRagDocument}
              className="w-full py-2.5 px-4 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-cyan-600/20"
            >
              <Database className="w-3.5 h-3.5" />
              <span>Chunk, Embed & Index into {ragWorkspaceId.toUpperCase()} Vector Store</span>
            </button>
          </div>

          {/* Indexed Documents & Live Retrieval Inspector */}
          <div className="lg:col-span-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                2. Indexed Workspace Documents ({ragDocuments.length})
              </h3>
              <span className="text-[11px] text-slate-400 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>Prompt-Injection Defended</span>
              </span>
            </div>

            {ragDocuments.length === 0 ? (
              <div className="p-6 rounded-xl bg-slate-950/60 border border-slate-800/80 text-center">
                <p className="text-xs text-slate-400 font-medium">
                  No documents indexed in the <span className="text-white font-bold">{ragWorkspaceId}</span> workspace yet.
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Ingest a document on the left to ground agent execution in verified business evidence.
                </p>
              </div>
            ) : (
              <div className="max-h-44 overflow-y-auto space-y-2 pr-1">
                {ragDocuments.map((doc) => (
                  <div
                    key={doc.documentId}
                    className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-white truncate">
                          {doc.title}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                          {doc.status}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-slate-800 text-cyan-300">
                          {doc.knowledgeCategory}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5 font-mono">
                        ID: {doc.documentId} • {doc.chunkCount} chunk(s) • {doc.provenance}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteRagDocument(doc.documentId)}
                      className="p-1.5 rounded-lg bg-slate-900 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 transition-colors cursor-pointer shrink-0"
                      title="Delete document vectors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Semantic Retrieval Preview */}
            <div className="pt-3 border-t border-slate-800 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                3. Test Agent Semantic Retrieval & Citations
              </h3>
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  value={ragQueryAgent}
                  onChange={(e) => setRagQueryAgent(e.target.value as AgentId)}
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200"
                >
                  <option value="research">Research Agent</option>
                  <option value="product">Product Agent</option>
                  <option value="leads">Leads Agent</option>
                  <option value="content">Content Agent</option>
                  <option value="ads">Ads Agent</option>
                  <option value="sales">Sales Agent</option>
                  <option value="operations">Operations Agent</option>
                  <option value="auditor">Auditor Agent</option>
                </select>
                <input
                  type="text"
                  value={ragQueryText}
                  onChange={(e) => setRagQueryText(e.target.value)}
                  placeholder="Enter semantic query (e.g., pilot pricing tiers and SLA)..."
                  className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200"
                />
                <button
                  type="button"
                  onClick={handleRunRagRetrievalPreview}
                  className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Retrieve</span>
                </button>
              </div>

              {ragRetrievalPreview && (
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-200">
                      Status: {ragRetrievalPreview.status} ({ragRetrievalPreview.chunks.length} chunk(s))
                    </span>
                    {ragRetrievalPreview.promptInjectionFiltered && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-300 border border-amber-500/20">
                        INJECTION SANITIZED
                      </span>
                    )}
                  </div>
                  {!ragRetrievalPreview.hasEvidence ? (
                    <p className="text-slate-400 italic">
                      {ragRetrievalPreview.insufficientEvidenceNotice || 'Insufficient retrieved evidence.'}
                      {ragRetrievalPreview.errorMessage ? ` — ${ragRetrievalPreview.errorMessage}` : ''}
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-40 overflow-y-auto">
                      {ragRetrievalPreview.chunks.map((c) => (
                        <div key={c.chunkId} className="p-2 rounded-lg bg-slate-900 border border-slate-800/80">
                          <div className="flex items-center justify-between text-[11px] font-mono text-cyan-300">
                            <span>{c.citation}</span>
                            <span>Score: {c.score.toFixed(3)} • {c.provenance}</span>
                          </div>
                          <p className="text-[11px] text-slate-300 mt-1 line-clamp-2">
                            {c.sanitizedText}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
