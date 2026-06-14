import { Router } from 'express';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import {
  createGuild, getGuildById, joinGuild, contributeToGuild,
  upgradeGuildBuilding, listGuilds, applyGuild, getGuildApplications,
  approveApplication, rejectApplication, promoteMember, getGuildActivities,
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

router.post('/:id/apply', async (req: AuthRequest, res) => {
  try {
    const { message } = req.body;
    const app = await applyGuild(req.userId!, req.params.id, message || '');
    res.json(app);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/:id/applications', async (req: AuthRequest, res) => {
  try {
    const apps = await getGuildApplications(req.params.id);
    res.json(apps);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/:id/applications/:appId/approve', async (req: AuthRequest, res) => {
  try {
    const guild = await approveApplication(req.params.id, req.params.appId, req.userId!);
    res.json(guild);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/:id/applications/:appId/reject', async (req: AuthRequest, res) => {
  try {
    await rejectApplication(req.params.id, req.params.appId, req.userId!);
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/:id/members/:userId/promote', async (req: AuthRequest, res) => {
  try {
    const { newRole } = req.body;
    const guild = await promoteMember(req.params.id, req.params.userId, newRole, req.userId!);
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

router.get('/:id/activities', async (req: AuthRequest, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 20;
    const activities = await getGuildActivities(req.params.id, limit);
    res.json(activities);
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
