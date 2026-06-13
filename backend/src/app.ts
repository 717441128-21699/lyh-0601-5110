import express from 'express';
import cors from 'cors';
import http from 'http';
import { config } from './config';
import authRoutes from './routes/auth';
import cityRoutes from './routes/cities';
import competitionRoutes from './routes/competitions';
import tradeRoutes from './routes/trade';
import guildRoutes from './routes/guilds';
import leaderboardRoutes from './routes/leaderboard';
import skillRoutes from './routes/skills';
import { setupWebSocket } from './websocket';

const app = express();
const server = http.createServer(app);

app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: Date.now() });
});

app.use('/api/auth', authRoutes);
app.use('/api/cities', cityRoutes);
app.use('/api/competitions', competitionRoutes);
app.use('/api/trade', tradeRoutes);
app.use('/api/guilds', guildRoutes);
app.use('/api/leaderboard', leaderboardRoutes);
app.use('/api/skills', skillRoutes);

setupWebSocket(server);

export { app, server };
