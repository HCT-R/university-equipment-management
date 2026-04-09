import axios from 'axios';
import { useAuthStore } from '../store/authStore';

const api = axios.create({
  baseURL: '/api',
});

// Добавить токен к каждому запросу
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Обработка ошибок авторизации
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // При 401 вызываем logout из стора — React сам покажет логин
      useAuthStore.getState().logout();
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  login: (email: string, password: string) =>
    api.post('/auth/login', { email, password }),
  me: () => api.get('/auth/me'),
};

export const twofaAPI = {
  getStatus: () => api.get('/2fa/status'),
  setup: () => api.post('/2fa/setup'),
  verify: (token: string) => api.post('/2fa/verify', { token }),
  validate: (userId: string, token: string) =>
    api.post('/2fa/validate', { userId, token }),
  disable: (token: string) => api.post('/2fa/disable', { token }),
};

export const equipmentAPI = {
  getAll: (params?: any) => api.get('/equipment', { params }),
  getById: (id: string) => api.get(`/equipment/${id}`),
  getByInventoryNumber: (inventoryNumber: string) =>
    api.get(`/equipment/by-inventory/${encodeURIComponent(inventoryNumber)}`),
  getQR: (id: string) => api.get(`/equipment/${id}/qr`),
  create: (data: any) => api.post('/equipment', data),
  update: (id: string, data: any) => api.put(`/equipment/${id}`, data),
  delete: (id: string) => api.delete(`/equipment/${id}`),
  assign: (id: string, employeeId: string) =>
    api.post(`/equipment/${id}/assign`, { employeeId }),
  unassign: (id: string) => api.post(`/equipment/${id}/unassign`),
  uploadImage: (id: string, file: File) => {
    const formData = new FormData();
    formData.append('image', file);
    return api.post(`/equipment/${id}/image`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};

export const employeeAPI = {
  getAll: (params?: any) => api.get('/employees', { params }),
  getById: (id: string) => api.get(`/employees/${id}`),
  create: (data: any) => api.post('/employees', data),
  update: (id: string, data: any) => api.put(`/employees/${id}`, data),
  delete: (id: string) => api.delete(`/employees/${id}`),
  dismiss: (id: string, reason?: string) => api.post(`/employees/${id}/dismiss`, { reason }),
  restore: (id: string) => api.post(`/employees/${id}/restore`),
};

export const actAPI = {
  getAll: () => api.get('/acts'),
  getById: (id: string) => api.get(`/acts/${id}`),
  create: (data: any) => api.post('/acts', data),
  update: (id: string, data: any) => api.put(`/acts/${id}`, data),
  delete: (id: string) => api.delete(`/acts/${id}`),
  exportPDF: (id: string) =>
    api.get(`/acts/${id}/pdf`, { responseType: 'blob' }),
};

export const importExportAPI = {
  importEquipment: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/import-export/equipment/import', formData);
  },
  exportEquipment: () =>
    api.get('/import-export/equipment/export', { responseType: 'blob' }),
  importEmployees: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/import-export/employees/import', formData);
  },
  exportEmployees: () =>
    api.get('/import-export/employees/export', { responseType: 'blob' }),
};

export const userAPI = {
  getAll: () => api.get('/users'),
  getById: (id: string) => api.get(`/users/${id}`),
  create: (data: any) => api.post('/users', data),
  update: (id: string, data: any) => api.put(`/users/${id}`, data),
  delete: (id: string) => api.delete(`/users/${id}`),
  toggleActive: (id: string) => api.patch(`/users/${id}/toggle-active`),
  resetPassword: (id: string, newPassword: string) =>
    api.patch(`/users/${id}/reset-password`, { newPassword }),
};

export default api;

// Удобные обёртки для компонентов
export { api }; // экспортируем сам экземпляр

export const getEquipment = () => equipmentAPI.getAll();
export const getEmployees = () => employeeAPI.getAll();
export const getActs = () => actAPI.getAll();
export const createAct = (data: any) => actAPI.create(data);


