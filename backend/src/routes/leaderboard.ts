import { Router } from 'express';
import { getLeaderboard, getWeeklyReport, type LeaderboardType } from '../services/leaderboardService';

const router = Router();

router.get('/', async (req, res) => {
  try {
    const type = (req.query.type as LeaderboardType) || 'city_score';
    const validTypes: LeaderboardType[] = ['city_score', 'building_favorites', 'guild_contribution'];
    const safeType = validTypes.includes(type) ? type : 'city_score';
    const leaderboard = await getLeaderboard(safeType);
    res.json(leaderboard);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/report', async (req, res) => {
  try {
    const weekOffset = parseInt(req.query.weekOffset as string) || 0;
    const report = await getWeeklyReport(weekOffset);
    res.json(report);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
