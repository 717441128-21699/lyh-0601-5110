import pool from '../db/pool';
import { v4 as uuidv4 } from 'uuid';
import type { City, Building, CityStyle, BuildingType, Position, CityUpdateResult } from '@magic-city/shared';
import { calculateCityMetrics, checkCityEvents, canPlaceBuilding } from '@magic-city/shared';
import { BUILDING_STATS, GRID_SIZE } from '@magic-city/shared';
import { checkSkillCooldown, useSkill } from './skillService';

export async function getUserCities(userId: string, currentUserId?: string): Promise<City[]> {
  const result = await pool.query(
    'SELECT * FROM cities WHERE user_id = $1 ORDER BY updated_at DESC',
    [userId]
  );
  const cities: City[] = [];
  for (const row of result.rows) {
    cities.push(await loadCityWithDetails(row, currentUserId));
  }
  return cities;
}

export async function getCityById(cityId: string, currentUserId?: string): Promise<City | null> {
  const result = await pool.query('SELECT * FROM cities WHERE id = $1', [cityId]);
  if (result.rows.length === 0) return null;
  return loadCityWithDetails(result.rows[0], currentUserId);
}

export async function createCity(
  userId: string,
  name: string,
  style: CityStyle
): Promise<City> {
  const now = Date.now();
  const result = await pool.query(
    `INSERT INTO cities (user_id, name, style, grid_size, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $5)
     RETURNING *`,
    [userId, name, style, GRID_SIZE, now]
  );
  return loadCityWithDetails(result.rows[0]);
}

export async function addBuilding(
  cityId: string,
  userId: string,
  type: BuildingType,
  style: CityStyle,
  position: Position
): Promise<CityUpdateResult> {
  const city = await getCityById(cityId);
  if (!city) throw new Error('城市不存在');
  if (city.userId !== userId) throw new Error('无权限修改此城市');

  const size = BUILDING_STATS[type].size;
  if (!canPlaceBuilding(city.buildings, position, size)) {
    throw new Error('建筑位置无效或与其他建筑重叠');
  }

  const userResult = await pool.query('SELECT coins FROM users WHERE id = $1', [userId]);
  const coins = userResult.rows[0]?.coins || 0;
  if (coins < BUILDING_STATS[type].cost) {
    throw new Error('金币不足');
  }

  await pool.query('UPDATE users SET coins = coins - $1 WHERE id = $2', [
    BUILDING_STATS[type].cost,
    userId,
  ]);

  await pool.query(
    `INSERT INTO buildings (city_id, type, style, pos_x, pos_y, level)
     VALUES ($1, $2, $3, $4, $5, 1)`,
    [cityId, type, style, position.x, position.y]
  );

  const updatedCity = await recalculateAndSave(cityId);
  return updatedCity;
}

export async function removeBuilding(cityId: string, userId: string, buildingId: string): Promise<CityUpdateResult> {
  const city = await getCityById(cityId);
  if (!city) throw new Error('城市不存在');
  if (city.userId !== userId) throw new Error('无权限修改此城市');

  const building = city.buildings.find(b => b.id === buildingId);
  if (!building) throw new Error('建筑不存在');

  await pool.query('DELETE FROM buildings WHERE id = $1', [buildingId]);
  const refund = Math.floor(BUILDING_STATS[building.type].cost * 0.5);
  await pool.query('UPDATE users SET coins = coins + $1 WHERE id = $2', [refund, userId]);

  return recalculateAndSave(cityId);
}

export async function teleportBuilding(
  cityId: string,
  userId: string,
  buildingId: string,
  newPosition: Position
): Promise<CityUpdateResult> {
  const city = await getCityById(cityId);
  if (!city) throw new Error('城市不存在');
  if (city.userId !== userId) throw new Error('无权限修改此城市');

  const building = city.buildings.find(b => b.id === buildingId);
  if (!building) throw new Error('建筑不存在');

  const canUse = await checkSkillCooldown(userId, 'teleport_building');
  if (!canUse) {
    const skills = await (await import('./skillService')).getUserSkills(userId);
    const skill = skills.find(s => s.name === 'teleport_building');
    const remaining = skill?.remainingCooldown || 30000;
    throw new Error(`瞬移技能冷却中，剩余 ${Math.ceil(remaining / 1000)} 秒`);
  }

  const size = BUILDING_STATS[building.type].size;
  const otherBuildings = city.buildings.filter(b => b.id !== buildingId);
  if (!canPlaceBuilding(otherBuildings, newPosition, size)) {
    throw new Error('新位置无效或与其他建筑重叠');
  }

  await pool.query(
    'UPDATE buildings SET pos_x = $1, pos_y = $2 WHERE id = $3',
    [newPosition.x, newPosition.y, buildingId]
  );
  await useSkill(userId, 'teleport_building');

  return recalculateAndSave(cityId);
}

async function loadCityWithDetails(row: any, currentUserId?: string): Promise<City> {
  const [buildingsResult, eventsResult, favResult] = await Promise.all([
    pool.query('SELECT * FROM buildings WHERE city_id = $1', [row.id]),
    pool.query(
      'SELECT * FROM city_events WHERE city_id = $1 ORDER BY timestamp DESC LIMIT 20',
      [row.id]
    ),
    pool.query(
      'SELECT COUNT(*) as count FROM city_favorites WHERE city_id = $1',
      [row.id]
    ),
  ]);

  let isFavorited = false;
  if (currentUserId) {
    const favCheck = await pool.query(
      'SELECT id FROM city_favorites WHERE city_id = $1 AND user_id = $2',
      [row.id, currentUserId]
    );
    isFavorited = favCheck.rows.length > 0;
  }

  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    style: row.style,
    gridSize: row.grid_size,
    buildings: buildingsResult.rows.map((b: any) => ({
      id: b.id,
      type: b.type,
      style: b.style,
      position: { x: b.pos_x, y: b.pos_y },
      level: b.level,
    })),
    metrics: row.metrics,
    events: eventsResult.rows.map((e: any) => ({
      id: e.id,
      type: e.event_type,
      severity: e.severity,
      message: e.message,
      timestamp: e.timestamp,
    })),
    favoriteCount: parseInt(favResult.rows[0]?.count) || 0,
    isFavorited,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function recalculateAndSave(cityId: string): Promise<CityUpdateResult> {
  const oldCity = await getCityById(cityId);
  if (!oldCity) throw new Error('城市不存在');

  const prevMetrics = { ...oldCity.metrics };
  const prevEvents = [...oldCity.events];

  const metrics = calculateCityMetrics(oldCity);
  const events = checkCityEvents(oldCity);
  const now = Date.now();

  await pool.query('BEGIN');

  await pool.query(
    'UPDATE cities SET metrics = $1, updated_at = $2 WHERE id = $3',
    [JSON.stringify(metrics), now, cityId]
  );

  await pool.query('DELETE FROM city_events WHERE city_id = $1', [cityId]);

  const newEventIds: string[] = [];
  for (const evt of events) {
    const id = uuidv4();
    newEventIds.push(id);
    await pool.query(
      `INSERT INTO city_events (id, city_id, event_type, severity, message, timestamp)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [id, cityId, evt.type, evt.severity, evt.message, now]
    );
  }

  await pool.query('COMMIT');

  const freshCity = await getCityById(cityId);
  const finalCity = freshCity || { ...oldCity, metrics, updatedAt: now };

  const eventKey = (e: { type: string; severity: number; message: string }) =>
    `${e.type}-${e.severity}-${e.message.slice(0, 20)}`;

  const prevKeys = new Set(prevEvents.map(eventKey));
  const currKeys = new Set(finalCity.events.map(eventKey));

  const newEvents = finalCity.events.filter(e => !prevKeys.has(eventKey(e)));
  const removedEvents = prevEvents.filter(e => !currKeys.has(eventKey(e)));

  return {
    city: finalCity,
    prevMetrics,
    prevEvents,
    newEvents,
    removedEvents,
  };
}

export async function toggleFavorite(userId: string, cityId: string): Promise<{ favorited: boolean; count: number }> {
  const existing = await pool.query(
    'SELECT id FROM city_favorites WHERE user_id = $1 AND city_id = $2',
    [userId, cityId]
  );

  if (existing.rows.length > 0) {
    await pool.query(
      'DELETE FROM city_favorites WHERE user_id = $1 AND city_id = $2',
      [userId, cityId]
    );
  } else {
    const city = await pool.query('SELECT id, user_id FROM cities WHERE id = $1', [cityId]);
    if (city.rows.length === 0) throw new Error('城市不存在');
    if (city.rows[0].user_id === userId) throw new Error('不能收藏自己的城市');

    await pool.query(
      'INSERT INTO city_favorites (user_id, city_id) VALUES ($1, $2)',
      [userId, cityId]
    );
  }

  const countResult = await pool.query(
    'SELECT COUNT(*) as count FROM city_favorites WHERE city_id = $1',
    [cityId]
  );

  return {
    favorited: existing.rows.length === 0,
    count: parseInt(countResult.rows[0].count) || 0,
  };
}

export async function getCityFavorites(cityId: string, userId?: string): Promise<{ count: number; favorited: boolean }> {
  const countResult = await pool.query(
    'SELECT COUNT(*) as count FROM city_favorites WHERE city_id = $1',
    [cityId]
  );

  let favorited = false;
  if (userId) {
    const fav = await pool.query(
      'SELECT id FROM city_favorites WHERE user_id = $1 AND city_id = $2',
      [userId, cityId]
    );
    favorited = fav.rows.length > 0;
  }

  return {
    count: parseInt(countResult.rows[0].count) || 0,
    favorited,
  };
}
