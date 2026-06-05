import { Key } from 'lucide-react';

export default function ApiKeysHeader() {
  return (
    <div className="flex items-center gap-4">
      <div className="bg-slate-900 dark:bg-black p-3 rounded-2xl shadow-sm flex-shrink-0 border border-slate-800">
        <Key className="w-8 h-8 text-white" />
      </div>
      <div>
        <h1 className="text-2xl font-bold text-foreground">API Keys</h1>
        <p className="text-slate-500 dark:text-slate-400">
          Manage API keys for your projects
        </p>
      </div>
    </div>
  );
}
