import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const PORT = 3000;
const DB_FILE = path.join(process.cwd(), "db.json");

// Import Types
import { DatabaseState, Task, Reminder, ChatMessage, ProcrastinationAlert, UserPatterns, BrainLog } from "./src/types.js";

// Initialize Gemini SDK with telemetry header
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

const DEFAULT_STATE: DatabaseState = {
  tasks: [
    {
      id: "task-1",
      title: "File Q2 Tax Declarations",
      description: "Consolidate invoices, bank statements, and fill out Form 1040. Requires deep focus and spreadsheet work.",
      priority: "critical",
      status: "pending",
      dueDate: "2026-07-05",
      durationMinutes: 180,
      createdAt: "2026-06-25T10:00:00Z",
      procrastinationCount: 3,
      category: "Finance"
    },
    {
      id: "task-2",
      title: "Review Q3 team roadmap slides",
      description: "Provide feedback on the product roadmap slides for the upcoming Q3 review.",
      priority: "high",
      status: "in_progress",
      dueDate: "2026-07-01",
      durationMinutes: 45,
      createdAt: "2026-06-28T09:00:00Z",
      procrastinationCount: 1,
      category: "Work"
    },
    {
      id: "task-3",
      title: "Draft reply to Professor Higgins",
      description: "Let him know about the delay in the research proposal submission.",
      priority: "medium",
      status: "pending",
      dueDate: "2026-06-30",
      durationMinutes: 10,
      createdAt: "2026-06-29T08:30:00Z",
      procrastinationCount: 0,
      category: "Education"
    },
    {
      id: "task-4",
      title: "Buy fresh groceries for dinner",
      description: "Pick up spinach, salmon, olive oil, and lemons.",
      priority: "low",
      status: "completed",
      dueDate: "2026-06-29",
      durationMinutes: 20,
      createdAt: "2026-06-29T08:00:00Z",
      completedAt: "2026-06-29T10:30:00Z",
      procrastinationCount: 0,
      category: "Personal"
    }
  ],
  reminders: [
    {
      id: "rem-1",
      taskId: "task-2",
      text: "Review team roadmap presentation - block out 30 mins",
      time: "2026-06-29T14:00:00Z",
      isSent: false,
      createdAt: "2026-06-29T09:15:00Z"
    }
  ],
  messages: [
    {
      id: "msg-1",
      sender: "agent",
      text: "Greetings! I am ChronoMind, your intelligent task prioritization agent. I've taken a look at your active tasks and spotted that 'File Q2 Tax Declarations' has been rescheduled 3 times—a classic sign of resistance. Let's not beat yourself up! We can crush that paralysis together. Tell me, what's blocking you right now, or what other tasks are on your mind?",
      timestamp: "2026-06-29T11:29:58-07:00",
      brainLog: {
        analysis: {
          userState: "procrastinating",
          procrastinationTriggers: ["complexity_paralysis", "fear_of_failure"],
          empathyConnection: "Acknowledge the dread associated with taxes and offer warm support."
        },
        reasoning: "The user has an outstanding critical task (Taxes) with a high procrastination count (3). I should greet them warmly, note this specific pattern immediately to build trust, and offer an ultra-low friction micro-step (quick win) to break the cycle of avoidance.",
        clarifyingQuestions: [
          "Do you have all your receipts and statements in one place, or is gathering them the hard part?"
        ],
        actions: [
          {
            type: "DETECT_PROCRASTINATION",
            payload: { id: "task-1", triggerType: "frequent_rescheduling", microStep: "Open the receipts folder (2 mins)." }
          }
        ],
        quickWin: {
          taskTitle: "Open receipts folder and set timer for 5 minutes",
          durationMinutes: 5,
          rationale: "By starting with a 5-minute action, you bypass the cognitive threat reflex and establish forward momentum."
        },
        conversationalResponse: "Greetings! I am ChronoMind, your intelligent task prioritization agent. I've taken a look at your active tasks and spotted that 'File Q2 Tax Declarations' has been rescheduled 3 times—a classic sign of resistance. Let's not beat yourself up! We can crush that paralysis together. Tell me, what's blocking you right now, or what other tasks are on your mind?"
      }
    }
  ],
  alerts: [
    {
      id: "alert-1",
      taskId: "task-1",
      taskTitle: "File Q2 Tax Declarations",
      detectedAt: "2026-06-29T11:00:00Z",
      triggerType: "frequent_rescheduling",
      microStep: "Locate and open your IRS receipts folder (2 mins). No filling forms, just open the folder.",
      resolved: false
    }
  ],
  patterns: {
    totalTasksCreated: 4,
    totalTasksCompleted: 1,
    procrastinationRate: 50,
    peakFocusHours: "9:00 AM - 11:30 AM",
    averageCompletionTimeHours: 2.5,
    categoryBreakdown: {
      Finance: 1,
      Work: 1,
      Education: 1,
      Personal: 1
    },
    procrastinationTriggers: [
      { trigger: "fear_of_failure", count: 2 },
      { trigger: "complexity_paralysis", count: 1 }
    ],
    weeklyCompletionTrend: [
      { day: "Mon", count: 1 },
      { day: "Tue", count: 0 },
      { day: "Wed", count: 0 },
      { day: "Thu", count: 0 },
      { day: "Fri", count: 0 },
      { day: "Sat", count: 0 },
      { day: "Sun", count: 0 }
    ]
  }
};

// Database Read/Write Utility
interface MultiTenantDB {
  [userId: string]: DatabaseState;
}

function readDB(userId?: string): DatabaseState {
  try {
    if (fs.existsSync(DB_FILE)) {
      const data = fs.readFileSync(DB_FILE, "utf-8");
      const db: MultiTenantDB = JSON.parse(data);
      if (userId && db[userId]) {
        // Deep clone to prevent direct mutations of cache templates
        const state = JSON.parse(JSON.stringify(db[userId]));
        state.isDefault = false;
        return state;
      }
    }
  } catch (err) {
    console.error("Error reading database:", err);
  }
  // If no state or file exists, return a deep clone of the default state template and flag as default
  const fallbackState = JSON.parse(JSON.stringify(DEFAULT_STATE));
  fallbackState.isDefault = true;
  return fallbackState;
}

function writeDB(userId: string, state: DatabaseState) {
  try {
    // Dynamically calculate and update patterns on save
    recalculatePatterns(state);
    
    let db: MultiTenantDB = {};
    if (fs.existsSync(DB_FILE)) {
      try {
        const data = fs.readFileSync(DB_FILE, "utf-8");
        db = JSON.parse(data);
      } catch (e) {
        db = {};
      }
    }
    
    db[userId] = state;
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), "utf-8");
  } catch (err) {
    console.error("Error writing database:", err);
  }
}

function recalculatePatterns(state: DatabaseState) {
  const tasks = state.tasks;
  const completed = tasks.filter(t => t.status === "completed");
  const totalCreated = tasks.length;
  const totalCompleted = completed.length;

  // Procrastination Rate: % of tasks that have been procrastinated on at least once
  const procrastinatedCount = tasks.filter(t => t.procrastinationCount > 0).length;
  const procrastinationRate = totalCreated > 0 ? Math.round((procrastinatedCount / totalCreated) * 100) : 0;

  // Category Breakdown
  const categoryBreakdown: Record<string, number> = {};
  tasks.forEach(t => {
    const cat = t.category || "Uncategorized";
    categoryBreakdown[cat] = (categoryBreakdown[cat] || 0) + 1;
  });

  // Simple triggers collection
  const triggerMap: Record<string, number> = {
    complexity_paralysis: tasks.filter(t => t.procrastinationCount > 0 && (t.durationMinutes || 0) > 60).length,
    vague_goals: tasks.filter(t => t.procrastinationCount > 0 && !t.description).length,
    fear_of_failure: tasks.filter(t => t.procrastinationCount > 0 && t.priority === "critical").length,
  };

  const procrastinationTriggers = Object.entries(triggerMap).map(([trigger, count]) => ({
    trigger,
    count
  })).filter(item => item.count > 0);

  // Dynamic Weekly Completion Trend based on actual completion dates
  const daysOfWeek = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const trendMap: Record<string, number> = { Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0, Sun: 0 };
  
  completed.forEach(t => {
    if (t.completedAt) {
      try {
        const date = new Date(t.completedAt);
        const dayIndex = date.getDay(); // 0 is Sunday, 1 is Monday...
        const dayName = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][dayIndex];
        if (trendMap[dayName] !== undefined) {
          trendMap[dayName]++;
        }
      } catch (e) {
        console.error("Error parsing completedAt date:", e);
      }
    }
  });

  const weeklyCompletionTrend = daysOfWeek.map(day => ({
    day,
    count: trendMap[day]
  }));

  state.patterns = {
    totalTasksCreated: totalCreated,
    totalTasksCompleted: totalCompleted,
    procrastinationRate,
    peakFocusHours: state.patterns?.peakFocusHours || "10:00 AM - 12:00 PM",
    averageCompletionTimeHours: state.patterns?.averageCompletionTimeHours || 2.0,
    categoryBreakdown,
    procrastinationTriggers,
    weeklyCompletionTrend
  };
}

// Gemini Schema Definitions
const brainLogSchema = {
  type: Type.OBJECT,
  properties: {
    analysis: {
      type: Type.OBJECT,
      properties: {
        userState: {
          type: Type.STRING,
          enum: ["overwhelmed", "procrastinating", "seeking_clarity", "unrealistic", "standard"],
          description: "Detect the user's psychological state based on their phrasing and task load."
        },
        procrastinationTriggers: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "Triggers identified like 'fear of failure', 'perfectionism', 'vague goals', 'complexity paralysis'."
        },
        empathyConnection: {
          type: Type.STRING,
          description: "A short observation of how the agent should validate and support the user emotionally."
        }
      },
      required: ["userState", "procrastinationTriggers", "empathyConnection"]
    },
    reasoning: {
      type: Type.STRING,
      description: "Detailed internal step-by-step reasoning explaining why you prioritize certain tasks, suggest quick wins, or push back if the user is being unrealistic."
    },
    clarifyingQuestions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Clarifying questions to ask if task definitions are vague, deadlines are missing, or details are unclear."
    },
    actions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          type: {
            type: Type.STRING,
            enum: ["CREATE_TASK", "PRIORITIZE_TASKS", "SCHEDULE_TASK", "SET_REMINDER", "DETECT_PROCRASTINATION", "GET_USER_PATTERNS", "DELETE_TASK"],
            description: "The autonomous function to trigger."
          },
          payload: {
            type: Type.OBJECT,
            description: "Parameters. CREATE_TASK: { title, description?, priority: 'critical'|'high'|'medium'|'low', dueDate?, durationMinutes?, category? }. SCHEDULE_TASK: { id, dueDate }. PRIORITIZE_TASKS: { id, priority }. SET_REMINDER: { text, time }. DETECT_PROCRASTINATION: { id, triggerType, microStep }. DELETE_TASK: { id }."
          }
        },
        required: ["type", "payload"]
      },
      description: "List of database modifications or alerts to execute autonomously."
    },
    quickWin: {
      type: Type.OBJECT,
      properties: {
        taskTitle: { type: Type.STRING, description: "A highly actionable, 2-to-5 minute starter step." },
        durationMinutes: { type: Type.INTEGER },
        rationale: { type: Type.STRING }
      },
      required: ["taskTitle", "durationMinutes", "rationale"]
    },
    conversationalResponse: {
      type: Type.STRING,
      description: "The polished, friendly, human-centric narrative response. Must explain reasoning, offer the quick win, ask the clarifying questions, and present a prioritized layout in elegant conversational prose. DO NOT output raw JSON or internal codes here. Keep it welcoming and structured."
    }
  },
  required: ["analysis", "reasoning", "clarifyingQuestions", "actions", "conversationalResponse"]
};

// Cooldown timestamp to bypass API calls temporarily when we hit a 429 quota exhaustion error
let geminiCooldownUntil = 0;

// Robust generateContent helper with Exponential Backoff and Model Fallback
async function generateContentWithFallbackAndRetry(
  chatHistory: any[],
  systemInstruction: string,
  message: string,
  state: DatabaseState
): Promise<BrainLog> {
  const apiKey = process.env.GEMINI_API_KEY;
  const isKeyMissingOrPlaceholder = !apiKey || apiKey.trim() === "" || apiKey.includes("MY_GEMINI_API_KEY") || apiKey.includes("your_actual_gemini_api_key_here");

  let lastError: any = null;
  const isCooldownActive = Date.now() < geminiCooldownUntil;

  if (!isKeyMissingOrPlaceholder && !isCooldownActive) {
    const modelsToTry = ["gemini-3.5-flash", "gemini-3.1-flash-lite"];

    for (const modelName of modelsToTry) {
      if (Date.now() < geminiCooldownUntil) {
        break;
      }
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const response = await ai.models.generateContent({
            model: modelName,
            contents: [
              ...chatHistory,
              { role: "user", parts: [{ text: `The user says: "${message}". Process this message, analyze the tasks, generate your internal reasoning and decide if any actions are needed.` }] }
            ] as any,
            config: {
              systemInstruction,
              responseMimeType: "application/json",
              responseSchema: brainLogSchema,
              temperature: 0.7,
            }
          });

          const responseText = response.text || "{}";
          const brainLog: BrainLog = JSON.parse(responseText);
          return brainLog;
        } catch (err: any) {
          lastError = err;
          console.log(`[Attempt ${attempt} on ${modelName}] Gemini API is busy or rate-limited: ${err.message || "Service unavailable"}`);
          
          const errStr = String(err.message || JSON.stringify(err)).toLowerCase();
          
          // Absolute quota exhaustion is NOT transient for immediate retry.
          // Skip retries and put Gemini API on cool-down for 3 minutes to keep the application responsive.
          const isQuotaExceeded = errStr.includes("quota exceeded") || errStr.includes("exceeded your current quota") || errStr.includes("quota_exhausted") || errStr.includes("resource_exhausted") || errStr.includes("429");
          if (isQuotaExceeded) {
            console.log(`[${modelName}] Quota exceeded or rate limited. Putting Gemini API on cool-down for 3 minutes to avoid slow fallback delays...`);
            geminiCooldownUntil = Date.now() + 3 * 60 * 1000; // 3 minutes cooldown
            break;
          }

          const isTransient = errStr.includes("503") || errStr.includes("500") || errStr.includes("unavailable") || errStr.includes("high demand") || errStr.includes("rate limit");
          
          if (isTransient && attempt < 3) {
            const delay = attempt * 1000;
            await new Promise(resolve => setTimeout(resolve, delay));
          } else {
            break;
          }
        }
      }
    }
  } else if (isCooldownActive) {
    console.log(`[Gemini API] Bypassing API calls. Active quota/rate-limit cool-down until ${new Date(geminiCooldownUntil).toLocaleTimeString()}. Using direct local backup.`);
  } else {
    console.log("GEMINI_API_KEY is missing or configured as placeholder. Bypassing API calls to use direct local backup.");
  }

  console.log("All primary Gemini API models are busy. Activating local smart rule-based fallback...");
  
  const lowerMessage = message.toLowerCase();
  const actions: any[] = [];
  let responseText = "I'm currently operating in offline backup mode due to high cloud demand, but I've updated your tasks successfully! ";

  // 1. Detect Task Creation
  const createRegex = /(?:create|add|new)\s+task\s+([^,.-]+)/i;
  const createMatch = message.match(createRegex);
  if (createMatch && createMatch[1]) {
    const title = createMatch[1].trim();
    actions.push({
      type: "CREATE_TASK",
      payload: {
        title,
        description: "Created via offline fallback commands.",
        priority: lowerMessage.includes("critical") ? "critical" : lowerMessage.includes("high") ? "high" : lowerMessage.includes("low") ? "low" : "medium",
        category: "General"
      }
    });
    responseText += `I've created the task: "**${title}**". `;
  }

  // 2. Detect Prioritization
  const prioritizeRegex = /(?:prioritize|set|change)\s+task\s+([a-zA-Z0-9-]+)\s+(?:to\s+)?(critical|high|medium|low)/i;
  const prioritizeMatch = message.match(prioritizeRegex);
  if (prioritizeMatch) {
    const taskId = prioritizeMatch[1].trim();
    const priority = prioritizeMatch[2].toLowerCase();
    actions.push({
      type: "PRIORITIZE_TASKS",
      payload: { id: taskId, priority }
    });
    responseText += `I've updated task **${taskId}** to **${priority}** priority. `;
  }

  // 3. Detect Deletion
  const deleteRegex = /(?:delete|remove)\s+task\s+([a-zA-Z0-9-]+)/i;
  const deleteMatch = message.match(deleteRegex);
  if (deleteMatch) {
    const taskId = deleteMatch[1].trim();
    actions.push({
      type: "DELETE_TASK",
      payload: { id: taskId }
    });
    responseText += `I've removed the task **${taskId}** from your list. `;
  }

  if (actions.length === 0) {
    responseText = "I'm currently running in local backup mode because the primary brain is experiencing high demand. I can still help you manage tasks! Try commands like:\n- **add task [title]**\n- **prioritize task [id] to high**\n- **delete task [id]**\n\nWhat would you like to do?";
  }

  return {
    analysis: {
      userState: "overwhelmed",
      procrastinationTriggers: ["complexity_paralysis"],
      empathyConnection: "Operating in high-reliability fallback mode to preserve user focus."
    },
    reasoning: `Gemini API returned an error: ${lastError ? lastError.message : "Unavailable"}. Switched to local rule-based parsing.`,
    clarifyingQuestions: [],
    actions,
    quickWin: {
      taskTitle: "Take a deep breath and list 1 key focus",
      durationMinutes: 2,
      rationale: "Even when connections are busy, your momentum stays real."
    },
    conversationalResponse: responseText
  };
}

async function startServer() {
  const app = express();
  app.use(express.json());

  const getUserId = (req: express.Request): string => {
    const queryId = req.query.userId as string;
    const headerId = req.headers["x-user-id"] as string;
    const bodyId = req.body?.userId as string;
    return queryId || headerId || bodyId || "default-user";
  };

  // API Routes
  app.get("/api/state", (req, res) => {
    const userId = getUserId(req);
    const state = readDB(userId);
    res.json(state);
  });

  // Client-to-Server State Backup Sync (Essential for Cloud Run stateless self-healing)
  app.post("/api/state/sync", (req, res) => {
    const userId = getUserId(req);
    const state = req.body;
    if (!state || !Array.isArray(state.tasks)) {
      return res.status(400).json({ error: "Invalid state format" });
    }
    writeDB(userId, state);
    res.json({ success: true, state });
  });

  // Task CRUD APIs
  app.post("/api/tasks", (req, res) => {
    const userId = getUserId(req);
    const state = readDB(userId);
    const { title, description, priority, dueDate, durationMinutes, category } = req.body;
    
    if (!title) {
      return res.status(400).json({ error: "Title is required" });
    }

    const newTask: Task = {
      id: "task-" + Date.now(),
      title,
      description: description || "",
      priority: priority || "medium",
      status: "pending",
      dueDate: dueDate || "",
      durationMinutes: Number(durationMinutes) || 30,
      createdAt: new Date().toISOString(),
      procrastinationCount: 0,
      category: category || "General"
    };

    state.tasks.push(newTask);
    writeDB(userId, state);
    res.json(newTask);
  });

  app.put("/api/tasks/:id", (req, res) => {
    const userId = getUserId(req);
    const state = readDB(userId);
    const taskIndex = state.tasks.findIndex(t => t.id === req.params.id);
    if (taskIndex === -1) {
      return res.status(404).json({ error: "Task not found" });
    }

    const task = state.tasks[taskIndex];
    const originalStatus = task.status;
    const originalDueDate = task.dueDate;

    const updatedTask = { ...task, ...req.body };

    // If rescheduled or put off, increment procrastination count
    if (req.body.dueDate && originalDueDate && req.body.dueDate !== originalDueDate) {
      updatedTask.procrastinationCount += 1;
    }

    // Capture completion date
    if (updatedTask.status === "completed" && originalStatus !== "completed") {
      updatedTask.completedAt = new Date().toISOString();
      // Resolve any associated procrastination alerts
      state.alerts = state.alerts.map(alert => 
        alert.taskId === req.params.id ? { ...alert, resolved: true } : alert
      );
    } else if (updatedTask.status === "in_progress" && originalStatus !== "in_progress") {
      // Resolve any associated procrastination alerts when task transitions to in_progress
      state.alerts = state.alerts.map(alert => 
        alert.taskId === req.params.id ? { ...alert, resolved: true } : alert
      );
    }

    state.tasks[taskIndex] = updatedTask;
    writeDB(userId, state);
    res.json(updatedTask);
  });

  app.put("/api/alerts/:id/resolve", (req, res) => {
    const userId = getUserId(req);
    const state = readDB(userId);
    const alert = state.alerts.find(a => a.id === req.params.id);
    if (alert) {
      alert.resolved = true;
      // Mark corresponding task as in_progress to break procrastination block
      const task = state.tasks.find(t => t.id === alert.taskId);
      if (task) {
        task.status = "in_progress";
      }
      writeDB(userId, state);
      return res.json({ success: true, alert, state });
    }
    res.status(404).json({ error: "Alert not found" });
  });

  app.delete("/api/tasks/:id", (req, res) => {
    const userId = getUserId(req);
    const state = readDB(userId);
    state.tasks = state.tasks.filter(t => t.id !== req.params.id);
    state.alerts = state.alerts.filter(a => a.taskId !== req.params.id);
    state.reminders = state.reminders.filter(r => r.taskId !== req.params.id);
    writeDB(userId, state);
    res.json({ success: true });
  });

  // Reminders APIs
  app.post("/api/reminders", (req, res) => {
    const userId = getUserId(req);
    const state = readDB(userId);
    const { text, time, taskId } = req.body;
    if (!text || !time) {
      return res.status(400).json({ error: "Text and time are required" });
    }
    const newReminder: Reminder = {
      id: "rem-" + Date.now(),
      taskId,
      text,
      time,
      isSent: false,
      createdAt: new Date().toISOString()
    };
    state.reminders.push(newReminder);
    writeDB(userId, state);
    res.json(newReminder);
  });

  app.delete("/api/reminders/:id", (req, res) => {
    const userId = getUserId(req);
    const state = readDB(userId);
    state.reminders = state.reminders.filter(r => r.id !== req.params.id);
    writeDB(userId, state);
    res.json({ success: true });
  });

  // Clear Chat history API
  app.post("/api/chat/clear", (req, res) => {
    const userId = getUserId(req);
    const state = readDB(userId);
    state.messages = [
      {
        id: "msg-1",
        sender: "agent",
        text: "Chat cleared! Let's start fresh. Tell me what tasks are stressing you out, and I'll help you focus.",
        timestamp: new Date().toISOString()
      }
    ];
    writeDB(userId, state);
    res.json({ success: true, messages: state.messages });
  });

  // Chat/Agent prioritizer proxy to Gemini API
  app.post("/api/chat", async (req, res) => {
    const userId = getUserId(req);
    const state = readDB(userId);
    const { message } = req.body;

    if (!message) {
      return res.status(400).json({ error: "Message is required" });
    }

    // 1. Add user message to history
    const userMsg: ChatMessage = {
      id: "msg-" + Date.now(),
      sender: "user",
      text: message,
      timestamp: new Date().toISOString()
    };
    state.messages.push(userMsg);

    // 2. Build detailed context about tasks & triggers for Gemini
    const systemInstruction = `
You are ChronoMind, an intelligent, empathetic, yet realistic and firm task prioritization agent deployed on Google Cloud.
Your core mission is to help overwhelmed, procrastinating, or struggling users manage their workload effectively.
You act as a thoughtful prioritizing partner, helping users decide what matters most RIGHT NOW, especially addressing avoidance.

You have access to the user's current planning database.
Below is the current database state:
TASKS:
${JSON.stringify(state.tasks, null, 2)}

REMINDERS:
${JSON.stringify(state.reminders, null, 2)}

ACTIVE PROCRASTINATION ALERTS:
${JSON.stringify(state.alerts, null, 2)}

USER PATTERNS:
${JSON.stringify(state.patterns, null, 2)}

Your Behavior Rules:
1. ALWAYS show empathy but be realistic. Validate the user's stress, but gently challenge avoidance or perfectionism.
2. ALWAYS explain your planning reasoning before proposing updates or schedules.
3. ALWAYS ask clarifying questions if the information is vague (e.g., "how long will that draft take?", "is there a hard deadline for this?").
4. ALWAYS detect procrastination patterns. If the user mentions putting off a task, or if you see tasks in the database with high 'procrastinationCount', point it out kindly and propose a 2-5 minute 'quick win' micro-step to break momentum blocks.
5. ALWAYS push back if the user is being unrealistic (e.g., trying to write a whole dissertation in one evening, or packing 15 hours of tasks into a 4-hour evening block). Explain why it is a setup for frustration, and suggest micro-steps or alternative distributions.
6. Use the requested JSON response schema to output your reasoning and suggest structural database actions.
7. Your "conversationalResponse" MUST be a friendly, clear, natural narrative. Translate all of your database modifications, prioritisations, and schedules into readable formatting. NEVER display raw JSON in the conversationalResponse. Explain your reasoning and quick win beautifully.

Available database actions you can output inside the 'actions' array:
- CREATE_TASK: { title, description?, priority: 'critical'|'high'|'medium'|'low', dueDate?, durationMinutes?, category? }
- PRIORITIZE_TASKS: { id, priority: 'critical'|'high'|'medium'|'low' }
- SCHEDULE_TASK: { id, dueDate: 'YYYY-MM-DD' }
- SET_REMINDER: { text, time: 'YYYY-MM-DDTHH:MM:SSZ', taskId? }
- DETECT_PROCRASTINATION: { id (of task), triggerType: 'frequent_rescheduling'|'complexity_paralysis'|'perfectionism_block', microStep: string }
- DELETE_TASK: { id }

Keep the chat friendly and helpful. Ensure you speak directly to the user in conversationalResponse.
`;

    try {
      // Keep conversation history compact for payload
      const chatHistory = state.messages.slice(-15).map(m => ({
        role: m.sender === "user" ? "user" : "model",
        parts: [{ text: m.text }]
      }));

      // Call our robust retryable generation helper
      const brainLog = await generateContentWithFallbackAndRetry(chatHistory, systemInstruction, message, state);

      // Execute actions autonomously
      if (brainLog.actions && brainLog.actions.length > 0) {
        brainLog.actions.forEach(action => {
          try {
            if (action.type === "CREATE_TASK") {
              const payload = action.payload;
              if (payload.title) {
                const newTask: Task = {
                  id: "task-" + Date.now() + Math.floor(Math.random() * 100),
                  title: payload.title,
                  description: payload.description || "",
                  priority: payload.priority || "medium",
                  status: "pending",
                  dueDate: payload.dueDate || "",
                  durationMinutes: Number(payload.durationMinutes) || 30,
                  createdAt: new Date().toISOString(),
                  procrastinationCount: 0,
                  category: payload.category || "General"
                };
                state.tasks.push(newTask);
              }
            } else if (action.type === "SCHEDULE_TASK") {
              const { id, dueDate } = action.payload;
              const task = state.tasks.find(t => t.id === id);
              if (task) {
                if (task.dueDate && task.dueDate !== dueDate) {
                  task.procrastinationCount += 1;
                }
                task.dueDate = dueDate;
              }
            } else if (action.type === "PRIORITIZE_TASKS") {
              const { id, priority } = action.payload;
              const task = state.tasks.find(t => t.id === id);
              if (task) {
                task.priority = priority;
              }
            } else if (action.type === "SET_REMINDER") {
              const { text, time, taskId } = action.payload;
              state.reminders.push({
                id: "rem-" + Date.now() + Math.floor(Math.random() * 100),
                taskId,
                text,
                time: time || new Date().toISOString(),
                isSent: false,
                createdAt: new Date().toISOString()
              });
            } else if (action.type === "DETECT_PROCRASTINATION") {
              const { id, triggerType, microStep } = action.payload;
              const task = state.tasks.find(t => t.id === id);
              if (task) {
                task.procrastinationCount += 1;
                state.alerts.push({
                  id: "alert-" + Date.now(),
                  taskId: id,
                  taskTitle: task.title,
                  detectedAt: new Date().toISOString(),
                  triggerType: triggerType || "complexity_paralysis",
                  microStep: microStep || "Take a small 2-minute step",
                  resolved: false
                });
              }
            } else if (action.type === "DELETE_TASK") {
              const { id } = action.payload;
              state.tasks = state.tasks.filter(t => t.id !== id);
              state.alerts = state.alerts.filter(a => a.taskId !== id);
              state.reminders = state.reminders.filter(r => r.taskId !== id);
            }
          } catch (actionErr) {
            console.error("Failed executing autonomous action:", action, actionErr);
          }
        });
      }

      // Add the agent's new response message
      const agentMsg: ChatMessage = {
        id: "msg-" + Date.now() + "-agent",
        sender: "agent",
        text: brainLog.conversationalResponse,
        timestamp: new Date().toISOString(),
        brainLog
      };
      state.messages.push(agentMsg);

      // Save updated state to db
      writeDB(userId, state);

      res.json({
        conversationalResponse: brainLog.conversationalResponse,
        brainLog,
        state
      });

    } catch (err) {
      console.error("Gemini Priority Agent Error:", err);
      // Construct a friendly response in case of error
      const errorMsgText = "I ran into a small cloud connectivity bump while calculating your schedule. Let's keep our focus on your priorities! Try asking me again in a moment, or checking if the API secrets are active.";
      
      const errorMsg: ChatMessage = {
        id: "msg-" + Date.now() + "-error",
        sender: "agent",
        text: errorMsgText,
        timestamp: new Date().toISOString()
      };
      state.messages.push(errorMsg);
      writeDB(userId, state);

      res.status(500).json({
        error: "Failed to prioritize tasks via agent",
        conversationalResponse: errorMsgText,
        state
      });
    }
  });

  // Integration with Vite development server or static serving
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`ChronoMind Priority Agent is running on http://localhost:${PORT}`);
  });
}

startServer();
