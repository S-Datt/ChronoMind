import React, { useState, useEffect } from 'react';
import { Task, Reminder, ChatMessage, ProcrastinationAlert, UserPatterns, DatabaseState } from './types';
import TaskBoard from './components/TaskBoard';
import AgentChat from './components/AgentChat';
import PatternsDashboard from './components/PatternsDashboard';
import { 
  Sparkles, CheckSquare, BarChart2, Brain, AlertTriangle, 
  Zap, Calendar, Clock, RefreshCw, Layers, Sun, Moon 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Exception-safe localStorage helper to survive iframe cookie blocking / sandboxes
const safeLocalStorage = {
  getItem(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      console.warn("localStorage.getItem blocked, using window backup:", e);
      return (window as any)[`__chrono_${key}`] || null;
    }
  },
  setItem(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      console.warn("localStorage.setItem blocked, using window backup:", e);
      (window as any)[`__chrono_${key}`] = value;
    }
  }
};

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = safeLocalStorage.getItem('chrono-theme');
    return (saved as 'light' | 'dark') || 'light';
  });
  const [userId] = useState<string>(() => {
    let id = safeLocalStorage.getItem('chrono-user-id');
    if (!id) {
      id = 'usr_' + Math.random().toString(36).substring(2, 11);
      safeLocalStorage.setItem('chrono-user-id', id);
    }
    return id;
  });
  
  const [activeTab, setActiveTab] = useState<'desk' | 'chat' | 'patterns'>('desk');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [alerts, setAlerts] = useState<ProcrastinationAlert[]>([]);
  const [patterns, setPatterns] = useState<UserPatterns>({
    totalTasksCreated: 0,
    totalTasksCompleted: 0,
    procrastinationRate: 0,
    peakFocusHours: "N/A",
    averageCompletionTimeHours: 0,
    categoryBreakdown: {},
    procrastinationTriggers: [],
    weeklyCompletionTrend: []
  });

  const [loading, setLoading] = useState(true);
  const [chatLoading, setChatLoading] = useState(false);
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'info' | 'warning' } | null>(null);

  const isDark = theme === 'dark';
  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    safeLocalStorage.setItem('chrono-theme', next);
  };

  // Wrapper for all API requests to include the unique multi-tenant User ID
  const fetchWithUser = async (url: string, options: RequestInit = {}) => {
    const separator = url.includes('?') ? '&' : '?';
    const finalUrl = `${url}${separator}userId=${userId}`;
    const headers = {
      ...(options.headers || {}),
      'x-user-id': userId,
    };
    return fetch(finalUrl, { ...options, headers });
  };

  // Safe client-side caching mechanism to protect against stateless Cloud Run container wipes
  const saveLocalBackup = (state: DatabaseState) => {
    try {
      safeLocalStorage.setItem(`chrono-state-${userId}`, JSON.stringify(state));
    } catch (e) {
      console.error("Local backup error:", e);
    }
  };

  // Fetch initial state on mount
  useEffect(() => {
    fetchState();
  }, []);

  const fetchState = async () => {
    try {
      setLoading(true);
      const res = await fetchWithUser('/api/state');
      const data: DatabaseState = await res.json();
      
      // Self-healing check: If server database state is default/empty, but we have a non-empty local cache, sync it!
      const localSaved = safeLocalStorage.getItem(`chrono-state-${userId}`);
      if (localSaved) {
        try {
          const localData: DatabaseState = JSON.parse(localSaved);
          if ((data.isDefault || !data.tasks || data.tasks.length === 0) && (localData.tasks && localData.tasks.length > 0)) {
            console.log("Cloud Run container restarted. Synchronizing offline-first state back to server...");
            await fetchWithUser('/api/state/sync', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(localData)
            });
            setTasks(localData.tasks);
            setReminders(localData.reminders || []);
            setMessages(localData.messages || []);
            setAlerts(localData.alerts || []);
            if (localData.patterns) setPatterns(localData.patterns);
            showNotification("Re-synchronized priority desk with cloud server.", "success");
            return;
          }
        } catch (e) {
          console.error("Failed to parse local backup", e);
        }
      }
      
      setTasks(data.tasks || []);
      setReminders(data.reminders || []);
      setMessages(data.messages || []);
      setAlerts(data.alerts || []);
      if (data.patterns) setPatterns(data.patterns);
      
      // Persist the synced state locally
      if (data.tasks && data.tasks.length > 0) {
        saveLocalBackup(data);
      }
    } catch (err) {
      console.error("Error loading ChronoMind state:", err);
      // Fallback to local storage if server is unreachable
      const localSaved = safeLocalStorage.getItem(`chrono-state-${userId}`);
      if (localSaved) {
        try {
          const localData = JSON.parse(localSaved);
          setTasks(localData.tasks || []);
          setReminders(localData.reminders || []);
          setMessages(localData.messages || []);
          setAlerts(localData.alerts || []);
          if (localData.patterns) setPatterns(localData.patterns);
          showNotification("Offline mode active. Using local cached priority desk.", "info");
        } catch (e) {
          showNotification("Failed to sync with ChronoMind cloud server", "warning");
        }
      } else {
        showNotification("Failed to sync with ChronoMind cloud server", "warning");
      }
    } finally {
      setLoading(false);
    }
  };

  const showNotification = (msg: string, type: 'success' | 'info' | 'warning' = 'info') => {
    setNotification({ message: msg, type });
    setTimeout(() => {
      setNotification(null);
    }, 5000);
  };

  // Add Task
  const handleAddTask = async (taskData: {
    title: string;
    description: string;
    priority: 'critical' | 'high' | 'medium' | 'low';
    dueDate: string;
    durationMinutes: number;
    category: string;
  }) => {
    try {
      const res = await fetchWithUser('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(taskData)
      });
      const newTask = await res.json();
      
      setTasks(prev => {
        const next = [...prev, newTask];
        saveLocalBackup({ tasks: next, reminders, messages, alerts, patterns });
        return next;
      });
      showNotification(`"${taskData.title}" prioritized successfully!`, "success");
      
      // Auto refresh state to update patterns
      refreshDataSilently();
    } catch (err) {
      console.error("Error adding task:", err);
      showNotification("Could not add priority task", "warning");
    }
  };

  // Update Task
  const handleUpdateTask = async (id: string, updates: Partial<Task>) => {
    try {
      const res = await fetchWithUser(`/api/tasks/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      });
      const updatedTask: Task = await res.json();

      setTasks(prev => {
        const next = prev.map(t => t.id === id ? updatedTask : t);
        saveLocalBackup({ tasks: next, reminders, messages, alerts, patterns });
        return next;
      });
      
      if (updates.status === 'completed') {
        showNotification(`Excellent momentum! Task completed.`, "success");
      } else if (updates.dueDate) {
        showNotification(`Rescheduled. Rescheduling critical tasks builds avoidance, try to do a 2-min micro-step instead.`, "info");
      }

      refreshDataSilently();
    } catch (err) {
      console.error("Error updating task:", err);
      showNotification("Could not update task parameters", "warning");
    }
  };

  // Delete Task
  const handleDeleteTask = async (id: string) => {
    try {
      await fetchWithUser(`/api/tasks/${id}`, { method: 'DELETE' });
      setTasks(prev => {
        const next = prev.filter(t => t.id !== id);
        saveLocalBackup({ tasks: next, reminders, messages, alerts: alerts.filter(a => a.taskId !== id), patterns });
        return next;
      });
      setAlerts(prev => prev.filter(a => a.taskId !== id));
      showNotification("Task removed from active radar.", "info");
      refreshDataSilently();
    } catch (err) {
      console.error("Error deleting task:", err);
    }
  };

  // Resolve Procrastination Alert via Quick Starter Step
  const handleResolveAlert = async (alertId: string, taskId: string) => {
    try {
      // 1. Resolve alert and update task status on the server first to ensure perfect synchrony
      const resolveRes = await fetchWithUser(`/api/alerts/${alertId}/resolve`, { method: 'PUT' });
      const resolveData = await resolveRes.json();
      
      if (resolveData.success && resolveData.state) {
        // Update local state immediately with synchronized server database state
        setTasks(resolveData.state.tasks || []);
        setReminders(resolveData.state.reminders || []);
        setMessages(resolveData.state.messages || []);
        setAlerts(resolveData.state.alerts || []);
        if (resolveData.state.patterns) setPatterns(resolveData.state.patterns);
        saveLocalBackup(resolveData.state);
      } else {
        // Fallback local update if offline or server failed
        setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: 'in_progress' } : t));
        setAlerts(prev => prev.map(a => a.id === alertId ? { ...a, resolved: true } : a));
      }
      
      showNotification("Momentum barrier broken! Quick starter step completed.", "success");

      // 2. Inform ChronoMind via chat context that the alert has been crushed
      setChatLoading(true);
      const res = await fetchWithUser('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: "I successfully completed my ChronoStep micro-task! I'm now making progress on this task." })
      });
      const responseData = await res.json();
      
      // Update state with agent response
      if (responseData.state) {
        setTasks(responseData.state.tasks || []);
        setReminders(responseData.state.reminders || []);
        setMessages(responseData.state.messages || []);
        setAlerts(responseData.state.alerts || []);
        if (responseData.state.patterns) setPatterns(responseData.state.patterns);
        saveLocalBackup(responseData.state);
      }
    } catch (err) {
      console.error("Error resolving alert:", err);
    } finally {
      setChatLoading(false);
    }
  };

  // Send Chat message to ChronoMind Agent
  const handleSendMessage = async (text: string) => {
    try {
      setChatLoading(true);
      
      // Append user message immediately for real-time responsiveness
      const tempUserMsg: ChatMessage = {
        id: "temp-user-" + Date.now(),
        sender: 'user',
        text,
        timestamp: new Date().toISOString()
      };
      setMessages(prev => [...prev, tempUserMsg]);

      const res = await fetchWithUser('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text })
      });
      const responseData = await res.json();

      if (responseData.state) {
        setTasks(responseData.state.tasks || []);
        setReminders(responseData.state.reminders || []);
        setMessages(responseData.state.messages || []);
        setAlerts(responseData.state.alerts || []);
        if (responseData.state.patterns) setPatterns(responseData.state.patterns);
        saveLocalBackup(responseData.state);
      }

      showNotification("Prioritization intelligence synchronized.", "success");
    } catch (err) {
      console.error("Error messaging ChronoMind agent:", err);
      showNotification("ChronoMind encountered an error.", "warning");
    } finally {
      setChatLoading(false);
    }
  };

  // Clear chat logs
  const handleClearChat = async () => {
    try {
      const res = await fetchWithUser('/api/chat/clear', { method: 'POST' });
      const data = await res.json();
      if (data.messages) {
        setMessages(data.messages);
        saveLocalBackup({ tasks, reminders, messages: data.messages, alerts, patterns });
        showNotification("Chat memory cleared.", "info");
      }
    } catch (err) {
      console.error("Error clearing chat:", err);
    }
  };

  const refreshDataSilently = async () => {
    try {
      const res = await fetchWithUser('/api/state');
      const data: DatabaseState = await res.json();
      setTasks(data.tasks || []);
      setReminders(data.reminders || []);
      setAlerts(data.alerts || []);
      if (data.patterns) setPatterns(data.patterns);
      saveLocalBackup(data);
    } catch (err) {
      console.error("Silent sync failed:", err);
    }
  };

  return (
    <div className={`min-h-screen ${isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'} flex flex-col font-sans selection:bg-blue-100 selection:text-blue-900`} id="chrono-mind-root">
      {/* 1. Global Navigation Bar */}
      <header className={`h-16 ${isDark ? 'bg-slate-900 border-b border-slate-800' : 'bg-white border-b border-slate-200'} sticky top-0 z-45 px-6 flex items-center justify-between shadow-sm`}>
        <div className="max-w-7xl w-full mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-blue-600 rounded flex items-center justify-center shadow-inner">
              <div className="w-4 h-4 bg-white rounded-full border-2 border-blue-600"></div>
            </div>
            <div>
              <h1 className={`font-sans font-bold ${isDark ? 'text-slate-100' : 'text-slate-800'} text-lg tracking-tight uppercase flex items-center gap-2`} id="chrono-mind-header-title">
                ChronoMind
                <span className={`text-[10px] font-mono ${isDark ? 'text-blue-300 bg-blue-950/60 border-blue-800' : 'text-blue-700 bg-blue-50 border border-blue-100'} px-2 py-0.5 rounded font-bold uppercase tracking-wider`}>
                  Autonomous Agent
                </span>
              </h1>
            </div>
            <p className={`text-xs ${isDark ? 'text-slate-500 border-slate-800' : 'text-slate-400 border-slate-200'} font-sans hidden md:block border-l pl-3`}>
              Intelligent Prioritizer & Procrastination Intervener
            </p>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2">
              <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>
              <span className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'} font-medium font-mono uppercase`}>Cloud Deployed • Active Listening</span>
            </div>
            
            {/* Tab Selection Navigation */}
            <nav className={`flex items-center gap-1 ${isDark ? 'bg-slate-850 border-slate-800' : 'bg-slate-100 border-slate-200'} p-1 rounded-lg border`}>
              <button
                onClick={() => setActiveTab('desk')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition ${
                  activeTab === 'desk' 
                    ? isDark ? 'bg-slate-800 text-blue-400 shadow-sm border border-slate-700 font-bold' : 'bg-white text-blue-600 shadow-sm border border-slate-200/50 font-bold' 
                    : isDark ? 'text-slate-400 hover:text-slate-200' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <CheckSquare className="w-4 h-4" />
                <span className="hidden md:inline">Priority Desk</span>
              </button>
              
              <button
                onClick={() => setActiveTab('chat')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition ${
                  activeTab === 'chat' 
                    ? isDark ? 'bg-slate-800 text-blue-400 shadow-sm border border-slate-700 font-bold' : 'bg-white text-blue-600 shadow-sm border border-slate-200/50 font-bold' 
                    : isDark ? 'text-slate-400 hover:text-slate-200' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Sparkles className="w-4 h-4 text-blue-600" />
                <span className="hidden md:inline">ChronoMind</span>
              </button>

              <button
                onClick={() => setActiveTab('patterns')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition ${
                  activeTab === 'patterns' 
                    ? isDark ? 'bg-slate-800 text-blue-400 shadow-sm border border-slate-700 font-bold' : 'bg-white text-blue-600 shadow-sm border border-slate-200/50 font-bold' 
                    : isDark ? 'text-slate-400 hover:text-slate-200' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <BarChart2 className="w-4 h-4" />
                <span className="hidden md:inline">Patterns & Insights</span>
              </button>
            </nav>

            {/* Theme Toggle Button */}
            <button
              onClick={toggleTheme}
              className={`p-2 rounded-lg border transition ${
                isDark 
                  ? 'bg-slate-800 border-slate-700 text-amber-400 hover:bg-slate-700' 
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-200'
              }`}
              title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* 2. Toast Notification Bar */}
      <AnimatePresence>
        {notification && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-18 left-1/2 transform -translate-x-1/2 z-50 max-w-sm w-full px-4"
          >
            <div className={`p-3.5 rounded-xl border shadow-md text-xs font-semibold flex items-center gap-2.5 ${
              notification.type === 'success' 
                ? isDark ? 'bg-emerald-950/90 border-emerald-900 text-emerald-300 shadow-lg' : 'bg-emerald-50 border-emerald-200 text-emerald-800' 
                : notification.type === 'warning' 
                  ? isDark ? 'bg-rose-950/90 border-rose-900 text-rose-300 shadow-lg' : 'bg-rose-50 border-rose-200 text-rose-800' 
                  : isDark ? 'bg-blue-950/90 border-blue-900 text-blue-300 shadow-lg' : 'bg-blue-50 border-blue-200 text-blue-800'
            }`}>
              {notification.type === 'success' ? (
                <Sparkles className="w-4.5 h-4.5 shrink-0 text-emerald-500" />
              ) : (
                <AlertTriangle className="w-4.5 h-4.5 shrink-0 text-rose-500" />
              )}
              <span className="flex-1">{notification.message}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 3. Main Dashboard Workspace Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        {loading ? (
          <div className="h-96 flex flex-col items-center justify-center gap-3">
            <RefreshCw className="w-8 h-8 text-blue-600 animate-spin" />
            <p className="text-sm font-medium text-slate-500">Synchronizing ChronoMind environment state...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left side Workspace / Central Action Content */}
            <div className="lg:col-span-8 space-y-6">
              <AnimatePresence mode="wait">
                {activeTab === 'desk' && (
                  <motion.div
                    key="desk"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.2 }}
                  >
                    <TaskBoard 
                      tasks={tasks}
                      alerts={alerts}
                      onAddTask={handleAddTask}
                      onUpdateTask={handleUpdateTask}
                      onDeleteTask={handleDeleteTask}
                      onResolveAlert={handleResolveAlert}
                      isDark={isDark}
                    />
                  </motion.div>
                )}

                {activeTab === 'chat' && (
                  <motion.div
                    key="chat"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.2 }}
                  >
                    <AgentChat 
                      messages={messages}
                      loading={chatLoading}
                      onSendMessage={handleSendMessage}
                      onClearChat={handleClearChat}
                      isDark={isDark}
                    />
                  </motion.div>
                )}

                {activeTab === 'patterns' && (
                  <motion.div
                    key="patterns"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.2 }}
                  >
                    <PatternsDashboard 
                      patterns={patterns}
                      alerts={alerts}
                      isDark={isDark}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Right side Agent Assistant Panel */}
            <div className="lg:col-span-4 space-y-5">
              {/* Context Summary card */}
              <div className={`border rounded-xl p-5 space-y-4 shadow-sm ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                <div className="flex items-center gap-2">
                  <div className={`p-1.5 rounded ${isDark ? 'bg-blue-950 text-blue-400' : 'bg-blue-50 text-blue-600'}`}>
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <h3 className={`font-bold text-xs uppercase tracking-wider ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>Your ChronoMind</h3>
                </div>

                <div className="space-y-3">
                  <div className={`rounded-lg p-4 border ${isDark ? 'bg-slate-950/40 border-slate-800/80' : 'bg-slate-50 border-slate-200/60'}`}>
                    <p className={`text-xs italic leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                      "I analyze your conversation and planning actions in real-time. If you start postponing high-stakes targets, I'll jump in to formulate momentum-breaking steps. Focus is built, not found!"
                    </p>
                  </div>

                  <div className={`text-xs space-y-2 font-mono ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    <div className={`flex justify-between border-b pb-2 ${isDark ? 'border-slate-850' : 'border-slate-100'}`}>
                      <span>Procrastination Level:</span>
                      <span className={`font-bold uppercase px-1.5 py-0.5 rounded border ${
                        patterns.procrastinationRate >= 50 
                          ? isDark ? 'text-rose-400 bg-rose-950/40 border-rose-900/60' : 'text-rose-600 bg-rose-50 border-rose-100'
                          : isDark ? 'text-emerald-400 bg-emerald-950/40 border-emerald-900/60' : 'text-emerald-700 bg-emerald-50 border-emerald-100'
                      }`}>
                        {patterns.procrastinationRate >= 50 ? '🚨 HIGH' : '🌱 HEALING'}
                      </span>
                    </div>
                    <div className={`flex justify-between border-b pb-2 ${isDark ? 'border-slate-850' : 'border-slate-100'}`}>
                      <span>Active Interventions:</span>
                      <span className={`font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                        {alerts.filter(a => !a.resolved).length} pending
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Prime Focus:</span>
                      <span className={`font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{patterns.peakFocusHours}</span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => setActiveTab('chat')}
                  className="w-full text-center py-2.5 bg-blue-600 hover:bg-blue-700 text-white transition text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 shadow-xs"
                >
                  <Sparkles className="w-3.5 h-3.5 text-blue-200" />
                  <span>Talk with ChronoMind</span>
                </button>
              </div>

              {/* Behavior Rules Reminder Panel */}
              <div className={`border rounded-xl p-5 space-y-3 shadow-md ${isDark ? 'bg-blue-950/40 text-slate-100 border-blue-900' : 'bg-blue-900 text-white border-blue-800'}`}>
                <div className="flex items-center gap-2">
                  <span className={`p-1.5 rounded ${isDark ? 'bg-blue-900/60 text-blue-300' : 'bg-blue-800 text-blue-300'}`}>
                    <Zap className="w-3.5 h-3.5" />
                  </span>
                  <h4 className={`text-[10px] font-bold uppercase tracking-widest font-mono ${isDark ? 'text-blue-300' : 'text-blue-300'}`}>Pattern Intelligence</h4>
                </div>
                <p className={`text-xs leading-relaxed ${isDark ? 'text-blue-200' : 'text-blue-100'}`}>
                  I operate under strict cognitive rules:
                </p>
                <ul className={`text-[11px] space-y-2 list-disc pl-4 ${isDark ? 'text-blue-300' : 'text-blue-200'}`}>
                  <li><strong>Momentum Wins:</strong> I always break big goals down to 2-minute starter steps.</li>
                  <li><strong>Cognitive Friction:</strong> I identify psychological triggers (e.g., perfectionism, complexity paralysis).</li>
                  <li><strong>Realistic Guardrails:</strong> I push back if your schedules are unrealistic and propose alternative allocations.</li>
                </ul>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* 4. Global Footer */}
      <footer className={`border-t px-4 py-4 sm:px-6 mt-12 text-center ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
        <p className={`text-[10px] sm:text-xs font-mono uppercase tracking-wider ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
          ChronoMind Autonomous Agent &bull; Powered by Google Cloud & Gemini-3.5-Flash &bull; 2026
        </p>
      </footer>
    </div>
  );
}
