import React, { useState } from 'react';
import { BusinessBrief } from '../types';
import { SAMPLE_BRIEFS } from '../sampleData';
import { Briefcase, Sparkles, AlertCircle, Save, Check } from 'lucide-react';

interface BusinessBriefFormProps {
  brief: BusinessBrief;
  onUpdateBrief: (brief: BusinessBrief) => void;
  onLoadSample: (key: string) => void;
  onStartWorkflow: () => void;
  isRunning: boolean;
}

export const BusinessBriefForm: React.FC<BusinessBriefFormProps> = ({
  brief,
  onUpdateBrief,
  onLoadSample,
  onStartWorkflow,
  isRunning,
}) => {
  const [isSaved, setIsSaved] = useState(false);

  const handleChange = (field: keyof BusinessBrief, value: string) => {
    onUpdateBrief({
      ...brief,
      [field]: value,
    });
    setIsSaved(false);
  };

  const handleSave = () => {
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2000);
  };

  const isBriefComplete = Boolean(
    brief.whatISell &&
    brief.whoItIsFor &&
    brief.whereCustomersAre &&
    brief.budgetAndTime &&
    brief.unfairAdvantage &&
    brief.thirtyDayGoal
  );

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-5">
      {/* Header with Sample loaders */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 bg-slate-900 text-white rounded-lg">
              <Briefcase className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">Stage 0: Shared Business Brief</h3>
              <p className="text-xs text-slate-600">
                Foundational context preserved and passed to all 8 agents across the pipeline.
              </p>
            </div>
          </div>
        </div>

        {/* Quick Sample Presets */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-600 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-amber-500" />
            Load Sample:
          </span>
          {Object.entries(SAMPLE_BRIEFS).map(([key, item]) => (
            <button
              key={key}
              type="button"
              id={`btn-sample-${key}`}
              onClick={() => onLoadSample(key)}
              className="text-xs px-2.5 py-1.5 font-medium rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-900 transition-colors border border-slate-200"
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Form Fields */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* User Identity */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
            Your Name / Brand
          </label>
          <input
            type="text"
            id="input-user-name"
            value={brief.userName || ''}
            onChange={(e) => handleChange('userName', e.target.value)}
            placeholder="e.g. Alex Rivera"
            className="w-full text-xs px-3 py-2 bg-slate-50/50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
            Your Role / Title
          </label>
          <input
            type="text"
            id="input-user-role"
            value={brief.userRole || ''}
            onChange={(e) => handleChange('userRole', e.target.value)}
            placeholder="e.g. Founder & Automation Specialist"
            className="w-full text-xs px-3 py-2 bg-slate-50/50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition"
          />
        </div>

        {/* 1. Business Idea / What I sell */}
        <div className="space-y-1.5 md:col-span-2">
          <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <span className="w-4 h-4 rounded-full bg-slate-900 text-white flex items-center justify-center text-[10px] font-bold">1</span>
              <span>Business Idea (What you sell or want to sell) *</span>
            </span>
            <span className="text-[11px] font-normal text-slate-600">Product, service, or outcome</span>
          </label>
          <textarea
            rows={2}
            id="input-what-i-sell"
            value={brief.whatISell || ''}
            onChange={(e) => handleChange('whatISell', e.target.value)}
            placeholder="e.g. Done-for-you customer support and ticket routing AI workflows for Shopify brands..."
            className="w-full text-xs px-3 py-2 bg-slate-50/50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition"
          />
        </div>

        {/* 2. Target Customers */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <span className="w-4 h-4 rounded-full bg-slate-900 text-white flex items-center justify-center text-[10px] font-bold">2</span>
              <span>Target Customers (Who it is for) *</span>
            </span>
            <span className="text-[11px] font-normal text-slate-600">Ideal buyer persona</span>
          </label>
          <textarea
            rows={2}
            id="input-who-it-is-for"
            value={brief.whoItIsFor || ''}
            onChange={(e) => handleChange('whoItIsFor', e.target.value)}
            placeholder="e.g. E-commerce store operators and boutique agencies doing $500k-$3M/yr..."
            className="w-full text-xs px-3 py-2 bg-slate-50/50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition"
          />
        </div>

        {/* 3. Location / Where they are */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <span className="w-4 h-4 rounded-full bg-slate-900 text-white flex items-center justify-center text-[10px] font-bold">3</span>
              <span>Location / Where They Are *</span>
            </span>
            <span className="text-[11px] font-normal text-slate-600">Channels, groups, geographies</span>
          </label>
          <textarea
            rows={2}
            id="input-where-customers-are"
            value={brief.whereCustomersAre || ''}
            onChange={(e) => handleChange('whereCustomersAre', e.target.value)}
            placeholder="e.g. Shopify forums, LinkedIn agency groups, US/UK e-commerce Slack networks..."
            className="w-full text-xs px-3 py-2 bg-slate-50/50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition"
          />
        </div>

        {/* 4. Budget & Time Available */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <span className="w-4 h-4 rounded-full bg-slate-900 text-white flex items-center justify-center text-[10px] font-bold">4</span>
              <span>Budget & Time Available *</span>
            </span>
            <span className="text-[11px] font-normal text-slate-600">Testing budget + hours/week</span>
          </label>
          <input
            type="text"
            id="input-budget-and-time"
            value={brief.budgetAndTime || ''}
            onChange={(e) => handleChange('budgetAndTime', e.target.value)}
            placeholder="e.g. $500 testing budget, 15 hours per week"
            className="w-full text-xs px-3 py-2 bg-slate-50/50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition"
          />
        </div>

        {/* 5. Unfair advantage */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center justify-between">
            <span>5. Unfair Advantage / Skills *</span>
            <span className="text-[11px] font-normal text-slate-600">Credentials, experience</span>
          </label>
          <input
            type="text"
            id="input-unfair-advantage"
            value={brief.unfairAdvantage || ''}
            onChange={(e) => handleChange('unfairAdvantage', e.target.value)}
            placeholder="e.g. 7 years experience in Zapier/Make and e-commerce support ops"
            className="w-full text-xs px-3 py-2 bg-slate-50/50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition"
          />
        </div>

        {/* 6. 30-day goal */}
        <div className="space-y-1.5 md:col-span-2">
          <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center justify-between">
            <span>6. 30-Day Goal *</span>
            <span className="text-[11px] font-normal text-slate-600">Specific measurable milestone</span>
          </label>
          <input
            type="text"
            id="input-30-day-goal"
            value={brief.thirtyDayGoal || ''}
            onChange={(e) => handleChange('thirtyDayGoal', e.target.value)}
            placeholder="e.g. Secure first 2 paying pilot clients at $2,500 setup + $500/mo retainer"
            className="w-full text-xs px-3 py-2 bg-slate-50/50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition"
          />
        </div>
      </div>

      {/* Safety and Action Footer */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <AlertCircle className="w-4 h-4 text-indigo-600 shrink-0" />
          <span>
            Context is locked into memory for all 8 agents. Never promises unrealistic earnings or fake testimonials.
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            id="btn-save-brief"
            onClick={handleSave}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition"
          >
            {isSaved ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>Saved to Shared Context</span>
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5 text-slate-500" />
                <span>Update Shared Context</span>
              </>
            )}
          </button>

          <button
            type="button"
            id="btn-start-team"
            disabled={!isBriefComplete || isRunning}
            onClick={onStartWorkflow}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold text-white transition shadow-sm ${
              !isBriefComplete || isRunning
                ? 'bg-slate-300 cursor-not-allowed'
                : 'bg-emerald-600 hover:bg-emerald-700'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Start Agent Team (Run Research)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
