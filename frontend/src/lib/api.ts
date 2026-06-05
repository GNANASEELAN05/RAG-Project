import axios from 'axios';

const baseURL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';

export const apiClient = axios.create({
  baseURL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach token
apiClient.interceptors.request.use(
  (config) => {
    let token = null;
    
    // Check cookies first
    if (typeof document !== 'undefined') {
      token = document.cookie
        .split('; ')
        .find((row) => row.startsWith('access_token='))
        ?.split('=')[1];
      
      // Fallback to localStorage
      if (!token) {
        token = localStorage.getItem('access_token');
      }
    }

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle enterprise errors
apiClient.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    // If it's the standard Enterprise format from our backend
    if (error.response && error.response.data && error.response.data.error) {
      error.message = error.response.data.error.message;
    } else if (error.response && error.response.data && error.response.data.detail) {
      // Fallback for default FastAPI format
      error.message = error.response.data.detail;
    }
    
    // Handle 401 Unauthorized globally
    if (error.response && error.response.status === 401) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('token');
        localStorage.removeItem('access_token');
        document.cookie = 'access_token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;';
        
        try {
          // If Zustand is loaded, try setting unauthenticated state explicitly without circular imports
          const useAuthStore = require('@/hooks/useAuthStore').useAuthStore;
          if (useAuthStore && useAuthStore.getState) {
            useAuthStore.getState().setIsAuthenticated(false);
          }
        } catch (e) {
          // Ignore if store is not accessible here
        }

        if (!window.location.pathname.startsWith('/login') && !window.location.pathname.startsWith('/widget')) {
            window.location.href = '/login';
        }
      }
    }
    
    return Promise.reject(error);
  }
);
