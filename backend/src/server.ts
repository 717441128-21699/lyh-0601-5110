import { server } from './app';
import { config } from './config';
import pool from './db/pool';

async function start() {
  try {
    await pool.query('SELECT 1');
    console.log('Database connected successfully');

    server.listen(config.port, () => {
      console.log(`Magic City Server running on http://localhost:${config.port}`);
      console.log(`WebSocket endpoint: ws://localhost:${config.port}/ws`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

start();
