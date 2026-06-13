import { useAppStore } from '../store/appStore';
import '../styles/notifications.css';

export default function Notifications() {
  const { notifications, removeNotification } = useAppStore();

  return (
    <div className="notification-container">
      {notifications.map((n) => (
        <div key={n.id} className={`notification notification-${n.type}`}>
          <span className="notification-text">{n.message}</span>
          <button
            className="notification-close"
            onClick={() => removeNotification(n.id)}
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
