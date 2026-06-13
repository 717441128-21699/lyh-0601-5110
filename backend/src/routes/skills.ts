import { Router } from 'express';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { getUserSkills } from '../services/skillService';

const router = Router();
router.use(authMiddleware);

router.get('/', async (req: AuthRequest, res) => {
  try {
    const skills = await getUserSkills(req.userId!);
    res.json(skills);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
