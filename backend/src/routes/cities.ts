import { Router } from 'express';
import pool from '../db/pool';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import {
  getUserCities, getCityById, createCity,
  addBuilding, removeBuilding, teleportBuilding,
  toggleFavorite, getCityFavorites,
} from '../services/cityService';
import { invalidateLeaderboard } from '../services/leaderboardService';
import type { City } from '@magic-city/shared';

const router = Router();
router.use(authMiddleware);

router.get('/', async (req: AuthRequest, res) => {
  try {
    const cities = await getUserCities(req.userId!, req.userId);
    res.json(cities);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/explore', async (req: AuthRequest, res) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const offset = (page - 1) * limit;

    const result = await pool.query(
      `SELECT c.*, 
        (SELECT COUNT(*) FROM city_favorites cf WHERE cf.city_id = c.id) as fav_count
       FROM cities c 
       WHERE c.user_id != $1
       ORDER BY fav_count DESC, c.updated_at DESC
       LIMIT $2 OFFSET $3`,
      [req.userId, limit, offset]
    );

    const cities: City[] = [];
    for (const row of result.rows) {
      const city = await getCityById(row.id, req.userId);
      if (city) cities.push(city);
    }

    res.json(cities);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/:id', async (req: AuthRequest, res) => {
  try {
    const city = await getCityById(req.params.id, req.userId);
    if (!city) return res.status(404).json({ error: '城市不存在' });
    res.json(city);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/:id/favorites', async (req: AuthRequest, res) => {
  try {
    const fav = await getCityFavorites(req.params.id, req.userId);
    res.json(fav);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/:id/favorite', async (req: AuthRequest, res) => {
  try {
    const result = await toggleFavorite(req.userId!, req.params.id);
    await invalidateLeaderboard('building_favorites');
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/', async (req: AuthRequest, res) => {
  try {
    const { name, style } = req.body;
    if (!name || !style) return res.status(400).json({ error: '缺少必要参数' });
    const city = await createCity(req.userId!, name, style);
    await invalidateLeaderboard('city_score');
    res.json(city);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/:id/buildings', async (req: AuthRequest, res) => {
  try {
    const { type, style, position } = req.body;
    const city = await addBuilding(req.params.id, req.userId!, type, style, position);
    await invalidateLeaderboard('city_score');
    res.json(city);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/:id/buildings/:buildingId', async (req: AuthRequest, res) => {
  try {
    const city = await removeBuilding(req.params.id, req.userId!, req.params.buildingId);
    await invalidateLeaderboard('city_score');
    res.json(city);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/:id/buildings/:buildingId/teleport', async (req: AuthRequest, res) => {
  try {
    const { position } = req.body;
    const city = await teleportBuilding(req.params.id, req.userId!, req.params.buildingId, position);
    await invalidateLeaderboard('city_score');
    res.json(city);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
