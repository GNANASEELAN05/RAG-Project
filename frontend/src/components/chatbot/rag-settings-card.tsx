'use client';

import { Settings } from 'lucide-react';

interface RagSettingsCardProps {
  searchMode: string;
  setSearchMode: (value: string) => void;
  contextChunks: number;
  setContextChunks: (value: number) => void;
  temperature: number;
  setTemperature: (value: number) => void;
}

export default function RagSettingsCard({
  searchMode, setSearchMode,
  contextChunks, setContextChunks,
  temperature, setTemperature
}: RagSettingsCardProps) {
  return (
    <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
      <div className="flex items-center gap-2 mb-6">
        <Settings className="w-5 h-5 text-slate-500" />
        <h2 className="font-semibold text-foreground">RAG Settings</h2>
      </div>

      <div className="space-y-6">
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
            Search Mode
          </label>
          <div className="relative">
            <select
              value={searchMode}
              onChange={(e) => setSearchMode(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-border rounded-xl appearance-none focus:outline-none cursor-not-allowed text-sm text-foreground"
              disabled
            >
              <option value="vector">Vector Search</option>
            </select>
            <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-500">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
            </div>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Context Chunks (Top K)
            </label>
            <span className="text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-2 py-0.5 rounded-full">
              {contextChunks}
            </span>
          </div>
          <input
            type="range"
            min="1"
            max="20"
            step="1"
            value={contextChunks}
            onChange={(e) => setContextChunks(Number(e.target.value))}
            className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-600 dark:accent-indigo-500"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Temperature
            </label>
            <span className="text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-2 py-0.5 rounded-full">
              {temperature}
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.1"
            value={temperature}
            onChange={(e) => setTemperature(Number(e.target.value))}
            className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-600 dark:accent-indigo-500"
          />
        </div>
      </div>
    </div>
  );
}
