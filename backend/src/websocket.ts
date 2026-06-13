import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'http';
import jwt from 'jsonwebtoken';
import { config } from './config';
import redis from './db/redis';
import { processMatchmaking, finishCompetition } from './services/competitionService';

interface ClientMap {
  [userId: string]: WebSocket;
}

const clients: ClientMap = {};

export function setupWebSocket(server: Server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    const urlParams = new URLSearchParams(req.url?.split('?')[1] || '');
    const token = urlParams.get('token');

    if (!token) {
      ws.close();
      return;
    }

    try {
      const decoded = jwt.verify(token, config.jwt.secret) as { userId: string };
      clients[decoded.userId] = ws;
      console.log(`WS Client connected: ${decoded.userId}`);

      ws.on('message', async (data) => {
        try {
          const msg = JSON.parse(data.toString());
          handleMessage(decoded.userId, msg);
        } catch (e) {
          console.error('WS message parse error:', e);
        }
      });

      ws.on('close', () => {
        delete clients[decoded.userId];
        console.log(`WS Client disconnected: ${decoded.userId}`);
      });
    } catch (err) {
      ws.close();
    }
  });

  startMatchmakingLoop();
  startCompetitionChecker();
  console.log('WebSocket server started on /ws');
}

async function handleMessage(userId: string, msg: any) {
  switch (msg.type) {
    case 'ping':
      sendToUser(userId, { type: 'pong', timestamp: Date.now() });
      break;
    default:
      break;
  }
}

export function sendToUser(userId: string, data: any) {
  const ws = clients[userId];
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ ...data, timestamp: Date.now() }));
  }
}

export function broadcast(data: any) {
  const message = JSON.stringify({ ...data, timestamp: Date.now() });
  Object.values(clients).forEach(ws => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(message);
    }
  });
}

function startMatchmakingLoop() {
  setInterval(async () => {
    try {
      const comp = await processMatchmaking();
      if (comp) {
        comp.participants.forEach(userId => {
          sendToUser(userId, {
            type: 'competition_started',
            data: comp,
          });
        });
        broadcast({
          type: 'competition_announcement',
          data: { title: comp.title, participantCount: comp.participants.length },
        });
      }
    } catch (e) {
      console.error('Matchmaking error:', e);
    }
  }, 3000);
}

function startCompetitionChecker() {
  setInterval(async () => {
    try {
      const now = Date.now();
      const keys = await redis.keys('competition:active:*');
      for (const key of keys) {
        const data = await redis.get(key);
        if (data) {
          const comp = JSON.parse(data);
          if (comp.endTime <= now) {
            const result = await finishCompetition(comp.id);
            if (result) {
              comp.participants.forEach((userId: string) => {
                sendToUser(userId, {
                  type: 'competition_finished',
                  data: result,
                });
              });
              broadcast({
                type: 'competition_result',
                data: { competitionId: comp.id, winnerId: result.winnerId, score: result.score },
              });
            }
          }
        }
      }
    } catch (e) {
      console.error('Competition checker error:', e);
    }
  }, 5000);
}
