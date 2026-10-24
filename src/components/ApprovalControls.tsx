import React, { useState } from 'react';
import { AgentId, StageApproval } from '../types';
import { CheckCircle2, RotateCcw, Edit3, ShieldCheck, AlertCircle, Save } from 'lucide-react';

interface ApprovalControlsProps {
  agentId: AgentId;
  stageName: string;
  nextStageName?: string;
  approval?: StageApproval;
  onApprove: (feedback?: string) => void;
  onRejectAndRevise: (feedback: string) => void;
  onSaveEdits: (editedData: any) => void;
  currentData: any;
  isRunning: boolean;
}

export const ApprovalControls: React.FC<ApprovalControlsProps> = ({
  agentId,
  stageName,
  nextStageName,
  approval,
  onApprove,
  onRejectAndRevise,
  onSaveEdits,
  currentData,
  isRunning,
}) => {
  const currentStatus = approval?.status || 'pending';
  const [isEditing, setIsEditing] = useState(false);
  const [isRevising, setIsRevising] = useState(false);
  const [revisionFeedback, setRevisionFeedback] = useState('');
  const [jsonText, setJsonText] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);

  const startEdit = () => {
    setJsonText(JSON.stringify(currentData, null, 2));
    setJsonError(null);
    setIsEditing(true);
  };

  const handleSaveJson = () => {
    try {
      const parsed = JSON.parse(jsonText);
      onSaveEdits(parsed);
      setIsEditing(false);
      setJsonError(null);
    } catch (err: any) {
      setJsonError('Invalid JSON format: ' + err.message);
    }
  };

  const submitRevision = () => {
    if (!revisionFeedback.trim()) return;
    onRejectAndRevise(revisionFeedback);
    setIsRevising(false);
    setRevisionFeedback('');
  };

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className={`p-1.5 rounded-md ${
            currentStatus === 'approved'
              ? 'bg-emerald-100 text-emerald-700'
              : currentStatus === 'pending'
              ? 'bg-amber-100 text-amber-700'
              : 'bg-slate-200 text-slate-700'
          }`}>
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Stage Approval Checkpoint: {stageName}
              </h4>
              {currentStatus === 'approved' && (
                <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                  ✓ Approved by User
                </span>
              )}
              {currentStatus === 'rejected' && (
                <span className="text-[11px] font-semibold text-rose-700 bg-rose-100 px-2 py-0.5 rounded-full">
                  Revision In Progress
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600">
              User is the final decision-maker. Verify facts before passing this context forward.
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {!isEditing && !isRevising && (
            <>
              <button
                type="button"
                id={`btn-edit-${agentId}`}
                onClick={startEdit}
                disabled={isRunning}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 hover:text-slate-900 transition"
              >
                <Edit3 className="w-3.5 h-3.5 text-slate-500" />
                <span>Edit Output</span>
              </button>

              <button
                type="button"
                id={`btn-revise-${agentId}`}
                onClick={() => setIsRevising(true)}
                disabled={isRunning}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-700 bg-white border border-rose-200 hover:bg-rose-50 transition"
              >
                <RotateCcw className="w-3.5 h-3.5 text-rose-500" />
                <span>Request Revision</span>
              </button>

              <button
                type="button"
                id={`btn-approve-${agentId}`}
                onClick={() => onApprove()}
                disabled={isRunning}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold text-white shadow-sm transition ${
                  currentStatus === 'approved'
                    ? 'bg-emerald-700 hover:bg-emerald-800'
                    : 'bg-emerald-600 hover:bg-emerald-700 ring-2 ring-emerald-500/20'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>
                  {currentStatus === 'approved' ? 'Re-Approve Stage' : nextStageName ? `Approve & Pass to ${nextStageName}` : 'Approve Output'}
                </span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Revision Form */}
      {isRevising && (
        <div className="mt-3 p-3 bg-white border border-rose-200 rounded-lg space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-rose-900 flex items-center gap-1.5">
              <RotateCcw className="w-3.5 h-3.5 text-rose-600" />
              Specify Revision Instructions for {stageName}
            </span>
            <button
              type="button"
              onClick={() => setIsRevising(false)}
              className="text-xs text-slate-600 hover:text-slate-800"
            >
              Cancel
            </button>
          </div>
          <textarea
            rows={2}
            value={revisionFeedback || ''}
            onChange={(e) => setRevisionFeedback(e.target.value)}
            placeholder="e.g. Please refine the competitors to focus on Shopify app agencies, and remove unverified pricing estimates."
            className="w-full text-xs p-2 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-rose-500"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsRevising(false)}
              className="text-xs px-2.5 py-1 rounded bg-slate-100 text-slate-700 hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="button"
              id={`btn-submit-revision-${agentId}`}
              onClick={submitRevision}
              disabled={!revisionFeedback.trim() || isRunning}
              className="text-xs px-3 py-1 font-bold text-white bg-rose-600 hover:bg-rose-700 rounded transition"
            >
              Re-run Agent With Feedback
            </button>
          </div>
        </div>
      )}

      {/* Direct JSON Editor */}
      {isEditing && (
        <div className="mt-3 p-3 bg-white border border-slate-300 rounded-lg space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Edit3 className="w-3.5 h-3.5 text-indigo-600" />
              Direct Data Editor ({stageName})
            </span>
            <span className="text-[11px] text-slate-600">
              Edit values, adjust scores, or fix [NEEDS INPUT] fields manually
            </span>
          </div>

          <textarea
            rows={10}
            value={jsonText || ''}
            onChange={(e) => setJsonText(e.target.value)}
            className="w-full text-xs font-mono p-2.5 bg-slate-900 text-emerald-400 border border-slate-700 rounded-md focus:outline-none"
          />

          {jsonError && (
            <div className="text-xs text-rose-600 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5" />
              <span>{jsonError}</span>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="text-xs px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              id={`btn-save-edits-${agentId}`}
              onClick={handleSaveJson}
              className="text-xs px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 font-bold text-white flex items-center gap-1.5 transition"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Apply & Save Changes</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
