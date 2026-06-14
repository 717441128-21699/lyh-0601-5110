export type CityStyle = 'classical' | 'elven' | 'elemental';

export type BuildingType = 'residential' | 'commercial' | 'magic_tower' | 'park' | 'road';

export type UserRole = 'member' | 'planner' | 'architect' | 'chief';

export type CompetitionStatus = 'waiting' | 'in_progress' | 'finished';

export type TradeStatus = 'listed' | 'sold' | 'cancelled';

export type GuildRole = 'member' | 'architect' | 'planner' | 'chief';

export interface Position {
  x: number;
  y: number;
}

export interface Building {
  id: string;
  type: BuildingType;
  style: CityStyle;
  position: Position;
  level: number;
}

export interface CityEvent {
  id: string;
  type: 'traffic_jam' | 'magic_depletion' | 'architecture_inspiration';
  severity: number;
  message: string;
  timestamp: number;
}

export interface CityMetrics {
  prosperity: number;
  magicEfficiency: number;
  satisfaction: number;
  totalScore: number;
}

export interface City {
  id: string;
  userId: string;
  name: string;
  style: CityStyle;
  buildings: Building[];
  gridSize: number;
  metrics: CityMetrics;
  events: CityEvent[];
  favoriteCount: number;
  isFavorited?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface CityUpdateResult {
  city: City;
  prevMetrics: CityMetrics | null;
  prevEvents: CityEvent[];
  newEvents: CityEvent[];
  removedEvents: CityEvent[];
}

export interface User {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  level: number;
  exp: number;
  coins: number;
  points: number;
  guildId: string | null;
  guildRole: GuildRole | null;
  createdAt: number;
}

export interface Skill {
  id: string;
  name: 'teleport_building' | 'beautify_environment';
  cooldown: number;
  lastUsed: number;
}

export interface Competition {
  id: string;
  title: string;
  status: CompetitionStatus;
  startTime: number;
  endTime: number;
  participants: string[];
  judges: string[];
  cityBlueprints: { userId: string; city: City; score: number }[];
  winnerId: string | null;
}

export interface TradeListing {
  id: string;
  sellerId: string;
  buyerId: string | null;
  itemType: 'blueprint' | 'drawing';
  itemData: any;
  price: number;
  suggestedPriceMin: number;
  suggestedPriceMax: number;
  status: TradeStatus;
  createdAt: number;
  soldAt: number | null;
}

export interface Guild {
  id: string;
  name: string;
  leaderId: string;
  members: { userId: string; username: string; role: GuildRole; contribution: number }[];
  planningCenterLevel: number;
  materialBankLevel: number;
  totalGold: number;
  totalMaterials: number;
  createdAt: number;
}

export type GuildApplicationStatus = 'pending' | 'approved' | 'rejected';

export interface GuildApplication {
  id: string;
  guildId: string;
  userId: string;
  username: string;
  status: GuildApplicationStatus;
  message: string;
  createdAt: number;
}

export type GuildActivityType = 'member_join' | 'member_leave' | 'member_promote' | 'contribution' | 'guild_create' | 'building_upgrade';

export interface GuildActivity {
  id: string;
  guildId: string;
  userId: string | null;
  username: string | null;
  activityType: GuildActivityType;
  description: string;
  metadata: Record<string, any>;
  createdAt: number;
}

export interface WeeklyReport {
  weekStart: number;
  weekEnd: number;
  styleUsageHeatmap: Record<CityStyle, number>;
  competitionScoreCurve: number[];
  tradePriceTrends: { date: string; avgPrice: number }[];
  energyRadar: {
    prosperity: number;
    magicEfficiency: number;
    satisfaction: number;
    creativity: number;
    connectivity: number;
  };
  cityStats: {
    totalCities: number;
    avgScore: number;
    maxScore: number;
  };
  favoriteStats: {
    totalFavorites: number;
    favoredCities: number;
    avgPerCity: number;
  };
  guildStats: {
    totalContribution: number;
    contributingMembers: number;
  };
}

export interface LeaderboardEntry {
  userId: string;
  username: string;
  cityScore: number;
  buildingFavorites: number;
  guildContribution: number;
  rank: number;
}

export interface WSMessage {
  type: string;
  data: any;
  timestamp: number;
}
