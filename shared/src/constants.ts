import type { BuildingType, CityStyle } from './types';

export const GRID_SIZE = 20;

export const BUILDING_STATS: Record<BuildingType, {
  baseProsperity: number;
  baseMagicEfficiency: number;
  baseSatisfaction: number;
  size: { w: number; h: number };
  cost: number;
}> = {
  residential: {
    baseProsperity: 10,
    baseMagicEfficiency: 2,
    baseSatisfaction: 8,
    size: { w: 2, h: 2 },
    cost: 100,
  },
  commercial: {
    baseProsperity: 20,
    baseMagicEfficiency: 5,
    baseSatisfaction: 5,
    size: { w: 2, h: 2 },
    cost: 200,
  },
  magic_tower: {
    baseProsperity: 5,
    baseMagicEfficiency: 30,
    baseSatisfaction: 3,
    size: { w: 2, h: 3 },
    cost: 500,
  },
  park: {
    baseProsperity: 3,
    baseMagicEfficiency: 5,
    baseSatisfaction: 20,
    size: { w: 3, h: 2 },
    cost: 150,
  },
  road: {
    baseProsperity: 1,
    baseMagicEfficiency: 1,
    baseSatisfaction: 1,
    size: { w: 1, h: 1 },
    cost: 10,
  },
};

export const STYLE_BONUSES: Record<CityStyle, {
  prosperity: number;
  magicEfficiency: number;
  satisfaction: number;
}> = {
  classical: { prosperity: 1.1, magicEfficiency: 1.0, satisfaction: 1.1 },
  elven: { prosperity: 0.9, magicEfficiency: 1.3, satisfaction: 1.2 },
  elemental: { prosperity: 1.2, magicEfficiency: 1.1, satisfaction: 0.9 },
};

export const COLORS: Record<CityStyle | BuildingType, string> = {
  classical: '#8B4513',
  elven: '#228B22',
  elemental: '#4169E1',
  residential: '#DAA520',
  commercial: '#DC143C',
  magic_tower: '#9932CC',
  park: '#32CD32',
  road: '#808080',
};

export const SKILL_COOLDOWNS = {
  teleport_building: 30000,
  beautify_environment: 60000,
};

export const COMPETITION_DURATION = 300000;

export const TRADE_FEE_PERCENT = 0.05;
