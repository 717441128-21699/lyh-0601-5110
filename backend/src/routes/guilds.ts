import { Router } from 'express';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import {
  createGuild, getGuildById, joinGuild, contributeToGuild,
  upgradeGuildBuilding, listGuilds,
} from '../services/guildService';

const router = Router();
router.use(authMiddleware);

router.get('/', async (req, res) => {
  try {
    const guilds = await listGuilds();
    res.json(guilds);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const guild = await getGuildById(req.params.id);
    if (!guild) return res.status(404).json({ error: '公会不存在' });
    res.json(guild);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/', async (req: AuthRequest, res) => {
  try {
    const { name } = req.body;
    const guild = await createGuild(req.userId!, name);
    res.json(guild);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/:id/join', async (req: AuthRequest, res) => {
  try {
    const guild = await joinGuild(req.userId!, req.params.id);
    res.json(guild);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/:id/contribute', async (req: AuthRequest, res) => {
  try {
    const { gold, materials } = req.body;
    const guild = await contributeToGuild(req.userId!, req.params.id, gold || 0, materials || 0);
    res.json(guild);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/:id/upgrade', async (req: AuthRequest, res) => {
  try {
    const { buildingType } = req.body;
    const guild = await upgradeGuildBuilding(req.userId!, req.params.id, buildingType);
    res.json(guild);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
