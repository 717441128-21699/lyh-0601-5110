import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { competitionApi, cityApi } from '../api';
import { useAppStore } from '../store/appStore';
import { useSkillCooldown } from '../hooks/useSkillCooldown';
import type { Competition, City } from '@shared/types';
import '../styles/pages.css';

export default function CompetitionPage() {
  const [active, setActive] = useState<Competition[]>([]);
  const [inQueue, setInQueue] = useState(false);
  const [cities, setCities] = useState<City[]>([]);
  const [selectedCityId, setSelectedCityId] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const { addNotification, wsMessages } = useAppStore();
  const { getSkill, triggerCooldown, formatRemaining } = useSkillCooldown();
  const navigate = useNavigate();

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 5000);
    return () => clearInterval(interval);
  }, []);

  const loadData = async () => {
    try {
      const [comps, cityList] = await Promise.all([
        competitionApi.active(),
        cityApi.list(),
      ]);
      setActive(comps);
      setCities(cityList);
    } catch (e) {
      console.error(e);
    }
  };

  const handleJoinQueue = async () => {
    setLoading(true);
    try {
      await competitionApi.joinMatchmaking();
      setInQueue(true);
      addNotification('info', '已加入匹配队列，正在寻找对手...');
    } catch (err: any) {
      addNotification('error', err.response?.data?.error || '加入失败');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (compId: string) => {
    if (!selectedCityId) {
      addNotification('error', '请先选择要提交的城市蓝图');
      return;
    }
    try {
      const city = await cityApi.get(selectedCityId);
      await competitionApi.submit(compId, city);
      addNotification('success', '蓝图已提交！');
      loadData();
    } catch (err: any) {
      addNotification('error', err.response?.data?.error || '提交失败');
    }
  };

  const handleBeautify = async () => {
    const skill = getSkill('beautify_environment');
    if (!skill.ready) {
      addNotification('error', `美化技能冷却中，剩余 ${formatRemaining(skill.remaining)}`);
      return;
    }
    try {
      const result = await competitionApi.useBeautify();
      triggerCooldown('beautify_environment', result.cooldown || 60000);
      addNotification('success', `美化环境技能已使用，评分+${result.bonus}`);
    } catch (err: any) {
      addNotification('error', err.response?.data?.error || '技能使用失败');
    }
  };

  const formatTime = (ms: number) => {
    const s = Math.max(0, Math.floor(ms / 1000));
    return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">🏆 规划设计大赛</h1>
          <p className="page-subtitle">每日开放，与其他规划师一较高下</p>
        </div>
      </div>

      <div className="comp-hub">
        <div className="matchmaking-card">
          <h2>快速匹配</h2>
          <p className="card-desc">系统自动匹配实力相当的对手，5分钟限时对决</p>
          <div className="skill-actions">
            <button
              className="btn-secondary"
              onClick={handleBeautify}
              disabled={!getSkill('beautify_environment').ready}
            >
              🌿 美化环境（+评分）
              {!getSkill('beautify_environment').ready &&
                ` [${formatRemaining(getSkill('beautify_environment').remaining)}]`}
            </button>
          </div>
          <button
            className="btn-primary big"
            onClick={handleJoinQueue}
            disabled={loading || inQueue}
          >
            {inQueue ? '⏳ 匹配中...' : loading ? '处理中...' : '🎮 开始匹配'}
          </button>
          {inQueue && <p className="queue-hint">已在队列中，等待对手加入...</p>}
        </div>

        <div className="section">
          <h2 className="section-title">进行中的比赛</h2>
          {active.length === 0 ? (
            <div className="empty-state small">
              <p>暂无进行中的比赛</p>
            </div>
          ) : (
            <div className="comp-list">
              {active.map(comp => {
                const remaining = comp.endTime - Date.now();
                return (
                  <div key={comp.id} className="comp-card">
                    <div className="comp-header">
                      <h3>{comp.title}</h3>
                      <span className="comp-timer">⏱ {formatTime(remaining)}</span>
                    </div>
                    <div className="comp-info">
                      <span>👥 参赛：{comp.participants.length}人</span>
                      <span>📋 蓝图：{comp.cityBlueprints.length}份</span>
                    </div>
                    {comp.cityBlueprints.length > 0 && (
                      <div className="blueprint-scores">
                        {comp.cityBlueprints.map((bp: any, i: number) => (
                          <div key={i} className="bp-score">
                            <span>选手#{i + 1}</span>
                            <strong>{bp.score.toFixed(1)}</strong>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="comp-actions">
                      <select
                        value={selectedCityId}
                        onChange={(e) => setSelectedCityId(e.target.value)}
                        className="select-input"
                      >
                        <option value="">选择城市蓝图...</option>
                        {cities.map(c => (
                          <option key={c.id} value={c.id}>{c.name} ({c.metrics.totalScore.toFixed(1)})</option>
                        ))}
                      </select>
                      <button className="btn-primary small" onClick={() => handleSubmit(comp.id)}>
                        提交蓝图
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
