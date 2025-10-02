import jwt from 'jsonwebtoken';
import { randomBytes } from 'crypto';
import type { TokenPayload, TokenPair, RefreshTokenData, SessionData } from '../types';
import { redisService } from './redis.service';
import { config } from '../config';
import { TOKEN_TYPES } from '../config/constants';

class TokenService {
    private readonly JWT_SECRET = config.jwt.secret;
    private readonly ACCESS_TOKEN_EXPIRY = config.jwt.accessTokenExpiry;
    private readonly REFRESH_TOKEN_EXPIRY = config.jwt.refreshTokenExpiry;

    // Generate a new session ID
    generateSessionId(): string {
        return randomBytes(32).toString('hex');
    }

    // Generate access token
    generateAccessToken(userId: string, email: string, sessionId: string): string {
        const payload: TokenPayload = {
            userId,
            email,
            type: TOKEN_TYPES.ACCESS,
            sessionId
        };

        return jwt.sign(payload, this.JWT_SECRET, {
            expiresIn: this.ACCESS_TOKEN_EXPIRY,
            issuer: config.jwt.issuer,
            audience: config.jwt.audience
        });
    }

    // Generate refresh token
    generateRefreshToken(userId: string, email: string, sessionId: string): string {
        const payload: TokenPayload = {
            userId,
            email,
            type: TOKEN_TYPES.REFRESH,
            sessionId
        };

        return jwt.sign(payload, this.JWT_SECRET, {
            expiresIn: this.REFRESH_TOKEN_EXPIRY,
            issuer: config.jwt.issuer,
            audience: config.jwt.audience
        });
    }

    // Generate token pair (access + refresh)
    async generateTokenPair(userId: string, email: string): Promise<TokenPair> {
        const sessionId = this.generateSessionId();

        const accessToken = this.generateAccessToken(userId, email, sessionId);
        const refreshToken = this.generateRefreshToken(userId, email, sessionId);

        // Store session data in Redis
        const sessionData: SessionData = {
            userId,
            sessionId,
            refreshToken,
            createdAt: new Date(),
            expiresAt: new Date(Date.now() + this.REFRESH_TOKEN_EXPIRY * 1000)
        };

        await redisService.setSession(sessionId, sessionData);

        // Store refresh token data
        const refreshTokenData: RefreshTokenData = {
            userId,
            sessionId,
            createdAt: new Date(),
            expiresAt: new Date(Date.now() + this.REFRESH_TOKEN_EXPIRY * 1000)
        };

        await redisService.setRefreshToken(userId, refreshToken, refreshTokenData);

        return {
            accessToken,
            refreshToken,
            expiresIn: 15 * 60 // 15 minutes in seconds
        };
    }

    // สร้าง refresh token ใหม่สำหรับ session เดิม (ใช้ใน middleware)
    async generateNewRefreshToken(userId: string, email: string, sessionId: string): Promise<string> {
        // ลบ refresh token เก่า
        await redisService.deleteRefreshToken(userId);
        
        // สร้าง refresh token ใหม่
        const newRefreshToken = this.generateRefreshToken(userId, email, sessionId);
        
        // เก็บ refresh token ใหม่ใน Redis
        const refreshTokenData: RefreshTokenData = {
            userId,
            sessionId,
            createdAt: new Date(),
            expiresAt: new Date(Date.now() + this.REFRESH_TOKEN_EXPIRY * 1000)
        };

        await redisService.setRefreshToken(userId, newRefreshToken, refreshTokenData);
        
        // อัปเดต session data ด้วย refresh token ใหม่
        const sessionData: SessionData = {
            userId,
            sessionId,
            refreshToken: newRefreshToken,
            createdAt: new Date(),
            expiresAt: new Date(Date.now() + this.REFRESH_TOKEN_EXPIRY * 1000)
        };

        await redisService.setSession(sessionId, sessionData);
        
        return newRefreshToken;
    }

    // Verify access token
    async verifyAccessToken(token: string): Promise<TokenPayload | null> {
        try {
            const decoded = jwt.verify(token, this.JWT_SECRET) as TokenPayload;

            if (decoded.type !== TOKEN_TYPES.ACCESS) {
                return null;
            }

            // Check if session exists in Redis
            const session = await redisService.getSession(decoded.sessionId);
            if (!session) {
                return null;
            }

            return decoded;
        } catch (error) {
            console.error('Access token verification failed:', error);
            return null;
        }
    }

    // Verify refresh token
    async verifyRefreshToken(token: string): Promise<TokenPayload | null> {
        try {
            const decoded = jwt.verify(token, this.JWT_SECRET) as TokenPayload;

            if (decoded.type !== TOKEN_TYPES.REFRESH) {
                return null;
            }

            // Check if refresh token is valid in Redis
            const isValid = await redisService.isRefreshTokenValid(decoded.userId, token);
            if (!isValid) {
                return null;
            }

            return decoded;
        } catch (error) {
            console.error('Refresh token verification failed:', error);
            return null;
        }
    }

    // Refresh tokens (rotation)
    async refreshTokens(refreshToken: string): Promise<TokenPair | null> {
        const decoded = await this.verifyRefreshToken(refreshToken);
        if (!decoded) {
            return null;
        }

        // Check if this is the current refresh token for the user
        const currentRefreshTokenData = await redisService.getRefreshToken(decoded.userId);
        if (!currentRefreshTokenData || currentRefreshTokenData.sessionId !== decoded.sessionId) {
            // Token theft detected! Revoke all sessions
            console.warn(`Token theft detected for user ${decoded.userId}. Revoking all sessions.`);
            await redisService.revokeAllUserSessions(decoded.userId);
            return null;
        }

        // Generate new tokens
        const newTokenPair = await this.generateTokenPair(decoded.userId, decoded.email);

        // Delete old session and refresh token
        await redisService.deleteSession(decoded.sessionId);
        await redisService.deleteRefreshToken(decoded.userId);

        return newTokenPair;
    }

    // Revoke session
    async revokeSession(sessionId: string): Promise<boolean> {
        const session = await redisService.getSession(sessionId);
        if (!session) {
            return false;
        }

        await redisService.deleteSession(sessionId);
        await redisService.deleteRefreshToken(session.userId);

        return true;
    }

    // Revoke all sessions for a user
    async revokeAllUserSessions(userId: string): Promise<void> {
        await redisService.revokeAllUserSessions(userId);
    }

    // Get all active sessions for a user
    async getUserSessions(userId: string): Promise<SessionData[]> {
        return await redisService.getUserSessions(userId);
    }

    // Get token expiry time
    getTokenExpiry(token: string): Date | null {
        try {
            const decoded = jwt.decode(token) as TokenPayload;
            if (decoded && decoded.exp) {
                return new Date(decoded.exp * 1000);
            }
            return null;
        } catch (error) {
            return null;
        }
    }
}

export const tokenService = new TokenService();
