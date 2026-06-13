import pool from '../db/pool';
import { v4 as uuidv4 } from 'uuid';
import redis from '../db/redis';
import type { Competition, City } from '@magic-city/shared';
import { COMPETITION_DURATION } from '@magic-city/shared';

const MATCH_QUEUE_KEY = 'competition:match_queue';
const ACTIVE_COMPETITION_KEY = 'competition:active:';

export async function joinMatchmaking(userId: string): Promise<{ inQueue: boolean }> {
  await redis.rpush(MATCH_QUEUE_KEY, userId);
  return { inQueue: true };
}

export async function processMatchmaking(): Promise<Competition | null> {
  const queueLength = await redis.llen(MATCH_QUEUE_KEY);
  if (queueLength < 2) return null;

  const participants = await redis.lrange(MATCH_QUEUE_KEY, 0, 1);
  await redis.ltrim(MATCH_QUEUE_KEY, 2, -1);

  const now = Date.now();
  const title = `魔法都市规划大赛 #${Math.floor(Math.random() * 100000)}`;
  const result = await pool.query(
    `INSERT INTO competitions (id, title, status, start_time, end_time, participants)
     VALUES ($1, $2, 'in_progress', $3, $4, $5)
     RETURNING *`,
    [uuidv4(), title, now, now + COMPETITION_DURATION, participants]
  );

  const competition = mapCompetition(result.rows[0]);
  await redis.setex(
    ACTIVE_COMPETITION_KEY + competition.id,
    Math.ceil(COMPETITION_DURATION / 1000) + 60,
    JSON.stringify(competition)
  );

  return competition;
}

export async function submitBlueprint(
  competitionId: string,
  userId: string,
  city: City
) {
  const result = await pool.query('SELECT * FROM competitions WHERE id = $1', [competitionId]);
  if (result.rows.length === 0) throw new Error('比赛不存在');

  const comp = result.rows[0];
  const blueprints = comp.city_blueprints || [];
  const existingIndex = blueprints.findIndex((b: any) => b.userId === userId);

  const score = city.metrics.totalScore;
  const entry = { userId, city, score };

  if (existingIndex >= 0) {
    blueprints[existingIndex] = entry;
  } else {
    blueprints.push(entry);
  }

  await pool.query(
    'UPDATE competitions SET city_blueprints = $1 WHERE id = $2',
    [JSON.stringify(blueprints), competitionId]
  );

  const cached = await redis.get(ACTIVE_COMPETITION_KEY + competitionId);
  if (cached) {
    const parsed = JSON.parse(cached);
    parsed.cityBlueprints = blueprints;
    await redis.setex(
      ACTIVE_COMPETITION_KEY + competitionId,
      Math.ceil(COMPETITION_DURATION / 1000) + 60,
      JSON.stringify(parsed)
    );
  }

  return entry;
}

export async function finishCompetition(competitionId: string) {
  const result = await pool.query('SELECT * FROM competitions WHERE id = $1', [competitionId]);
  if (result.rows.length === 0) throw new Error('比赛不存在');

  const comp = result.rows[0];
  const blueprints = comp.city_blueprints || [];
  if (blueprints.length === 0) {
    await pool.query(
      "UPDATE competitions SET status = 'finished' WHERE id = $1",
      [competitionId]
    );
    return null;
  }

  let winner: any = null;
  for (const bp of blueprints) {
    if (!winner || bp.score > winner.score) {
      winner = bp;
    }
  }

  await pool.query(
    "UPDATE competitions SET status = 'finished', winner_id = $1 WHERE id = $2",
    [winner.userId, competitionId]
  );

  const points = Math.floor(winner.score * 10);
  await pool.query(
    'UPDATE users SET points = points + $1, exp = exp + $2 WHERE id = $3',
    [points, points, winner.userId]
  );

  for (const bp of blueprints) {
    if (bp.userId !== winner.userId) {
      await pool.query(
        'UPDATE users SET points = points + $1, exp = exp + $2 WHERE id = $3',
        [10, 10, bp.userId]
      );
    }
  }

  await redis.del(ACTIVE_COMPETITION_KEY + competitionId);
  return { winnerId: winner.userId, score: winner.score, points };
}

export async function getActiveCompetitions(): Promise<Competition[]> {
  const result = await pool.query(
    "SELECT * FROM competitions WHERE status = 'in_progress' ORDER BY start_time DESC LIMIT 20"
  );
  return result.rows.map(mapCompetition);
}

export async function getCompetitionById(id: string): Promise<Competition | null> {
  const cached = await redis.get(ACTIVE_COMPETITION_KEY + id);
  if (cached) return JSON.parse(cached);

  const result = await pool.query('SELECT * FROM competitions WHERE id = $1', [id]);
  return result.rows.length > 0 ? mapCompetition(result.rows[0]) : null;
}

function mapCompetition(row: any): Competition {
  return {
    id: row.id,
    title: row.title,
    status: row.status,
    startTime: row.start_time,
    endTime: row.end_time,
    participants: row.participants || [],
    judges: row.judges || [],
    cityBlueprints: row.city_blueprints || [],
    winnerId: row.winner_id,
  };
}

import { checkSkillCooldown, useSkill, getUserSkills } from './skillService';

export async function useBeautifySkill(userId: string): Promise<{ bonus: number; cooldown: number }> {
  const canUse = await checkSkillCooldown(userId, 'beautify_environment');
  if (!canUse) {
    const skills = await getUserSkills(userId);
    const skill = skills.find(s => s.name === 'beautify_environment');
    const remaining = skill?.remainingCooldown || 60000;
    throw new Error(`美化技能冷却中，剩余 ${Math.ceil(remaining / 1000)} 秒`);
  }

  const skill = await useSkill(userId, 'beautify_environment');

  return { bonus: 5, cooldown: skill.cooldown };
}
