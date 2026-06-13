import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { cityApi } from '../api';
import { useAppStore } from '../store/appStore';
import type { City, CityStyle } from '@shared/types';
import '../styles/dashboard.css';

const STYLE_INFO: Record<CityStyle, { label: string; color: string; desc: string; icon: string }> = {
  classical: { label: '古典风格', color: '#8B4513', desc: '庄严宏伟，繁荣与满意度加成', icon: '🏛️' },
  elven: { label: '精灵风格', color: '#228B22', desc: '自然和谐，魔力效率大幅提升', icon: '🌿' },
  elemental: { label: '元素风格', color: '#4169E1', desc: '奇幻奔放，繁荣度显著加成', icon: '🔥' },
};

export default function DashboardPage() {
  const [cities, setCities] = useState<City[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newStyle, setNewStyle] = useState<CityStyle>('classical');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { user, addNotification } = useAppStore();
  const navigate = useNavigate();

  useEffect(() => {
    loadCities();
  }, []);

  const loadCities = async () => {
    try {
      const data = await cityApi.list();
      setCities(data);
    } catch (e) {
      console.error(e);
    }
  };

  const handleCreate = async () => {
    if (!newName.trim()) {
      setError('请输入城市名称');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const city = await cityApi.create(newName.trim(), newStyle);
      addNotification('success', `城市「${city.name}」创建成功！`);
      setShowCreate(false);
      setNewName('');
      setCities([city, ...cities]);
    } catch (err: any) {
      setError(err.response?.data?.error || '创建失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="dashboard">
      <div className="page-header">
        <div>
          <h1 className="page-title">欢迎回来，{user?.username}</h1>
          <p className="page-subtitle">开始规划你的下一座魔法都市</p>
        </div>
        <button className="btn-primary" onClick={() => setShowCreate(true)}>
          ➕ 新建城市
        </button>
      </div>

      {user && (
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-icon" style={{ background: 'rgba(147, 51, 234, 0.2)' }}>⭐</div>
            <div>
              <div className="stat-value">{user.points}</div>
              <div className="stat-label">大赛积分</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon" style={{ background: 'rgba(234, 179, 8, 0.2)' }}>💰</div>
            <div>
              <div className="stat-value">{user.coins}</div>
              <div className="stat-label">金币</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon" style={{ background: 'rgba(59, 130, 246, 0.2)' }}>📐</div>
            <div>
              <div className="stat-value">Lv.{user.level}</div>
              <div className="stat-label">规划师等级</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon" style={{ background: 'rgba(34, 197, 94, 0.2)' }}>🏙️</div>
            <div>
              <div className="stat-value">{cities.length}</div>
              <div className="stat-label">城市数量</div>
            </div>
          </div>
        </div>
      )}

      <div className="section-header">
        <h2>我的城市</h2>
      </div>

      {cities.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">🏗️</div>
          <h3>还没有创建城市</h3>
          <p>点击上方"新建城市"按钮开始你的魔法都市之旅</p>
        </div>
      ) : (
        <div className="city-grid">
          {cities.map((city) => {
            const style = STYLE_INFO[city.style];
            return (
              <div
                key={city.id}
                className="city-card"
                style={{ borderColor: style.color + '50' }}
                onClick={() => navigate(`/city/${city.id}`)}
              >
                <div className="city-card-header" style={{ background: `linear-gradient(135deg, ${style.color}33, transparent)` }}>
                  <span className="city-style-icon">{style.icon}</span>
                  <span className="city-style-tag" style={{ color: style.color, borderColor: style.color }}>
                    {style.label}
                  </span>
                </div>
                <h3 className="city-name">{city.name}</h3>
                <div className="city-metrics">
                  <div className="metric">
                    <span className="metric-label">综合</span>
                    <span className="metric-value" style={{ color: '#22d3ee' }}>{city.metrics.totalScore.toFixed(1)}</span>
                  </div>
                  <div className="metric">
                    <span className="metric-label">繁荣</span>
                    <span className="metric-value" style={{ color: '#fbbf24' }}>{city.metrics.prosperity.toFixed(1)}</span>
                  </div>
                  <div className="metric">
                    <span className="metric-label">魔力</span>
                    <span className="metric-value" style={{ color: '#a78bfa' }}>{city.metrics.magicEfficiency.toFixed(1)}</span>
                  </div>
                  <div className="metric">
                    <span className="metric-label">满意</span>
                    <span className="metric-value" style={{ color: '#34d399' }}>{city.metrics.satisfaction.toFixed(1)}</span>
                  </div>
                </div>
                <div className="city-footer">
                  <span>🏗️ {city.buildings.length} 座建筑</span>
                  <span>📝 {city.events.length} 条事件</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showCreate && (
        <div className="modal-overlay" onClick={() => setShowCreate(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="modal-title">创建新城市</h2>
            {error && <div className="auth-error">{error}</div>}
            <div className="form-group">
              <label>城市名称</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="例如：星光之城"
                maxLength={30}
              />
            </div>
            <div className="form-group">
              <label>选择风格</label>
              <div className="style-options">
                {(Object.keys(STYLE_INFO) as CityStyle[]).map((s) => (
                  <div
                    key={s}
                    className={'style-option' + (newStyle === s ? ' active' : '')}
                    style={{ borderColor: STYLE_INFO[s].color }}
                    onClick={() => setNewStyle(s)}
                  >
                    <div className="style-icon">{STYLE_INFO[s].icon}</div>
                    <div className="style-label" style={{ color: STYLE_INFO[s].color }}>
                      {STYLE_INFO[s].label}
                    </div>
                    <div className="style-desc">{STYLE_INFO[s].desc}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setShowCreate(false)}>取消</button>
              <button className="btn-primary" onClick={handleCreate} disabled={loading}>
                {loading ? '创建中...' : '创建城市'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
