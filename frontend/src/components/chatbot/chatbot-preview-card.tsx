'use client';

import { useState } from 'react';
import { Eye, EyeOff, Bot, Send, User } from 'lucide-react';

interface ChatbotPreviewCardProps {
  title: string;
  placeholder: string;
  welcomeMessage: string;
  primaryColor: string;
}

export default function ChatbotPreviewCard({
  title, placeholder, welcomeMessage, primaryColor
}: ChatbotPreviewCardProps) {
  const [showPreview, setShowPreview] = useState(false);

  return (
    <div className="bg-card border border-border rounded-2xl p-6 shadow-sm flex flex-col">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Eye className="w-5 h-5 text-slate-500" />
          <h2 className="font-semibold text-foreground">Preview</h2>
        </div>
        <button
          onClick={() => setShowPreview(!showPreview)}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors"
        >
          {showPreview ? (
            <>
              <EyeOff className="w-4 h-4" />
              Hide Preview
            </>
          ) : (
            <>
              <Eye className="w-4 h-4" />
              Show Preview
            </>
          )}
        </button>
      </div>

      <div className="flex flex-col items-center justify-center min-h-[400px] border-2 border-dashed border-border rounded-xl bg-slate-50/50 dark:bg-slate-900/50 overflow-hidden relative py-8">
        {!showPreview ? (
          <div className="flex flex-col items-center text-slate-400 dark:text-slate-500">
            <Bot className="w-12 h-12 mb-3 opacity-50" />
            <p className="text-sm font-medium">Click "Show Preview" to see your chatbot</p>
          </div>
        ) : (
          <div 
            className="w-full max-w-[400px] bg-background shadow-xl rounded-2xl overflow-hidden flex flex-col border border-border"
            style={{ height: '500px' }}
          >
            {/* Chatbot Header */}
            <div 
              className="px-4 py-4 flex items-center gap-3 text-white"
              style={{ backgroundColor: primaryColor || '#8b5cf6' }}
            >
              <div className="bg-white/20 p-1.5 rounded-lg">
                <Bot className="w-5 h-5" />
              </div>
              <span className="font-semibold truncate">{title || 'AI Assistant'}</span>
            </div>

            {/* Chatbot Messages Area */}
            <div className="flex-1 p-4 overflow-y-auto bg-slate-50 dark:bg-slate-900 flex flex-col gap-4">
              <div className="flex gap-3 max-w-[85%]">
                <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center flex-shrink-0">
                  <Bot className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                </div>
                <div className="bg-white dark:bg-slate-800 border border-border p-3 rounded-2xl rounded-tl-sm text-sm text-foreground shadow-sm">
                  {welcomeMessage || 'Hello! How can I help you today?'}
                </div>
              </div>
            </div>

            {/* Chatbot Input Area */}
            <div className="p-3 border-t border-border bg-background">
              <div className="relative flex items-center">
                <input
                  type="text"
                  placeholder={placeholder || 'Ask me anything...'}
                  className="w-full pl-4 pr-12 py-3 bg-slate-50 dark:bg-slate-900 border border-border rounded-xl text-sm focus:outline-none focus:ring-2"
                  style={{ '--tw-ring-color': primaryColor || '#8b5cf6' } as React.CSSProperties}
                  disabled
                />
                <button 
                  className="absolute right-2 p-1.5 rounded-lg text-white transition-opacity hover:opacity-90"
                  style={{ backgroundColor: primaryColor || '#8b5cf6' }}
                  disabled
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
