'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useProjectStore } from '@/hooks/useProjectStore';
import { useAuthStore } from '@/hooks/useAuthStore';
import { usePersistedSettings } from '@/hooks/useSettingsStore';
import { Settings2, Send, MessageSquare, AlertCircle, ChevronDown, ChevronRight, FileText } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

type Citation = {
  chunk_id: string;
  doc_id: string;
  doc_name: string;
  chunk_index: number;
};

type Message = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: Citation[];
};

const CitationCard = ({ citation, index }: { citation: Citation; index: number }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="bg-white dark:bg-slate-900 rounded-md border border-slate-200 dark:border-slate-700 overflow-hidden">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-3 py-2 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 inset-ring"
      >
        <div className="flex items-center gap-2 overflow-hidden">
          <span className="flex-shrink-0 w-5 h-5 rounded bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-400 text-xs font-bold flex items-center justify-center">
            {index + 1}
          </span>
          <FileText className="w-3.5 h-3.5 flex-shrink-0 text-slate-400" />
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate">
            {citation.doc_name}
          </span>
        </div>
        {isOpen ? (
          <ChevronDown className="w-4 h-4 text-slate-400 flex-shrink-0" />
        ) : (
          <ChevronRight className="w-4 h-4 text-slate-400 flex-shrink-0" />
        )}
      </button>
      
      {isOpen && (
        <div className="px-3 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
          <div className="flex justify-between items-center text-[10px] text-slate-500 font-mono mb-1">
            <span>Chunk: {citation.chunk_index}</span>
            <span className="truncate ml-2" title={citation.chunk_id}>ID: {citation.chunk_id.substring(0, 8)}...</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default function ChatPage() {
  const { selectedProjectId } = useProjectStore();
  const { isAuthenticated, isLoading } = useAuthStore();
  const { settings } = usePersistedSettings();
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputValue(e.target.value);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const sendMessage = async () => {
    if (!inputValue.trim() || !selectedProjectId || isSending) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: inputValue.trim(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputValue('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
    setIsSending(true);

    try {
      const history = messages.map(m => ({ role: m.role, content: m.content }));

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMessage.content,
          projectId: selectedProjectId,
          history: history,
          top_k: settings.topK,
          temperature: settings.temperature,
          system_prompt: settings.systemPrompt,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        const errMsg = errData.error || errData.detail || 'Failed to fetch response';
        if (res.status === 403 || res.status === 429 || errMsg.toLowerCase().includes('limit')) {
          alert('Your free limit exceeded to proceed with upgrade to premium');
        }
        throw new Error(errMsg);
      }
      
      const data = await res.json();
      
      // Dispatch event to update sidebar usage
      window.dispatchEvent(new Event('usageUpdated'));

      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: data.role,
          content: data.content,
          citations: data.citations,
        },
      ]);
    } catch (error: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: `Sorry, I encountered an error: ${error.message || 'Failed to fetch an answer.'}`,
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  if (isLoading) {
    return <div className="p-8 text-center">Loading...</div>;
  }

  if (!isAuthenticated) {
    return <div className="p-8 text-center text-red-500">Authentication Required</div>;
  }

  if (!selectedProjectId) {
    return (
      <div className="space-y-6 w-full">
        <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 p-4 rounded-xl flex items-start gap-3">
          <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
          <p className="text-sm font-medium">Please select a project from the top navigation to start chatting.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] w-full">
      {/* Header Card */}
      <div className="bg-card border border-border rounded-xl shadow-sm p-4 flex items-center justify-between flex-shrink-0 z-10">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-600 flex items-center justify-center shadow-inner">
            <MessageSquare className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">AI Chat</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">Chat with your documents using GPT</p>
          </div>
        </div>
        <button className="p-2 text-slate-500 hover:text-foreground hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors focus:outline-none">
          <Settings2 className="w-5 h-5" />
        </button>
      </div>

      {/* Main Chat Container */}
      <div className="flex-1 flex flex-col bg-card border border-border rounded-xl mt-4 overflow-hidden relative shadow-sm">
        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto opacity-75">
              <div className="w-16 h-16 bg-indigo-50 dark:bg-indigo-900/20 rounded-2xl flex items-center justify-center mb-6">
                <MessageSquare className="w-8 h-8 text-indigo-600 dark:text-indigo-400" />
              </div>
              <h2 className="text-xl font-bold text-foreground mb-2">Start a Conversation</h2>
              <p className="text-slate-500 dark:text-slate-400">
                Ask questions about your documents and get AI-powered answers with source citations.
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl px-5 py-3.5 ${
                    msg.role === 'user'
                      ? 'bg-indigo-600 text-white rounded-br-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-foreground rounded-bl-sm border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div className="prose prose-sm dark:prose-invert max-w-none">
                    <ReactMarkdown>{msg.content}</ReactMarkdown>
                  </div>
                </div>
              </div>
            ))
          )}
          {isSending && (
            <div className="flex justify-start">
              <div className="bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl rounded-bl-sm px-5 py-4 flex items-center gap-2">
                <div className="w-2 h-2 bg-indigo-600 dark:bg-indigo-400 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                <div className="w-2 h-2 bg-indigo-600 dark:bg-indigo-400 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                <div className="w-2 h-2 bg-indigo-600 dark:bg-indigo-400 rounded-full animate-bounce"></div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="p-4 border-t border-border bg-card">
          <div className="relative flex items-end gap-2 bg-background border border-border rounded-xl focus-within:ring-2 focus-within:ring-indigo-500/50 focus-within:border-indigo-500 transition-all shadow-sm">
            <textarea
              ref={textareaRef}
              value={inputValue}
              onChange={handleInput}
              onKeyDown={handleKeyDown}
              placeholder="Ask a question..."
              className="flex-1 max-h-48 min-h-[56px] py-4 pl-4 pr-12 bg-transparent text-foreground placeholder:text-slate-400 focus:outline-none resize-none leading-relaxed"
              rows={1}
            />
            <button
              onClick={sendMessage}
              disabled={!inputValue.trim() || isSending}
              className="absolute right-2 bottom-2 p-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Send className="w-5 h-5" />
            </button>
          </div>
          <div className="flex justify-between items-center mt-2 px-2">
            <p className="text-xs text-slate-400 dark:text-slate-500 font-medium">
              Press Enter to send • Shift+Enter for new line
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
