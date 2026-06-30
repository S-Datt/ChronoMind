import React from 'react';
import { UserPatterns, ProcrastinationAlert } from '../types';
import { 
  Award, TrendingUp, AlertCircle, Clock, 
  BarChart2, HelpCircle, Activity, Lightbulb, CheckCircle2 
} from 'lucide-react';
import { motion } from 'motion/react';

interface PatternsDashboardProps {
  patterns: UserPatterns;
  alerts: ProcrastinationAlert[];
  isDark?: boolean;
}

export default function PatternsDashboard({ patterns, alerts, isDark = false }: PatternsDashboardProps) {
  const procrastinationRate = patterns.procrastinationRate;
  
  // Custom alerts calculation
  const resolvedAlerts = alerts.filter(a => a.resolved);
  const pendingAlerts = alerts.filter(a => !a.resolved);

  // Procrastination advice based on level
  let adviceTitle = "Healthy Momentum";
  let adviceText = "You are handling your priorities beautifully with low resistance metrics! Keep up the micro-steps.";
  let adviceColor = isDark 
    ? "text-emerald-350 bg-emerald-950/20 border-emerald-900/40" 
    : "text-emerald-800 bg-emerald-50/50 border-emerald-100";
  
  if (procrastinationRate >= 50) {
    adviceTitle = "High Avoidance Alert";
    adviceText = "Over 50% of your scheduled items are facing friction. This is usually driven by 'Complexity Paralysis' or 'Fear of Failure'. Speak with ChronoMind to dissect big tasks into smaller micro-steps.";
    adviceColor = isDark 
      ? "text-rose-350 bg-rose-950/20 border-rose-900/40" 
      : "text-rose-800 bg-rose-50/50 border-rose-100";
  } else if (procrastinationRate >= 25) {
    adviceTitle = "Moderate Friction Spotted";
    adviceText = "You are doing okay, but some critical items are slipping. Try blocking out 15-minute high-focus sprints today.";
    adviceColor = isDark 
      ? "text-amber-350 bg-amber-950/20 border-amber-900/40" 
      : "text-amber-800 bg-amber-50/50 border-amber-100";
  }

  // Categories list
  const categoryBreakdown = Object.entries(patterns.categoryBreakdown || {});
  const maxCategoryCount = categoryBreakdown.length > 0 ? Math.max(...categoryBreakdown.map(([_, count]) => count)) : 1;

  // Triggers list
  const triggers = patterns.procrastinationTriggers || [];
  const maxTriggerCount = triggers.length > 0 ? Math.max(...triggers.map(t => t.count)) : 1;

  // Dynamic Weekly Completion Trend Coordinates
  const trend = patterns.weeklyCompletionTrend || [];
  const maxTrendCount = trend.length > 0 ? Math.max(...trend.map(d => d.count)) : 0;
  const safeMaxTrend = maxTrendCount > 0 ? maxTrendCount : 3;

  const points = trend.map((d, index) => {
    const x = 50 + index * 100;
    // Map count so that 0 count is at y = 120, and max count is at y = 20
    const y = 120 - (d.count / safeMaxTrend) * 100;
    return { x, y, count: d.count, day: d.day };
  });

  const pathD = points.length > 0 
    ? `M ${points.map(p => `${p.x} ${p.y}`).join(' L ')}` 
    : '';

  return (
    <div className="space-y-6" id="chrono-patterns-dashboard">
      {/* Overview Header */}
      <div>
        <h2 className={`text-xl font-semibold tracking-tight font-sans ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
          Psychology & Patterns
        </h2>
        <p className={`text-xs sm:text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
          ChronoMind's cognitive tracking of your focus windows, triggers, and completion metrics.
        </p>
      </div>

      {/* Highlights grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Procrastination Rate */}
        <div className={`border rounded-xl p-4.5 flex items-center justify-between shadow-2xs transition ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
          <div className="space-y-1">
            <span className="text-[10px] font-mono font-bold uppercase text-slate-400">Procrastination Rate</span>
            <h3 className={`text-2xl font-bold font-sans ${procrastinationRate >= 50 ? 'text-rose-600' : procrastinationRate >= 25 ? 'text-amber-600' : 'text-emerald-600'}`}>
              {procrastinationRate}%
            </h3>
            <p className="text-[10px] text-slate-405">rescheduled or delayed tasks</p>
          </div>
          <div className="relative w-14 h-14 shrink-0">
            {/* Custom SVG circle gauge */}
            <svg className="w-full h-full transform -rotate-90">
              <circle cx="28" cy="28" r="24" stroke={isDark ? '#1e293b' : '#f1f5f9'} strokeWidth="4" fill="transparent" />
              <circle 
                cx="28" 
                cy="28" 
                r="24" 
                stroke={procrastinationRate >= 50 ? '#e11d48' : procrastinationRate >= 25 ? '#d97706' : '#059669'} 
                strokeWidth="4" 
                fill="transparent" 
                strokeDasharray="150"
                strokeDashoffset={150 - (150 * procrastinationRate) / 100}
                className="transition-all duration-1000 ease-out"
              />
            </svg>
            <div className={`absolute inset-0 flex items-center justify-center text-[10px] font-bold font-mono ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
              {procrastinationRate}%
            </div>
          </div>
        </div>

        {/* Completion Velocity */}
        <div className={`border rounded-xl p-4.5 space-y-1.5 shadow-2xs transition ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
          <span className="text-[10px] font-mono font-bold uppercase text-slate-400 block">Completion Rate</span>
          <div className="flex items-baseline justify-between">
            <h3 className={`text-2xl font-bold font-sans ${isDark ? 'text-slate-100' : 'text-slate-800'}`}>
              {patterns.totalTasksCompleted} / {patterns.totalTasksCreated}
            </h3>
            <span className={`text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded ${isDark ? 'bg-slate-800 text-slate-300 border border-slate-700' : 'bg-slate-100 text-slate-500'}`}>
              {patterns.totalTasksCreated > 0 ? Math.round((patterns.totalTasksCompleted / patterns.totalTasksCreated) * 100) : 0}% Done
            </span>
          </div>
          <div className={`w-full h-1.5 rounded-full overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`}>
            <div 
              className="bg-blue-600 h-full transition-all duration-700 ease-out"
              style={{ width: `${patterns.totalTasksCreated > 0 ? (patterns.totalTasksCompleted / patterns.totalTasksCreated) * 100 : 0}%` }}
            />
          </div>
        </div>

        {/* Peak Focus Time */}
        <div className={`border rounded-xl p-4.5 space-y-1 shadow-2xs transition ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
          <span className="text-[10px] font-mono font-bold uppercase text-slate-400 block">Prime Focus Window</span>
          <h3 className={`text-base font-bold font-mono flex items-center gap-1.5 pt-1 ${isDark ? 'text-slate-100' : 'text-slate-800'}`}>
            <Clock className="w-4.5 h-4.5 text-blue-500 shrink-0" />
            {patterns.peakFocusHours}
          </h3>
          <p className="text-[10px] text-slate-400 leading-normal">
            Your completion speeds are highest during this period. Try to schedule critical tasks here.
          </p>
        </div>

        {/* Interventions stats */}
        <div className={`border rounded-xl p-4.5 space-y-1 shadow-2xs transition ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
          <span className="text-[10px] font-mono font-bold uppercase text-slate-400 block">ChronoInterventions</span>
          <h3 className={`text-2xl font-bold font-sans ${isDark ? 'text-slate-100' : 'text-slate-800'}`}>
            {resolvedAlerts.length} / {alerts.length}
          </h3>
          <p className="text-[10px] text-slate-400 leading-normal">
            Micro-steps completed successfully to bypass mental friction.
          </p>
        </div>
      </div>

      {/* Behavioral advice banner */}
      <div className={`border rounded-xl p-4 flex gap-3 ${adviceColor}`}>
        <Lightbulb className="w-5 h-5 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h4 className="text-xs sm:text-sm font-semibold">{adviceTitle}</h4>
          <p className="text-xs leading-relaxed">{adviceText}</p>
        </div>
      </div>

      {/* Charts split layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Procrastination Triggers Analysis */}
        <div className={`border rounded-xl p-5 space-y-4 transition ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
          <div>
            <h3 className={`text-sm sm:text-base font-semibold ${isDark ? 'text-slate-105' : 'text-slate-800'}`}>
              Friction Triggers Breakdown
            </h3>
            <p className="text-[10px] sm:text-xs text-slate-400">
              The primary cognitive causes of task postponement detected from conversation.
            </p>
          </div>

          <div className="space-y-3.5">
            {triggers.length === 0 ? (
              <div className="text-center py-6 text-slate-500 text-xs">
                No procrastination triggers recorded. Keep talking with ChronoMind to refine analysis.
              </div>
            ) : (
              triggers.map((item, index) => {
                const percentage = Math.round((item.count / maxTriggerCount) * 100);
                
                // Explanations for triggers
                let description = "Avoidance driven by task complexity.";
                if (item.trigger === 'perfectionism_block') description = "Fear of producing imperfect results halts the start.";
                else if (item.trigger === 'vague_goals') description = "Lack of clarity on what the next step actually is.";
                else if (item.trigger === 'fear_of_failure') description = "Anxiety about outcomes limits focus initiation.";

                return (
                  <div key={index} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className={`capitalize ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                        {item.trigger.replace('_', ' ')}
                      </span>
                      <span className="font-mono text-slate-400">
                        {item.count} counts
                      </span>
                    </div>
                    <div className={`w-full h-2 rounded-full overflow-hidden ${isDark ? 'bg-slate-850' : 'bg-slate-100'}`}>
                      <div 
                        className="bg-amber-500 h-full rounded-full transition-all duration-700"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                    <p className="text-[10px] text-slate-400 italic">
                      {description}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Category breakdown */}
        <div className={`border rounded-xl p-5 space-y-4 transition ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
          <div>
            <h3 className={`text-sm sm:text-base font-semibold ${isDark ? 'text-slate-105' : 'text-slate-800'}`}>
              Workspace Category Distribution
            </h3>
            <p className="text-[10px] sm:text-xs text-slate-405">
              Where your energy is currently concentrated.
            </p>
          </div>

          <div className="space-y-3.5">
            {categoryBreakdown.length === 0 ? (
              <div className="text-center py-6 text-slate-500 text-xs">
                No categorized tasks found yet. Add categories like Work or Personal to tasks.
              </div>
            ) : (
              categoryBreakdown.map(([cat, count], idx) => {
                const percentage = Math.round((count / maxCategoryCount) * 100);
                return (
                  <div key={idx} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>{cat}</span>
                      <span className="font-mono text-slate-400">{count} tasks</span>
                    </div>
                    <div className={`w-full h-2 rounded-full overflow-hidden ${isDark ? 'bg-slate-850' : 'bg-slate-100'}`}>
                      <div 
                        className="bg-blue-600 h-full rounded-full transition-all duration-700"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* SVG-based Weekly completion trend */}
      <div className={`border rounded-xl p-5 space-y-4 transition ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
        <div>
          <h3 className={`text-sm sm:text-base font-semibold ${isDark ? 'text-slate-105' : 'text-slate-800'}`}>
            Completion Trend
          </h3>
          <p className="text-[10px] sm:text-xs text-slate-400">
            Number of tasks completed per weekday in the current cycle.
          </p>
        </div>

        {/* Beautiful custom responsive SVG chart */}
        <div className="h-44 w-full relative pt-2">
          <svg className="w-full h-full" viewBox="0 0 700 150" preserveAspectRatio="none">
            {/* Grid lines */}
            <line x1="0" y1="20" x2="700" y2="20" stroke={isDark ? '#1e293b' : '#f1f5f9'} strokeWidth="1" />
            <line x1="0" y1="70" x2="700" y2="70" stroke={isDark ? '#1e293b' : '#f1f5f9'} strokeWidth="1" />
            <line x1="0" y1="120" x2="700" y2="120" stroke={isDark ? '#1e293b' : '#f1f5f9'} strokeWidth="1" />

            {/* SVG Path - baseline 0 line */}
            <path 
              d="M 50 120 L 150 120 L 250 120 L 350 120 L 450 120 L 550 120 L 650 120" 
              stroke={isDark ? '#1e293b' : '#f1f5f9'} 
              strokeWidth="2" 
              fill="none" 
            />
            {/* Dynamic path based on actual completion trend */}
            {pathD && (
              <path 
                d={pathD} 
                stroke="#2563eb" 
                strokeWidth="3" 
                fill="none" 
                strokeLinecap="round"
                className="transition-all duration-500"
              />
            )}

            {/* Circular nodes on the graph with dynamic tooltips */}
            {points.map((p, index) => (
              <g key={index} className="group">
                <circle 
                  cx={p.x} 
                  cy={p.y} 
                  r="5" 
                  fill={p.count > 0 ? '#2563eb' : (isDark ? '#334155' : '#e2e8f0')} 
                  className="transition-all duration-200 hover:r-7 cursor-pointer"
                  id={`trend-node-${p.day.toLowerCase()}`}
                />
                {p.count > 0 && (
                  <text
                    x={p.x}
                    y={p.y - 10}
                    textAnchor="middle"
                    className={`text-[10px] font-mono font-bold ${isDark ? 'fill-blue-400' : 'fill-blue-600'}`}
                  >
                    {p.count}
                  </text>
                )}
              </g>
            ))}
          </svg>

          {/* Labels */}
          <div className="flex justify-between text-[10px] font-semibold font-mono text-slate-400 mt-2 px-6">
            <span>Mon</span>
            <span>Tue</span>
            <span>Wed</span>
            <span>Thu</span>
            <span>Fri</span>
            <span>Sat</span>
            <span>Sun</span>
          </div>
        </div>
      </div>
    </div>
  );
}
