'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';
import { Upload, Search, MessageSquare, Bot, Key, FileText, Settings, LayoutDashboard, ExternalLink, Folder, Users, CreditCard, Sparkles, Database, BrainCircuit } from 'lucide-react';
import { useProjectStore } from '@/hooks/useProjectStore';
import { useAuthStore } from '@/hooks/useAuthStore';
import { usageService, UsageStats } from '@/services/usage';
import UpgradeModal from './UpgradeModal';

const MOCK_ITEMS = [
  { name: 'Dashboard', icon: LayoutDashboard, href: '/dashboard', requiresProject: false },
  { name: 'Upload', icon: Upload, href: '/upload', requiresProject: false, id: 'tour-sidebar-upload' },
  { name: 'Search', icon: Search, href: '/search', requiresProject: true },
  { name: 'AI Chat', icon: MessageSquare, href: '/chat', requiresProject: true },
  { name: 'API Keys', icon: Key, href: '/apikeys', requiresProject: true },
  { name: 'Chatbot', icon: Bot, href: '/chatbot', requiresProject: true },
  { name: 'API Docs', icon: FileText, href: '/docs', requiresProject: true },
  { name: 'Settings', icon: Settings, href: '/settings', requiresProject: true },
];


export default function Sidebar() {
  const pathname = usePathname();
  const { selectedProjectId, isSidebarOpen, toggleSidebar } = useProjectStore();
  const [usage, setUsage] = useState<UsageStats | null>(null);
  const [isUpgradeOpen, setIsUpgradeOpen] = useState(false);

  useEffect(() => {
    let mounted = true;
    const fetchUsage = async () => {
      try {
        const data = await usageService.getUsage();
        if (mounted) setUsage(data);
      } catch (error) {
        console.error('Failed to fetch usage:', error);
      }
    };
    fetchUsage();
    
    // Listen for custom event to update usage in real-time
    window.addEventListener('usageUpdated', fetchUsage);
    
    return () => { 
      mounted = false; 
      window.removeEventListener('usageUpdated', fetchUsage);
    };
  }, [pathname]);

  const searchPercent = usage ? Math.min(100, (usage.search_count / usage.search_limit) * 100) : 0;
  const chatPercent = usage ? Math.min(100, (usage.chat_count / usage.chat_limit) * 100) : 0;
  const projectPercent = usage ? Math.min(100, (usage.project_count / usage.project_limit) * 100) : 0;

  return (
    <>
      <div className={`w-64 bg-background border-r border-border h-screen fixed left-0 top-0 flex flex-col z-40 transition-transform duration-300 lg:translate-x-0 ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="h-16 border-b border-border px-6 flex items-center gap-2 flex-shrink-0">
          <div className="bg-indigo-600 p-1.5 rounded-lg">
            <BrainCircuit className="w-5 h-5 text-white" />
          </div>
          <span className="font-bold text-lg tracking-tight text-foreground">MakeRAG</span>
        </div>
        <div className="flex-1 overflow-y-auto py-4 px-3 space-y-1 mt-4">
        {useAuthStore.getState().isSuperAdmin && (
          <>
            <Link
              href="/super-admin"
              className={`flex items-center px-3 py-2.5 text-sm font-medium rounded-lg transition-colors ${
                pathname === '/super-admin'
                  ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-400'
                  : 'text-foreground hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <LayoutDashboard className={`w-5 h-5 mr-3 flex-shrink-0 ${pathname === '/super-admin' ? 'text-indigo-700 dark:text-indigo-400' : 'text-slate-500 dark:text-slate-400'}`} />
              Super Admin Dashboard
            </Link>
            <Link
              href="/super-admin/users"
              className={`flex items-center px-3 py-2.5 text-sm font-medium rounded-lg transition-colors ${
                pathname === '/super-admin/users'
                  ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-400'
                  : 'text-foreground hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Users className={`w-5 h-5 mr-3 flex-shrink-0 ${pathname === '/super-admin/users' ? 'text-indigo-700 dark:text-indigo-400' : 'text-slate-500 dark:text-slate-400'}`} />
              User Management
            </Link>
            <Link
              href="/super-admin/subscriptions"
              className={`flex items-center px-3 py-2.5 text-sm font-medium rounded-lg transition-colors ${
                pathname === '/super-admin/subscriptions'
                  ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-400'
                  : 'text-foreground hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <CreditCard className={`w-5 h-5 mr-3 flex-shrink-0 ${pathname === '/super-admin/subscriptions' ? 'text-indigo-700 dark:text-indigo-400' : 'text-slate-500 dark:text-slate-400'}`} />
              Subscriptions
            </Link>
          </>
        )}
        {MOCK_ITEMS.map((item) => {
          const isActive = pathname === item.href;
          const isDisabled = item.requiresProject && !selectedProjectId && !useAuthStore.getState().isSuperAdmin;
          const Icon = item.icon;

          return (
            <div key={item.name} className="relative group" id={item.id}>
              {isDisabled ? (
                <div className="flex items-center px-3 py-2.5 text-sm font-medium rounded-lg text-slate-400 dark:text-slate-500 cursor-not-allowed">
                  <Icon className="w-5 h-5 mr-3 flex-shrink-0" />
                  {item.name}
                </div>
              ) : (
                <Link
                  href={item.href}
                  className={`flex items-center px-3 py-2.5 text-sm font-medium rounded-lg transition-colors ${isActive
                      ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-400'
                      : 'text-foreground hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                >
                  <Icon className={`w-5 h-5 mr-3 flex-shrink-0 ${isActive ? 'text-indigo-700 dark:text-indigo-400' : 'text-slate-500 dark:text-slate-400'}`} />
                  {item.name}
                </Link>
              )}
              {isDisabled && (
                <div className="absolute left-full ml-2 top-1/2 -translate-y-1/2 px-2 py-1 bg-slate-800 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50">
                  Create or select a project to enable this feature
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="border-t border-border p-4 space-y-4 bg-background">
        <div className="space-y-3">
          <a
            href="#"
            className="flex items-center text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
          >
            <ExternalLink className="w-4 h-4 mr-2" />
            Give Feedback
          </a>

          <button
            onClick={() => setIsUpgradeOpen(true)}
            className="flex items-center w-full text-left text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors focus:outline-none"
          >
            <Sparkles className="w-4 h-4 mr-2" />
            Upgrade Plan
          </button>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs font-medium">
            <span className="text-foreground uppercase tracking-wider font-bold">
              {useAuthStore.getState().isSuperAdmin 
                ? 'Super Admin' 
                : usage?.plan 
                  ? `${usage.plan} Plan` 
                  : 'Free Plan'
              }
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center text-slate-500 dark:text-slate-400">
                <Search className="w-3 h-3 mr-1.5" />
                Searches
              </span>
              <span className="text-foreground font-medium">
                {usage ? (usage.search_limit === -1 ? `${usage.search_count} (Unlimited)` : `${usage.search_count}/${usage.search_limit}`) : '.../50'}
              </span>
            </div>
            {(!usage || usage.search_limit !== -1) && (
              <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-indigo-500 rounded-full transition-all duration-500" style={{ width: `${searchPercent}%` }}></div>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center text-slate-500 dark:text-slate-400">
                <MessageSquare className="w-3 h-3 mr-1.5" />
                AI Chats
              </span>
              <span className="text-foreground font-medium">
                {usage ? (usage.chat_limit === -1 ? `${usage.chat_count} (Unlimited)` : `${usage.chat_count}/${usage.chat_limit}`) : '.../50'}
              </span>
            </div>
            {(!usage || usage.chat_limit !== -1) && (
              <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-indigo-500 rounded-full transition-all duration-500" style={{ width: `${chatPercent}%` }}></div>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center text-slate-500 dark:text-slate-400">
                <Folder className="w-3 h-3 mr-1.5" />
                Projects
              </span>
              <span className="text-foreground font-medium">
                {usage ? (usage.project_limit === -1 ? `${usage.project_count} (Unlimited)` : `${usage.project_count}/${usage.project_limit}`) : '.../1'}
              </span>
            </div>
            {(!usage || usage.project_limit !== -1) && (
              <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-red-500 rounded-full transition-all duration-500" style={{ width: `${projectPercent}%` }}></div>
              </div>
            )}
          </div>

          {usage && usage.mb_limit !== undefined && usage.total_document_size !== undefined && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center text-slate-500 dark:text-slate-400">
                  <Database className="w-3 h-3 mr-1.5" />
                  Storage
                </span>
                <span className="text-foreground font-medium">
                  {usage.mb_limit === -1 
                    ? `${(usage.total_document_size / 1024 / 1024).toFixed(2)} MB`
                    : `${(usage.total_document_size / 1024 / 1024).toFixed(2)} / ${usage.mb_limit} MB`
                  }
                </span>
              </div>
              {usage.mb_limit !== -1 && (
                <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-emerald-500 rounded-full transition-all duration-500" 
                    style={{ width: `${Math.min(100, (usage.total_document_size / (usage.mb_limit * 1024 * 1024)) * 100)}%` }}
                  ></div>
                </div>
              )}
            </div>
          )}
        </div>

      </div>
      </div>
      <UpgradeModal isOpen={isUpgradeOpen} onClose={() => setIsUpgradeOpen(false)} />
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-slate-900/40 z-30 lg:hidden"
          onClick={toggleSidebar}
        />
      )}
    </>
  );
}
