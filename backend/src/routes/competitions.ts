import { Router } from 'express';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import {
  joinMatchmaking, getActiveCompetitions, getCompetitionById,
  submitBlueprint, useBeautifySkill,
} from '../services/competitionService';

const router = Router();
router.use(authMiddleware);

router.post('/matchmaking', async (req: AuthRequest, res) => {
  try {
    const result = await joinMatchmaking(req.userId!);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/active', async (req, res) => {
  try {
    const comps = await getActiveCompetitions();
    res.json(comps);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const comp = await getCompetitionById(req.params.id);
    if (!comp) return res.status(404).json({ error: '比赛不存在' });
    res.json(comp);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/:id/submit', async (req: AuthRequest, res) => {
  try {
    const { city } = req.body;
    const entry = await submitBlueprint(req.params.id, req.userId!, city);
    res.json(entry);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/skill/beautify', async (req: AuthRequest, res) => {
  try {
    const result = await useBeautifySkill(req.userId!);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
