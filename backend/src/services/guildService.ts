import pool from '../db/pool';
import { v4 as uuidv4 } from 'uuid';
import type { Guild, GuildApplication, GuildActivity, GuildActivityType } from '@magic-city/shared';

const ROLE_HIERARCHY: Record<string, number> = {
  member: 1,
  architect: 2,
  planner: 3,
  chief: 4,
};

export async function createGuild(leaderId: string, name: string): Promise<Guild> {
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
     VALUES ($1, $2, 'chief', 0)`,
    [guildId, leaderId]
  );
  await pool.query(
    "UPDATE users SET guild_id = $1, guild_role = 'chief' WHERE id = $2",
    [guildId, leaderId]
  );
  await pool.query('COMMIT');

  await addActivity(guildId, leaderId, 'guild_create', '创建了公会', { guildName: name });

  return getGuildById(guildId) as Promise<Guild>;
}

export async function getGuildById(guildId: string): Promise<Guild | null> {
  const result = await pool.query('SELECT * FROM guilds WHERE id = $1', [guildId]);
  if (result.rows.length === 0) return null;

  const membersResult = await pool.query(
    `SELECT gm.*, u.username FROM guild_members gm
     JOIN users u ON gm.user_id = u.id
     WHERE gm.guild_id = $1
     ORDER BY 
       CASE gm.role 
         WHEN 'chief' THEN 1 
         WHEN 'planner' THEN 2 
         WHEN 'architect' THEN 3 
         ELSE 4 
       END,
       gm.contribution DESC`,
    [guildId]
  );

  return {
    id: result.rows[0].id,
    name: result.rows[0].name,
    leaderId: result.rows[0].leader_id,
    members: membersResult.rows.map((m: any) => ({
      userId: m.user_id,
      username: m.username,
      role: m.role,
      contribution: m.contribution,
    })),
    planningCenterLevel: result.rows[0].planning_center_level,
    materialBankLevel: result.rows[0].material_bank_level,
    totalGold: result.rows[0].total_gold,
    totalMaterials: result.rows[0].total_materials,
    createdAt: result.rows[0].created_at,
  };
}

export async function applyGuild(userId: string, guildId: string, message = ''): Promise<GuildApplication> {
  const userGuild = await pool.query('SELECT guild_id FROM users WHERE id = $1', [userId]);
  if (userGuild.rows[0]?.guild_id) throw new Error('您已加入公会');

  const guild = await pool.query('SELECT id FROM guilds WHERE id = $1', [guildId]);
  if (guild.rows.length === 0) throw new Error('公会不存在');

  const now = Date.now();
  const appId = uuidv4();

  await pool.query(
    `INSERT INTO guild_applications (id, guild_id, user_id, message, created_at)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (guild_id, user_id) 
     DO UPDATE SET status = 'pending', message = $4, created_at = $5`,
    [appId, guildId, userId, message, now]
  );

  const result = await pool.query(
    `SELECT ga.*, u.username FROM guild_applications ga
     JOIN users u ON ga.user_id = u.id
     WHERE ga.id = $1`,
    [appId]
  );

  return {
    id: result.rows[0].id,
    guildId: result.rows[0].guild_id,
    userId: result.rows[0].user_id,
    username: result.rows[0].username,
    status: result.rows[0].status,
    message: result.rows[0].message,
    createdAt: result.rows[0].created_at,
  };
}

export async function getGuildApplications(guildId: string): Promise<GuildApplication[]> {
  const result = await pool.query(
    `SELECT ga.*, u.username FROM guild_applications ga
     JOIN users u ON ga.user_id = u.id
     WHERE ga.guild_id = $1 AND ga.status = 'pending'
     ORDER BY ga.created_at DESC`,
    [guildId]
  );

  return result.rows.map((r: any) => ({
    id: r.id,
    guildId: r.guild_id,
    userId: r.user_id,
    username: r.username,
    status: r.status,
    message: r.message,
    createdAt: r.created_at,
  }));
}

export async function joinGuild(userId: string, guildId: string): Promise<Guild> {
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

  await addActivity(guildId, userId, 'member_join', '加入了公会', {});

  return getGuildById(guildId) as Promise<Guild>;
}

export async function approveApplication(guildId: string, applicationId: string, approverId: string): Promise<Guild> {
  const approver = await pool.query(
    "SELECT role FROM guild_members WHERE user_id = $1 AND guild_id = $2 AND role = 'chief'",
    [approverId, guildId]
  );
  if (approver.rows.length === 0) throw new Error('无权限审批申请');

  const app = await pool.query(
    "SELECT * FROM guild_applications WHERE id = $1 AND guild_id = $2 AND status = 'pending'",
    [applicationId, guildId]
  );
  if (app.rows.length === 0) throw new Error('申请不存在或已处理');

  const userId = app.rows[0].user_id;

  const userGuild = await pool.query('SELECT guild_id FROM users WHERE id = $1', [userId]);
  if (userGuild.rows[0]?.guild_id) {
    await pool.query("UPDATE guild_applications SET status = 'rejected' WHERE id = $1", [applicationId]);
    throw new Error('用户已加入其他公会');
  }

  await pool.query('BEGIN');
  await pool.query("UPDATE guild_applications SET status = 'approved' WHERE id = $1", [applicationId]);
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

  await addActivity(guildId, userId, 'member_join', '加入了公会', { approvedBy: approverId });

  return getGuildById(guildId) as Promise<Guild>;
}

export async function rejectApplication(guildId: string, applicationId: string, approverId: string): Promise<void> {
  const approver = await pool.query(
    "SELECT role FROM guild_members WHERE user_id = $1 AND guild_id = $2 AND role = 'chief'",
    [approverId, guildId]
  );
  if (approver.rows.length === 0) throw new Error('无权限审批申请');

  await pool.query(
    "UPDATE guild_applications SET status = 'rejected' WHERE id = $1 AND guild_id = $2",
    [applicationId, guildId]
  );
}

export async function promoteMember(guildId: string, targetUserId: string, newRole: string, promoterId: string): Promise<Guild> {
  const promoter = await pool.query(
    'SELECT role FROM guild_members WHERE user_id = $1 AND guild_id = $2',
    [promoterId, guildId]
  );
  if (promoter.rows.length === 0) throw new Error('您不是公会成员');

  const promoterLevel = ROLE_HIERARCHY[promoter.rows[0].role] || 0;
  const targetLevel = ROLE_HIERARCHY[newRole] || 0;

  if (promoterLevel < 4) throw new Error('只有首席规划师可以晋升成员');
  if (targetLevel >= 4) throw new Error('不能晋升为首席规划师');

  const target = await pool.query(
    'SELECT role FROM guild_members WHERE user_id = $1 AND guild_id = $2',
    [targetUserId, guildId]
  );
  if (target.rows.length === 0) throw new Error('目标用户不是公会成员');

  const currentLevel = ROLE_HIERARCHY[target.rows[0].role] || 0;
  if (targetLevel <= currentLevel) throw new Error('只能晋升到更高等级');

  await pool.query('BEGIN');
  await pool.query(
    'UPDATE guild_members SET role = $1 WHERE user_id = $2 AND guild_id = $3',
    [newRole, targetUserId, guildId]
  );
  await pool.query(
    'UPDATE users SET guild_role = $1 WHERE id = $2',
    [newRole, targetUserId]
  );
  await pool.query('COMMIT');

  const roleLabels: Record<string, string> = {
    member: '成员', architect: '建筑师', planner: '规划师', chief: '首席规划师',
  };
  await addActivity(guildId, targetUserId, 'member_promote',
    `晋升为 ${roleLabels[newRole] || newRole}`,
    { newRole, promotedBy: promoterId }
  );

  return getGuildById(guildId) as Promise<Guild>;
}

export async function contributeToGuild(userId: string, guildId: string, gold: number, materials: number): Promise<Guild> {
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

  const parts: string[] = [];
  if (gold > 0) parts.push(`${gold} 金币`);
  if (materials > 0) parts.push(`${materials} 材料`);
  await addActivity(guildId, userId, 'contribution',
    `贡献了 ${parts.join(' 和 ')}`,
    { gold, materials, totalContribution: gold + materials * 2 }
  );

  return getGuildById(guildId) as Promise<Guild>;
}

export async function upgradeGuildBuilding(
  userId: string,
  guildId: string,
  buildingType: 'planning_center' | 'material_bank'
): Promise<Guild> {
  const member = await pool.query(
    "SELECT role FROM guild_members WHERE user_id = $1 AND guild_id = $2 AND role IN ('chief', 'planner')",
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

  const buildingName = buildingType === 'planning_center' ? '规划中心' : '材料仓库';
  await addActivity(guildId, userId, 'building_upgrade',
    `升级了 ${buildingName} 到 Lv.${currentLevel + 1}`,
    { buildingType, newLevel: currentLevel + 1, goldCost, materialsCost }
  );

  return getGuildById(guildId) as Promise<Guild>;
}

export async function listGuilds() {
  const result = await pool.query(
    `SELECT g.*,
     (SELECT COUNT(*) FROM guild_members gm WHERE gm.guild_id = g.id) as member_count
     FROM guilds g ORDER BY g.created_at DESC LIMIT 50`
  );
  return result.rows;
}

async function addActivity(
  guildId: string,
  userId: string | null,
  activityType: GuildActivityType,
  description: string,
  metadata: Record<string, any> = {}
): Promise<void> {
  let username: string | null = null;
  if (userId) {
    const userResult = await pool.query('SELECT username FROM users WHERE id = $1', [userId]);
    username = userResult.rows[0]?.username || null;
  }

  await pool.query(
    `INSERT INTO guild_activities (guild_id, user_id, username, activity_type, description, metadata, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [guildId, userId, username, activityType, description, JSON.stringify(metadata), Date.now()]
  );
}

export async function getGuildActivities(guildId: string, limit = 20): Promise<GuildActivity[]> {
  const result = await pool.query(
    `SELECT * FROM guild_activities
     WHERE guild_id = $1
     ORDER BY created_at DESC
     LIMIT $2`,
    [guildId, limit]
  );

  return result.rows.map((r: any) => ({
    id: r.id,
    guildId: r.guild_id,
    userId: r.user_id,
    username: r.username,
    activityType: r.activity_type,
    description: r.description,
    metadata: r.metadata || {},
    createdAt: r.created_at,
  }));
}
