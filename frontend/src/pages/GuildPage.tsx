import { useState, useEffect } from 'react';
import { guildApi } from '../api';
import { useAppStore } from '../store/appStore';
import type { Guild } from '@shared/types';
import '../styles/pages.css';

export default function GuildPage() {
  const [myGuild, setMyGuild] = useState<any>(null);
  const [allGuilds, setAllGuilds] = useState<any[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [guildName, setGuildName] = useState('');
  const [contribGold, setContribGold] = useState(0);
  const [contribMats, setContribMats] = useState(0);
  const [loading, setLoading] = useState(false);
  const { user, addNotification } = useAppStore();

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const guilds = await guildApi.list();
      setAllGuilds(guilds);
      if (user?.guildId) {
        const g = await guildApi.get(user.guildId);
        setMyGuild(g);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleCreate = async () => {
    if (!guildName.trim()) {
      addNotification('error', '请输入公会名称');
      return;
    }
    setLoading(true);
    try {
      const g = await guildApi.create(guildName.trim());
      setMyGuild(g);
      addNotification('success', '公会创建成功！');
      setShowCreate(false);
    } catch (err: any) {
      addNotification('error', err.response?.data?.error || '创建失败');
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async (id: string) => {
    try {
      const g = await guildApi.join(id);
      setMyGuild(g);
      addNotification('success', '加入公会成功！');
    } catch (err: any) {
      addNotification('error', err.response?.data?.error || '加入失败');
    }
  };

  const handleContribute = async () => {
    if (!myGuild) return;
    if (contribGold <= 0 && contribMats <= 0) {
      addNotification('error', '请输入贡献数量');
      return;
    }
    try {
      const g = await guildApi.contribute(myGuild.id, contribGold, contribMats);
      setMyGuild(g);
      setContribGold(0);
      setContribMats(0);
      addNotification('success', '贡献成功！');
    } catch (err: any) {
      addNotification('error', err.response?.data?.error || '贡献失败');
    }
  };

  const handleUpgrade = async (type: string) => {
    if (!myGuild) return;
    try {
      const g = await guildApi.upgrade(myGuild.id, type);
      setMyGuild(g);
      addNotification('success', '升级成功！');
    } catch (err: any) {
      addNotification('error', err.response?.data?.error || '升级失败');
    }
  };

  if (myGuild) {
    return (
      <div className="page">
        <div className="page-header">
          <div>
            <h1 className="page-title">⚔️ {myGuild.name}</h1>
            <p className="page-subtitle">公会管理中心</p>
          </div>
        </div>

        <div className="guild-stats">
          <div className="stat-card">
            <div className="stat-icon" style={{ background: 'rgba(234, 179, 8, 0.2)' }}>💰</div>
            <div>
              <div className="stat-value">{myGuild.total_gold}</div>
              <div className="stat-label">公会金库</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon" style={{ background: 'rgba(34, 197, 94, 0.2)' }}>📦</div>
            <div>
              <div className="stat-value">{myGuild.total_materials}</div>
              <div className="stat-label">建材库存</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon" style={{ background: 'rgba(59, 130, 246, 0.2)' }}>👥</div>
            <div>
              <div className="stat-value">{myGuild.members?.length || 0}</div>
              <div className="stat-label">成员数量</div>
            </div>
          </div>
        </div>

        <div className="guild-buildings">
          <div className="guild-building-card">
            <h3>🏛️ 联合规划中心</h3>
            <p>等级 Lv.{myGuild.planning_center_level} — 提升全体成员规划速度</p>
            <p className="upgrade-cost">升级需要：{myGuild.planning_center_level * 500}💰 + {myGuild.planning_center_level * 100}📦</p>
            <button className="btn-primary" onClick={() => handleUpgrade('planning_center')}>升级</button>
          </div>
          <div className="guild-building-card">
            <h3>🏗️ 魔法建材库</h3>
            <p>等级 Lv.{myGuild.material_bank_level} — 提升全体建筑加成</p>
            <p className="upgrade-cost">升级需要：{myGuild.material_bank_level * 500}💰 + {myGuild.material_bank_level * 100}📦</p>
            <button className="btn-primary" onClick={() => handleUpgrade('material_bank')}>升级</button>
          </div>
        </div>

        <div className="section">
          <h2 className="section-title">贡献资源</h2>
          <div className="contribute-form">
            <div className="form-group inline">
              <label>金币</label>
              <input type="number" value={contribGold} onChange={(e) => setContribGold(Math.max(0, parseInt(e.target.value) || 0))} min={0} />
            </div>
            <div className="form-group inline">
              <label>材料</label>
              <input type="number" value={contribMats} onChange={(e) => setContribMats(Math.max(0, parseInt(e.target.value) || 0))} min={0} />
            </div>
            <button className="btn-primary" onClick={handleContribute}>贡献</button>
          </div>
        </div>

        <div className="section">
          <h2 className="section-title">成员列表</h2>
          <div className="member-list">
            {myGuild.members?.map((m: any) => (
              <div key={m.userId} className="member-row">
                <span className="member-name">{m.username}</span>
                <span className="member-role">{m.role}</span>
                <span className="member-contrib">贡献：{m.contribution}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">⚔️ 公会中心</h1>
          <p className="page-subtitle">加入公会，共同建设魔法世界</p>
        </div>
        <button className="btn-primary" onClick={() => setShowCreate(true)}>创建公会</button>
      </div>

      <div className="guild-list">
        {allGuilds.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">🏰</div>
            <h3>还没有公会</h3>
            <p>创建第一个公会吧！</p>
          </div>
        ) : (
          allGuilds.map((g: any) => (
            <div key={g.id} className="guild-card">
              <h3>{g.name}</h3>
              <div className="guild-meta">
                <span>👥 {g.member_count} 成员</span>
                <span>🏛️ Lv.{g.planning_center_level}</span>
              </div>
              <button className="btn-primary small" onClick={() => handleJoin(g.id)}>加入公会</button>
            </div>
          ))
        )}
      </div>

      {showCreate && (
        <div className="modal-overlay" onClick={() => setShowCreate(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="modal-title">创建公会</h2>
            <div className="form-group">
              <label>公会名称</label>
              <input value={guildName} onChange={(e) => setGuildName(e.target.value)} placeholder="给你的公会取个名字" maxLength={20} />
            </div>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setShowCreate(false)}>取消</button>
              <button className="btn-primary" onClick={handleCreate} disabled={loading}>
                {loading ? '创建中...' : '创建'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
