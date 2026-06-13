import { Router } from 'express';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { createListing, getListings, buyListing, cancelListing } from '../services/tradeService';

const router = Router();
router.use(authMiddleware);

router.get('/', async (req, res) => {
  try {
    const { type } = req.query as { type?: string };
    const listings = await getListings(type);
    res.json(listings);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/', async (req: AuthRequest, res) => {
  try {
    const { itemType, itemData, price } = req.body;
    const listing = await createListing(req.userId!, itemType, itemData, price);
    res.json(listing);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/:id/buy', async (req: AuthRequest, res) => {
  try {
    const result = await buyListing(req.params.id, req.userId!);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/:id', async (req: AuthRequest, res) => {
  try {
    const result = await cancelListing(req.params.id, req.userId!);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
