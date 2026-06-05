'use client';

import { useState } from 'react';
import { Plus, ShieldAlert } from 'lucide-react';
import { useProjectStore } from '@/hooks/useProjectStore';

interface CreateApiKeyCardProps {
  onCreateKey: (name: string) => Promise<void>;
  isLoading: boolean;
}

export default function CreateApiKeyCard({ onCreateKey, isLoading }: CreateApiKeyCardProps) {
  const [name, setName] = useState('');
  const { selectedProjectId } = useProjectStore();

  const handleCreate = async () => {
    if (!name.trim() || !selectedProjectId) return;
    
    await onCreateKey(name);
    setName('');
  };

  return (
    <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-foreground mb-4">Create API Key</h2>

      <div className="flex flex-col sm:flex-row gap-4">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Key name (e.g., Production, Development)"
          className="flex-1 px-4 py-2.5 bg-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 hover:border-slate-300 dark:hover:border-slate-600 transition-colors text-sm text-foreground"
          disabled={isLoading || !selectedProjectId}
        />
        <button
          onClick={handleCreate}
          disabled={isLoading || !name.trim() || !selectedProjectId}
          className="flex items-center justify-center gap-2 px-6 py-2.5 bg-slate-500 text-white font-medium rounded-xl hover:bg-slate-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {isLoading ? (
            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : (
            <Plus className="w-5 h-5" />
          )}
          Create Key
        </button>
      </div>

      <div className="mt-4 flex items-center gap-2 text-slate-500 dark:text-slate-400 text-xs">
        <ShieldAlert className="w-4 h-4 flex-shrink-0" />
        <p>API keys are shown only once. Store them securely.</p>
      </div>
    </div>
  );
}
