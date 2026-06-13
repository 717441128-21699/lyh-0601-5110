import pool from '../db/pool';

export interface UserSkill {
  id: string;
  name: string;
  cooldown: number;
  lastUsed: number;
  remainingCooldown: number;
}

export async function getUserSkills(userId: string): Promise<UserSkill[]> {
  const result = await pool.query(
    'SELECT * FROM skills WHERE user_id = $1',
    [userId]
  );

  const now = Date.now();
  return result.rows.map((row: any) => {
    const elapsed = now - (row.last_used || 0);
    const remaining = Math.max(0, row.cooldown - elapsed);
    return {
      id: row.id,
      name: row.name,
      cooldown: row.cooldown,
      lastUsed: row.last_used,
      remainingCooldown: remaining,
    };
  });
}

export async function checkSkillCooldown(userId: string, skillName: string): Promise<boolean> {
  const skills = await getUserSkills(userId);
  const skill = skills.find(s => s.name === skillName);
  if (!skill) return true;
  return skill.remainingCooldown <= 0;
}

export async function useSkill(userId: string, skillName: string): Promise<UserSkill> {
  const now = Date.now();
  const result = await pool.query(
    'UPDATE skills SET last_used = $1 WHERE user_id = $2 AND name = $3 RETURNING *',
    [now, userId, skillName]
  );

  if (result.rows.length === 0) {
    throw new Error('技能不存在');
  }

  const row = result.rows[0];
  return {
    id: row.id,
    name: row.name,
    cooldown: row.cooldown,
    lastUsed: row.last_used,
    remainingCooldown: row.cooldown,
  };
}
