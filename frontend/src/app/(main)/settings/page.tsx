'use client';

import React, { useState, useEffect } from 'react';
import { usePersistedSettings } from '@/hooks/useSettingsStore';
import { Settings, Database, Info, Hash, Check, X, Thermometer, Zap, Terminal, Key, Cpu, Eye, EyeOff } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/Card';

export default function SettingsPage() {
  const { settings, updateSettings, mounted } = usePersistedSettings();

  // Local state for sliders and textarea so changes are only applied on clicking 'Apply Changes'
  const [localTopK, setLocalTopK] = useState(5);
  const [localTemp, setLocalTemp] = useState(0.7);
  const [localSystemPrompt, setLocalSystemPrompt] = useState('');

  // Local state for custom user API key and LLM provider settings
  const [localApiKey, setLocalApiKey] = useState('');
  const [localProvider, setLocalProvider] = useState('default');
  const [localModel, setLocalModel] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [originalApiSettings, setOriginalApiSettings] = useState({ apiKey: '', provider: 'default', model: '' });
  const [popup, setPopup] = useState<{ isOpen: boolean; title: string; message: string; type: 'success' | 'error' }>({
    isOpen: false,
    title: '',
    message: '',
    type: 'success'
  });

  // Sync local state when store is hydrated/updated
  useEffect(() => {
    if (mounted) {
      setLocalTopK(settings.topK);
      setLocalTemp(settings.temperature);
      setLocalSystemPrompt(settings.systemPrompt || '');
    }
  }, [mounted, settings.topK, settings.temperature, settings.systemPrompt]);

  // Fetch custom user API settings from backend on mount
  useEffect(() => {
    const fetchUserSettings = async () => {
      try {
        const { apiClient } = await import('@/lib/api');
        const response = await apiClient.get('/auth/me');
        if (response.data) {
          const key = response.data.custom_api_key || '';
          const provider = response.data.custom_llm_provider || 'default';
          const model = response.data.custom_llm_model || '';
          setLocalApiKey(key);
          setLocalProvider(provider);
          setLocalModel(model);
          setOriginalApiSettings({ apiKey: key, provider, model });
        }
      } catch (error) {
        console.error('Failed to load user API settings:', error);
      }
    };
    fetchUserSettings();
  }, []);

  if (!mounted) {
    return (
      <div className="flex justify-center items-center p-24">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
        <span className="ml-3 text-slate-500 font-medium">Loading settings...</span>
      </div>
    );
  }

  const getTemperatureLabel = (temp: number) => {
    if (temp <= 0.2) return 'Precise';
    if (temp >= 0.8) return 'Creative';
    return 'Balanced';
  };

  const getTemperaturePillColor = (temp: number) => {
    if (temp <= 0.2) return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400';
    if (temp >= 0.8) return 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400';
    return 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400';
  };

  const handleTopKChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setLocalTopK(parseInt(e.target.value, 10));
  };

  const handleTempChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setLocalTemp(parseFloat(e.target.value));
  };

  const handleApplyChanges = async () => {
    // 1. Update RAG parameters in local store
    updateSettings({ topK: localTopK, temperature: localTemp, systemPrompt: localSystemPrompt });
    
    // 2. Save Custom LLM provider settings to backend
    try {
      const { apiClient } = await import('@/lib/api');
      const apiResponse = await apiClient.patch('/users/me/settings', {
        custom_api_key: localProvider === 'default' ? null : localApiKey || null,
        custom_llm_provider: localProvider === 'default' ? null : localProvider,
        custom_llm_model: localProvider === 'default' ? null : localModel || null
      });
      if (apiResponse.data) {
        const key = apiResponse.data.custom_api_key || '';
        const provider = apiResponse.data.custom_llm_provider || 'default';
        const model = apiResponse.data.custom_llm_model || '';
        setOriginalApiSettings({ apiKey: key, provider, model });
        setPopup({
          isOpen: true,
          title: 'Success',
          message: 'Settings applied successfully!',
          type: 'success'
        });
      }
    } catch (error: any) {
      console.error('Failed to update API settings:', error);
      setPopup({
        isOpen: true,
        title: 'Error',
        message: 'Failed to update API settings: ' + (error.message || error),
        type: 'error'
      });
    }
  };

  const hasChanges =
    localTopK !== settings.topK ||
    localTemp !== settings.temperature ||
    localSystemPrompt !== (settings.systemPrompt || '') ||
    localApiKey !== originalApiSettings.apiKey ||
    localProvider !== originalApiSettings.provider ||
    localModel !== originalApiSettings.model;

  return (
    <div className="space-y-8 w-full">
      {/* Outer Card */}
      <Card className="shadow-lg border border-slate-200/80 dark:border-slate-800 bg-card rounded-3xl overflow-hidden">
        <CardContent className="p-6 sm:p-10 space-y-10">
          
          {/* Header */}
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-slate-900 dark:bg-slate-800 flex items-center justify-center shadow-md">
              <Settings className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground">Search Parameters</h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Configure retrieval and generation settings
              </p>
            </div>
          </div>

          {/* Retrieval Mode Section */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Retrieval Mode
            </h2>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Vector Search Card (Active & Premium Style) */}
              <div className="relative col-span-1 border-2 border-indigo-500 bg-indigo-50/10 dark:bg-indigo-950/10 rounded-2xl p-6 flex flex-col justify-between min-h-[140px] shadow-sm">
                <div className="flex justify-between items-start">
                  <div className="p-2.5 bg-indigo-100/50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-xl">
                    <Database className="w-5 h-5" />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider bg-slate-900 dark:bg-slate-800 text-white px-2 py-0.5 rounded-full shadow-sm">
                      Recommended
                    </span>
                    <div className="w-5 h-5 rounded-full bg-indigo-600 flex items-center justify-center">
                      <Check className="w-3.5 h-3.5 text-white" />
                    </div>
                  </div>
                </div>
                
                <div className="mt-4">
                  <h3 className="font-bold text-foreground text-base">Vector Search</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    Semantic similarity with pgvector embeddings
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Sliders Grid */}
          <div className="space-y-8 pt-4 border-t border-slate-100 dark:border-slate-800">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12">
              {/* Top-K Slider */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Hash className="w-4 h-4 text-slate-400" />
                    <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">Top-K Results</span>
                  </div>
                  <span className="text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-3 py-1 rounded-full">
                    {localTopK}
                  </span>
                </div>
                
                <div className="relative pt-2">
                  <input
                    type="range"
                    min="1"
                    max="20"
                    step="1"
                    value={localTopK}
                    onChange={handleTopKChange}
                    className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-600 dark:accent-indigo-500"
                  />
                  <div className="flex justify-between text-[11px] text-slate-400 font-medium mt-2.5 px-0.5">
                    <span>1</span>
                    <span>5</span>
                    <span>10</span>
                    <span>15</span>
                    <span>20</span>
                  </div>
                </div>

                <div className="flex items-start gap-2 text-xs text-slate-400 dark:text-slate-500 mt-2 bg-slate-50/50 dark:bg-slate-900/10 p-2 rounded-lg">
                  <Info className="w-3.5 h-3.5 mt-0.5 flex-shrink-0 text-slate-400" />
                  <p>Number of document chunks to retrieve from the database</p>
                </div>
              </div>

              {/* Temperature Slider */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Thermometer className="w-4 h-4 text-slate-400" />
                    <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">Temperature</span>
                  </div>
                  <span className={`text-xs font-bold px-3 py-1 rounded-full ${getTemperaturePillColor(localTemp)}`}>
                    {localTemp.toFixed(1)}
                  </span>
                </div>

                <div className="relative pt-2">
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.1"
                    value={localTemp}
                    onChange={handleTempChange}
                    className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
                  />
                  <div className="flex justify-between text-[11px] text-slate-400 font-medium mt-2.5 px-0.5">
                    <span>Precise</span>
                    <span>Balanced</span>
                    <span>Creative</span>
                  </div>
                </div>

                <div className="flex items-start gap-2 text-xs text-slate-400 dark:text-slate-500 mt-2 bg-slate-50/50 dark:bg-slate-900/10 p-2 rounded-lg">
                  <Info className="w-3.5 h-3.5 mt-0.5 flex-shrink-0 text-slate-400" />
                  <p>Controls randomness in AI responses (for RAG Chat)</p>
                </div>
              </div>
            </div>

            {/* System Prompt Section */}
            <div className="space-y-4 pt-6 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Terminal className="w-4 h-4 text-slate-400" />
                  <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">Custom System Prompt</span>
                </div>
                {localSystemPrompt.trim().length > 0 && (
                  <span className="text-[10px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-400 px-2.5 py-1 rounded-full uppercase tracking-wider">
                    Customized
                  </span>
                )}
              </div>

              <div className="relative">
                <textarea
                  value={localSystemPrompt}
                  onChange={(e) => setLocalSystemPrompt(e.target.value)}
                  placeholder="e.g. Guide the AI: 'Start each explanation with a quick summary', 'structure steps numbered', or 'maintain a professional tone'..."
                  rows={4}
                  className="w-full px-4 py-3 bg-background border border-slate-200 dark:border-slate-800 rounded-2xl text-sm text-foreground placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all leading-relaxed resize-y min-h-[100px]"
                />
              </div>

              <div className="flex items-start gap-2 text-xs text-slate-400 dark:text-slate-500 bg-slate-50/50 dark:bg-slate-900/10 p-3 rounded-xl border border-slate-100/50 dark:border-slate-800/20">
                <Info className="w-4 h-4 mt-0.5 flex-shrink-0 text-indigo-500" />
                <div className="space-y-1">
                  <p className="font-semibold text-slate-600 dark:text-slate-400">Combined Instructions Mode</p>
                  <p className="leading-relaxed text-[11px]">This custom prompt is appended to the default RAG safety guidelines and formatting rules. It allows you to tailor response phrasing and how the AI navigates documents without bypassing system safety parameters.</p>
                </div>
              </div>
            </div>

            {/* AI Model Provider Section */}
            <div className="space-y-4 pt-6 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Cpu className="w-4 h-4 text-slate-400" />
                  <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">AI Model Provider Configuration</span>
                </div>
                {localProvider !== 'default' && (
                  <span className="text-[10px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-400 px-2.5 py-1 rounded-full uppercase tracking-wider">
                    Custom API Key Active
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Provider Selector */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">LLM Provider</label>
                  <select
                    value={localProvider}
                    onChange={(e) => {
                      setLocalProvider(e.target.value);
                      if (e.target.value === 'default') {
                        setLocalApiKey('');
                        setLocalModel('');
                      }
                    }}
                    className="w-full px-4 py-2.5 bg-background border border-slate-200 dark:border-slate-800 rounded-xl text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all cursor-pointer"
                  >
                    <option value="default">Default (System Gemini)</option>
                    <option value="gemini">Gemini (Google)</option>
                    <option value="openai">OpenAI</option>
                    <option value="deepseek">DeepSeek</option>
                    <option value="openrouter">OpenRouter</option>
                  </select>
                </div>
 
                 {/* API Key Input */}
                 <div className="space-y-2 md:col-span-2">
                   <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">API Key</label>
                   <div className="relative">
                     <input
                       type={showApiKey ? "text" : "password"}
                       value={localApiKey}
                       onChange={(e) => setLocalApiKey(e.target.value)}
                       disabled={localProvider === 'default'}
                       placeholder={localProvider === 'default' ? "Using system-default API key" : "Enter your API key"}
                       className="w-full pl-4 pr-10 py-2.5 bg-background border border-slate-200 dark:border-slate-800 rounded-xl text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                     />
                     {localProvider !== 'default' && (
                       <button
                         type="button"
                         onClick={() => setShowApiKey(!showApiKey)}
                         className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none"
                       >
                         {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                       </button>
                     )}
                   </div>
                 </div>
               </div>
 
               {localProvider !== 'default' && (
                 <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2 animate-in fade-in slide-in-from-top-1 duration-200">
                   <div className="space-y-2 md:col-span-3">
                     <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Custom Model Name (Optional)</label>
                     <input
                       type="text"
                       value={localModel}
                       onChange={(e) => setLocalModel(e.target.value)}
                       placeholder={
                         localProvider === 'gemini'
                           ? "e.g. gemini-2.5-flash or gemini-2.5-pro (Leave empty for default)"
                           : localProvider === 'openai'
                           ? "e.g. gpt-4o-mini or gpt-4o (Leave empty for default)"
                           : localProvider === 'deepseek'
                           ? "e.g. deepseek-chat or deepseek-reasoner (Leave empty for default)"
                           : localProvider === 'openrouter'
                           ? "e.g. meta-llama/llama-3.1-8b-instruct or deepseek/deepseek-chat (Leave empty for default)"
                           : "e.g. gpt-4o-mini (Leave empty for default)"
                       }
                       className="w-full px-4 py-2.5 bg-background border border-slate-200 dark:border-slate-800 rounded-xl text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all"
                     />
                  </div>
                </div>
              )}

              <div className="flex items-start gap-2 text-xs text-slate-400 dark:text-slate-500 bg-slate-50/50 dark:bg-slate-900/10 p-3 rounded-xl border border-slate-100/50 dark:border-slate-800/20">
                <Info className="w-4 h-4 mt-0.5 flex-shrink-0 text-indigo-500" />
                <div className="space-y-1">
                  <p className="font-semibold text-slate-600 dark:text-slate-400">User API Key Override</p>
                  <p className="leading-relaxed text-[11px]">When configured, your workspace chats and public widget requests will execute using your own API key rather than the system's shared API key. This is secure and stored separately for each user profile.</p>
                </div>
              </div>
            </div>

            {/* Apply Changes Button (Visible only when changes are made) */}
            {hasChanges && (
              <div className="flex justify-end pt-4 border-t border-slate-100 dark:border-slate-800 animate-in fade-in slide-in-from-bottom-2 duration-200">
                <button
                  onClick={handleApplyChanges}
                  className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl shadow-md transition-all active:scale-95 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
                >
                  Apply Changes
                </button>
              </div>
            )}
          </div>

          {/* Current Configuration Summary Box */}
          <div className="bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-850 rounded-2xl p-6 sm:p-8 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Current Configuration
            </h3>
            
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              {/* Mode Card */}
              <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-xl p-4 flex items-center gap-4">
                <div className="p-2 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-lg">
                  <Database className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Mode</div>
                  <div className="text-sm font-bold text-foreground">Vector</div>
                </div>
              </div>

              {/* Top-K Card */}
              <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-xl p-4 flex items-center gap-4">
                <div className="w-9 h-9 flex items-center justify-center bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400 font-extrabold rounded-lg text-lg">
                  {settings.topK}
                </div>
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Top-K</div>
                  <div className="text-sm font-bold text-foreground">{settings.topK} results</div>
                </div>
              </div>

              {/* Temperature Card */}
              <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-xl p-4 flex items-center gap-4">
                <div className="w-9 h-9 flex items-center justify-center bg-amber-55 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400 font-extrabold rounded-lg text-lg">
                  {settings.temperature.toFixed(1)}
                </div>
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Temperature</div>
                  <div className="text-sm font-bold text-foreground">
                    {getTemperatureLabel(settings.temperature)}
                  </div>
                </div>
              </div>
            </div>

            {settings.systemPrompt && settings.systemPrompt.trim() && (
              <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-850 rounded-xl p-4 mt-4 animate-in fade-in slide-in-from-top-1 duration-200">
                <div className="flex items-center gap-2 mb-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  <Terminal className="w-3.5 h-3.5 text-indigo-500" />
                  Active Custom System Prompt
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 italic line-clamp-3 leading-relaxed">
                  "{settings.systemPrompt}"
                </p>
              </div>
            )}
          </div>

        </CardContent>
      </Card>

      {/* Performance Tips Footer Section */}
      <div className="bg-blue-50/30 dark:bg-indigo-950/10 border border-blue-100/50 dark:border-indigo-900/30 rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-2">
          <Zap className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          <h2 className="text-base font-bold text-foreground">Performance Tips</h2>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 rounded-lg">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase">Vector Mode</h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Best for semantic similarity and fast searches
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="p-2 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 rounded-lg">
              <Hash className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase">Higher Top-K</h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                More context but may include less relevant results
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Premium Notification Popup with OK button */}
      {popup.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 max-w-sm w-full mx-4 shadow-2xl animate-in zoom-in-95 duration-200 text-center space-y-6">
            <div className={`w-16 h-16 mx-auto rounded-2xl flex items-center justify-center ${popup.type === 'success' ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : 'bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400'}`}>
              {popup.type === 'success' ? (
                <Check className="w-8 h-8" />
              ) : (
                <X className="w-8 h-8" />
              )}
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">{popup.title}</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">{popup.message}</p>
            </div>
            <button
              onClick={() => setPopup(prev => ({ ...prev, isOpen: false }))}
              className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl shadow-md transition-all active:scale-95 cursor-pointer focus:outline-none"
            >
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
