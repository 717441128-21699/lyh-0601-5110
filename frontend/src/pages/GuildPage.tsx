import { useState, useEffect } from 'react';
import { guildApi, authApi } from '../api';
import { useAppStore } from '../store/appStore';
import type { Guild, GuildApplication, GuildRole, GuildActivity } from '@shared/types';
import '../styles/pages.css';
import '../styles/guild.css';

const ROLE_LABELS: Record<string, string> = {
  chief: '👑 首席规划师',
  planner: '📐 规划师',
  architect: '🏗️ 建筑师',
  member: '👤 成员',
};

const ROLE_HIERARCHY: Record<string, number> = {
  member: 1,
  architect: 2,
  planner: 3,
  chief: 4,
};

export default function GuildPage() {
  const [myGuild, setMyGuild] = useState<Guild | null>(null);
  const [allGuilds, setAllGuilds] = useState<any[]>([]);
  const [applications, setApplications] = useState<GuildApplication[]>([]);
  const [activities, setActivities] = useState<GuildActivity[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [showApply, setShowApply] = useState<string | null>(null);
  const [applyMessage, setApplyMessage] = useState('');
  const [guildName, setGuildName] = useState('');
  const [contribGold, setContribGold] = useState(0);
  const [contribMats, setContribMats] = useState(0);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'info' | 'members' | 'applications' | 'activities'>('info');
  const { user, addNotification, setUser } = useAppStore();

  const isChief = user?.guildRole === 'chief';
  const myRoleLevel = user?.guildRole ? ROLE_HIERARCHY[user.guildRole] || 0 : 0;

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (myGuild) {
      loadActivities();
      if (isChief) {
        loadApplications();
        const interval = setInterval(loadApplications, 10000);
        return () => clearInterval(interval);
      }
    }
  }, [myGuild?.id, isChief]);

  const loadData = async () => {
    try {
      const [guilds, freshUser] = await Promise.all([
        guildApi.list(),
        authApi.me().catch(() => null),
      ]);
      if (freshUser) {
        setUser(freshUser);
      }
      setAllGuilds(guilds);
      if (freshUser?.guildId) {
        const g = await guildApi.get(freshUser.guildId);
        setMyGuild(g);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const loadApplications = async () => {
    if (!myGuild) return;
    try {
      const apps = await guildApi.getApplications(myGuild.id);
      setApplications(apps);
    } catch (e) {
      console.error(e);
    }
  };

  const loadActivities = async () => {
    if (!myGuild) return;
    try {
      const acts = await guildApi.getActivities(myGuild.id, 30);
      setActivities(acts);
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
      const freshUser = await authApi.me();
      setUser(freshUser);
      setMyGuild(g);
      addNotification('success', '公会创建成功！');
      setShowCreate(false);
      setGuildName('');
    } catch (err: any) {
      addNotification('error', err.response?.data?.error || '创建失败');
    } finally {
      setLoading(false);
    }
  };

  const handleApply = async (guildId: string) => {
    setLoading(true);
    try {
      await guildApi.apply(guildId, applyMessage);
      addNotification('success', '申请已提交，等待审批！');
      setShowApply(null);
      setApplyMessage('');
    } catch (err: any) {
      addNotification('error', err.response?.data?.error || '申请失败');
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (appId: string) => {
    if (!myGuild) return;
    try {
      const g = await guildApi.approveApplication(myGuild.id, appId);
      setMyGuild(g);
      setApplications(prev => prev.filter(a => a.id !== appId));
      addNotification('success', '已通过申请');
      loadApplications();
    } catch (err: any) {
      addNotification('error', err.response?.data?.error || '审批失败');
    }
  };

  const handleReject = async (appId: string) => {
    if (!myGuild) return;
    try {
      await guildApi.rejectApplication(myGuild.id, appId);
      setApplications(prev => prev.filter(a => a.id !== appId));
      addNotification('info', '已拒绝申请');
    } catch (err: any) {
      addNotification('error', err.response?.data?.error || '操作失败');
    }
  };

  const handlePromote = async (userId: string, currentRole: string) => {
    if (!myGuild) return;
    const roles = ['member', 'architect', 'planner'];
    const idx = roles.indexOf(currentRole);
    if (idx < 0 || idx >= roles.length - 1) return;
    const newRole = roles[idx + 1] as GuildRole;

    try {
      const g = await guildApi.promoteMember(myGuild.id, userId, newRole);
      setMyGuild(g);
      addNotification('success', `已晋升为${ROLE_LABELS[newRole]}`);
    } catch (err: any) {
      addNotification('error', err.response?.data?.error || '晋升失败');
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

  const handleUpgrade = async (type: 'planning_center' | 'material_bank') => {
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
            <p className="page-subtitle">
              {ROLE_LABELS[user?.guildRole || 'member']} · 公会管理中心
            </p>
          </div>
        </div>

        <div className="guild-tabs">
          <button
            className={'tab-btn' + (activeTab === 'info' ? ' active' : '')}
            onClick={() => setActiveTab('info')}
          >
            🏛️ 公会概况
          </button>
          <button
            className={'tab-btn' + (activeTab === 'activities' ? ' active' : '')}
            onClick={() => setActiveTab('activities')}
          >
            📜 最近动态
          </button>
          <button
            className={'tab-btn' + (activeTab === 'members' ? ' active' : '')}
            onClick={() => setActiveTab('members')}
          >
            👥 成员列表
          </button>
          {isChief && (
            <button
              className={'tab-btn' + (activeTab === 'applications' ? ' active' : '')}
              onClick={() => setActiveTab('applications')}
            >
              📋 申请管理
              {applications.length > 0 && (
                <span className="tab-badge">{applications.length}</span>
              )}
            </button>
          )}
        </div>

        {activeTab === 'info' && (
          <>
            <div className="guild-stats">
              <div className="stat-card">
                <div className="stat-icon" style={{ background: 'rgba(234, 179, 8, 0.2)' }}>💰</div>
                <div>
                  <div className="stat-value">{myGuild.totalGold}</div>
                  <div className="stat-label">公会金库</div>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon" style={{ background: 'rgba(34, 197, 94, 0.2)' }}>📦</div>
                <div>
                  <div className="stat-value">{myGuild.totalMaterials}</div>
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
                <p>等级 Lv.{myGuild.planningCenterLevel} — 提升全体成员规划速度</p>
                <p className="upgrade-cost">
                  升级需要：{myGuild.planningCenterLevel * 500}💰 + {myGuild.planningCenterLevel * 100}📦
                </p>
                <button
                  className="btn-primary"
                  onClick={() => handleUpgrade('planning_center')}
                  disabled={!isChief && user?.guildRole !== 'planner'}
                >
                  {isChief || user?.guildRole === 'planner' ? '升级' : '无权限'}
                </button>
              </div>
              <div className="guild-building-card">
                <h3>🏗️ 魔法建材库</h3>
                <p>等级 Lv.{myGuild.materialBankLevel} — 提升全体建筑加成</p>
                <p className="upgrade-cost">
                  升级需要：{myGuild.materialBankLevel * 500}💰 + {myGuild.materialBankLevel * 100}📦
                </p>
                <button
                  className="btn-primary"
                  onClick={() => handleUpgrade('material_bank')}
                  disabled={!isChief && user?.guildRole !== 'planner'}
                >
                  {isChief || user?.guildRole === 'planner' ? '升级' : '无权限'}
                </button>
              </div>
            </div>

            <div className="section">
              <h2 className="section-title">贡献资源</h2>
              <div className="contribute-form">
                <div className="form-group inline">
                  <label>金币</label>
                  <input
                    type="number"
                    value={contribGold}
                    onChange={(e) => setContribGold(Math.max(0, parseInt(e.target.value) || 0))}
                    min={0}
                  />
                </div>
                <div className="form-group inline">
                  <label>材料</label>
                  <input
                    type="number"
                    value={contribMats}
                    onChange={(e) => setContribMats(Math.max(0, parseInt(e.target.value) || 0))}
                    min={0}
                  />
                </div>
                <button className="btn-primary" onClick={handleContribute}>贡献</button>
              </div>
            </div>
          </>
        )}

        {activeTab === 'activities' && (
          <div className="section">
            <h2 className="section-title">最近动态</h2>
            {activities.length === 0 ? (
              <div className="empty-state small">
                <div className="empty-icon">📜</div>
                <p>暂无动态记录</p>
              </div>
            ) : (
              <div className="activity-list">
                {activities.map((act) => {
                  const iconMap: Record<string, string> = {
                    guild_create: '🏛️',
                    member_join: '👋',
                    member_leave: '👋',
                    member_promote: '⬆️',
                    contribution: '💰',
                    building_upgrade: '🔧',
                  };
                  const time = new Date(act.createdAt);
                  const timeStr = `${time.getMonth() + 1}/${time.getDate()} ${time.getHours()}:${String(time.getMinutes()).padStart(2, '0')}`;
                  return (
                    <div key={act.id} className={'activity-item act-' + act.activityType}>
                      <span className="activity-icon">{iconMap[act.activityType] || '📌'}</span>
                      <div className="activity-content">
                        <div className="activity-text">
                          <strong>{act.username || '系统'}</strong> {act.description}
                        </div>
                        <div className="activity-time">{timeStr}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'members' && (
          <div className="section">
            <h2 className="section-title">成员列表 · {myGuild.members?.length || 0}人</h2>
            <div className="member-list">
              {myGuild.members?.map((m) => {
                const canPromote = isChief && m.role !== 'chief' && m.role !== 'planner';
                return (
                  <div key={m.userId} className="member-row">
                    <div className="member-info">
                      <span className="member-avatar">
                        {m.username.charAt(0).toUpperCase()}
                      </span>
                      <div>
                        <span className="member-name">{m.username}</span>
                        <span className="member-role-badge">{ROLE_LABELS[m.role]}</span>
                      </div>
                    </div>
                    <span className="member-contrib">贡献：{m.contribution}</span>
                    {canPromote && (
                      <button
                        className="btn-secondary small"
                        onClick={() => handlePromote(m.userId, m.role)}
                      >
                        晋升
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'applications' && isChief && (
          <div className="section">
            <h2 className="section-title">申请列表 · {applications.length}条待审批</h2>
            {applications.length === 0 ? (
              <div className="empty-state small">
                <div className="empty-icon">📭</div>
                <p>暂无待审批的申请</p>
              </div>
            ) : (
              <div className="application-list">
                {applications.map((app) => (
                  <div key={app.id} className="application-item">
                    <div className="app-info">
                      <span className="app-avatar">{app.username.charAt(0).toUpperCase()}</span>
                      <div>
                        <span className="app-name">{app.username}</span>
                        <span className="app-message">{app.message || '无申请留言'}</span>
                      </div>
                    </div>
                    <div className="app-actions">
                      <button
                        className="btn-primary small"
                        onClick={() => handleApprove(app.id)}
                      >
                        通过
                      </button>
                      <button
                        className="btn-secondary small danger"
                        onClick={() => handleReject(app.id)}
                      >
                        拒绝
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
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
          allGuilds.map((g) => (
            <div key={g.id} className="guild-card">
              <h3>{g.name}</h3>
              <div className="guild-meta">
                <span>👥 {g.member_count} 成员</span>
                <span>🏛️ Lv.{g.planning_center_level}</span>
              </div>
              <button
                className="btn-primary small"
                onClick={() => setShowApply(g.id)}
                disabled={!!user?.guildId}
              >
                {user?.guildId ? '已加入公会' : '申请加入'}
              </button>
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
              <input
                value={guildName}
                onChange={(e) => setGuildName(e.target.value)}
                placeholder="给你的公会取个名字"
                maxLength={20}
              />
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

      {showApply && (
        <div className="modal-overlay" onClick={() => { setShowApply(null); setApplyMessage(''); }}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="modal-title">申请加入公会</h2>
            <div className="form-group">
              <label>申请留言（选填）</label>
              <textarea
                value={applyMessage}
                onChange={(e) => setApplyMessage(e.target.value)}
                placeholder="简单介绍一下自己..."
                rows={4}
                maxLength={200}
              />
            </div>
            <div className="modal-actions">
              <button
                className="btn-secondary"
                onClick={() => { setShowApply(null); setApplyMessage(''); }}
              >
                取消
              </button>
              <button
                className="btn-primary"
                onClick={() => handleApply(showApply)}
                disabled={loading}
              >
                {loading ? '提交中...' : '提交申请'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
