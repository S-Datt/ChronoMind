import React, { useState } from 'react';
import { Task, ProcrastinationAlert } from '../types';
import { 
  Plus, CheckCircle2, Clock, Calendar, AlertTriangle, 
  TrendingUp, Trash2, ShieldAlert, Zap, ArrowRight, BookOpen 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface TaskBoardProps {
  tasks: Task[];
  alerts: ProcrastinationAlert[];
  onAddTask: (taskData: {
    title: string;
    description: string;
    priority: 'critical' | 'high' | 'medium' | 'low';
    dueDate: string;
    durationMinutes: number;
    category: string;
  }) => void;
  onUpdateTask: (id: string, updates: Partial<Task>) => void;
  onDeleteTask: (id: string) => void;
  onResolveAlert: (alertId: string, taskId: string) => void;
  isDark?: boolean;
}

export default function TaskBoard({ 
  tasks, 
  alerts, 
  onAddTask, 
  onUpdateTask, 
  onDeleteTask,
  onResolveAlert,
  isDark = false
}: TaskBoardProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<'critical' | 'high' | 'medium' | 'low'>('medium');
  const [dueDate, setDueDate] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [category, setCategory] = useState('Work');
  
  // Reschedule inline state
  const [activeRescheduleId, setActiveRescheduleId] = useState<string | null>(null);
  const [newDateVal, setNewDateVal] = useState('');

  const activeTasks = tasks.filter(t => t.status !== 'completed');
  const completedTasks = tasks.filter(t => t.status === 'completed');

  // Sort tasks: critical -> high -> medium -> low
  const priorityWeight = {
    critical: 4,
    high: 3,
    medium: 2,
    low: 1
  };
  
  const sortedTasks = [...activeTasks].sort((a, b) => {
    return priorityWeight[b.priority] - priorityWeight[a.priority];
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddTask({
      title,
      description,
      priority,
      dueDate,
      durationMinutes,
      category: category || 'General'
    });
    setTitle('');
    setDescription('');
    setPriority('medium');
    setDueDate('');
    setDurationMinutes(30);
    setCategory('Work');
    setShowAddForm(false);
  };

  const handleRescheduleSubmit = (taskId: string) => {
    if (!newDateVal) return;
    onUpdateTask(taskId, { dueDate: newDateVal });
    setActiveRescheduleId(null);
    setNewDateVal('');
  };

  return (
    <div className="space-y-6" id="chrono-task-board">
      {/* 1. Procrastination Alerts / Active Interventions */}
      {alerts.filter(a => !a.resolved).length > 0 && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`border rounded-xl p-5 shadow-sm transition ${isDark ? 'bg-rose-950/20 border-rose-900/40 text-rose-100 shadow-md' : 'bg-white border-rose-100 shadow-sm'}`}
          id="procrastination-interventions-section"
        >
          <div className="flex items-start gap-3">
            <div className={`p-2 rounded shrink-0 ${isDark ? 'bg-rose-950/60 text-rose-400' : 'bg-rose-50 text-rose-600'}`}>
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div className="space-y-1.5 flex-1">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-rose-500 uppercase tracking-widest flex items-center gap-2">
                  Behavioral Alert
                </h3>
                <span className={`px-2 py-0.5 text-[10px] font-bold rounded border ${isDark ? 'bg-rose-950/40 text-rose-400 border-rose-900/60' : 'bg-rose-50 text-rose-600 border-rose-200'}`}>DETECTION ACTIVE</span>
              </div>
              <p className={`text-sm font-medium mb-1 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                Pattern Detected: Task Avoidance & Momentum Friction
              </p>
              <p className={`text-xs italic mb-4 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                We flagged high-stakes items hitting resistance. Break complexity paralysis with a 2-minute starter step:
              </p>
              
              <div className="mt-4 space-y-3">
                {alerts.filter(a => !a.resolved).map(alert => (
                  <motion.div 
                    key={alert.id}
                    layoutId={alert.id}
                    className={`border rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'}`}
                  >
                    <div className="space-y-1 min-w-0">
                      <span className={`text-[9px] font-mono uppercase tracking-wider font-bold px-2 py-0.5 rounded border ${isDark ? 'bg-rose-950/40 text-rose-400 border-rose-900/60' : 'bg-rose-50 text-rose-600 border-rose-150'}`}>
                        {alert.triggerType.replace('_', ' ')}
                      </span>
                      <h4 className={`text-sm font-semibold truncate ${isDark ? 'text-slate-100' : 'text-slate-800'}`}>
                        {alert.taskTitle}
                      </h4>
                      <p className={`text-xs flex items-center gap-1 ${isDark ? 'text-slate-350' : 'text-slate-650'}`}>
                        <Zap className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <span className={`font-semibold uppercase text-[10px] ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>ChronoStep:</span>
                        <span className="italic">{alert.microStep}</span>
                      </p>
                    </div>
                    <button
                      onClick={() => onResolveAlert(alert.id, alert.taskId)}
                      className="px-4 py-2 bg-blue-600 text-white hover:bg-blue-700 transition text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 shrink-0 shadow-sm"
                    >
                      <span>Complete Step</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </motion.div>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {/* 2. Header and Form Toggle */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className={`text-lg font-bold tracking-tight uppercase font-sans ${isDark ? 'text-slate-100' : 'text-slate-800'}`}>
            Optimized Daily Plan
          </h2>
          <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            {activeTasks.length} pending focus slots, structured by ChronoMind.
          </p>
        </div>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white transition text-xs font-semibold rounded-lg flex items-center gap-1.5 shadow-sm"
          id="toggle-add-task-btn"
        >
          <Plus className="w-4 h-4" />
          <span>Add Task</span>
        </button>
      </div>

      {/* 3. Add Task Form */}
      <AnimatePresence>
        {showAddForm && (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={handleSubmit}
            className={`border rounded-xl p-5 space-y-4 overflow-hidden shadow-sm ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}
            id="add-task-form"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className={`text-[10px] font-bold uppercase tracking-wider block ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Task Title*</label>
                <input
                  type="text"
                  placeholder="e.g. Market Analysis Draft"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  className={`w-full text-sm rounded-lg px-3 py-2 border focus:ring-1 focus:ring-blue-600 focus:outline-none ${isDark ? 'bg-slate-950 border-slate-800 text-slate-100 focus:bg-slate-900 focus:ring-blue-500' : 'bg-slate-50 border-slate-200 text-slate-800 focus:bg-white'}`}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className={`text-[10px] font-bold uppercase tracking-wider block ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Category</label>
                  <input
                    type="text"
                    placeholder="e.g. Work, Finance"
                    value={category}
                    onChange={e => setCategory(e.target.value)}
                    className={`w-full text-sm rounded-lg px-3 py-2 border focus:ring-1 focus:ring-blue-600 focus:outline-none ${isDark ? 'bg-slate-950 border-slate-800 text-slate-100 focus:bg-slate-900 focus:ring-blue-500' : 'bg-slate-50 border-slate-200 text-slate-800 focus:bg-white'}`}
                  />
                </div>
                <div className="space-y-1">
                  <label className={`text-[10px] font-bold uppercase tracking-wider block ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Urgency / Priority</label>
                  <select
                    value={priority}
                    onChange={e => setPriority(e.target.value as any)}
                    className={`w-full text-sm rounded-lg px-3 py-2 border focus:ring-1 focus:ring-blue-600 focus:outline-none ${isDark ? 'bg-slate-950 border-slate-800 text-slate-100 focus:bg-slate-900 focus:ring-blue-500' : 'bg-slate-50 border-slate-200 text-slate-800 focus:bg-white'}`}
                  >
                    <option value="critical">🚨 P1 - Critical</option>
                    <option value="high">🔥 P2 - High</option>
                    <option value="medium">⚡ P3 - Medium</option>
                    <option value="low">🌱 P4 - Low</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className={`text-[10px] font-bold uppercase tracking-wider block ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Description (Optional)</label>
                <input
                  type="text"
                  placeholder="Provide context or core breakdown detail"
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  className={`w-full text-sm rounded-lg px-3 py-2 border focus:ring-1 focus:ring-blue-600 focus:outline-none ${isDark ? 'bg-slate-950 border-slate-800 text-slate-100 focus:bg-slate-900 focus:ring-blue-500' : 'bg-slate-50 border-slate-200 text-slate-800 focus:bg-white'}`}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className={`text-[10px] font-bold uppercase tracking-wider block ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Due Date</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={e => setDueDate(e.target.value)}
                    className={`w-full text-sm rounded-lg px-3 py-1.5 focus:ring-1 focus:ring-blue-600 focus:outline-none border ${isDark ? 'bg-slate-950 border-slate-800 text-slate-200 focus:bg-slate-900' : 'bg-slate-50 border-slate-200 text-slate-700 focus:bg-white'}`}
                  />
                </div>
                <div className="space-y-1">
                  <label className={`text-[10px] font-bold uppercase tracking-wider block ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Estimate (Minutes)</label>
                  <input
                    type="number"
                    min="5"
                    step="5"
                    value={durationMinutes}
                    onChange={e => setDurationMinutes(Number(e.target.value))}
                    className={`w-full text-sm rounded-lg px-3 py-2 border focus:ring-1 focus:ring-blue-600 focus:outline-none ${isDark ? 'bg-slate-950 border-slate-800 text-slate-100 focus:bg-slate-900 focus:ring-blue-500' : 'bg-slate-50 border-slate-200 text-slate-800 focus:bg-white'}`}
                  />
                </div>
              </div>
            </div>

            <div className={`flex justify-end gap-2 pt-3 border-t ${isDark ? 'border-slate-800' : 'border-slate-150'}`}>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className={`px-4 py-2 border transition text-xs font-semibold rounded-lg ${isDark ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300' : 'bg-white border-slate-300 hover:bg-slate-50 text-slate-700'}`}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white transition text-xs font-semibold rounded-lg shadow-sm"
              >
                Create Priority Item
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* 4. Active Tasks List */}
      <div className="space-y-3" id="active-tasks-list">
        {sortedTasks.length === 0 ? (
          <div className={`border rounded-xl p-10 text-center space-y-3 shadow-sm ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
            <BookOpen className="w-8 h-8 text-blue-500 mx-auto" />
            <h3 className={`font-bold text-sm uppercase tracking-wide ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>Clear Horizon</h3>
            <p className={`text-xs max-w-sm mx-auto leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              No active pending items found. Type a target in the ChronoMind chat or create a focus task above to formulate your priority roadmap.
            </p>
          </div>
        ) : (
          sortedTasks.map(task => {
            const isCritical = task.priority === 'critical';
            const isHigh = task.priority === 'high';
            const isMedium = task.priority === 'medium';
            const isLow = task.priority === 'low';

            let priorityBadge = '';
            if (isCritical) {
              priorityBadge = isDark ? 'bg-rose-950/40 text-rose-400 border-rose-900/60 font-bold font-mono' : 'bg-rose-50 text-rose-700 border-rose-200 font-bold font-mono';
            } else if (isHigh) {
              priorityBadge = isDark ? 'bg-amber-950/40 text-amber-400 border-amber-900/60 font-bold font-mono' : 'bg-amber-50 text-amber-700 border-amber-200 font-bold font-mono';
            } else if (isMedium) {
              priorityBadge = isDark ? 'bg-blue-950/40 text-blue-400 border-blue-900/60 font-bold font-mono' : 'bg-blue-50 text-blue-700 border-blue-200 font-bold font-mono';
            } else {
              priorityBadge = isDark ? 'bg-slate-800 text-slate-400 border-slate-700 font-mono' : 'bg-slate-100 text-slate-600 border-slate-200 font-mono';
            }

            return (
              <motion.div
                key={task.id}
                layout
                className={`border rounded-xl p-4.5 hover:shadow-sm transition duration-200 flex items-start gap-4 ${
                  isCritical 
                    ? isDark ? 'border-rose-900/80 bg-rose-950/10' : 'border-rose-200 bg-rose-50/5' 
                    : isDark ? 'border-slate-800 bg-slate-900 hover:border-slate-700 hover:bg-slate-900/90' : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                {/* Complete Button */}
                <button
                  onClick={() => onUpdateTask(task.id, { status: 'completed' })}
                  className={`mt-1 hover:scale-110 transition shrink-0 ${isDark ? 'text-slate-650 hover:text-emerald-400' : 'text-slate-300 hover:text-emerald-600'}`}
                  title="Mark Completed"
                >
                  <CheckCircle2 className="w-5.5 h-5.5" />
                </button>

                {/* Task Details */}
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-[10px] uppercase tracking-wider border px-2 py-0.5 rounded ${priorityBadge}`}>
                      {task.priority === 'critical' ? 'P1 • Critical' : task.priority === 'high' ? 'P2 • High' : task.priority === 'medium' ? 'P3 • Medium' : 'P4 • Low'}
                    </span>
                    {task.category && (
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded uppercase border ${isDark ? 'bg-slate-800 border-slate-700 text-slate-405' : 'bg-slate-100 border-slate-200 text-slate-505'}`}>
                        {task.category}
                      </span>
                    )}
                    {task.procrastinationCount > 0 && (
                      <span className={`text-[10px] font-mono border px-2 py-0.5 rounded font-semibold flex items-center gap-0.5 ${isDark ? 'bg-rose-950/40 border-rose-900/60 text-rose-400' : 'bg-rose-50 border-rose-100 text-rose-600'}`}>
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        DEFERRED {task.procrastinationCount}x
                      </span>
                    )}
                  </div>

                  <h3 className={`text-sm sm:text-base font-bold leading-snug ${isDark ? 'text-slate-100' : 'text-slate-850'}`}>
                    {task.title}
                  </h3>

                  {task.description && (
                    <p className={`text-xs sm:text-sm font-sans leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                      {task.description}
                    </p>
                  )}

                  <div className={`flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs font-mono ${isDark ? 'text-slate-450' : 'text-slate-400'}`}>
                    <span className="flex items-center gap-1">
                      <Clock className={`w-3.5 h-3.5 ${isDark ? 'text-slate-600' : 'text-slate-300'}`} />
                      {task.durationMinutes} mins
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar className={`w-3.5 h-3.5 ${isDark ? 'text-slate-600' : 'text-slate-300'}`} />
                      {task.dueDate ? task.dueDate : 'No due date'}
                    </span>

                    {/* Reschedule inline toggle */}
                    {activeRescheduleId === task.id ? (
                      <div className={`flex items-center gap-1.5 p-1 rounded border mt-1 sm:mt-0 ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                        <input
                          type="date"
                          value={newDateVal}
                          onChange={e => setNewDateVal(e.target.value)}
                          className={`text-[10px] font-mono rounded px-1.5 py-0.5 outline-none border ${isDark ? 'bg-slate-900 border-slate-800 text-slate-200' : 'bg-white border-slate-200 text-slate-750'}`}
                        />
                        <button
                          onClick={() => handleRescheduleSubmit(task.id)}
                          className="bg-blue-600 hover:bg-blue-700 text-white text-[9px] font-bold px-2 py-0.5 rounded uppercase tracking-wider"
                        >
                          Confirm
                        </button>
                        <button
                          onClick={() => setActiveRescheduleId(null)}
                          className={`text-[9px] px-1 font-bold uppercase ${isDark ? 'text-slate-500 hover:text-slate-300' : 'text-slate-400 hover:text-slate-600'}`}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => {
                          setActiveRescheduleId(task.id);
                          setNewDateVal(task.dueDate || '');
                        }}
                        className={`hover:underline font-bold text-[11px] cursor-pointer ${isDark ? 'text-blue-400 hover:text-blue-350' : 'text-blue-600 hover:text-blue-800'}`}
                      >
                        Reschedule
                      </button>
                    )}
                  </div>
                </div>

                {/* Delete button */}
                <button
                  onClick={() => onDeleteTask(task.id)}
                  className={`p-1.5 transition shrink-0 self-center ${isDark ? 'text-slate-600 hover:text-rose-400' : 'text-slate-300 hover:text-rose-600'}`}
                  title="Delete Task"
                >
                  <Trash2 className="w-4.5 h-4.5" />
                </button>
              </motion.div>
            );
          })
        )}
      </div>

      {/* 5. Completed Tasks Section */}
      {completedTasks.length > 0 && (
        <div className={`pt-5 border-t ${isDark ? 'border-slate-850' : 'border-slate-200'}`} id="completed-tasks-section">
          <div className="flex items-center justify-between mb-3">
            <h3 className={`text-[10px] font-bold uppercase tracking-widest font-mono ${isDark ? 'text-slate-450' : 'text-slate-400'}`}>
              Recently Completed ({completedTasks.length})
            </h3>
            <button
              onClick={() => {
                if (window.confirm("Are you sure you want to remove all completed tasks from the database?")) {
                  completedTasks.forEach(task => onDeleteTask(task.id));
                }
              }}
              className={`text-[9px] font-mono font-bold uppercase tracking-wider px-2 py-1 rounded transition border cursor-pointer ${
                isDark 
                  ? 'bg-rose-950/25 border-rose-900/40 text-rose-400 hover:bg-rose-950/45' 
                  : 'bg-rose-50 border-rose-100 text-rose-600 hover:bg-rose-100/50'
              }`}
              title="Clear All Completed"
              id="clear-all-completed-btn"
            >
              Clear All Completed
            </button>
          </div>
          <div className="space-y-2 opacity-75">
            {completedTasks.slice(0, 5).map(task => (
              <div 
                key={task.id}
                className={`border rounded-lg p-3 flex items-center justify-between gap-3 text-xs shadow-2xs transition hover:opacity-100 ${isDark ? 'bg-slate-900/60 border-slate-850' : 'bg-white border-slate-150'}`}
                id={`completed-task-${task.id}`}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span className={`line-through font-medium truncate ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    {task.title}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`text-[10px] font-mono uppercase ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
                    {task.completedAt ? new Date(task.completedAt).toLocaleDateString() : 'Today'}
                  </span>
                  <button
                    onClick={() => onDeleteTask(task.id)}
                    className={`p-1.5 transition rounded-md hover:bg-rose-500/10 cursor-pointer ${isDark ? 'text-slate-450 hover:text-rose-400' : 'text-slate-400 hover:text-rose-600'}`}
                    title="Delete Completed Task"
                    id={`delete-completed-task-${task.id}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
