import { Router } from 'express';
import { getLeaderboard, getWeeklyReport } from '../services/leaderboardService';

const router = Router();

router.get('/', async (req, res) => {
  try {
    const leaderboard = await getLeaderboard();
    res.json(leaderboard);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/report', async (req, res) => {
  try {
    const report = await getWeeklyReport();
    res.json(report);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
