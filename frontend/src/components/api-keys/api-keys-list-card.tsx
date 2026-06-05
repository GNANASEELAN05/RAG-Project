'use client';

import { Key, Trash2, Clock, Copy, Check, AlertTriangle, X } from 'lucide-react';
import { useProjectStore } from '@/hooks/useProjectStore';
import { useState } from 'react';
import { apiKeyService, ApiKey } from '@/services/api-keys';

interface ApiKeysListCardProps {
  apiKeys: ApiKey[];
  onDeleteKey: (id: string) => Promise<void>;
  isDeletingId: string | null;
  newKey: { name: string; key: string } | null;
}

export default function ApiKeysListCard({ apiKeys, onDeleteKey, isDeletingId, newKey }: ApiKeysListCardProps) {
  const { projects, selectedProjectId } = useProjectStore();
  const [copiedNewKey, setCopiedNewKey] = useState(false);
  const [deleteConfirmationId, setDeleteConfirmationId] = useState<string | null>(null);

  const selectedProject = projects.find(p => p.id === selectedProjectId);
  const projectName = selectedProject?.name || 'Unknown Project';

  const handleDeleteClick = (id: string) => {
    setDeleteConfirmationId(id);
  };

  const confirmDelete = () => {
    if (deleteConfirmationId) {
      onDeleteKey(deleteConfirmationId);
      setDeleteConfirmationId(null);
    }
  };

  const copyNewKey = () => {
    if (newKey) {
      navigator.clipboard.writeText(newKey.key);
      setCopiedNewKey(true);
      setTimeout(() => setCopiedNewKey(false), 2000);
    }
  };

  const maskKey = (keyString: string) => {
    if (!keyString || keyString.length <= 12) return keyString;
    return `${keyString.slice(0, 7)}...${keyString.slice(-4)}`;
  };

  if (!selectedProjectId) return null;

  return (
    <div className="bg-card border border-border rounded-2xl p-6 shadow-sm relative">
      <div className="mb-6">
        <h2 className="text-lg font-semibold text-foreground">Your API Keys</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Keys for {projectName}</p>
      </div>

      {newKey && (
        <div className="mb-6 p-4 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 rounded-xl">
          <h3 className="text-sm font-medium text-emerald-800 dark:text-emerald-300 mb-2">
            New API key created successfully!
          </h3>
          <p className="text-xs text-emerald-600 dark:text-emerald-400 mb-3">
            Please copy this key and store it securely. You won't be able to see it again.
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 px-3 py-2 bg-white dark:bg-slate-900 border border-emerald-100 dark:border-emerald-500/20 rounded-lg text-sm font-mono text-emerald-900 dark:text-emerald-100 break-all">
              {newKey.key}
            </code>
            <button
              onClick={copyNewKey}
              className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium rounded-lg transition-colors"
            >
              {copiedNewKey ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copiedNewKey ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
      )}

      {apiKeys.length === 0 ? (
        <div className="py-12 flex flex-col items-center justify-center text-center">
          <div className="bg-slate-100 dark:bg-slate-800 p-4 rounded-full mb-4">
            <Key className="w-8 h-8 text-slate-400 dark:text-slate-500" />
          </div>
          <h3 className="text-sm font-medium text-slate-900 dark:text-slate-200">No API keys found</h3>
          <p className="text-sm text-slate-500 mt-1">Create an API key above to get started.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {apiKeys.map((key) => (
            <div 
              key={key.id}
              className="flex items-center justify-between p-4 border border-border rounded-xl hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
            >
              <div className="flex items-center gap-4">
                <div className="bg-slate-100 dark:bg-slate-800 p-2 rounded-lg">
                  <Key className="w-5 h-5 text-slate-500 dark:text-slate-400" />
                </div>
                <div>
                  <h3 className="font-medium text-sm text-foreground">{key.name}</h3>
                  <div className="flex items-center gap-4 mt-1">
                    <code className="text-xs font-mono text-slate-500 bg-slate-50 dark:bg-slate-900 px-1.5 py-0.5 rounded">
                      {maskKey(key.key_prefix)}
                    </code>
                    <div className="flex items-center gap-1.5 text-xs text-slate-400">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Created {new Date(key.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}</span>
                    </div>
                  </div>
                </div>
              </div>
              <button
                onClick={() => handleDeleteClick(key.id)}
                disabled={isDeletingId === key.id}
                className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-lg transition-colors focus:outline-none disabled:opacity-50"
                title="Delete key"
              >
                {isDeletingId === key.id ? (
                  <div className="w-4 h-4 border-2 border-red-500/30 border-t-red-500 rounded-full animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmationId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-background border border-border rounded-2xl p-6 shadow-xl max-w-sm w-full animate-in zoom-in-95 duration-200">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="bg-red-100 dark:bg-red-500/20 p-2 rounded-full">
                  <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400" />
                </div>
                <h3 className="text-lg font-semibold text-foreground">Delete API Key</h3>
              </div>
              <button 
                onClick={() => setDeleteConfirmationId(null)}
                className="text-slate-400 hover:text-slate-500 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
              Are you sure you want to delete this API key? Any applications or embeds using this key will immediately stop working. This action cannot be undone.
            </p>
            
            <div className="flex items-center justify-end gap-3">
              <button
                onClick={() => setDeleteConfirmationId(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-xl transition-colors"
              >
                Delete Key
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
