import { createClient } from 'redis';
import type { SessionData, RefreshTokenData } from '../types';
import { config } from '../config';

class RedisService {
  private client: ReturnType<typeof createClient>;
  private isConnected = false;

  constructor() {
    this.client = createClient({
      url: `redis://${config.redis.host}:${config.redis.port}`,
      password: config.redis.password,
      database: config.redis.db
    });

    this.client.on('error', (err) => {
      console.error('Redis Client Error:', err);
    });

    this.client.on('connect', () => {
      console.log('Redis Client Connected');
      this.isConnected = true;
    });

    this.client.on('disconnect', () => {
      console.log('Redis Client Disconnected');
      this.isConnected = false;
    });
  }

  async connect(): Promise<void> {
    if (!this.isConnected) {
      await this.client.connect();
    }
  }

  async disconnect(): Promise<void> {
    if (this.isConnected) {
      await this.client.disconnect();
    }
  }

  // Session Management
  async setSession(sessionId: string, sessionData: SessionData): Promise<void> {
    await this.connect();
    const key = `session:${sessionId}`;
    const value = JSON.stringify(sessionData);
    await this.client.setEx(key, 7 * 24 * 60 * 60, value); // 7 days TTL
  }

  async getSession(sessionId: string): Promise<SessionData | null> {
    await this.connect();
    const key = `session:${sessionId}`;
    const value = await this.client.get(key);
    return value ? JSON.parse(value) : null;
  }

  async deleteSession(sessionId: string): Promise<void> {
    await this.connect();
    const key = `session:${sessionId}`;
    await this.client.del(key);
  }

  // Refresh Token Management
  async setRefreshToken(userId: string, refreshToken: string, sessionData: RefreshTokenData): Promise<void> {
    await this.connect();
    const key = `refresh_token:${userId}`;
    const value = JSON.stringify(sessionData);
    await this.client.setEx(key, 7 * 24 * 60 * 60, value); // 7 days TTL
  }

  async getRefreshToken(userId: string): Promise<RefreshTokenData | null> {
    await this.connect();
    const key = `refresh_token:${userId}`;
    const value = await this.client.get(key);
    return value ? JSON.parse(value) : null;
  }

  async deleteRefreshToken(userId: string): Promise<void> {
    await this.connect();
    const key = `refresh_token:${userId}`;
    await this.client.del(key);
  }

  // Revoke all sessions for a user (when token theft is detected)
  async revokeAllUserSessions(userId: string): Promise<void> {
    await this.connect();
    const pattern = `session:*`;
    const keys = await this.client.keys(pattern);
    
    for (const key of keys) {
      const sessionData = await this.client.get(key);
      if (sessionData) {
        const session: SessionData = JSON.parse(sessionData);
        if (session.userId === userId) {
          await this.client.del(key);
        }
      }
    }
    
    // Also delete the refresh token
    await this.deleteRefreshToken(userId);
  }

  // Check if refresh token is valid (exists and not expired)
  async isRefreshTokenValid(userId: string, refreshToken: string): Promise<boolean> {
    const tokenData = await this.getRefreshToken(userId);
    if (!tokenData) {
      return false;
    }
    
    // Check if token is expired
    if (new Date() > new Date(tokenData.expiresAt)) {
      await this.deleteRefreshToken(userId);
      return false;
    }
    
    return true;
  }

  // Get all active sessions for a user
  async getUserSessions(userId: string): Promise<SessionData[]> {
    await this.connect();
    const pattern = `session:*`;
    const keys = await this.client.keys(pattern);
    const sessions: SessionData[] = [];
    
    for (const key of keys) {
      const sessionData = await this.client.get(key);
      if (sessionData) {
        const session: SessionData = JSON.parse(sessionData);
        if (session.userId === userId) {
          sessions.push(session);
        }
      }
    }
    
    return sessions;
  }
}

export const redisService = new RedisService();
