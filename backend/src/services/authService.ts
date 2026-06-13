import pool from '../db/pool';
import bcrypt from 'bcryptjs';
import { signToken } from '../middleware/auth';
import type { User } from '@magic-city/shared';

export async function registerUser(username: string, email: string, password: string) {
  const existing = await pool.query(
    'SELECT id FROM users WHERE username = $1 OR email = $2',
    [username, email]
  );
  if (existing.rows.length > 0) {
    throw new Error('用户名或邮箱已存在');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const result = await pool.query(
    `INSERT INTO users (username, email, password_hash)
     VALUES ($1, $2, $3)
     RETURNING id, username, email, role, level, exp, coins, points, guild_id, guild_role, created_at`,
    [username, email, passwordHash]
  );

  await pool.query(
    `INSERT INTO skills (user_id, name, cooldown) VALUES
     ($1, 'teleport_building', 30000),
     ($1, 'beautify_environment', 60000)`,
    [result.rows[0].id]
  );

  const user = result.rows[0];
  const token = signToken(user.id);
  return { user: mapUser(user), token };
}

export async function loginUser(username: string, password: string) {
  const result = await pool.query(
    'SELECT * FROM users WHERE username = $1',
    [username]
  );
  if (result.rows.length === 0) {
    throw new Error('用户名或密码错误');
  }

  const user = result.rows[0];
  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    throw new Error('用户名或密码错误');
  }

  const token = signToken(user.id);
  return { user: mapUser(user), token };
}

export async function getUserById(userId: string): Promise<User | null> {
  const result = await pool.query(
    `SELECT id, username, email, role, level, exp, coins, points, guild_id, guild_role, created_at
     FROM users WHERE id = $1`,
    [userId]
  );
  return result.rows.length > 0 ? mapUser(result.rows[0]) : null;
}

function mapUser(row: any): User {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    role: row.role,
    level: row.level,
    exp: row.exp,
    coins: row.coins,
    points: row.points,
    guildId: row.guild_id,
    guildRole: row.guild_role,
    createdAt: row.created_at,
  };
}
