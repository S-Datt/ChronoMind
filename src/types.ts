export interface Task {
  id: string;
  title: string;
  description?: string;
  priority: 'critical' | 'high' | 'medium' | 'low';
  status: 'pending' | 'in_progress' | 'completed';
  dueDate?: string; // ISO date string or human-readable
  durationMinutes?: number; // Estimated time
  createdAt: string;
  completedAt?: string;
  procrastinationCount: number; // How many times this task has been put off or rescheduled
  lastIntervenedAt?: string;
  category?: string;
}

export interface Reminder {
  id: string;
  taskId?: string;
  text: string;
  time: string; // ISO date string or time representation
  isSent: boolean;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'agent';
  text: string;
  timestamp: string;
  brainLog?: BrainLog; // ChronoMind's internal JSON reasoning
}

export interface ProcrastinationAlert {
  id: string;
  taskId: string;
  taskTitle: string;
  detectedAt: string;
  triggerType: string; // e.g. 'frequent_rescheduling', 'long_pending_critical', 'perfectionism_block'
  microStep: string; // 2-minute quick win suggested
  resolved: boolean;
}

export interface UserPatterns {
  totalTasksCreated: number;
  totalTasksCompleted: number;
  procrastinationRate: number; // percentage of tasks rescheduled or delayed
  peakFocusHours: string; // e.g., '9 AM - 11 AM'
  averageCompletionTimeHours: number;
  categoryBreakdown: Record<string, number>;
  procrastinationTriggers: { trigger: string; count: number }[];
  weeklyCompletionTrend: { day: string; count: number }[];
}

export interface BrainLog {
  analysis: {
    userState: 'overwhelmed' | 'procrastinating' | 'seeking_clarity' | 'unrealistic' | 'standard';
    procrastinationTriggers: string[];
    empathyConnection: string;
  };
  reasoning: string;
  clarifyingQuestions: string[];
  actions: {
    type: 'CREATE_TASK' | 'PRIORITIZE_TASKS' | 'SCHEDULE_TASK' | 'SET_REMINDER' | 'DETECT_PROCRASTINATION' | 'GET_USER_PATTERNS' | 'DELETE_TASK';
    payload: any;
  }[];
  quickWin?: {
    taskTitle: string;
    durationMinutes: number;
    rationale: string;
  };
  conversationalResponse: string;
}

export interface DatabaseState {
  tasks: Task[];
  reminders: Reminder[];
  messages: ChatMessage[];
  alerts: ProcrastinationAlert[];
  patterns: UserPatterns;
  isDefault?: boolean;
}
