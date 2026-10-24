import React, { useState } from 'react';
import { 
  BusinessMetricEntry, 
  CommandView, 
  BusinessActivityLogEvent 
} from '../types';
import { 
  calculateAggregateBusinessMetrics, 
  calculateDerivedMetric,
  createActivityLogEvent
} from '../services/persistence';
import { TrustBadge } from './TrustBadge';
import { 
  BarChart3, 
  TrendingUp, 
  DollarSign, 
  Users, 
  Clock, 
  Plus, 
  Upload, 
  Trash2, 
  ShieldCheck, 
  Calendar, 
  FileSpreadsheet, 
  ArrowUpRight, 
  Info,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';

interface BusinessMetricsViewProps {
  metrics: BusinessMetricEntry[];
  onAddMetric: (entry: BusinessMetricEntry) => void;
  onDeleteMetric: (id: string) => void;
  onSelectView: (view: CommandView) => void;
  onLogAuditEvent: (event: BusinessActivityLogEvent) => void;
}

export const BusinessMetricsView: React.FC<BusinessMetricsViewProps> = ({
  metrics,
  onAddMetric,
  onDeleteMetric,
  onSelectView,
  onLogAuditEvent
}) => {
  const [isAdding, setIsAdding] = useState(false);
  const [newEntry, setNewEntry] = useState({
    date: new Date().toISOString().split('T')[0],
    leads: 0,
    outreachSent: 0,
    responses: 0,
    conversations: 0,
    customers: 0,
    revenue: 0,
    cost: 0,
    hoursSpent: 0,
    notes: ''
  });

  const aggregate = calculateAggregateBusinessMetrics(metrics);

  const handleSubmitNew = (e: React.FormEvent) => {
    e.preventDefault();
    const entry: BusinessMetricEntry = {
      id: `met_user_${Date.now()}`,
      date: newEntry.date || new Date().toISOString().split('T')[0],
      leads: Number(newEntry.leads) || 0,
      outreachSent: Number(newEntry.outreachSent) || 0,
      responses: Number(newEntry.responses) || 0,
      conversations: Number(newEntry.conversations) || 0,
      customers: Number(newEntry.customers) || 0,
      revenue: Number(newEntry.revenue) || 0,
      cost: Number(newEntry.cost) || 0,
      hoursSpent: Number(newEntry.hoursSpent) || 0,
      notes: newEntry.notes || undefined,
      source: 'USER PROVIDED',
      isDemo: false
    };

    onAddMetric(entry);
    onLogAuditEvent(
      createActivityLogEvent(
        'USER',
        'data_imported',
        'METRIC',
        `Logged operational metrics for ${entry.date}: $${entry.revenue} rev, ${entry.customers} customer(s)`,
        { details: `Revenue: $${entry.revenue}, Cost: $${entry.cost}, Leads: ${entry.leads}` }
      )
    );

    setIsAdding(false);
    setNewEntry({
      date: new Date().toISOString().split('T')[0],
      leads: 0,
      outreachSent: 0,
      responses: 0,
      conversations: 0,
      customers: 0,
      revenue: 0,
      cost: 0,
      hoursSpent: 0,
      notes: ''
    });
  };

  return (
    <div className="p-6 md:p-8 space-y-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="p-2.5 rounded-2xl bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
              <BarChart3 className="w-6 h-6 text-indigo-400" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-black text-white tracking-tight flex items-center gap-2.5">
                Business Metrics & Unit Economics
                <TrustBadge type="CRM DATA" />
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                Track verified operational activity, outreach yield, revenue, and customer acquisition costs with zero fabrication.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => onSelectView('data-import')}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors flex items-center gap-2 cursor-pointer shadow-sm"
          >
            <Upload className="w-3.5 h-3.5 text-indigo-400" />
            <span>Import Metrics CSV</span>
          </button>

          <button
            onClick={() => setIsAdding(!isAdding)}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-md shadow-indigo-600/20 flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isAdding ? 'Cancel Entry' : 'Log Daily Metrics'}</span>
          </button>
        </div>
      </div>

      {/* Manual Entry Form */}
      {isAdding && (
        <form
          onSubmit={handleSubmitNew}
          className="p-6 rounded-3xl bg-slate-900 border border-indigo-500/30 space-y-5 shadow-2xl animate-in fade-in duration-300"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-indigo-400" />
              Log New Operational Day (User-Entered Fact)
            </h3>
            <span className="text-[11px] text-slate-400 font-mono">source: USER PROVIDED</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 text-xs">
            <div>
              <label className="block text-slate-400 font-medium mb-1">Date</label>
              <input
                type="date"
                required
                value={newEntry.date}
                onChange={(e) => setNewEntry({ ...newEntry, date: e.target.value })}
                className="w-full p-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-slate-400 font-medium mb-1">New Leads Added</label>
              <input
                type="number"
                min="0"
                value={newEntry.leads}
                onChange={(e) => setNewEntry({ ...newEntry, leads: parseInt(e.target.value) || 0 })}
                className="w-full p-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-slate-400 font-medium mb-1">Outreach Sent</label>
              <input
                type="number"
                min="0"
                value={newEntry.outreachSent}
                onChange={(e) => setNewEntry({ ...newEntry, outreachSent: parseInt(e.target.value) || 0 })}
                className="w-full p-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-slate-400 font-medium mb-1">Responses Received</label>
              <input
                type="number"
                min="0"
                value={newEntry.responses}
                onChange={(e) => setNewEntry({ ...newEntry, responses: parseInt(e.target.value) || 0 })}
                className="w-full p-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-slate-400 font-medium mb-1">Discovery Calls Held</label>
              <input
                type="number"
                min="0"
                value={newEntry.conversations}
                onChange={(e) => setNewEntry({ ...newEntry, conversations: parseInt(e.target.value) || 0 })}
                className="w-full p-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-slate-400 font-medium mb-1">New Paying Customers</label>
              <input
                type="number"
                min="0"
                value={newEntry.customers}
                onChange={(e) => setNewEntry({ ...newEntry, customers: parseInt(e.target.value) || 0 })}
                className="w-full p-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-slate-400 font-medium mb-1">Revenue ($)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={newEntry.revenue}
                onChange={(e) => setNewEntry({ ...newEntry, revenue: parseFloat(e.target.value) || 0 })}
                className="w-full p-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-slate-400 font-medium mb-1">Operating Spend ($)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={newEntry.cost}
                onChange={(e) => setNewEntry({ ...newEntry, cost: parseFloat(e.target.value) || 0 })}
                className="w-full p-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-slate-400 font-medium mb-1">Hours Invested</label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={newEntry.hoursSpent}
                onChange={(e) => setNewEntry({ ...newEntry, hoursSpent: parseFloat(e.target.value) || 0 })}
                className="w-full p-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-slate-400 font-medium mb-1">Activity Notes</label>
              <input
                type="text"
                placeholder="Key sprint focus..."
                value={newEntry.notes}
                onChange={(e) => setNewEntry({ ...newEntry, notes: e.target.value })}
                className="w-full p-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md shadow-indigo-600/20 cursor-pointer"
            >
              Save Operational Metric
            </button>
          </div>
        </form>
      )}

      {/* Aggregate Scorecards (Calculated Deterministically - All 13 Core Commercial Metrics) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3">
        <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-750 shadow-lg">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">1. Outreach Sent</span>
          <div className="mt-1.5 text-lg font-bold text-white">
            {aggregate.hasData ? aggregate.totalOutreachSent.toLocaleString() : 'Insufficient data'}
          </div>
          <span className="text-[10px] text-slate-500 mt-0.5 block">Total contacted</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-750 shadow-lg">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">2. Responses</span>
          <div className="mt-1.5 text-lg font-bold text-indigo-400">
            {aggregate.hasData ? aggregate.totalResponses.toLocaleString() : 'Insufficient data'}
          </div>
          <span className="text-[10px] text-slate-500 mt-0.5 block">Replies received</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-750 shadow-lg">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">3. Conversations</span>
          <div className="mt-1.5 text-lg font-bold text-blue-400">
            {aggregate.hasData ? aggregate.totalConversations.toLocaleString() : 'Insufficient data'}
          </div>
          <span className="text-[10px] text-slate-500 mt-0.5 block">Calls / discovery held</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-750 shadow-lg">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">4. Conversions</span>
          <div className="mt-1.5 text-lg font-bold text-emerald-400">
            {aggregate.hasData ? aggregate.totalCustomers.toLocaleString() : 'Insufficient data'}
          </div>
          <span className="text-[10px] text-slate-500 mt-0.5 block">Paying customers</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-750 shadow-lg">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">5. Revenue</span>
          <div className="mt-1.5 text-lg font-bold text-white">
            {aggregate.hasData ? `$${aggregate.totalRevenue.toLocaleString()}` : 'Insufficient data'}
          </div>
          <span className="text-[10px] text-slate-500 mt-0.5 block">Gross sales booked</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-750 shadow-lg">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">6. Expenses</span>
          <div className="mt-1.5 text-lg font-bold text-slate-300">
            {aggregate.hasData ? `$${aggregate.totalCost.toLocaleString()}` : 'Insufficient data'}
          </div>
          <span className="text-[10px] text-slate-500 mt-0.5 block">Ad spend & software</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-750 shadow-lg">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">7. Hours Invested</span>
          <div className="mt-1.5 text-lg font-bold text-purple-400">
            {aggregate.hasData ? `${aggregate.totalHoursSpent} hrs` : 'Insufficient data'}
          </div>
          <span className="text-[10px] text-slate-500 mt-0.5 block">Sprint work logged</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-750 shadow-lg">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">8. Response Rate</span>
          <div className="mt-1.5 text-lg font-bold text-indigo-400">
            {aggregate.responseRate}
          </div>
          <span className="text-[10px] text-slate-500 mt-0.5 block">Responses / Outreach</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-750 shadow-lg">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">9. Conversion Rate</span>
          <div className="mt-1.5 text-lg font-bold text-teal-400">
            {aggregate.conversionRate}
          </div>
          <span className="text-[10px] text-slate-500 mt-0.5 block">Customers / Leads</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-750 shadow-lg">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">10. CAC</span>
          <div className="mt-1.5 text-lg font-bold text-amber-400">
            {aggregate.cac}
          </div>
          <span className="text-[10px] text-slate-500 mt-0.5 block">Acquisition cost</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-750 shadow-lg">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">11. CPL</span>
          <div className="mt-1.5 text-lg font-bold text-amber-300">
            {aggregate.cpl}
          </div>
          <span className="text-[10px] text-slate-500 mt-0.5 block">Cost per lead</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-750 shadow-lg">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">12. Margin</span>
          <div className={`mt-1.5 text-lg font-bold ${
            !aggregate.hasData ? 'text-slate-400' : aggregate.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
          }`}>
            {aggregate.margin}
          </div>
          <span className="text-[10px] text-slate-500 mt-0.5 block">Net margin ({aggregate.hasData ? `$${aggregate.netProfit.toLocaleString()}` : 'N/A'})</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-750 shadow-lg col-span-2 sm:col-span-1">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">13. Hourly Yield</span>
          <div className="mt-1.5 text-lg font-bold text-emerald-300">
            {aggregate.hourlyYield}
          </div>
          <span className="text-[10px] text-slate-500 mt-0.5 block">Revenue / hr invested</span>
        </div>
      </div>

      {/* Detailed Records Table */}
      <div className="rounded-3xl bg-slate-900 border border-slate-750 overflow-hidden shadow-2xl">
        <div className="p-5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Calendar className="w-4 h-4 text-indigo-400" />
            <h3 className="text-sm font-bold text-slate-200">
              Logged Operational Records ({metrics.length})
            </h3>
          </div>
          <span className="text-xs text-slate-500 font-mono">
            {metrics.filter(m => m.source === 'IMPORTED').length} Imported • {metrics.filter(m => m.source === 'USER PROVIDED').length} Manual
          </span>
        </div>

        {metrics.length === 0 ? (
          <div className="p-16 text-center text-xs text-slate-500 space-y-3">
            <BarChart3 className="w-10 h-10 text-slate-700 mx-auto" />
            <p className="max-w-md mx-auto">
              No operational metrics logged yet. Click "Log Daily Metrics" to record your actual sprint activity or "Import Metrics CSV" to upload a spreadsheet.
            </p>
            <div className="pt-2">
              <button
                onClick={() => onSelectView('data-import')}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-indigo-300 text-xs font-semibold"
              >
                Import Metrics CSV &rarr;
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300 divide-y divide-slate-800">
              <thead className="bg-slate-950 text-slate-400 text-[11px] uppercase tracking-wider font-semibold">
                <tr>
                  <th className="p-3">Date</th>
                  <th className="p-3">Provenance</th>
                  <th className="p-3">Leads</th>
                  <th className="p-3">Outreach</th>
                  <th className="p-3">Responses</th>
                  <th className="p-3">Calls</th>
                  <th className="p-3">Clients</th>
                  <th className="p-3">Revenue</th>
                  <th className="p-3">Spend</th>
                  <th className="p-3">Derived Conversion</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-850">
                {metrics.map((row) => {
                  const convRate = calculateDerivedMetric(row.customers, row.leads, 'percent');
                  const respRate = calculateDerivedMetric(row.responses, row.outreachSent, 'percent');
                  return (
                    <tr key={row.id} className="hover:bg-slate-850/60 transition-colors">
                      <td className="p-3 font-mono font-medium text-slate-200">{row.date}</td>
                      <td className="p-3">
                        <TrustBadge type={row.source === 'IMPORTED' ? 'IMPORTED' : row.source === 'DEMO DATA' ? 'DEMO DATA' : 'USER PROVIDED'} />
                      </td>
                      <td className="p-3 font-mono">{row.leads}</td>
                      <td className="p-3 font-mono">{row.outreachSent}</td>
                      <td className="p-3 font-mono text-indigo-300">
                        {row.responses} <span className="text-[10px] text-slate-500">({respRate})</span>
                      </td>
                      <td className="p-3 font-mono">{row.conversations}</td>
                      <td className="p-3 font-mono font-bold text-emerald-400">{row.customers}</td>
                      <td className="p-3 font-mono font-bold text-white">${row.revenue.toLocaleString()}</td>
                      <td className="p-3 font-mono text-slate-400">${row.cost.toLocaleString()}</td>
                      <td className="p-3 font-mono text-teal-300 font-semibold">{convRate}</td>
                      <td className="p-3">
                        <button
                          onClick={() => onDeleteMetric(row.id)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800 transition-colors cursor-pointer"
                          title="Delete metric row"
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
        )}
      </div>
    </div>
  );
};
