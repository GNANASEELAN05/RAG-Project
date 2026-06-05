'use client';

import { useState } from 'react';
import { Folder, ChevronDown, Copy, Check } from 'lucide-react';
import { useProjectStore } from '@/hooks/useProjectStore';

export default function ProjectSelectorCard() {
  const { projects, selectedProjectId, setSelectedProjectId } = useProjectStore();
  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const selectedProject = projects.find(p => p.id === selectedProjectId);

  const handleCopy = () => {
    if (selectedProjectId) {
      navigator.clipboard.writeText(selectedProjectId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
      <div className="flex items-center gap-2 mb-4">
        <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-300">Select Project</h2>
      </div>

      <div className="relative max-w-2xl">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="w-full flex items-center justify-between px-4 py-3 bg-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
        >
          <div className="flex items-center gap-2 text-sm">
            <Folder className="w-4 h-4 text-slate-500" />
            <span className={selectedProject ? 'text-foreground font-medium' : 'text-slate-500'}>
              {selectedProject ? selectedProject.name : 'Select a project...'}
            </span>
          </div>
          <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </button>

        {isOpen && (
          <>
            <div className="absolute top-full mt-2 w-full bg-card border border-border rounded-xl shadow-lg py-1 z-50 max-h-60 overflow-y-auto">
              {projects.length > 0 ? (
                projects.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      setSelectedProjectId(p.id);
                      setIsOpen(false);
                    }}
                    className={`w-full text-left px-4 py-3 text-sm hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors ${
                      selectedProjectId === p.id 
                        ? 'bg-indigo-50/50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 font-medium' 
                        : 'text-foreground'
                    }`}
                  >
                    {p.name}
                  </button>
                ))
              ) : (
                <div className="px-4 py-3 text-sm text-slate-500 text-center">No projects available</div>
              )}
            </div>
            <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          </>
        )}
      </div>

      {selectedProjectId && (
        <div className="mt-6 flex items-center gap-3">
          <span className="text-sm text-slate-500 dark:text-slate-400">Project ID:</span>
          <div className="flex items-center gap-2">
            <code className="px-2 py-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded text-xs font-mono">
              {selectedProjectId}
            </code>
            <button
              onClick={handleCopy}
              className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Copy Project ID"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
