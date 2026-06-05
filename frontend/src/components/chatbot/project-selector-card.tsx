'use client';

import { useState } from 'react';
import { Folder, ChevronDown, AlertTriangle } from 'lucide-react';
import { useProjectStore } from '@/hooks/useProjectStore';
import { ApiKey } from '@/services/api-keys';

interface ProjectSelectorCardProps {
  activeKey: ApiKey | null;
}

export default function ProjectSelectorCard({ activeKey }: ProjectSelectorCardProps) {
  const { projects, selectedProjectId, setSelectedProjectId } = useProjectStore();
  const [isOpen, setIsOpen] = useState(false);

  const selectedProject = projects.find(p => p.id === selectedProjectId);

  return (
    <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
      <div className="flex items-center gap-2 mb-4">
        <Folder className="w-5 h-5 text-slate-500" />
        <h2 className="font-semibold text-foreground">Select Project</h2>
      </div>

      <div className="relative">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="w-full flex items-center justify-between px-4 py-3 bg-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
        >
          <span className={`text-sm ${selectedProject ? 'text-foreground font-medium' : 'text-slate-500'}`}>
            {selectedProject ? selectedProject.name : 'Select a project...'}
          </span>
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

      {!activeKey && selectedProjectId && (
        <div className="mt-4 flex items-start gap-2 text-amber-600 dark:text-amber-500 text-sm">
          <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <p>No API keys found. Create one in the API Keys page.</p>
        </div>
      )}
    </div>
  );
}
