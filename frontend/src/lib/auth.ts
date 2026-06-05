import { apiClient } from './api';

export const login = async (data: any) => {
    const params = new URLSearchParams();
    params.append('username', data.email);
    params.append('password', data.password);

    const response = await apiClient.post('/auth/login', params, {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
    });
    
    if (typeof document !== 'undefined') {
        document.cookie = `access_token=${response.data.access_token}; path=/; max-age=86400`;
        document.cookie = `refresh_token=${response.data.refresh_token}; path=/; max-age=604800`;
        localStorage.setItem('access_token', response.data.access_token);
    }
    return response.data;
};

export const register = async (data: any) => {
    const response = await apiClient.post('/auth/register', data);
    return response.data;
};

export const logout = () => {
    if (typeof document !== 'undefined') {
        document.cookie = 'access_token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;';
        document.cookie = 'refresh_token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;';
        localStorage.removeItem('access_token');
        window.location.href = '/login';
    }
};

export const getMe = async () => {
    const response = await apiClient.get('/auth/me');
    return response.data;
};
