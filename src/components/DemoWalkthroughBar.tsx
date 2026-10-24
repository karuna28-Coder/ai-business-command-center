import React, { useState } from 'react';
import { CommandView, DemoWalkthroughStep } from '../types';
import { DEMO_WALKTHROUGH_STEPS } from '../utils/agentStatusEngine';
import { 
  ChevronLeft, 
  ChevronRight, 
  RotateCcw, 
  HelpCircle, 
  ShieldCheck, 
  X, 
  Compass, 
  Lightbulb,
  ExternalLink
} from 'lucide-react';

interface DemoWalkthroughBarProps {
  currentView: CommandView;
  onSelectView: (view: CommandView) => void;
  onResetDemo: () => void;
  onExitDemo: () => void;
}

export const DemoWalkthroughBar: React.FC<DemoWalkthroughBarProps> = ({
  currentView,
  onSelectView,
  onResetDemo,
  onExitDemo,
}) => {
  const [showNotes, setShowNotes] = useState(false);
  const [showJumpMenu, setShowJumpMenu] = useState(false);

  // Find the step corresponding to currentView if any, else default to step 1
  const activeStepIndex = DEMO_WALKTHROUGH_STEPS.findIndex(s => s.view === currentView);
  const currentIndex = activeStepIndex >= 0 ? activeStepIndex : 0;
  const currentStep = DEMO_WALKTHROUGH_STEPS[currentIndex];

  const handlePrev = () => {
    const nextIdx = Math.max(0, currentIndex - 1);
    onSelectView(DEMO_WALKTHROUGH_STEPS[nextIdx].view);
  };

  const handleNext = () => {
    const nextIdx = Math.min(DEMO_WALKTHROUGH_STEPS.length - 1, currentIndex + 1);
    onSelectView(DEMO_WALKTHROUGH_STEPS[nextIdx].view);
  };

  const handleSelectStep = (step: DemoWalkthroughStep) => {
    onSelectView(step.view);
    setShowJumpMenu(false);
  };

  return (
    <header role="banner" aria-label="Demo Walkthrough Bar" className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-40 shadow-md">
      <div className="max-w-7xl mx-auto px-4 py-2 flex flex-col md:flex-row items-center justify-between gap-3 text-xs">
        {/* Left Side: Demo Badge & Current Step */}
        <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-start">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-400 text-slate-950 uppercase tracking-wide">
              <span className="w-2 h-2 rounded-full bg-slate-950 animate-pulse" />
              EXPO DEMO MODE
            </span>
            <span className="hidden sm:inline-block text-slate-400">|</span>
            <span className="hidden sm:inline-block text-slate-300 font-medium">
              AI Resume & ATS Readiness Audit
            </span>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowJumpMenu(!showJumpMenu)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer font-medium"
            >
              <Compass className="w-3.5 h-3.5 text-blue-400" />
              <span>Step {currentStep.stepNumber} of 13: <strong>{currentStep.title}</strong></span>
            </button>

            {/* Jump Menu Dropdown */}
            {showJumpMenu && (
              <div className="absolute left-0 mt-1 w-72 bg-slate-900 border border-slate-700 rounded-lg shadow-xl py-1.5 z-50 max-h-96 overflow-y-auto">
                <div className="px-3 py-1 text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-800">
                  13-Step Guided Walkthrough
                </div>
                {DEMO_WALKTHROUGH_STEPS.map((step) => (
                  <button
                    key={step.stepNumber}
                    type="button"
                    onClick={() => handleSelectStep(step)}
                    className={`w-full text-left px-3 py-1.5 flex items-center justify-between gap-2 hover:bg-slate-800 transition-colors ${
                      step.view === currentView ? 'bg-blue-900/50 text-blue-300 font-semibold' : 'text-slate-300'
                    }`}
                  >
                    <span>{step.stepNumber}. {step.title}</span>
                    <span className="text-[10px] text-slate-500 uppercase">{step.view}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Center: Key Takeaway / Headline */}
        <div className="hidden lg:flex items-center gap-2 text-slate-300 max-w-xl truncate">
          <Lightbulb className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="truncate">
            <strong className="text-white">{currentStep.headline}:</strong> {currentStep.keyTakeaway}
          </span>
        </div>

        {/* Right Side: Step Navigation, Speaking Notes, Reset & Exit */}
        <div className="flex items-center gap-2 w-full md:w-auto justify-end">
          <button
            type="button"
            onClick={() => setShowNotes(!showNotes)}
            className={`px-2 py-1 rounded flex items-center gap-1 border transition-colors cursor-pointer ${
              showNotes 
                ? 'bg-amber-400 text-slate-950 border-amber-300 font-bold' 
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
            }`}
            title="Toggle Presenter Speaking Notes"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Presenter Notes</span>
          </button>

          <div className="flex items-center border border-slate-700 rounded overflow-hidden">
            <button
              type="button"
              onClick={handlePrev}
              disabled={currentIndex === 0}
              className="px-2 py-1 bg-slate-800 hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed text-slate-200 border-r border-slate-700 cursor-pointer"
              title="Previous Step"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              disabled={currentIndex === DEMO_WALKTHROUGH_STEPS.length - 1}
              className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-30 disabled:cursor-not-allowed text-white font-medium flex items-center gap-1 cursor-pointer"
              title="Next Step"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onResetDemo}
            className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 flex items-center gap-1 cursor-pointer"
            title="Reset demo data to initial state"
          >
            <RotateCcw className="w-3 h-3 text-slate-400" />
            <span className="hidden sm:inline">Reset Demo</span>
          </button>

          <button
            type="button"
            onClick={onExitDemo}
            className="px-2 py-1 rounded bg-slate-800 hover:bg-rose-900 text-slate-300 hover:text-rose-200 border border-slate-700 flex items-center gap-1 cursor-pointer"
            title="Return to real workspace"
          >
            <X className="w-3 h-3" />
            <span className="hidden sm:inline">Exit Demo</span>
          </button>
        </div>
      </div>

      {/* Expandable Presenter Notes Drawer */}
      {showNotes && (
        <div className="bg-slate-950 border-t border-slate-800 px-4 py-3 text-slate-300 animate-fadeIn">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="text-[11px] font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Presenter Script for Step {currentStep.stepNumber}: {currentStep.title}
              </div>
              <p className="text-xs text-white font-medium">{currentStep.description}</p>
              <p className="text-xs text-slate-400 italic">
                <strong>Talking Point:</strong> {currentStep.presenterNotes}
              </p>
            </div>

            <div className="shrink-0 flex items-center gap-2 bg-slate-900 p-2 rounded-lg border border-slate-800 text-[11px] text-slate-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>Safety Guarantee: No real emails, messages, or ad spend executed in Demo Mode.</span>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
