import { apiClient } from '@/lib/api';

export interface UsageStats {
  search_count: number;
  search_limit: number;
  chat_count: number;
  chat_limit: number;
  project_count: number;
  project_limit: number;
  plan: string;
  total_document_size?: number;
  mb_limit?: number;
}

export const usageService = {
  getUsage: async (): Promise<UsageStats | null> => {
    try {
      const response = await apiClient.get('/usage/');
      if (response.data && response.data.success) {
        return response.data.usage;
      }
      return null;
    } catch (error) {
      console.error('Failed to fetch usage stats:', error);
      return null;
    }
  },
  upgradePlan: async (plan: string): Promise<boolean> => {
    try {
      const response = await apiClient.post('/usage/upgrade', { plan });
      if (response.data && response.data.success) {
        window.dispatchEvent(new Event('usageUpdated'));
        return true;
      }
      return false;
    } catch (error) {
      console.error('Failed to upgrade plan:', error);
      return false;
    }
  }
};

