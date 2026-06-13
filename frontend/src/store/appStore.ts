import { create } from 'zustand';
import type { User, City, WSMessage } from '@shared/types';

interface AppState {
  user: User | null;
  token: string | null;
  currentCity: City | null;
  wsMessages: WSMessage[];
  notifications: { id: string; type: string; message: string }[];

  setAuth: (user: User, token: string) => void;
  setUser: (user: User) => void;
  logout: () => void;
  setCurrentCity: (city: City | null) => void;
  pushWSMessage: (msg: WSMessage) => void;
  addNotification: (type: string, message: string) => void;
  removeNotification: (id: string) => void;
}

export const useAppStore = create<AppState>((set) => ({
  user: JSON.parse(localStorage.getItem('magic_city_user') || 'null'),
  token: localStorage.getItem('magic_city_token'),
  currentCity: null,
  wsMessages: [],
  notifications: [],

  setAuth: (user, token) => {
    localStorage.setItem('magic_city_token', token);
    localStorage.setItem('magic_city_user', JSON.stringify(user));
    set({ user, token });
  },
  setUser: (user) => {
    localStorage.setItem('magic_city_user', JSON.stringify(user));
    set({ user });
  },
  logout: () => {
    localStorage.removeItem('magic_city_token');
    localStorage.removeItem('magic_city_user');
    set({ user: null, token: null });
  },
  setCurrentCity: (city) => set({ currentCity: city }),
  pushWSMessage: (msg) => set((s) => ({ wsMessages: [...s.wsMessages.slice(-50), msg] })),
  addNotification: (type, message) => {
    const id = Date.now().toString() + Math.random();
    set((s) => ({ notifications: [...s.notifications, { id, type, message }] }));
    setTimeout(() => {
      set((s) => ({ notifications: s.notifications.filter((n) => n.id !== id) }));
    }, 5000);
  },
  removeNotification: (id) => set((s) => ({ notifications: s.notifications.filter((n) => n.id !== id) })),
}));
