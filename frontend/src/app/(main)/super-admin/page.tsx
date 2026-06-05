'use client';

import { useEffect, useState } from 'react';
import { useAuthStore } from '@/hooks/useAuthStore';
import { useRouter } from 'next/navigation';
import { Users, CreditCard, Folder } from 'lucide-react';
import { apiClient } from '@/lib/api';

interface SuperAdminStats {
  total_users: number;
  total_subscriptions: number;
  total_projects: number;
}

export default function SuperAdminDashboard() {
  const { isSuperAdmin, isLoading } = useAuthStore();
  const router = useRouter();
  const [stats, setStats] = useState<SuperAdminStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingStats, setLoadingStats] = useState(true);

  useEffect(() => {
    if (!isLoading && !isSuperAdmin) {
      router.push('/dashboard');
    }
  }, [isLoading, isSuperAdmin, router]);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const response = await apiClient.get('/super-admin/stats');
        setStats(response.data.stats);
      } catch (err: any) {
        setError(err.message || 'Failed to load stats');
      } finally {
        setLoadingStats(false);
      }
    };

    if (isSuperAdmin) {
      fetchStats();
    }
  }, [isSuperAdmin]);

  if (isLoading || loadingStats) {
    return <div className="flex items-center justify-center min-h-[50vh]">Loading dashboard...</div>;
  }

  if (!isSuperAdmin) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Super Admin Dashboard</h1>
        <p className="text-slate-500 mt-2">Overview of the platform statistics and usage.</p>
      </div>

      {error && (
        <div className="bg-red-50 text-red-600 p-4 rounded-lg border border-red-100">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-border p-6 shadow-sm">
          <div className="flex items-center justify-between pb-4 border-b border-border mb-4">
            <h3 className="font-semibold text-foreground">Total Users</h3>
            <div className="p-2 bg-indigo-50 dark:bg-indigo-500/10 rounded-lg text-indigo-600 dark:text-indigo-400">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="text-4xl font-bold text-foreground">
            {stats?.total_users || 0}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-border p-6 shadow-sm">
          <div className="flex items-center justify-between pb-4 border-b border-border mb-4">
            <h3 className="font-semibold text-foreground">Active Subscriptions</h3>
            <div className="p-2 bg-green-50 dark:bg-green-500/10 rounded-lg text-green-600 dark:text-green-400">
              <CreditCard className="w-5 h-5" />
            </div>
          </div>
          <div className="text-4xl font-bold text-foreground">
            {stats?.total_subscriptions || 0}
          </div>
          <p className="text-xs text-slate-500 mt-2">Counted by unique tenants</p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-border p-6 shadow-sm">
          <div className="flex items-center justify-between pb-4 border-b border-border mb-4">
            <h3 className="font-semibold text-foreground">Total Projects</h3>
            <div className="p-2 bg-blue-50 dark:bg-blue-500/10 rounded-lg text-blue-600 dark:text-blue-400">
              <Folder className="w-5 h-5" />
            </div>
          </div>
          <div className="text-4xl font-bold text-foreground">
            {stats?.total_projects || 0}
          </div>
          <p className="text-xs text-slate-500 mt-2">Unlimited allowance</p>
        </div>
      </div>
    </div>
  );
}
