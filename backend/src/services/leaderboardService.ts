import pool from '../db/pool';
import redis from '../db/redis';

export type LeaderboardType = 'city_score' | 'building_favorites' | 'guild_contribution';

const CACHE_KEYS: Record<LeaderboardType, string> = {
  city_score: 'leaderboard:city_score',
  building_favorites: 'leaderboard:building_favorites',
  guild_contribution: 'leaderboard:guild_contribution',
};
const CACHE_TTL = 300;

export async function getLeaderboard(type: LeaderboardType = 'city_score') {
  const cacheKey = CACHE_KEYS[type] || CACHE_KEYS.city_score;
  const cached = await redis.get(cacheKey);
  if (cached) {
    return JSON.parse(cached);
  }

  let orderBy = 'city_score DESC';
  let selectField = 'city_score';

  if (type === 'building_favorites') {
    orderBy = 'building_favorites DESC';
    selectField = 'building_favorites';
  } else if (type === 'guild_contribution') {
    orderBy = 'guild_contribution DESC';
    selectField = 'guild_contribution';
  }

  const result = await pool.query(`
    SELECT u.id, u.username,
      COALESCE(MAX((c.metrics->>'totalScore')::float), 0) as city_score,
      u.points as building_favorites,
      COALESCE(gm.contribution, 0) as guild_contribution
    FROM users u
    LEFT JOIN cities c ON c.user_id = u.id
    LEFT JOIN guild_members gm ON gm.user_id = u.id
    GROUP BY u.id, u.username, u.points, gm.contribution
    ORDER BY ${orderBy}
    LIMIT 100
  `);

  const entries = result.rows.map((row: any, idx: number) => ({
    userId: row.id,
    username: row.username,
    cityScore: parseFloat(row.city_score) || 0,
    buildingFavorites: parseInt(row.building_favorites) || 0,
    guildContribution: parseInt(row.guild_contribution) || 0,
    rank: idx + 1,
  }));

  await redis.setex(cacheKey, CACHE_TTL, JSON.stringify(entries));
  return entries;
}

export async function invalidateLeaderboard(type?: LeaderboardType) {
  if (type) {
    await redis.del(CACHE_KEYS[type]);
  } else {
    await Promise.all(Object.values(CACHE_KEYS).map(k => redis.del(k)));
  }
}

export async function getWeeklyReport() {
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

  const [styleResult, compResult, tradeResult, metricsResult] = await Promise.all([
    pool.query(
      `SELECT style, COUNT(*) as count FROM cities
       WHERE created_at > $1 GROUP BY style`,
      [weekAgo]
    ),
    pool.query(
      `SELECT jsonb_array_elements(city_blueprints)->>'score' as score
       FROM competitions WHERE status = 'finished' AND end_time > $1
       LIMIT 50`,
      [weekAgo]
    ),
    pool.query(
      `SELECT to_char(to_timestamp(timestamp/1000)::date, 'YYYY-MM-DD') as date,
       AVG(price) as avg_price
       FROM trade_history WHERE timestamp > $1
       GROUP BY date ORDER BY date`,
      [weekAgo]
    ),
    pool.query(
      `SELECT AVG((metrics->>'prosperity')::float) as avg_prosperity,
       AVG((metrics->>'magicEfficiency')::float) as avg_magic,
       AVG((metrics->>'satisfaction')::float) as avg_satisfaction
       FROM cities WHERE updated_at > $1`,
      [weekAgo]
    ),
  ]);

  const heatmap: Record<string, number> = { classical: 0, elven: 0, elemental: 0 };
  styleResult.rows.forEach((r: any) => { heatmap[r.style] = parseInt(r.count); });

  const scoreCurve = compResult.rows.map((r: any) => parseFloat(r.score) || 0);
  const trends = tradeResult.rows.map((r: any) => ({
    date: r.date,
    avgPrice: Math.round(parseFloat(r.avg_price)),
  }));

  const avg = metricsResult.rows[0] || {};
  const radar = {
    prosperity: Math.round(parseFloat(avg.avg_prosperity) || 50),
    magicEfficiency: Math.round(parseFloat(avg.avg_magic) || 50),
    satisfaction: Math.round(parseFloat(avg.avg_satisfaction) || 50),
    creativity: Math.round(scoreCurve.length > 0 ? scoreCurve.reduce((a, b) => a + b, 0) / scoreCurve.length : 50),
    connectivity: Math.round(60 + Math.random() * 20),
  };

  return {
    weekStart: weekAgo,
    weekEnd: Date.now(),
    styleUsageHeatmap: heatmap,
    competitionScoreCurve: scoreCurve,
    tradePriceTrends: trends,
    energyRadar: radar,
  };
}
