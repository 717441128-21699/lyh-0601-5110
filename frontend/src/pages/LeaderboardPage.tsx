import { useState, useEffect } from 'react';
import { leaderboardApi } from '../api';
import type { LeaderboardEntry } from '@shared/types';
import '../styles/pages.css';
import '../styles/leaderboard.css';

type TabType = 'city_score' | 'building_favorites' | 'guild_contribution';

const TAB_CONFIG: Record<TabType, { label: string; icon: string; color: string; key: keyof LeaderboardEntry; suffix: string }> = {
  city_score: {
    label: '城市评分榜',
    icon: '🏙️',
    color: '#22d3ee',
    key: 'cityScore',
    suffix: '',
  },
  building_favorites: {
    label: '建筑收藏榜',
    icon: '⭐',
    color: '#a78bfa',
    key: 'buildingFavorites',
    suffix: '',
  },
  guild_contribution: {
    label: '公会贡献榜',
    icon: '⚔️',
    color: '#34d399',
    key: 'guildContribution',
    suffix: '',
  },
};

export default function LeaderboardPage() {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [activeTab, setActiveTab] = useState<TabType>('city_score');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, [activeTab]);

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await leaderboardApi.list(activeTab);
      setEntries(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const getValue = (entry: LeaderboardEntry): number => {
    const key = TAB_CONFIG[activeTab].key;
    return entry[key] as number;
  };

  const formatValue = (val: number): string => {
    if (activeTab === 'city_score') {
      return val.toFixed(1);
    }
    return val.toLocaleString();
  };

  const getRankStyle = (rank: number) => {
    if (rank === 1) return { color: '#fbbf24', bg: 'rgba(251, 191, 36, 0.12)', icon: '🥇' };
    if (rank === 2) return { color: '#d1d5db', bg: 'rgba(209, 213, 219, 0.12)', icon: '🥈' };
    if (rank === 3) return { color: '#f97316', bg: 'rgba(249, 115, 22, 0.12)', icon: '🥉' };
    return { color: '#94a3b8', bg: 'transparent', icon: `#${rank}` };
  };

  const tabConfig = TAB_CONFIG[activeTab];

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">📊 全服排行榜</h1>
          <p className="page-subtitle">顶尖规划师荣誉殿堂</p>
        </div>
        <button className="btn-secondary" onClick={loadData}>🔄 刷新</button>
      </div>

      <div className="lb-tabs">
        {(Object.keys(TAB_CONFIG) as TabType[]).map((key) => {
          const tab = TAB_CONFIG[key];
          return (
            <button
              key={key}
              className={'lb-tab' + (activeTab === key ? ' active' : '')}
              onClick={() => setActiveTab(key)}
              style={{ '--tab-color': tab.color } as React.CSSProperties}
            >
              <span className="tab-icon">{tab.icon}</span>
              <span className="tab-label">{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div className="lb-table-wrap">
        <table className="lb-table">
          <thead>
            <tr>
              <th style={{ width: '80px' }}>排名</th>
              <th>规划师</th>
              <th style={{ width: '200px', textAlign: 'right' }}>
                {tabConfig.icon} {tabConfig.label.replace('榜', '')}
              </th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={3} className="loading-cell">加载中...</td></tr>
            ) : entries.length === 0 ? (
              <tr><td colSpan={3} className="loading-cell">暂无数据</td></tr>
            ) : (
              entries.map((entry) => {
                const style = getRankStyle(entry.rank);
                const value = getValue(entry);
                return (
                  <tr
                    key={entry.userId}
                    className={'lb-row' + (entry.rank <= 3 ? ' top' : '')}
                    style={entry.rank <= 3 ? { background: style.bg } : {}}
                  >
                    <td className="rank-col">
                      <span className="rank-badge" style={{ color: style.color }}>
                        {style.icon}
                      </span>
                    </td>
                    <td className="user-col">
                      <span
                        className="lb-avatar"
                        style={{
                          background: `linear-gradient(135deg, ${tabConfig.color}40, ${tabConfig.color}80)`,
                        }}
                      >
                        {entry.username.charAt(0).toUpperCase()}
                      </span>
                      <span className="lb-username">{entry.username}</span>
                    </td>
                    <td className="value-col">
                      <strong style={{ color: tabConfig.color }}>
                        {formatValue(value)}
                      </strong>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="lb-stats">
        <div className="lb-stat-card">
          <span className="stat-label">上榜人数</span>
          <span className="stat-value">{entries.length}</span>
        </div>
        <div className="lb-stat-card">
          <span className="stat-label">最高{activeTab === 'city_score' ? '评分' : activeTab === 'building_favorites' ? '收藏' : '贡献'}</span>
          <span className="stat-value" style={{ color: tabConfig.color }}>
            {entries.length > 0 ? formatValue(getValue(entries[0])) : '-'}
          </span>
        </div>
      </div>
    </div>
  );
}
