import { create } from 'zustand';
import { getMe } from '@/lib/auth';

interface AuthState {
  user: any | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  hasChecked: boolean;
  isSuperAdmin: boolean;
  checkAuth: () => Promise<void>;
  logout: () => void;
  setIsAuthenticated: (val: boolean) => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true,
  hasChecked: false,
  isSuperAdmin: false,

  setIsAuthenticated: (val: boolean) => set({ isAuthenticated: val }),

  checkAuth: async () => {
    // We only skip if we've checked and are already authenticated
    if (get().hasChecked && get().isAuthenticated) {
      set({ isLoading: false });
      return;
    }
    
    set({ isLoading: true });

    let token = null;
    if (typeof window !== 'undefined') {
      token = localStorage.getItem('token') || localStorage.getItem('access_token');
      if (!token) {
        token = document.cookie
          .split('; ')
          .find((row) => row.startsWith('access_token='))
          ?.split('=')[1];
      }
    }

    if (!token) {
      set({ user: null, isAuthenticated: false, isLoading: false, hasChecked: true, isSuperAdmin: false });
      return;
    }

    try {
      const userData = await getMe();
      set({ user: userData, isAuthenticated: true, isLoading: false, hasChecked: true, isSuperAdmin: userData?.role === 'SUPER_ADMIN' });
    } catch (error) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('token');
        localStorage.removeItem('access_token');
        document.cookie = 'access_token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;';
      }
      set({ user: null, isAuthenticated: false, isLoading: false, hasChecked: true, isSuperAdmin: false });
    }
  },

  logout: () => {
    if (typeof document !== 'undefined') {
      document.cookie = 'access_token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;';
      document.cookie = 'refresh_token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;';
      localStorage.removeItem('access_token');
      localStorage.removeItem('token');
    }
    set({ user: null, isAuthenticated: false, isLoading: false, isSuperAdmin: false });
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  }
}));
