import { useState, useEffect } from 'react';
import { leaderboardApi } from '../api';
import type { LeaderboardEntry } from '@shared/types';
import '../styles/pages.css';

export default function LeaderboardPage() {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await leaderboardApi.list();
      setEntries(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const getRankStyle = (rank: number) => {
    if (rank === 1) return { color: '#fbbf24', bg: 'rgba(251, 191, 36, 0.15)', icon: '🥇' };
    if (rank === 2) return { color: '#d1d5db', bg: 'rgba(209, 213, 219, 0.15)', icon: '🥈' };
    if (rank === 3) return { color: '#f97316', bg: 'rgba(249, 115, 22, 0.15)', icon: '🥉' };
    return { color: '#94a3b8', bg: 'transparent', icon: `#${rank}` };
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">📊 全服排行榜</h1>
          <p className="page-subtitle">顶尖规划师荣誉殿堂</p>
        </div>
        <button className="btn-secondary" onClick={loadData}>🔄 刷新</button>
      </div>

      <div className="lb-table-wrap">
        <table className="lb-table">
          <thead>
            <tr>
              <th>排名</th>
              <th>规划师</th>
              <th>🏙️ 最高城市评分</th>
              <th>⭐ 大赛积分</th>
              <th>⚔️ 公会贡献</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} className="loading-cell">加载中...</td></tr>
            ) : entries.length === 0 ? (
              <tr><td colSpan={5} className="loading-cell">暂无数据</td></tr>
            ) : (
              entries.map((entry) => {
                const style = getRankStyle(entry.rank);
                return (
                  <tr key={entry.userId} style={entry.rank <= 3 ? { background: style.bg } : {}}>
                    <td className="rank-col">
                      <span className="rank-badge" style={{ color: style.color }}>
                        {style.icon}
                      </span>
                    </td>
                    <td className="user-col">
                      <span className="lb-avatar" style={{ background: `linear-gradient(135deg, #9333ea, #3b82f6)` }}>
                        {entry.username.charAt(0).toUpperCase()}
                      </span>
                      <span className="lb-username">{entry.username}</span>
                    </td>
                    <td><strong style={{ color: '#22d3ee' }}>{entry.cityScore.toFixed(1)}</strong></td>
                    <td><strong style={{ color: '#a78bfa' }}>{entry.buildingFavorites}</strong></td>
                    <td><strong style={{ color: '#34d399' }}>{entry.guildContribution}</strong></td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
