import { useEffect, useRef } from 'react';
import { useAppStore } from '../store/appStore';
import type { WSMessage } from '@shared/types';

let wsInstance: WebSocket | null = null;

export function useWebSocket() {
  const { token, pushWSMessage, addNotification } = useAppStore();
  const tokenRef = useRef(token);
  tokenRef.current = token;

  useEffect(() => {
    if (!token) {
      if (wsInstance) {
        wsInstance.close();
        wsInstance = null;
      }
      return;
    }

    if (wsInstance && wsInstance.readyState === WebSocket.OPEN) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws?token=${token}`;
    const ws = new WebSocket(wsUrl);
    wsInstance = ws;

    ws.onopen = () => {
      console.log('WebSocket connected');
    };

    ws.onmessage = (event) => {
      try {
        const msg: WSMessage = JSON.parse(event.data);
        pushWSMessage(msg);

        if (msg.type === 'competition_started') {
          addNotification('success', `比赛开始：${msg.data?.title}`);
        } else if (msg.type === 'competition_finished') {
          addNotification('info', msg.data?.winnerId ? `比赛结束，获胜者得分 ${msg.data.score}` : '比赛结束');
        } else if (msg.type === 'competition_announcement') {
          addNotification('info', `新比赛开启：${msg.data?.title}`);
        } else if (msg.type === 'competition_result') {
          addNotification('success', `全服公告：新比赛冠军诞生！`);
        }
      } catch (e) {
        console.error('WS parse error:', e);
      }
    };

    ws.onerror = (err) => {
      console.error('WebSocket error:', err);
    };

    ws.onclose = () => {
      console.log('WebSocket disconnected');
      wsInstance = null;
    };

    return () => {
      ws.close();
      wsInstance = null;
    };
  }, [token]);
}
