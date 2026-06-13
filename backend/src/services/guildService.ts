import pool from '../db/pool';
import { v4 as uuidv4 } from 'uuid';

export async function createGuild(leaderId: string, name: string) {
  const existing = await pool.query('SELECT id FROM guilds WHERE name = $1', [name]);
  if (existing.rows.length > 0) throw new Error('公会名称已存在');

  const userGuild = await pool.query('SELECT guild_id FROM users WHERE id = $1', [leaderId]);
  if (userGuild.rows[0]?.guild_id) throw new Error('您已加入公会');

  const now = Date.now();
  const guildId = uuidv4();

  await pool.query('BEGIN');
  await pool.query(
    `INSERT INTO guilds (id, name, leader_id, created_at)
     VALUES ($1, $2, $3, $4)`,
    [guildId, name, leaderId, now]
  );
  await pool.query(
    `INSERT INTO guild_members (guild_id, user_id, role, contribution)
     VALUES ($1, $2, 'leader', 0)`,
    [guildId, leaderId]
  );
  await pool.query(
    "UPDATE users SET guild_id = $1, guild_role = 'leader' WHERE id = $2",
    [guildId, leaderId]
  );
  await pool.query('COMMIT');

  return getGuildById(guildId);
}

export async function getGuildById(guildId: string) {
  const result = await pool.query('SELECT * FROM guilds WHERE id = $1', [guildId]);
  if (result.rows.length === 0) return null;

  const membersResult = await pool.query(
    `SELECT gm.*, u.username FROM guild_members gm
     JOIN users u ON gm.user_id = u.id
     WHERE gm.guild_id = $1
     ORDER BY gm.contribution DESC`,
    [guildId]
  );

  return {
    ...result.rows[0],
    members: membersResult.rows.map((m: any) => ({
      userId: m.user_id,
      username: m.username,
      role: m.role,
      contribution: m.contribution,
    })),
  };
}

export async function joinGuild(userId: string, guildId: string) {
  const userGuild = await pool.query('SELECT guild_id FROM users WHERE id = $1', [userId]);
  if (userGuild.rows[0]?.guild_id) throw new Error('您已加入公会');

  const guild = await pool.query('SELECT id FROM guilds WHERE id = $1', [guildId]);
  if (guild.rows.length === 0) throw new Error('公会不存在');

  await pool.query('BEGIN');
  await pool.query(
    `INSERT INTO guild_members (guild_id, user_id, role, contribution)
     VALUES ($1, $2, 'member', 0)`,
    [guildId, userId]
  );
  await pool.query(
    "UPDATE users SET guild_id = $1, guild_role = 'member' WHERE id = $2",
    [guildId, userId]
  );
  await pool.query('COMMIT');

  return getGuildById(guildId);
}

export async function contributeToGuild(userId: string, guildId: string, gold: number, materials: number) {
  const member = await pool.query(
    'SELECT * FROM guild_members WHERE user_id = $1 AND guild_id = $2',
    [userId, guildId]
  );
  if (member.rows.length === 0) throw new Error('您不是该公会成员');

  const user = await pool.query('SELECT coins FROM users WHERE id = $1', [userId]);
  if ((user.rows[0]?.coins || 0) < gold) throw new Error('金币不足');

  await pool.query('BEGIN');
  await pool.query('UPDATE users SET coins = coins - $1 WHERE id = $2', [gold, userId]);
  await pool.query(
    'UPDATE guilds SET total_gold = total_gold + $1, total_materials = total_materials + $2 WHERE id = $3',
    [gold, materials, guildId]
  );
  await pool.query(
    'UPDATE guild_members SET contribution = contribution + $1 WHERE user_id = $2 AND guild_id = $3',
    [gold + materials * 2, userId, guildId]
  );
  await pool.query('COMMIT');

  return getGuildById(guildId);
}

export async function upgradeGuildBuilding(
  userId: string,
  guildId: string,
  buildingType: 'planning_center' | 'material_bank'
) {
  const member = await pool.query(
    "SELECT role FROM guild_members WHERE user_id = $1 AND guild_id = $2 AND role IN ('leader', 'officer')",
    [userId, guildId]
  );
  if (member.rows.length === 0) throw new Error('无权限升级公会建筑');

  const guild = await pool.query('SELECT * FROM guilds WHERE id = $1', [guildId]);
  if (guild.rows.length === 0) throw new Error('公会不存在');

  const levelKey = buildingType === 'planning_center' ? 'planning_center_level' : 'material_bank_level';
  const currentLevel = guild.rows[0][levelKey];
  const goldCost = currentLevel * 500;
  const materialsCost = currentLevel * 100;

  if (guild.rows[0].total_gold < goldCost || guild.rows[0].total_materials < materialsCost) {
    throw new Error(`资源不足，需要 ${goldCost} 金币和 ${materialsCost} 材料`);
  }

  await pool.query(
    `UPDATE guilds SET ${levelKey} = ${levelKey} + 1, total_gold = total_gold - $1, total_materials = total_materials - $2
     WHERE id = $3`,
    [goldCost, materialsCost, guildId]
  );

  return getGuildById(guildId);
}

export async function listGuilds() {
  const result = await pool.query(
    `SELECT g.*,
     (SELECT COUNT(*) FROM guild_members gm WHERE gm.guild_id = g.id) as member_count
     FROM guilds g ORDER BY g.created_at DESC LIMIT 50`
  );
  return result.rows;
}
