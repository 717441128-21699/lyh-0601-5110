import pool from '../db/pool';
import { v4 as uuidv4 } from 'uuid';
import { TRADE_FEE_PERCENT } from '@magic-city/shared';

export async function createListing(
  sellerId: string,
  itemType: 'blueprint' | 'drawing',
  itemData: any,
  price: number
) {
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const historyResult = await pool.query(
    'SELECT price FROM trade_history WHERE item_type = $1 AND timestamp > $2',
    [itemType, sevenDaysAgo]
  );

  let suggestedMin = Math.floor(price * 0.8);
  let suggestedMax = Math.floor(price * 1.2);
  if (historyResult.rows.length > 0) {
    const prices = historyResult.rows.map((r: any) => r.price);
    const avg = prices.reduce((a: number, b: number) => a + b, 0) / prices.length;
    suggestedMin = Math.floor(avg * 0.85);
    suggestedMax = Math.floor(avg * 1.15);
  }

  const result = await pool.query(
    `INSERT INTO trade_listings (id, seller_id, item_type, item_data, price, suggested_price_min, suggested_price_max)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [uuidv4(), sellerId, itemType, JSON.stringify(itemData), price, suggestedMin, suggestedMax]
  );

  return mapListing(result.rows[0]);
}

export async function getListings(itemType?: string) {
  let query = "SELECT tl.*, u.username as seller_name FROM trade_listings tl JOIN users u ON tl.seller_id = u.id WHERE tl.status = 'listed'";
  const params: any[] = [];
  if (itemType) {
    query += ' AND tl.item_type = $1';
    params.push(itemType);
  }
  query += ' ORDER BY tl.created_at DESC LIMIT 100';

  const result = await pool.query(query, params);
  return result.rows.map((r: any) => ({ ...mapListing(r), sellerName: r.seller_name }));
}

export async function buyListing(listingId: string, buyerId: string) {
  const result = await pool.query(
    "SELECT * FROM trade_listings WHERE id = $1 AND status = 'listed'",
    [listingId]
  );
  if (result.rows.length === 0) throw new Error('商品不存在或已售出');

  const listing = result.rows[0];
  if (listing.seller_id === buyerId) throw new Error('不能购买自己的商品');

  const buyerResult = await pool.query('SELECT coins FROM users WHERE id = $1', [buyerId]);
  if ((buyerResult.rows[0]?.coins || 0) < listing.price) {
    throw new Error('金币不足');
  }

  const fee = Math.floor(listing.price * TRADE_FEE_PERCENT);
  const sellerEarning = listing.price - fee;

  await pool.query('BEGIN');
  await pool.query('UPDATE users SET coins = coins - $1 WHERE id = $2', [listing.price, buyerId]);
  await pool.query('UPDATE users SET coins = coins + $1 WHERE id = $2', [sellerEarning, listing.seller_id]);
  await pool.query(
    "UPDATE trade_listings SET status = 'sold', buyer_id = $1, sold_at = $2 WHERE id = $3",
    [buyerId, Date.now(), listingId]
  );
  await pool.query(
    'INSERT INTO trade_history (item_type, price, timestamp) VALUES ($1, $2, $3)',
    [listing.item_type, listing.price, Date.now()]
  );
  await pool.query('COMMIT');

  return {
    listingId,
    buyerId,
    sellerId: listing.seller_id,
    price: listing.price,
    fee,
  };
}

export async function cancelListing(listingId: string, userId: string) {
  const result = await pool.query(
    "SELECT * FROM trade_listings WHERE id = $1 AND status = 'listed'",
    [listingId]
  );
  if (result.rows.length === 0) throw new Error('商品不存在或已售出');
  if (result.rows[0].seller_id !== userId) throw new Error('无权限取消此商品');

  await pool.query("UPDATE trade_listings SET status = 'cancelled' WHERE id = $1", [listingId]);
  return { success: true };
}

function mapListing(row: any) {
  return {
    id: row.id,
    sellerId: row.seller_id,
    buyerId: row.buyer_id,
    itemType: row.item_type,
    itemData: row.item_data,
    price: row.price,
    suggestedPriceMin: row.suggested_price_min,
    suggestedPriceMax: row.suggested_price_max,
    status: row.status,
    createdAt: row.created_at,
    soldAt: row.sold_at,
  };
}
