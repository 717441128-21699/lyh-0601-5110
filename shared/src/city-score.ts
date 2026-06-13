import type { Building, City, CityMetrics, Position } from './types';
import { BUILDING_STATS, STYLE_BONUSES, GRID_SIZE } from './constants';

function distance(a: Position, b: Position): number {
  return Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2));
}

function isRoadNearby(building: Building, roads: Building[], maxDist = 3): boolean {
  return roads.some(road => distance(building.position, road.position) <= maxDist);
}

function isGreenNearby(building: Building, parks: Building[], maxDist = 4): boolean {
  return parks.some(park => distance(building.position, park.position) <= maxDist);
}

function calculateConnectivity(roads: Building[]): number {
  if (roads.length === 0) return 0;
  const visited = new Set<string>();
  const queue: Building[] = [roads[0]];
  visited.add(`${roads[0].position.x},${roads[0].position.y}`);

  while (queue.length > 0) {
    const current = queue.shift()!;
    const neighbors = roads.filter(r => {
      const key = `${r.position.x},${r.position.y}`;
      if (visited.has(key)) return false;
      return distance(current.position, r.position) <= 1.5;
    });
    neighbors.forEach(n => {
      visited.add(`${n.position.x},${n.position.y}`);
      queue.push(n);
    });
  }

  return visited.size / roads.length;
}

export function calculateCityMetrics(city: City): CityMetrics {
  const { buildings, style } = city;
  const roads = buildings.filter(b => b.type === 'road');
  const parks = buildings.filter(b => b.type === 'park');
  const nonRoadBuildings = buildings.filter(b => b.type !== 'road');

  let prosperity = 0;
  let magicEfficiency = 0;
  let satisfaction = 0;

  for (const building of nonRoadBuildings) {
    const stats = BUILDING_STATS[building.type];
    let p = stats.baseProsperity * building.level;
    let m = stats.baseMagicEfficiency * building.level;
    let s = stats.baseSatisfaction * building.level;

    if (isRoadNearby(building, roads)) {
      p *= 1.3;
      s *= 1.2;
    } else {
      p *= 0.5;
      s *= 0.4;
    }

    if (isGreenNearby(building, parks)) {
      s *= 1.4;
      m *= 1.1;
    }

    if (building.style === style) {
      p *= 1.15;
      m *= 1.15;
      s *= 1.15;
    }

    prosperity += p;
    magicEfficiency += m;
    satisfaction += s;
  }

  const connectivity = calculateConnectivity(roads);
  const greenCoverage = parks.length / Math.max(nonRoadBuildings.length, 1);

  prosperity *= STYLE_BONUSES[style].prosperity;
  magicEfficiency *= STYLE_BONUSES[style].magicEfficiency;
  satisfaction *= STYLE_BONUSES[style].satisfaction;

  prosperity *= (0.5 + connectivity * 0.5);
  magicEfficiency *= (0.7 + greenCoverage * 0.3);
  satisfaction *= (0.6 + greenCoverage * 0.4);

  const maxPerBuilding = 50;
  const buildingCount = nonRoadBuildings.length;
  const normFactor = Math.max(buildingCount, 1) * maxPerBuilding;

  const normalizedProsperity = Math.min(100, (prosperity / normFactor) * 100);
  const normalizedMagic = Math.min(100, (magicEfficiency / normFactor) * 100);
  const normalizedSatisfaction = Math.min(100, (satisfaction / normFactor) * 100);

  const totalScore = (
    normalizedProsperity * 0.35 +
    normalizedMagic * 0.35 +
    normalizedSatisfaction * 0.30
  );

  return {
    prosperity: Math.round(normalizedProsperity * 100) / 100,
    magicEfficiency: Math.round(normalizedMagic * 100) / 100,
    satisfaction: Math.round(normalizedSatisfaction * 100) / 100,
    totalScore: Math.round(totalScore * 100) / 100,
  };
}

export function checkCityEvents(city: City): { type: string; message: string; severity: number }[] {
  const events: { type: string; message: string; severity: number }[] = [];
  const { buildings, metrics } = city;
  const roads = buildings.filter(b => b.type === 'road');
  const nonRoad = buildings.filter(b => b.type !== 'road');

  const unconnectedBuildings = nonRoad.filter(b => !isRoadNearby(b, roads));
  if (unconnectedBuildings.length > nonRoad.length * 0.3 && nonRoad.length > 3) {
    events.push({
      type: 'traffic_jam',
      message: `${unconnectedBuildings.length} 栋建筑缺乏道路连接，市民抱怨出行困难！`,
      severity: Math.min(10, unconnectedBuildings.length),
    });
  }

  if (metrics.magicEfficiency < 30 && buildings.filter(b => b.type === 'magic_tower').length === 0 && nonRoad.length > 2) {
    events.push({
      type: 'magic_depletion',
      message: '城市魔力供给不足，建议建造魔法塔！',
      severity: Math.round(30 - metrics.magicEfficiency),
    });
  }

  if (metrics.satisfaction > 85 && metrics.magicEfficiency > 80) {
    events.push({
      type: 'architecture_inspiration',
      message: '城市布局优美，建筑师灵感迸发！',
      severity: 1,
    });
  }

  return events;
}

export function canPlaceBuilding(
  buildings: Building[],
  position: Position,
  size: { w: number; h: number }
): boolean {
  if (position.x < 0 || position.y < 0 ||
      position.x + size.w > GRID_SIZE || position.y + size.h > GRID_SIZE) {
    return false;
  }

  for (const existing of buildings) {
    const existingSize = BUILDING_STATS[existing.type].size;
    const overlap = !(
      position.x >= existing.position.x + existingSize.w ||
      position.x + size.w <= existing.position.x ||
      position.y >= existing.position.y + existingSize.h ||
      position.y + size.h <= existing.position.y
    );
    if (overlap) return false;
  }

  return true;
}
