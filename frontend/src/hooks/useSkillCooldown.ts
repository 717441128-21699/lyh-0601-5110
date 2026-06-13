import { useState, useEffect, useCallback, useRef } from 'react';
import { skillApi, type UserSkill } from '../api';

interface SkillCooldownState {
  [skillName: string]: {
    remaining: number;
    total: number;
    ready: boolean;
  };
}

const skillCache = new Map<string, { lastUsed: number; cooldown: number }>();

export function useSkillCooldown() {
  const [skills, setSkills] = useState<SkillCooldownState>({});
  const intervalRef = useRef<number | null>(null);
  const loaded = useRef(false);

  const loadSkills = useCallback(async () => {
    try {
      const list = await skillApi.list();
      const state: SkillCooldownState = {};
      list.forEach((skill: UserSkill) => {
        skillCache.set(skill.name, { lastUsed: skill.lastUsed, cooldown: skill.cooldown });
        state[skill.name] = {
          remaining: skill.remainingCooldown,
          total: skill.cooldown,
          ready: skill.remainingCooldown <= 0,
        };
      });
      setSkills(state);
      loaded.current = true;
    } catch (e) {
      console.error('Failed to load skills:', e);
    }
  }, []);

  useEffect(() => {
    loadSkills();
  }, [loadSkills]);

  useEffect(() => {
    if (intervalRef.current) return;

    intervalRef.current = window.setInterval(() => {
      setSkills((prev) => {
        const next = { ...prev };
        let changed = false;
        for (const name of Object.keys(next)) {
          if (next[name].remaining > 0) {
            next[name] = {
              ...next[name],
              remaining: Math.max(0, next[name].remaining - 1000),
              ready: next[name].remaining - 1000 <= 0,
            };
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 1000);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, []);

  const triggerCooldown = useCallback((skillName: string, cooldownMs?: number) => {
    const cached = skillCache.get(skillName);
    const cd = cooldownMs || cached?.cooldown || 30000;

    setSkills((prev) => ({
      ...prev,
      [skillName]: {
        remaining: cd,
        total: cd,
        ready: false,
      },
    }));
  }, []);

  const getSkill = useCallback((skillName: string) => {
    return skills[skillName] || { remaining: 0, total: 0, ready: true };
  }, [skills]);

  const formatRemaining = useCallback((ms: number) => {
    const totalSeconds = Math.ceil(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    if (minutes > 0) {
      return `${minutes}分${seconds}秒`;
    }
    return `${seconds}秒`;
  }, []);

  return {
    skills,
    getSkill,
    triggerCooldown,
    loadSkills,
    formatRemaining,
  };
}
