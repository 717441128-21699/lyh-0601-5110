import type { User, City, CityUpdateResult, Competition, TradeListing, Guild, GuildApplication, GuildActivity, LeaderboardEntry, WeeklyReport } from '@shared/types';
import api from './client';

export const authApi = {
  register: (username: string, email: string, password: string) =>
    api.post<{ user: User; token: string }>('/auth/register', { username, email, password }).then(r => r.data),
  login: (username: string, password: string) =>
    api.post<{ user: User; token: string }>('/auth/login', { username, password }).then(r => r.data),
  me: () =>
    api.get<User>('/auth/me').then(r => r.data),
};

export const cityApi = {
  list: () => api.get<City[]>('/cities').then(r => r.data),
  explore: (page?: number, limit?: number) =>
    api.get<City[]>('/cities/explore', { params: { page, limit } }).then(r => r.data),
  get: (id: string) => api.get<City>(`/cities/${id}`).then(r => r.data),
  create: (name: string, style: string) =>
    api.post<City>('/cities', { name, style }).then(r => r.data),
  addBuilding: (cityId: string, type: string, style: string, position: { x: number; y: number }) =>
    api.post<CityUpdateResult>(`/cities/${cityId}/buildings`, { type, style, position }).then(r => r.data),
  removeBuilding: (cityId: string, buildingId: string) =>
    api.delete<CityUpdateResult>(`/cities/${cityId}/buildings/${buildingId}`).then(r => r.data),
  teleportBuilding: (cityId: string, buildingId: string, position: { x: number; y: number }) =>
    api.post<CityUpdateResult>(`/cities/${cityId}/buildings/${buildingId}/teleport`, { position }).then(r => r.data),
  toggleFavorite: (cityId: string) =>
    api.post<{ count: number; favorited: boolean }>(`/cities/${cityId}/favorite`).then(r => r.data),
  getFavorites: (cityId: string) =>
    api.get<{ count: number; favorited: boolean }>(`/cities/${cityId}/favorites`).then(r => r.data),
};

export const competitionApi = {
  joinMatchmaking: () => api.post('/competitions/matchmaking').then(r => r.data),
  active: () => api.get<Competition[]>('/competitions/active').then(r => r.data),
  get: (id: string) => api.get<Competition>(`/competitions/${id}`).then(r => r.data),
  submit: (id: string, city: City) =>
    api.post(`/competitions/${id}/submit`, { city }).then(r => r.data),
  useBeautify: () => api.post('/competitions/skill/beautify').then(r => r.data),
};

export const tradeApi = {
  list: (type?: string) =>
    api.get<TradeListing[]>('/trade' + (type ? `?type=${type}` : '')).then(r => r.data),
  create: (itemType: string, itemData: any, price: number) =>
    api.post<TradeListing>('/trade', { itemType, itemData, price }).then(r => r.data),
  buy: (id: string) => api.post(`/trade/${id}/buy`).then(r => r.data),
  cancel: (id: string) => api.delete(`/trade/${id}`).then(r => r.data),
};

export const guildApi = {
  list: () => api.get('/guilds').then(r => r.data),
  get: (id: string) => api.get<Guild>(`/guilds/${id}`).then(r => r.data),
  create: (name: string) => api.post<Guild>('/guilds', { name }).then(r => r.data),
  join: (id: string) => api.post<Guild>(`/guilds/${id}/join`).then(r => r.data),
  apply: (id: string, message?: string) =>
    api.post(`/guilds/${id}/apply`, { message }).then(r => r.data),
  getApplications: (id: string) =>
    api.get<GuildApplication[]>(`/guilds/${id}/applications`).then(r => r.data),
  approveApplication: (guildId: string, appId: string) =>
    api.post<Guild>(`/guilds/${guildId}/applications/${appId}/approve`).then(r => r.data),
  rejectApplication: (guildId: string, appId: string) =>
    api.post(`/guilds/${guildId}/applications/${appId}/reject`).then(r => r.data),
  promoteMember: (guildId: string, userId: string, newRole: string) =>
    api.post<Guild>(`/guilds/${guildId}/members/${userId}/promote`, { newRole }).then(r => r.data),
  contribute: (id: string, gold: number, materials: number) =>
    api.post<Guild>(`/guilds/${id}/contribute`, { gold, materials }).then(r => r.data),
  upgrade: (id: string, buildingType: string) =>
    api.post<Guild>(`/guilds/${id}/upgrade`, { buildingType }).then(r => r.data),
  getActivities: (id: string, limit?: number) =>
    api.get<GuildActivity[]>(`/guilds/${id}/activities`, { params: { limit } }).then(r => r.data),
};

export const leaderboardApi = {
  list: (type?: 'city_score' | 'building_favorites' | 'guild_contribution') =>
    api.get<LeaderboardEntry[]>('/leaderboard', { params: { type } }).then(r => r.data),
  report: (weekOffset?: number) =>
    api.get<WeeklyReport>('/leaderboard/report', { params: { weekOffset } }).then(r => r.data),
};

export interface UserSkill {
  id: string;
  name: string;
  cooldown: number;
  lastUsed: number;
  remainingCooldown: number;
}

export const skillApi = {
  list: () => api.get<UserSkill[]>('/skills').then(r => r.data),
};
