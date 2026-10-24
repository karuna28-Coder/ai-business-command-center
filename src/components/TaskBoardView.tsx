import React, { useState } from 'react';
import { CommandTask, CommandView, AgentOutputs } from '../types';
import { 
  CheckSquare, 
  Plus, 
  Trash2, 
  Check, 
  Clock, 
  AlertTriangle, 
  ChevronRight, 
  ChevronLeft, 
  Sparkles,
  X,
  Filter
} from 'lucide-react';

interface TaskBoardViewProps {
  tasks: CommandTask[];
  onAddTask: (task: CommandTask) => void;
  onUpdateTask: (taskId: string, updates: Partial<CommandTask>) => void;
  onDeleteTask: (taskId: string) => void;
  onSelectView: (view: CommandView) => void;
  onShowToast: (title: string, message?: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

const COLUMNS: { id: CommandTask['status']; title: string; color: string }[] = [
  { id: 'todo', title: 'To Do', color: 'border-slate-750' },
  { id: 'in_progress', title: 'In Progress', color: 'border-indigo-500/40' },
  { id: 'waiting_approval', title: 'Waiting Approval', color: 'border-amber-500/40' },
  { id: 'done', title: 'Done', color: 'border-emerald-500/40' },
];

export const TaskBoardView: React.FC<TaskBoardViewProps> = ({
  tasks,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
  onSelectView,
  onShowToast,
}) => {
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newTask, setNewTask] = useState<Partial<CommandTask>>({
    title: '',
    description: '',
    category: 'Operations',
    priority: 'high',
    status: 'todo',
    assignedAgent: 'Operations Agent',
  });

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask.title?.trim()) return;

    const created: CommandTask = {
      id: `task-${Date.now()}`,
      title: newTask.title.trim(),
      description: newTask.description?.trim() || '',
      category: (newTask.category as any) || 'Operations',
      priority: (newTask.priority as any) || 'medium',
      status: (newTask.status as any) || 'todo',
      assignedAgent: newTask.assignedAgent || 'Founder',
    };

    onAddTask(created);
    setIsAddModalOpen(false);
    setNewTask({
      title: '',
      description: '',
      category: 'Operations',
      priority: 'high',
      status: 'todo',
      assignedAgent: 'Operations Agent',
    });
    onShowToast('Task Created', created.title, 'success');
  };

  const moveColumn = (taskId: string, currentStatus: CommandTask['status'], direction: 'next' | 'prev') => {
    const order: CommandTask['status'][] = ['todo', 'in_progress', 'waiting_approval', 'done'];
    const idx = order.indexOf(currentStatus);
    const targetIdx = direction === 'next' ? idx + 1 : idx - 1;
    if (targetIdx >= 0 && targetIdx < order.length) {
      onUpdateTask(taskId, { status: order[targetIdx] });
    }
  };

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl md:text-2xl font-bold text-white flex items-center gap-2.5">
            <CheckSquare className="w-6 h-6 text-orange-400" />
            Execution Task Board (Kanban)
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Organize daily founder sprints, approval handoffs, and agent deliverables.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-semibold shadow-md shadow-orange-600/25 transition-all flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Custom Task</span>
          </button>
        </div>
      </div>

      {/* Empty State Banner if no tasks exist */}
      {tasks.length === 0 && (
        <div className="p-8 rounded-2xl bg-slate-900 border border-dashed border-slate-800 text-center space-y-3">
          <CheckSquare className="w-10 h-10 text-slate-500 mx-auto" />
          <h3 className="text-base font-semibold text-slate-200">No Operational Tasks on Board</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
            The Task Board coordinates sprint execution across founder actions and AI deliverables. Add your first task or run the Operations Agent to formulate sprint priorities automatically.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              Add First Sprint Task
            </button>
            <button
              onClick={() => onSelectView('operations')}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              Open Operations Agent
            </button>
          </div>
        </div>
      )}

      {/* Kanban 4-Column Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
        {COLUMNS.map((col) => {
          const colTasks = tasks.filter(t => t.status === col.id);

          return (
            <div
              key={col.id}
              className={`p-4 rounded-2xl bg-slate-900 border ${col.color} space-y-3 min-h-[500px] flex flex-col`}
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  {col.title}
                </span>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 font-bold">
                  {colTasks.length}
                </span>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto">
                {colTasks.length === 0 ? (
                  <div className="p-6 text-center text-slate-500 text-xs italic">
                    No tasks in {col.title}
                  </div>
                ) : (
                  colTasks.map((task) => {
                    let priorityBadge = 'text-slate-400 bg-slate-800';
                    if (task.priority === 'critical') priorityBadge = 'text-rose-400 bg-rose-500/15 border border-rose-500/30';
                    else if (task.priority === 'high') priorityBadge = 'text-amber-400 bg-amber-500/15 border border-amber-500/30';
                    else if (task.priority === 'medium') priorityBadge = 'text-blue-400 bg-blue-500/15 border border-blue-500/30';

                    return (
                      <div
                        key={task.id}
                        className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5 hover:border-slate-700 transition-all shadow-sm"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono uppercase text-slate-400 font-semibold">
                            {task.category}
                          </span>
                          <span className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${priorityBadge}`}>
                            {task.priority}
                          </span>
                        </div>

                        <h4 className="text-xs font-bold text-white leading-snug">
                          {task.title}
                        </h4>

                        {task.description && (
                          <p className="text-[11px] text-slate-400 leading-relaxed line-clamp-2">
                            {task.description}
                          </p>
                        )}

                        <div className="pt-2 border-t border-slate-850 flex items-center justify-between text-[11px]">
                          <span className="text-slate-500 truncate max-w-[120px]">
                            {task.assignedAgent || 'Founder'}
                          </span>

                          <div className="flex items-center gap-1">
                            {col.id !== 'todo' && (
                              <button
                                onClick={() => moveColumn(task.id, task.status, 'prev')}
                                className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800"
                                title="Move back"
                              >
                                <ChevronLeft className="w-3.5 h-3.5" />
                              </button>
                            )}

                            {col.id !== 'done' && (
                              <button
                                onClick={() => moveColumn(task.id, task.status, 'next')}
                                className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800"
                                title="Move forward"
                              >
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            )}

                            <button
                              onClick={() => onDeleteTask(task.id)}
                              className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
                              title="Delete task"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Task Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-orange-400" />
                Add Action Task
              </h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-slate-300">Task Title *</label>
                <input
                  type="text"
                  required
                  value={newTask.title}
                  onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                  placeholder="e.g. Send 5 customized LinkedIn outreach messages"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-300">Category</label>
                  <select
                    value={newTask.category}
                    onChange={(e) => setNewTask({ ...newTask, category: e.target.value as any })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="Operations">Operations</option>
                    <option value="Research">Research</option>
                    <option value="Product">Product</option>
                    <option value="Leads">Leads</option>
                    <option value="Content">Content</option>
                    <option value="Ads">Ads</option>
                    <option value="Sales">Sales</option>
                    <option value="Auditor">Auditor</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-slate-300">Priority</label>
                  <select
                    value={newTask.priority}
                    onChange={(e) => setNewTask({ ...newTask, priority: e.target.value as any })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-300">Description</label>
                <textarea
                  rows={2}
                  value={newTask.description}
                  onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                  placeholder="Optional context or deliverables checklist..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold shadow-md shadow-orange-600/20"
                >
                  Add Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
