'use client';

import { useEffect, useState } from 'react';
import { useAuthStore } from '@/hooks/useAuthStore';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api';

export default function SubscriptionsPage() {
  const { isSuperAdmin, isLoading } = useAuthStore();
  const router = useRouter();
  const [tenants, setTenants] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isLoading && !isSuperAdmin) {
      router.push('/dashboard');
    }
  }, [isLoading, isSuperAdmin, router]);

  useEffect(() => {
    const fetchTenants = async () => {
      try {
        const response = await apiClient.get('/super-admin/tenants');
        setTenants(response.data.tenants);
      } catch (err: any) {
        setError(err.message || 'Failed to load subscriptions');
      } finally {
        setLoading(false);
      }
    };

    if (isSuperAdmin) {
      fetchTenants();
    }
  }, [isSuperAdmin]);

  if (isLoading || loading) {
    return <div className="flex items-center justify-center min-h-[50vh]">Loading subscriptions...</div>;
  }

  if (!isSuperAdmin) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Subscription Module</h1>
        <p className="text-slate-500 mt-2">Manage all tenants and their subscriptions across the platform.</p>
      </div>

      {error && (
        <div className="bg-red-50 text-red-600 p-4 rounded-lg border border-red-100">
          {error}
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 dark:bg-slate-800/50 border-b border-border">
              <tr>
                <th className="px-6 py-4 font-medium">Tenant Name</th>
                <th className="px-6 py-4 font-medium">Domain</th>
                <th className="px-6 py-4 font-medium">Tenant ID</th>
                <th className="px-6 py-4 font-medium">Created At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {tenants.map((tenant) => (
                <tr key={tenant.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="px-6 py-4 text-foreground font-medium">{tenant.name}</td>
                  <td className="px-6 py-4 text-slate-500">
                    {tenant.domain || <span className="italic text-slate-400">None</span>}
                  </td>
                  <td className="px-6 py-4 text-slate-500 font-mono text-xs">{tenant.id}</td>
                  <td className="px-6 py-4 text-slate-500">
                    {tenant.created_at ? new Date(tenant.created_at).toLocaleDateString() : 'N/A'}
                  </td>
                </tr>
              ))}
              {tenants.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-6 py-8 text-center text-slate-500">
                    No subscriptions found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
