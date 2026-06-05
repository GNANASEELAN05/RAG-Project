'use client';

import React, { useState, useRef, useEffect, use } from 'react';
import { Bot, Send, FileText, ChevronDown, ChevronRight } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { useSearchParams } from 'next/navigation';

type Citation = {
  chunk_id: string;
  doc_id: string;
  doc_name: string;
  chunk_index: number;
};

type Message = {
  id: string;
  role: 'user' | 'bot' | 'error';
  content: string;
  citations?: Citation[];
};

const CitationCard = ({ citation, index }: { citation: Citation; index: number }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="bg-white dark:bg-slate-800 rounded-md border border-slate-200 dark:border-slate-700 overflow-hidden text-left mt-2">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-3 py-2 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors focus:outline-none"
      >
        <div className="flex items-center gap-2 overflow-hidden">
          <span className="flex-shrink-0 w-4 h-4 rounded bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-400 text-[10px] font-bold flex items-center justify-center">
            {index + 1}
          </span>
          <FileText className="w-3 h-3 flex-shrink-0 text-slate-400" />
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate">
            {citation.doc_name}
          </span>
        </div>
        {isOpen ? (
          <ChevronDown className="w-3 h-3 text-slate-400 flex-shrink-0" />
        ) : (
          <ChevronRight className="w-3 h-3 text-slate-400 flex-shrink-0" />
        )}
      </button>
      
      {isOpen && (
        <div className="px-3 py-2 border-t border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
          <div className="flex justify-between items-center text-[10px] text-slate-500 font-mono mb-1">
            <span>Chunk: {citation.chunk_index}</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default function WidgetChatPage({ params }: { params: Promise<{ apiKey: string }> }) {
  const resolvedParams = use(params);
  const searchParams = useSearchParams();
  const title = searchParams.get('title') || 'AI Assistant';
  const welcomeMessage = searchParams.get('welcomeMessage') || 'Hello! How can I help you today?';
  const placeholder = searchParams.get('placeholder') || 'Ask me anything...';
  const primaryColor = searchParams.get('color') || '#8b5cf6';
  const chunks = searchParams.get('chunks') ? parseInt(searchParams.get('chunks')!) : 5;
  const temp = searchParams.get('temp') ? parseFloat(searchParams.get('temp')!) : 0.7;
  const apiKey = resolvedParams.apiKey;

  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: 'bot',
      content: welcomeMessage,
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [sessionId, setSessionId] = useState<string>('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      let sid = sessionStorage.getItem('widget_session_id');
      if (!sid) {
        sid = 'ws_' + Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
        sessionStorage.setItem('widget_session_id', sid);
      }
      setSessionId(sid);
    }
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, isSending]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      sendMessage();
    }
  };

  const sendMessage = async () => {
    if (!inputValue.trim() || isSending) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: inputValue.trim(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputValue('');
    setIsSending(true);

    try {
      const backendUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';
      const res = await fetch(`${backendUrl}/public/widget/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: apiKey,
          message: userMessage.content,
          session_id: sessionId,
          history: messages.slice(1).map(m => ({ role: m.role, content: m.content })),
          top_k: chunks,
          temperature: temp
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to fetch response');
      }
      
      const data = await res.json();

      if (data.success) {
        setMessages((prev) => [
          ...prev,
          {
            id: (Date.now() + 1).toString(),
            role: 'bot',
            content: data.answer,
            citations: data.sources,
          },
        ]);
      } else {
        throw new Error(data.detail || 'Error');
      }
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: 'error',
          content: 'Sorry, I encountered an error while trying to fetch an answer.',
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="flex flex-col h-screen w-full bg-slate-50 dark:bg-slate-900 overflow-hidden font-sans">
      {/* Header */}
      <div 
        className="px-4 py-4 flex items-center gap-3 text-white flex-shrink-0 shadow-sm z-10"
        style={{ backgroundColor: primaryColor }}
      >
        <div className="bg-white/20 p-1.5 rounded-lg flex items-center justify-center">
          <Bot className="w-5 h-5" />
        </div>
        <span className="font-semibold truncate text-sm">{title}</span>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} w-full`}
          >
            {msg.role === 'bot' || msg.role === 'error' ? (
              <div className="flex gap-2 max-w-[85%]">
                <div 
                  className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-1"
                  style={{ backgroundColor: primaryColor + '20', color: primaryColor }}
                >
                  <Bot className="w-4 h-4" />
                </div>
                <div 
                  className={`border p-3 rounded-2xl rounded-tl-sm text-sm shadow-sm ${
                    msg.role === 'error' 
                      ? 'bg-red-50 border-red-100 text-red-800 dark:bg-red-900/20 dark:border-red-900/50 dark:text-red-200' 
                      : 'bg-white border-slate-200 text-slate-800 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200'
                  }`}
                >
                  <div className="prose prose-sm dark:prose-invert max-w-none leading-relaxed prose-p:my-1 prose-headings:my-2 prose-ul:my-1 prose-li:my-0">
                    <ReactMarkdown>{msg.content}</ReactMarkdown>
                  </div>
                </div>
              </div>
            ) : (
              <div 
                className="max-w-[85%] rounded-2xl rounded-br-sm px-4 py-2.5 text-sm shadow-sm text-white"
                style={{ backgroundColor: primaryColor }}
              >
                {msg.content}
              </div>
            )}
          </div>
        ))}
        {isSending && (
          <div className="flex justify-start w-full">
             <div className="flex gap-2 max-w-[85%]">
                <div 
                  className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-1"
                  style={{ backgroundColor: primaryColor + '20', color: primaryColor }}
                >
                  <Bot className="w-4 h-4" />
                </div>
                <div className="bg-white border border-slate-200 dark:bg-slate-800 dark:border-slate-700 p-3 rounded-2xl rounded-tl-sm shadow-sm flex items-center gap-1.5 h-10">
                  <div className="w-1.5 h-1.5 rounded-full animate-bounce [animation-delay:-0.3s]" style={{ backgroundColor: primaryColor }}></div>
                  <div className="w-1.5 h-1.5 rounded-full animate-bounce [animation-delay:-0.15s]" style={{ backgroundColor: primaryColor }}></div>
                  <div className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ backgroundColor: primaryColor }}></div>
                </div>
             </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex-shrink-0">
        <div className="relative flex items-center">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            className="w-full pl-4 pr-12 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-1 text-slate-800 dark:text-slate-200 transition-shadow"
            style={{ '--tw-ring-color': primaryColor } as React.CSSProperties}
          />
          <button 
            onClick={sendMessage}
            disabled={!inputValue.trim() || isSending}
            className="absolute right-1.5 p-1.5 rounded-lg text-white transition-opacity hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ backgroundColor: primaryColor }}
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
