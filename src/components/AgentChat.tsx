import React, { useState, useRef, useEffect } from 'react';
import { ChatMessage, BrainLog } from '../types';
import { 
  Send, Sparkles, User, Brain, AlertTriangle, 
  Play, HelpCircle, Activity, ChevronDown, ChevronUp, RefreshCw, Trash2 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface AgentChatProps {
  messages: ChatMessage[];
  loading: boolean;
  onSendMessage: (text: string) => void;
  onClearChat: () => void;
  isDark?: boolean;
}

export default function AgentChat({ 
  messages, 
  loading, 
  onSendMessage,
  onClearChat,
  isDark = false
}: AgentChatProps) {
  const [inputValue, setInputValue] = useState('');
  const [expandedLogId, setExpandedLogId] = useState<string | null>("msg-1"); // Expand the initial message by default
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim() || loading) return;
    onSendMessage(inputValue);
    setInputValue('');
  };

  const toggleLog = (msgId: string) => {
    if (expandedLogId === msgId) {
      setExpandedLogId(null);
    } else {
      setExpandedLogId(msgId);
    }
  };

  // Convert text formatting (bullet points, bold tags) to nice HTML/JSX
  const formatMessageText = (text: string) => {
    return text.split('\n').map((paragraph, idx) => {
      if (!paragraph.trim()) return <div key={idx} className="h-2" />;
      
      // Check for bullet list item
      if (paragraph.trim().startsWith('- ') || paragraph.trim().startsWith('* ')) {
        const cleanItem = paragraph.trim().replace(/^[-*]\s+/, '');
        return (
          <li key={idx} className={`ml-4 list-disc text-xs sm:text-sm leading-relaxed font-sans mb-1 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
            {parseBoldText(cleanItem)}
          </li>
        );
      }
      
      return (
        <p key={idx} className={`text-xs sm:text-sm leading-relaxed font-sans mb-1.5 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
          {parseBoldText(paragraph)}
        </p>
      );
    });
  };

  const parseBoldText = (text: string) => {
    const parts = text.split(/(\*\*.*?\*\*)/g);
    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={i} className={`font-semibold ${isDark ? 'text-white' : 'text-slate-905'}`}>{part.slice(2, -2)}</strong>;
      }
      return part;
    });
  };

  return (
    <div className={`flex flex-col h-[600px] border rounded-2xl overflow-hidden shadow-xs transition ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`} id="chrono-agent-chat-workspace">
      {/* Chat header */}
      <div className={`border-b px-4 py-3.5 flex items-center justify-between ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
        <div className="flex items-center gap-2">
          <div className="p-2 bg-blue-600 text-white rounded-lg">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className={`font-sans font-bold text-sm uppercase tracking-wide ${isDark ? 'text-slate-100' : 'text-slate-800'}`}>
              ChronoMind
            </h3>
            <p className="text-[10px] font-mono text-emerald-600 flex items-center gap-1 font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              PRIORITIZER ENGINE ACTIVE
            </p>
          </div>
        </div>
        <button 
          onClick={onClearChat}
          className={`p-1.5 transition rounded ${isDark ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-850' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100'}`}
          title="Clear Conversation"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      {/* Messages Feed */}
      <div className={`flex-1 overflow-y-auto p-4 space-y-4 ${isDark ? 'bg-slate-950/40' : 'bg-slate-50/30'}`}>
        {messages.map((msg) => {
          const isAgent = msg.sender === 'agent';
          const hasLog = !!msg.brainLog;
          const isLogExpanded = expandedLogId === msg.id;

          return (
            <div 
              key={msg.id} 
              className={`flex flex-col ${isAgent ? 'items-start' : 'items-end'} max-w-[92%] sm:max-w-[85%] ${isAgent ? 'mr-auto' : 'ml-auto'}`}
            >
              {/* Message bubble */}
              <div className="flex items-start gap-2.5">
                {isAgent && (
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 border ${isDark ? 'bg-blue-950/60 border-blue-900/80 text-blue-400' : 'bg-blue-50 border-blue-100 text-blue-600'}`}>
                    <Brain className="w-4 h-4" />
                  </div>
                )}
                
                <div className={`rounded-2xl p-3.5 sm:p-4 ${
                  isAgent 
                    ? isDark 
                      ? 'bg-slate-900 border border-slate-800 text-slate-100 shadow-2xs rounded-tl-none' 
                      : 'bg-white border border-slate-200/95 shadow-2xs rounded-tl-none text-slate-800' 
                    : 'bg-blue-600 text-white rounded-tr-none shadow-xs'
                }`}>
                  {isAgent ? (
                    <div className="space-y-1.5">{formatMessageText(msg.text)}</div>
                  ) : (
                    <p className="text-xs sm:text-sm text-slate-100 leading-relaxed font-sans">{msg.text}</p>
                  )}
                  <span className={`block text-[9px] font-mono mt-2 ${isAgent ? (isDark ? 'text-slate-500' : 'text-slate-400') : 'text-blue-200'} text-right`}>
                    {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>

                {!isAgent && (
                  <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>

            </div>
          );
        })}

        {loading && (
          <div className="flex items-start gap-2.5 max-w-[85%]">
            <div className={`w-8 h-8 rounded-full border flex items-center justify-center animate-spin ${isDark ? 'bg-blue-950/60 border-blue-900/85 text-blue-400' : 'bg-blue-50 border-blue-100 text-blue-600'}`}>
              <RefreshCw className="w-4 h-4" />
            </div>
            <div className={`rounded-2xl rounded-tl-none p-4 flex items-center gap-2 border shadow-2xs ${isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-500'}`}>
              <span className={`text-xs italic font-semibold ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>ChronoMind is formulating priorities...</span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Message input bar */}
      <form onSubmit={handleSubmit} className={`border-t p-3 flex gap-2 ${isDark ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white'}`}>
        <input
          type="text"
          value={inputValue}
          onChange={e => setInputValue(e.target.value)}
          placeholder="e.g. 'I'm procrastinating on my business report, help me break the barrier'..."
          disabled={loading}
          className={`flex-1 rounded-xl px-4 py-2.5 text-xs sm:text-sm placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-600 disabled:opacity-60 border ${isDark ? 'bg-slate-950 border-slate-800 text-slate-100 focus:bg-slate-950 focus:ring-blue-500' : 'bg-slate-50 border-slate-200 text-slate-800 focus:bg-white'}`}
          id="chat-user-input"
        />
        <button
          type="submit"
          disabled={!inputValue.trim() || loading}
          className="p-2.5 bg-blue-600 hover:bg-blue-700 text-white transition rounded-xl flex items-center justify-center disabled:opacity-40 shrink-0 shadow-xs"
          id="chat-send-btn"
        >
          <Send className="w-4.5 h-4.5" />
        </button>
      </form>
    </div>
  );
}
