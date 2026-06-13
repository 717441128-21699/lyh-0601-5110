import { Outlet, useNavigate, NavLink } from 'react-router-dom';
import { useAppStore } from '../store/appStore';
import Notifications from './Notifications';
import '../styles/layout.css';

export default function Layout() {
  const { user, logout } = useAppStore();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    { to: '/', label: '🏠 控制台', end: true },
    { to: '/competitions', label: '🏆 大赛大厅' },
    { to: '/trade', label: '🏪 交易市场' },
    { to: '/guild', label: '⚔️ 公会中心' },
    { to: '/leaderboard', label: '📊 排行榜' },
    { to: '/report', label: '📈 周报' },
  ];

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="sidebar-header">
          <h1 className="logo">🏰 魔法都市</h1>
          <p className="logo-sub">规划师联盟</p>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          {user && (
            <div className="user-info">
              <div className="user-avatar" style={{ background: `linear-gradient(135deg, #9333ea, #3b82f6)` }}>
                {user.username.charAt(0).toUpperCase()}
              </div>
              <div className="user-details">
                <div className="user-name">{user.username}</div>
                <div className="user-stats">
                  <span>Lv.{user.level}</span>
                  <span>💰 {user.coins}</span>
                  <span>⭐ {user.points}</span>
                </div>
              </div>
            </div>
          )}
          <button className="logout-btn" onClick={handleLogout}>
            退出登录
          </button>
        </div>
      </aside>

      <main className="main-content">
        <Outlet />
      </main>

      <Notifications />
    </div>
  );
}
