import React, { useState } from 'react';
import { ContentOutput } from '../types';
import { ensureArray, ensureCleanStringArray } from '../utils/arrayUtils';
import { 
  FileText, 
  Video, 
  Mail, 
  Sparkles, 
  Copy, 
  Check, 
  Calendar, 
  AlignLeft, 
  Lock, 
  ArrowLeft, 
  BookOpen, 
  Target, 
  Linkedin, 
  Twitter, 
  Lightbulb, 
  ShieldCheck, 
  CheckCircle2 
} from 'lucide-react';

interface ContentViewProps {
  output?: ContentOutput;
  targetPlatform: string;
  onUpdateTargetPlatform: (val: string) => void;
  desiredTone: string;
  onUpdateDesiredTone: (val: string) => void;
  onRunAgent: () => void;
  isRunning: boolean;
  isLeadsApproved?: boolean;
  onGoToLeads?: () => void;
}

export const ContentView: React.FC<ContentViewProps> = ({
  output,
  targetPlatform,
  onUpdateTargetPlatform,
  desiredTone,
  onUpdateDesiredTone,
  onRunAgent,
  isRunning,
  isLeadsApproved = true,
  onGoToLeads,
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'strategy' | 'plan' | 'shortform' | 'longform' | 'email'>('strategy');

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // Helper fallbacks for legacy/alternative field locations
  const shortForm = output?.shortFormContent;
  const longForm = output?.longFormContent;
  const emailData = output?.emailContent;
  const strategy = output?.contentStrategy;
  const threeHooks = ensureCleanStringArray(shortForm?.threeHooks || output?.fiveAlternativeHooks?.slice(0, 3));
  const sevenDayPlanList = ensureArray(output?.sevenDayPlan);
  const mainSectionsList = ensureArray(longForm?.mainSections);
  const videoScript = shortForm?.videoReelScript || output?.shortFormVideoScript;
  const linkedInPost = shortForm?.linkedInPost || output?.writtenPost;
  const xPost = shortForm?.xTwitterPost;

  return (
    <div className="space-y-6">
      {/* Approval Gate Notice when Leads is not approved */}
      {!isLeadsApproved && (
        <div className="bg-amber-50/90 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900 shadow-sm">
          <div className="flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold block">Approval Gate Enforced: Leads Stage Approval Required</span>
              <p className="text-amber-700 mt-0.5">
                The Content Agent cannot create targeted content without an approved Leads output. Please complete and approve the Leads stage first.
              </p>
            </div>
          </div>
          {onGoToLeads && (
            <button
              type="button"
              id="btn-goto-leads"
              onClick={onGoToLeads}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg shrink-0 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Go to Leads Agent</span>
            </button>
          )}
        </div>
      )}

      {/* Platform & Tone Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-amber-600" />
            <h3 className="font-bold text-xs uppercase tracking-wider text-slate-800">
              Content Agent Parameters & Tone Strategy
            </h3>
          </div>
          <span className="text-[11px] text-slate-600">
            Attracts buyers using real problems diagnosed in Market Research & Leads
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-[11px] font-semibold text-slate-600 block mb-1">
              Primary Distribution Platform
            </label>
            <input
              type="text"
              value={targetPlatform || ''}
              onChange={(e) => onUpdateTargetPlatform(e.target.value)}
              placeholder="e.g. LinkedIn, Twitter/X, YouTube Shorts, Substack"
              className="w-full text-xs px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-amber-500"
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-600 block mb-1">
              Desired Tone of Voice
            </label>
            <input
              type="text"
              value={desiredTone || ''}
              onChange={(e) => onUpdateDesiredTone(e.target.value)}
              placeholder="e.g. Authoritative, direct, transparent, peer-to-peer"
              className="w-full text-xs px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-amber-500"
            />
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            id="btn-run-content"
            onClick={onRunAgent}
            disabled={isRunning || !isLeadsApproved}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition shadow-sm ${
              !isLeadsApproved
                ? 'bg-slate-200 text-slate-500 cursor-not-allowed border border-slate-300'
                : isRunning
                ? 'bg-amber-300 text-white cursor-wait'
                : 'bg-amber-600 hover:bg-amber-700 text-white'
            }`}
          >
            {!isLeadsApproved ? (
              <>
                <Lock className="w-3.5 h-3.5" />
                <span>Locked (Approve Leads First)</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>{output ? 'Regenerate Content Engine' : 'Generate 7-Day Content Engine'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {!output && (
        <div className="bg-white border border-dashed border-slate-300 rounded-xl p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
            <FileText className="w-6 h-6" />
          </div>
          <h4 className="font-bold text-slate-800 text-sm">Content Engine Awaiting Execution</h4>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            The Content Agent will generate a 7-day plan, short-form scripts and posts, long-form educational guide outline, email nurture sequence, and overarching strategy grounded strictly in your approved offer and leads data.
          </p>
        </div>
      )}

      {output && (
        <div className="space-y-4">
          {/* Anti-Fabrication Badge Banner */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="text-slate-700">
                {output.antiFabricationNotice || "All content is based strictly on verified inputs. No testimonials or quantitative guarantees have been fabricated."}
              </span>
            </div>
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider shrink-0 bg-slate-200 px-2 py-0.5 rounded">
              Draft for Review
            </span>
          </div>

          {/* Sub-navigation tabs */}
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs">
            <button
              type="button"
              id="tab-content-strategy"
              onClick={() => setActiveTab('strategy')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition flex items-center gap-1.5 ${
                activeTab === 'strategy'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Target className="w-3.5 h-3.5 text-amber-600" />
              <span>Strategy</span>
            </button>

            <button
              type="button"
              id="tab-content-plan"
              onClick={() => setActiveTab('plan')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition flex items-center gap-1.5 ${
                activeTab === 'plan'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 text-blue-600" />
              <span>7-Day Plan</span>
            </button>

            <button
              type="button"
              id="tab-content-shortform"
              onClick={() => setActiveTab('shortform')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition flex items-center gap-1.5 ${
                activeTab === 'shortform'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Video className="w-3.5 h-3.5 text-rose-600" />
              <span>Short-form</span>
            </button>

            <button
              type="button"
              id="tab-content-longform"
              onClick={() => setActiveTab('longform')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition flex items-center gap-1.5 ${
                activeTab === 'longform'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
              <span>Long-form Guide</span>
            </button>

            <button
              type="button"
              id="tab-content-email"
              onClick={() => setActiveTab('email')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition flex items-center gap-1.5 ${
                activeTab === 'email'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Mail className="w-3.5 h-3.5 text-emerald-600" />
              <span>Email Sequence</span>
            </button>
          </div>

          {/* TAB: STRATEGY (Section E) */}
          {activeTab === 'strategy' && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <span className="text-[10px] font-bold text-amber-600 uppercase tracking-wider">
                    Strategic Foundation
                  </span>
                  <h4 className="text-sm font-bold text-slate-900">
                    Content Angle & Offer Positioning
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(JSON.stringify(strategy, null, 2), 'strategy-copy')}
                  className="flex items-center gap-1 px-3 py-1.5 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-200 transition"
                >
                  {copiedKey === 'strategy-copy' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'strategy-copy' ? 'Copied' : 'Copy Strategy'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                  <span className="font-bold text-slate-700 uppercase text-[10px] tracking-wider block">
                    Target Audience
                  </span>
                  <p className="text-slate-900 font-medium">
                    {strategy?.targetAudience || "Ideal customer profile from Leads stage"}
                  </p>
                </div>

                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                  <span className="font-bold text-rose-700 uppercase text-[10px] tracking-wider block">
                    Core Pain Point
                  </span>
                  <p className="text-slate-900 font-medium">
                    {strategy?.corePainPoint || "Primary friction diagnosed in Research"}
                  </p>
                </div>

                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5 md:col-span-2">
                  <span className="font-bold text-amber-700 uppercase text-[10px] tracking-wider block">
                    Unique Content Angle
                  </span>
                  <p className="text-slate-900 font-medium leading-relaxed">
                    {strategy?.contentAngle || "Counter-intuitive point of view that differentiates your offer"}
                  </p>
                </div>

                <div className="p-3.5 bg-emerald-50/60 border border-emerald-200 rounded-xl space-y-1.5">
                  <span className="font-bold text-emerald-800 uppercase text-[10px] tracking-wider block">
                    Positioning of Winning Offer
                  </span>
                  <p className="text-emerald-950 font-medium leading-relaxed">
                    {strategy?.positioningOfWinningOffer || "How the offer resolves the pain point seamlessly"}
                  </p>
                </div>

                <div className="p-3.5 bg-blue-50/60 border border-blue-200 rounded-xl space-y-1.5">
                  <span className="font-bold text-blue-800 uppercase text-[10px] tracking-wider block">
                    Desired Action
                  </span>
                  <p className="text-blue-950 font-medium leading-relaxed">
                    {strategy?.desiredAction || "Specific call to action"}
                  </p>
                </div>
              </div>

              {output.summaryReport && (
                <div className="pt-3 border-t border-slate-100">
                  <h5 className="font-bold text-xs text-slate-800 mb-2">Executive Strategy Report</h5>
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 whitespace-pre-line leading-relaxed font-mono">
                    {output.summaryReport}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB: 7-DAY CONTENT PLAN (Section A) */}
          {activeTab === 'plan' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {sevenDayPlanList.map((item) => (
                <div
                  key={item.day}
                  className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3 flex flex-col justify-between hover:border-amber-300 transition"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-amber-100 text-amber-800 uppercase tracking-wider">
                        Day {item.day}
                      </span>
                      <span className="text-[11px] font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                        {item.platform || item.platformFormat || 'Multi-platform'}
                      </span>
                    </div>

                    <div className="text-[11px] text-indigo-700 font-semibold flex items-center gap-1">
                      <span className="bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
                        {item.contentType || 'Social Post'}
                      </span>
                    </div>

                    <h4 className="font-bold text-xs text-slate-900 leading-snug">
                      {item.topic || item.title}
                    </h4>

                    <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100 space-y-1">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                        Hook:
                      </span>
                      <p className="text-xs text-slate-800 italic">"{item.hook}"</p>
                    </div>

                    {item.purpose && (
                      <div className="text-[11px] text-slate-600">
                        <strong className="text-slate-800">Purpose:</strong> {item.purpose}
                      </div>
                    )}
                  </div>

                  <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-emerald-700 font-semibold truncate">
                      CTA: {item.cta}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(`Day ${item.day}: ${item.topic || item.title}\nPlatform: ${item.platform}\nFormat: ${item.contentType}\nHook: ${item.hook}\nPurpose: ${item.purpose}\nCTA: ${item.cta}`, `day-${item.day}`)}
                      className="p-1 text-slate-400 hover:text-slate-700"
                      title="Copy Day Plan"
                    >
                      {copiedKey === `day-${item.day}` ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB: SHORT-FORM CONTENT (Section B) */}
          {activeTab === 'shortform' && (
            <div className="space-y-4">
              {/* 3 Strong Hooks */}
              {threeHooks.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                      <Lightbulb className="w-4 h-4 text-amber-600" />
                      3 Tested Scroll-Stopping Hooks
                    </h4>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {threeHooks.map((h, i) => (
                      <div key={i} className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex flex-col justify-between gap-2">
                        <div className="flex items-start gap-2">
                          <span className="w-5 h-5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                            {i + 1}
                          </span>
                          <p className="text-xs text-slate-900 font-medium">"{h}"</p>
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => handleCopy(h, `hook-${i}`)}
                            className="p-1 text-slate-400 hover:text-slate-700"
                            title="Copy Hook"
                          >
                            {copiedKey === `hook-${i}` ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Short-Form Video / Reel Script */}
              {videoScript && (
                <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div>
                      <span className="text-[10px] font-bold text-rose-600 uppercase tracking-wider">
                        Short-Form Video / Reel Script ({videoScript.targetDuration || '45s'})
                      </span>
                      <h4 className="text-sm font-bold text-slate-900">
                        {videoScript.title}
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(
                        `TITLE: ${videoScript.title}\nHOOK: ${videoScript.hook}\nVISUAL CUES:\n${videoScript.visualNotes}\nAUDIO / SPOKEN WORDS:\n${videoScript.audioScript}\nCTA: ${videoScript.cta}`,
                        'video-script'
                      )}
                      className="flex items-center gap-1 px-3 py-1.5 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-200 transition"
                    >
                      {copiedKey === 'video-script' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'video-script' ? 'Copied' : 'Copy Video Script'}</span>
                    </button>
                  </div>

                  <div className="bg-rose-50/60 border border-rose-200 p-3 rounded-xl">
                    <span className="text-[10px] font-bold text-rose-700 uppercase tracking-wider block mb-1">
                      00:00 - 00:03 Opening Hook
                    </span>
                    <p className="text-xs font-bold text-rose-950 italic">
                      "{videoScript.hook}"
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-slate-50 border border-slate-200 p-3.5 rounded-xl space-y-1.5">
                      <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">
                        Visual & Framing Direction
                      </span>
                      <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                        {videoScript.visualNotes}
                      </p>
                    </div>

                    <div className="bg-slate-50 border border-slate-200 p-3.5 rounded-xl space-y-1.5">
                      <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">
                        Spoken Audio / Dialogue
                      </span>
                      <p className="text-xs text-slate-900 whitespace-pre-line leading-relaxed font-medium">
                        {videoScript.audioScript}
                      </p>
                    </div>
                  </div>

                  <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-xl">
                    <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider block">
                      Ending Call To Action
                    </span>
                    <p className="text-xs text-emerald-950 font-bold">
                      {videoScript.cta}
                    </p>
                  </div>
                </div>
              )}

              {/* LinkedIn Post */}
              {linkedInPost && (
                <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <Linkedin className="w-4 h-4 text-blue-700" />
                      <div>
                        <span className="text-[10px] font-bold text-blue-700 uppercase tracking-wider">
                          LinkedIn Thought-Leadership Post
                        </span>
                        <h4 className="text-xs font-bold text-slate-900">{linkedInPost.headline}</h4>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(`${linkedInPost.headline}\n\n${linkedInPost.body}\n\n${linkedInPost.cta}`, 'linkedin-post')}
                      className="flex items-center gap-1 px-3 py-1.5 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-200 transition"
                    >
                      {copiedKey === 'linkedin-post' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'linkedin-post' ? 'Copied' : 'Copy Post'}</span>
                    </button>
                  </div>

                  <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl text-xs text-slate-800 leading-relaxed whitespace-pre-line">
                    {linkedInPost.body}
                  </div>

                  <div className="bg-blue-50 border border-blue-200 p-2.5 rounded-lg text-xs font-semibold text-blue-950">
                    CTA: {linkedInPost.cta}
                  </div>
                </div>
              )}

              {/* X / Twitter Post */}
              {xPost && (
                <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <Twitter className="w-4 h-4 text-slate-800" />
                      <div>
                        <span className="text-[10px] font-bold text-slate-800 uppercase tracking-wider">
                          X / Twitter Post
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(`${xPost.content}\n\n${xPost.cta}`, 'x-post')}
                      className="flex items-center gap-1 px-3 py-1.5 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-200 transition"
                    >
                      {copiedKey === 'x-post' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'x-post' ? 'Copied' : 'Copy Tweet'}</span>
                    </button>
                  </div>

                  <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl text-xs text-slate-900 leading-relaxed whitespace-pre-line font-medium">
                    {xPost.content}
                  </div>

                  <div className="text-xs text-slate-600 italic">
                    CTA: {xPost.cta}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB: LONG-FORM GUIDE (Section C) */}
          {activeTab === 'longform' && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                    Educational Article / Authority Guide Outline
                  </span>
                  <h4 className="text-sm font-bold text-slate-900">
                    {longForm?.title || "Comprehensive Industry Guide"}
                  </h4>
                  {longForm?.targetAudience && (
                    <p className="text-[11px] text-slate-600">
                      Target Reader: {longForm.targetAudience}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(
                    `TITLE: ${longForm?.title}\nTARGET: ${longForm?.targetAudience}\n\nSECTIONS:\n${mainSectionsList.map((s) => `### ${s.heading}\n${ensureCleanStringArray(s.keyPoints).map((p) => `- ${p}`).join('\n')}`).join('\n\n')}\n\nFULL OUTLINE/DRAFT:\n${longForm?.fullDraftOrOutline || ''}\n\nCTA: ${longForm?.cta}`,
                    'longform-copy'
                  )}
                  className="flex items-center gap-1 px-3 py-1.5 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-200 transition"
                >
                  {copiedKey === 'longform-copy' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'longform-copy' ? 'Copied' : 'Copy Full Article'}</span>
                </button>
              </div>

              {/* Main Sections */}
              {mainSectionsList.length > 0 && (
                <div className="space-y-3">
                  <h5 className="font-bold text-xs uppercase tracking-wider text-slate-700">
                    Main Sections & Key Points
                  </h5>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {mainSectionsList.map((sec, idx) => {
                      const keyPointsList = ensureCleanStringArray(sec.keyPoints);

                      return (
                        <div key={idx} className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                          <span className="font-bold text-xs text-indigo-900 block">
                            {idx + 1}. {sec.heading}
                          </span>
                          {keyPointsList.length > 0 && (
                            <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
                              {keyPointsList.map((pt, pidx) => (
                                <li key={pidx} className="leading-relaxed">{pt}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Full Draft or Structured Walkthrough */}
              {longForm?.fullDraftOrOutline && (
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <h5 className="font-bold text-xs uppercase tracking-wider text-slate-700">
                    Full Master Outline / Draft
                  </h5>
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 leading-relaxed whitespace-pre-line font-sans">
                    {longForm.fullDraftOrOutline}
                  </div>
                </div>
              )}

              {/* CTA */}
              <div className="bg-indigo-50 border border-indigo-200 p-3 rounded-xl text-xs font-bold text-indigo-950">
                Article CTA: {longForm?.cta || "Download the free teardown checklist or schedule a strategy audit"}
              </div>
            </div>
          )}

          {/* TAB: EMAIL CONTENT (Section D) */}
          {activeTab === 'email' && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">
                    2-Part Lead Nurture Email Sequence
                  </span>
                  <h4 className="text-sm font-bold text-slate-900">
                    Subject: {emailData?.subjectLine || output.emailNewsletter?.subjectLine}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(
                    `SUBJECT: ${emailData?.subjectLine || output.emailNewsletter?.subjectLine}\n\nEMAIL 1:\n${emailData?.firstEmail || output.emailNewsletter?.body}\n\nEMAIL 2 (FOLLOW-UP):\n${emailData?.followUpEmail || 'Follow up'}\n\nCTA: ${emailData?.cta || output.emailNewsletter?.cta}`,
                    'email-sequence'
                  )}
                  className="flex items-center gap-1 px-3 py-1.5 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-200 transition"
                >
                  {copiedKey === 'email-sequence' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'email-sequence' ? 'Copied' : 'Copy Both Emails'}</span>
                </button>
              </div>

              {/* Email 1 */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-emerald-600" />
                    Email #1: Value Delivery & Offer Introduction
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(emailData?.firstEmail || output.emailNewsletter?.body || '', 'email-1')}
                    className="p-1 text-slate-400 hover:text-slate-700"
                    title="Copy Email 1"
                  >
                    {copiedKey === 'email-1' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  </button>
                </div>
                <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl text-xs text-slate-800 leading-relaxed whitespace-pre-line">
                  {emailData?.firstEmail || output.emailNewsletter?.body}
                </div>
              </div>

              {/* Email 2 */}
              {emailData?.followUpEmail && (
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-blue-600" />
                      Email #2: 48-Hour Objection Handling Follow-Up
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(emailData.followUpEmail, 'email-2')}
                      className="p-1 text-slate-400 hover:text-slate-700"
                      title="Copy Email 2"
                    >
                      {copiedKey === 'email-2' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    </button>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl text-xs text-slate-800 leading-relaxed whitespace-pre-line">
                    {emailData.followUpEmail}
                  </div>
                </div>
              )}

              <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-xl text-xs font-bold text-emerald-950">
                Email CTA: {emailData?.cta || output.emailNewsletter?.cta}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
