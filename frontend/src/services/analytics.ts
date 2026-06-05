import { apiClient } from '@/lib/api';

export interface UnansweredQuery {
  id: string;
  session_id: string;
  message: string;
  answer: string;
  created_at: string;
}

export interface TrendData {
  date: string;
  chats: number;
  sessions: number;
}

export interface FAQData {
  question: string;
  count: number;
  variations: string[];
}

export interface DashboardData {
  summary: {
    total_queries: number;
    total_sessions: number;
    avg_queries_per_session: number;
    unanswered_count: number;
  };
  sentiment: {
    POSITIVE: number;
    NEUTRAL: number;
    NEGATIVE: number;
  };
  trends: TrendData[];
  faqs: FAQData[];
  unanswered_queries: UnansweredQuery[];
}

export const analyticsService = {
  getDashboardData: async (projectId: string): Promise<DashboardData | null> => {
    try {
      const response = await apiClient.get(`/analytics/dashboard/${projectId}`);
      if (response.data && response.data.success) {
        return response.data.data;
      }
      return null;
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
      return null;
    }
  }
};
