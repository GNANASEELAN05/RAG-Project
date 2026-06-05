import { apiClient } from '@/lib/api';

export interface ApiKey {
  id: string;
  name: string;
  key_prefix: string;
  project_id: string;
  created_at: string;
}

export const apiKeyService = {
  getProjectApiKeys: async (projectId: string): Promise<ApiKey[]> => {
    if (!projectId) return [];
    try {
      const response = await apiClient.get(`/apikeys/?project_id=${projectId}`);
      return response.data;
    } catch (error) {
      console.error('Failed to fetch API keys:', error);
      return [];
    }
  },

  getActiveApiKey: async (projectId: string): Promise<ApiKey | null> => {
    const keys = await apiKeyService.getProjectApiKeys(projectId);
    if (keys.length > 0) {
      // Return the most recently created active key
      return keys.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0];
    }
    return null;
  },

  createApiKey: async (projectId: string, name: string): Promise<ApiKey & { key: string }> => {
    const response = await apiClient.post('/apikeys/', {
      name,
      project_id: projectId
    });
    return response.data;
  },

  deleteApiKey: async (id: string): Promise<void> => {
    await apiClient.delete(`/apikeys/${id}`);
  }
};
