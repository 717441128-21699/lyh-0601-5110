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
      COALESCE((
        SELECT COUNT(*) FROM city_favorites cf
        JOIN cities c2 ON c2.id = cf.city_id
        WHERE c2.user_id = u.id
      ), 0) as building_favorites,
      COALESCE(gm.contribution, 0) as guild_contribution
    FROM users u
    LEFT JOIN cities c ON c.user_id = u.id
    LEFT JOIN guild_members gm ON gm.user_id = u.id
    GROUP BY u.id, u.username, gm.contribution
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

export async function getWeeklyReport(weekOffset = 0) {
  const now = Date.now();
  const weekMs = 7 * 24 * 60 * 60 * 1000;
  const weekEnd = now - weekOffset * weekMs;
  const weekStart = weekEnd - weekMs;

  const [styleResult, compResult, tradeResult, metricsResult, favResult, guildResult] = await Promise.all([
    pool.query(
      `SELECT style, COUNT(*) as count FROM cities
       WHERE created_at > $1 AND created_at <= $2 GROUP BY style`,
      [weekStart, weekEnd]
    ),
    pool.query(
      `SELECT jsonb_array_elements(city_blueprints)->>'score' as score
       FROM competitions WHERE status = 'finished' AND end_time > $1 AND end_time <= $2
       LIMIT 50`,
      [weekStart, weekEnd]
    ),
    pool.query(
      `SELECT to_char(to_timestamp(timestamp/1000)::date, 'YYYY-MM-DD') as date,
       AVG(price) as avg_price
       FROM trade_history WHERE timestamp > $1 AND timestamp <= $2
       GROUP BY date ORDER BY date`,
      [weekStart, weekEnd]
    ),
    pool.query(
      `SELECT AVG((metrics->>'totalScore')::float) as avg_score,
       MAX((metrics->>'totalScore')::float) as max_score,
       COUNT(*) as total_cities
       FROM cities WHERE updated_at > $1 AND updated_at <= $2`,
      [weekStart, weekEnd]
    ),
    pool.query(
      `SELECT COUNT(*) as total_favorites,
       COUNT(DISTINCT city_id) as favored_cities
       FROM city_favorites WHERE created_at > $1 AND created_at <= $2`,
      [weekStart, weekEnd]
    ),
    pool.query(
      `SELECT COALESCE(SUM(contribution), 0) as total_contribution,
       COUNT(DISTINCT user_id) as contributing_members
       FROM guild_members
       WHERE contribution > 0 AND updated_at > $1 AND updated_at <= $2`,
      [weekStart, weekEnd]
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
    prosperity: Math.round(parseFloat(avg.avg_score) * 0.7 || 50),
    magicEfficiency: Math.round(parseFloat(avg.avg_score) * 0.65 || 50),
    satisfaction: Math.round(parseFloat(avg.avg_score) * 0.75 || 50),
    creativity: Math.round(scoreCurve.length > 0 ? scoreCurve.reduce((a, b) => a + b, 0) / scoreCurve.length : 50),
    connectivity: Math.round(60 + Math.random() * 20),
  };

  const cityStats = {
    totalCities: parseInt(avg.total_cities) || 0,
    avgScore: Math.round(parseFloat(avg.avg_score) || 0),
    maxScore: Math.round(parseFloat(avg.max_score) || 0),
  };

  const favStats = {
    totalFavorites: parseInt(favResult.rows[0]?.total_favorites) || 0,
    favoredCities: parseInt(favResult.rows[0]?.favored_cities) || 0,
    avgPerCity: favResult.rows[0]?.favored_cities > 0
      ? Math.round(parseInt(favResult.rows[0].total_favorites) / parseInt(favResult.rows[0].favored_cities))
      : 0,
  };

  const guildStats = {
    totalContribution: parseInt(guildResult.rows[0]?.total_contribution) || 0,
    contributingMembers: parseInt(guildResult.rows[0]?.contributing_members) || 0,
  };

  return {
    weekStart,
    weekEnd,
    weekOffset,
    styleUsageHeatmap: heatmap,
    competitionScoreCurve: scoreCurve,
    tradePriceTrends: trends,
    energyRadar: radar,
    cityStats,
    favoriteStats: favStats,
    guildStats,
  };
}
