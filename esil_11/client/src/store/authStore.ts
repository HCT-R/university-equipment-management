import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface UserPermissions {
  allowedActTypes: string[];
  allowedDepartments: string[];
  canAddEquipment: boolean;
  canAddEmployee: boolean;
  canEditActs: boolean;
  canDeleteActs: boolean;
  canExportActs: boolean;
}

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  middleName?: string | null;
  role: string;
  position?: string | null;
  isActive?: boolean;
  permissions?: UserPermissions;
}

interface AuthState {
  user: User | null;
  token: string | null;
  setAuth: (user: User, token: string) => void;
  updateUser: (user: User) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      setAuth: (user, token) => {
        localStorage.setItem('token', token);
        set({ user, token });
      },
      updateUser: (user) => {
        set({ user });
      },
      logout: () => {
        localStorage.removeItem('token');
        set({ user: null, token: null });
      },
    }),
    {
      name: 'auth-storage',
    }
  )
);
