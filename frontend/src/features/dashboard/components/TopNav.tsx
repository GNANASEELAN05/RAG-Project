'use client';

import { useTheme } from 'next-themes';
import { useQuery } from '@tanstack/react-query';
import { Moon, Sun, ChevronDown, User as UserIcon, LogOut, Folder, Trash2, Menu } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useProjectStore } from '@/hooks/useProjectStore';
import { useAuthStore } from '@/hooks/useAuthStore';
import { logout as authLogout } from '@/lib/auth';
import CreateProjectModal from './CreateProjectModal';

export default function TopNav() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const { projects, selectedProjectId, setSelectedProjectId, isCreateModalOpen, setIsCreateModalOpen, toggleSidebar } = useProjectStore();
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isProjectDropdownOpen, setIsProjectDropdownOpen] = useState(false);

  const { user, isAuthenticated, isLoading, logout } = useAuthStore();
  const [stats, setStats] = useState<{ docCount: number; vectorCount: number }>({ docCount: 0, vectorCount: 0 });

  useEffect(() => setMounted(true), []);

  // Fetch project stats dynamically
  useEffect(() => {
    let interval: NodeJS.Timeout;
    
    const fetchStats = async () => {
      if (!selectedProjectId) {
        setStats({ docCount: 0, vectorCount: 0 });
        return;
      }
      try {
        const token = localStorage.getItem('access_token') || document.cookie.split('; ').find(row => row.startsWith('access_token='))?.split('=')[1] || '';
        if (!token) return;
        const res = await fetch(`http://localhost:8000/api/v1/documents/stats/${selectedProjectId}`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        if (res.ok) {
          const data = await res.json();
          if (data.success) {
            setStats({ docCount: data.doc_count, vectorCount: data.vector_count });
          }
        }
      } catch (err) {
        console.error('Failed to fetch project stats:', err);
      }
    };

    fetchStats();
    
    // Refresh stats on custom update events
    const handleUpdate = () => {
      fetchStats();
    };
    window.addEventListener('usageUpdated', handleUpdate);
    window.addEventListener('documentsUpdated', handleUpdate);

    // Poll every 4 seconds for real-time updates based on background ingestion
    interval = setInterval(fetchStats, 4000);

    return () => {
      window.removeEventListener('usageUpdated', handleUpdate);
      window.removeEventListener('documentsUpdated', handleUpdate);
      clearInterval(interval);
    };
  }, [selectedProjectId]);

  const selectedProject = projects.find(p => p.id === selectedProjectId);

  return (
    <nav className="h-16 border-b border-border bg-background fixed top-0 left-0 lg:left-64 right-0 z-30 px-4 sm:px-6 flex items-center justify-between transition-all duration-200">
      <div className="flex items-center gap-4 lg:gap-8">
        <button
          onClick={toggleSidebar}
          className="p-2 -ml-2 text-slate-500 hover:text-foreground rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden focus:outline-none"
          aria-label="Toggle Sidebar"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="hidden md:flex items-center gap-3" id="tour-project-selector">
          <div className="relative">
            <button
              onClick={() => setIsProjectDropdownOpen(!isProjectDropdownOpen)}
              className="flex items-center justify-between w-64 px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-border text-foreground text-sm rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <div className="flex items-center gap-2 truncate">
                <Folder className="w-4 h-4 text-slate-500" />
                <div className="flex flex-col items-start truncate">
                  <span className="font-medium truncate">{selectedProject ? selectedProject.name : 'Select a project...'}</span>
                  {selectedProject && (
                    <span className="text-xs text-slate-500">
                      {stats.docCount} {stats.docCount === 1 ? 'doc' : 'docs'} • {stats.vectorCount} {stats.vectorCount === 1 ? 'vector' : 'vectors'}
                    </span>
                  )}
                </div>
              </div>
              <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform ${isProjectDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {isProjectDropdownOpen && (
              <div className="absolute top-full mt-1 w-64 bg-card border border-border rounded-lg shadow-lg py-1 z-50">
                {projects.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      setSelectedProjectId(p.id);
                      setIsProjectDropdownOpen(false);
                    }}
                    className={`w-full text-left px-4 py-2 text-sm hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors ${selectedProjectId === p.id ? 'bg-indigo-50/50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 font-medium' : 'text-foreground'}`}
                  >
                    {p.name}
                  </button>
                ))}
                <div className="border-t border-border mt-1 pt-1">
                  <button
                    onClick={() => {
                      setIsProjectDropdownOpen(false);
                      setIsCreateModalOpen(true);
                    }}
                    className="w-full text-left px-4 py-2 text-sm text-indigo-600 dark:text-indigo-400 font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center gap-2"
                  >
                    + Create Project
                  </button>
                </div>
              </div>
            )}
            {/* Overlay to close dropdown when clicking outside */}
            {isProjectDropdownOpen && (
              <div className="fixed inset-0 z-40" onClick={() => setIsProjectDropdownOpen(false)} />
            )}
          </div>
          
          {selectedProjectId && (
            <button
              onClick={() => setSelectedProjectId(null)}
              className="flex items-center gap-1.5 px-2 py-1.5 text-sm font-medium text-amber-600 dark:text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/30 rounded-md transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-4">
        {/* Status Indicators */}
        <div className="hidden lg:flex items-center gap-4 mr-4 border-r border-border pr-4">
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Vector</span>
          </div>
        </div>

        {/* Theme Toggle */}
        <button
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          className="p-2 text-slate-500 hover:text-foreground rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus:outline-none"
          aria-label="Toggle Dark Mode"
        >
          {mounted ? (
            theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />
          ) : (
            <div className="w-5 h-5" />
          )}
        </button>

        {/* User Profile Dropdown */}
        <div className="relative">
          {isLoading ? (
            <div className="flex items-center gap-2 p-1 pl-2 pr-1 rounded-full border border-border">
              <span className="text-sm font-medium text-foreground px-2">Loading...</span>
            </div>
          ) : isAuthenticated ? (
            <button
              onClick={() => setIsProfileOpen(!isProfileOpen)}
              className="flex items-center gap-2 p-1 pl-2 pr-1 rounded-full border border-border hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <span className="text-sm font-medium text-foreground max-w-[100px] truncate hidden sm:block">
                {user?.email || 'User'}
              </span>
              <div className="bg-indigo-100 dark:bg-indigo-900/50 p-1.5 rounded-full">
                <UserIcon className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              </div>
            </button>
          ) : (
            <a href="/login" className="text-sm font-medium text-indigo-600 hover:text-indigo-500 px-3 py-2">
              Login
            </a>
          )}

          {isProfileOpen && isAuthenticated && (
            <>
              <div className="absolute right-0 mt-2 w-48 bg-card border border-border rounded-lg shadow-lg py-1 z-50">
                <div className="px-4 py-2 border-b border-border">
                  <p className="text-sm font-medium text-foreground truncate">{user?.email}</p>
                  <p className="text-xs text-slate-500 truncate">{user?.role}</p>
                </div>
                <button
                  onClick={() => { authLogout(); logout(); }}
                  className="w-full text-left px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 flex items-center"
                >
                  <LogOut className="w-4 h-4 mr-2" />
                  Sign out
                </button>
              </div>
              <div className="fixed inset-0 z-40" onClick={() => setIsProfileOpen(false)} />
            </>
          )}
        </div>
      </div>
      
      <CreateProjectModal 
        isOpen={isCreateModalOpen} 
        onClose={() => setIsCreateModalOpen(false)} 
      />
    </nav>
  );
}
