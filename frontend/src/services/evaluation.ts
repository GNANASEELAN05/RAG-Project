import { apiClient } from '@/lib/api';

export interface RAGEvalLog {
  id: string;
  query: string;
  answer: string;
  faithfulness: number;
  answer_relevance: number;
  retrieval_precision: number;
  created_at: string;
}

export interface EvalTrendData {
  date: string;
  faithfulness: number;
  answer_relevance: number;
  retrieval_precision: number;
}

export interface EvalMetricsData {
  summary: {
    faithfulness: number;
    answer_relevance: number;
    retrieval_precision: number;
    total_evaluations: number;
  };
  trends: EvalTrendData[];
}

export interface EvalLogsResponse {
  logs: RAGEvalLog[];
  total_count: number;
  page: number;
  limit: number;
}

export const evaluationService = {
  getMetrics: async (projectId: string): Promise<EvalMetricsData | null> => {
    try {
      const response = await apiClient.get(`/evaluations/metrics`, {
        params: { project_id: projectId }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch evaluation metrics:', error);
      return null;
    }
  },
  getLogs: async (projectId: string, page = 1, limit = 10): Promise<EvalLogsResponse | null> => {
    try {
      const response = await apiClient.get(`/evaluations/logs`, {
        params: { project_id: projectId, page, limit }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to fetch evaluation logs:', error);
      return null;
    }
  }
};
