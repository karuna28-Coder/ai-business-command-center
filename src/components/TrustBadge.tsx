import React from 'react';
import { TrustBadgeType } from '../types';
import { ShieldCheck, Sparkles, User, AlertCircle, TrendingUp, Database, FlaskConical, FileSpreadsheet } from 'lucide-react';

interface TrustBadgeProps {
  type: TrustBadgeType;
  className?: string;
  size?: 'sm' | 'md';
}

export const TrustBadge: React.FC<TrustBadgeProps> = ({ type, className = '', size = 'sm' }) => {
  const isSm = size === 'sm';
  const sizeClasses = isSm ? 'text-[10px] px-2 py-0.5 gap-1' : 'text-xs px-2.5 py-1 gap-1.5';

  switch (type) {
    case 'REAL CRM DATA':
    case 'REAL DATA':
      return (
        <span
          className={`inline-flex items-center font-medium rounded-md bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 ${sizeClasses} ${className}`}
          title="Verified record sourced from actual business CRM data, never fabricated"
        >
          <Database className={isSm ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
          REAL DATA
        </span>
      );

    case 'FACT':
    case 'VERIFIED':
      return (
        <span
          className={`inline-flex items-center font-medium rounded-md bg-teal-500/10 text-teal-300 border border-teal-500/20 ${sizeClasses} ${className}`}
          title="Fact-checked against actual business parameters and approved by human operator"
        >
          <ShieldCheck className={isSm ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
          VERIFIED
        </span>
      );

    case 'AI GENERATED':
      return (
        <span
          className={`inline-flex items-center font-medium rounded-md bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 ${sizeClasses} ${className}`}
          title="Synthesized by specialized AI agent using verified approved business context"
        >
          <Sparkles className={isSm ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
          AI GENERATED
        </span>
      );

    case 'USER PROVIDED':
      return (
        <span
          className={`inline-flex items-center font-medium rounded-md bg-blue-500/10 text-blue-300 border border-blue-500/20 ${sizeClasses} ${className}`}
          title="Directly entered by business operator"
        >
          <User className={isSm ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
          USER PROVIDED
        </span>
      );

    case 'NEEDS VERIFICATION':
      return (
        <span
          className={`inline-flex items-center font-medium rounded-md bg-amber-500/10 text-amber-300 border border-amber-500/20 ${sizeClasses} ${className}`}
          title="Requires human operator review before downstream execution"
        >
          <AlertCircle className={isSm ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
          NEEDS VERIFICATION
        </span>
      );

    case 'ESTIMATE':
      return (
        <span
          className={`inline-flex items-center font-medium rounded-md bg-purple-500/10 text-purple-300 border border-purple-500/20 ${sizeClasses} ${className}`}
          title="Statistical projection or hypothesis to be validated with market testing"
        >
          <TrendingUp className={isSm ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
          ESTIMATE
        </span>
      );

    case 'DEMO DATA':
      return (
        <span
          className={`inline-flex items-center font-semibold rounded-md bg-amber-400/20 text-amber-200 border border-amber-400/40 animate-pulse ${sizeClasses} ${className}`}
          title="Sample demonstration record for college expo testing; not real customer data"
        >
          <FlaskConical className={isSm ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
          DEMO DATA
        </span>
      );

    case 'IMPORTED':
      return (
        <span
          className={`inline-flex items-center font-medium rounded-md bg-cyan-500/10 text-cyan-300 border border-cyan-500/20 ${sizeClasses} ${className}`}
          title="Imported record from external CSV or spreadsheet file"
        >
          <FileSpreadsheet className={isSm ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
          IMPORTED
        </span>
      );

    case 'USER ENTERED':
      return (
        <span
          className={`inline-flex items-center font-medium rounded-md bg-blue-500/10 text-blue-300 border border-blue-500/20 ${sizeClasses} ${className}`}
          title="Directly entered by business operator"
        >
          <User className={isSm ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
          USER ENTERED
        </span>
      );

    case 'CRM DATA':
      return (
        <span
          className={`inline-flex items-center font-medium rounded-md bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 ${sizeClasses} ${className}`}
          title="Computed from real CRM prospect database"
        >
          <Database className={isSm ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
          CRM DATA
        </span>
      );

    case 'TASK DATA':
      return (
        <span
          className={`inline-flex items-center font-medium rounded-md bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 ${sizeClasses} ${className}`}
          title="Computed from active Kanban sprint tasks"
        >
          <TrendingUp className={isSm ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
          TASK DATA
        </span>
      );

    case 'EXPERIMENT RESULT':
      return (
        <span
          className={`inline-flex items-center font-medium rounded-md bg-violet-500/10 text-violet-300 border border-violet-500/20 ${sizeClasses} ${className}`}
          title="Calculated from verified experiment test outcomes"
        >
          <FlaskConical className={isSm ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
          EXPERIMENT RESULT
        </span>
      );

    case 'CONTENT DATA':
      return (
        <span
          className={`inline-flex items-center font-medium rounded-md bg-pink-500/10 text-pink-300 border border-pink-500/20 ${sizeClasses} ${className}`}
          title="Sourced from organic Content Studio calendar records"
        >
          <FileSpreadsheet className={isSm ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
          CONTENT DATA
        </span>
      );

    case 'CAMPAIGN DATA':
      return (
        <span
          className={`inline-flex items-center font-medium rounded-md bg-amber-500/10 text-amber-300 border border-amber-500/20 ${sizeClasses} ${className}`}
          title="Sourced from Campaign Center micro-testing records"
        >
          <TrendingUp className={isSm ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
          CAMPAIGN DATA
        </span>
      );

    case 'OBSERVED':
      return (
        <span
          className={`inline-flex items-center font-medium rounded-md bg-teal-500/10 text-teal-300 border border-teal-500/20 ${sizeClasses} ${className}`}
          title="Empirical customer friction or feedback observed in market"
        >
          <ShieldCheck className={isSm ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
          OBSERVED
        </span>
      );

    default:
      return null;
  }
};
