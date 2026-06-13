import Redis from 'ioredis';
import { config } from '../config';

const redis = new Redis({
  host: config.redis.host,
  port: config.redis.port,
});

redis.on('error', (err) => {
  console.error('Redis connection error:', err.message);
});

export default redis;
