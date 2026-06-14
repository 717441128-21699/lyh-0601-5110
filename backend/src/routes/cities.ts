import { Router } from 'express';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import {
  getUserCities, getCityById, createCity,
  addBuilding, removeBuilding, teleportBuilding,
  toggleFavorite, getCityFavorites,
} from '../services/cityService';
import { invalidateLeaderboard } from '../services/leaderboardService';

const router = Router();
router.use(authMiddleware);

router.get('/', async (req: AuthRequest, res) => {
  try {
    const cities = await getUserCities(req.userId!);
    res.json(cities);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/:id', async (req: AuthRequest, res) => {
  try {
    const city = await getCityById(req.params.id);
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
