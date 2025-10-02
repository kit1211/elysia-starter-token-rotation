import { Elysia } from 'elysia';
import { tokenService } from '../services/token.service';
import type { TokenPayload } from '../types';
import { API_MESSAGES, HTTP_STATUS } from '../config/constants';

// Extend Elysia context to include user data
declare global {
  namespace Elysia {
    interface Context {
      user?: TokenPayload;
      newRefreshToken?: string;
    }
  }
}

// Authentication middleware ที่รับทั้ง access token และ refresh token
export const authMiddleware = new Elysia({ name: 'auth' })
  .derive(async ({ headers, set }) => {
    console.log('headers:', headers);
    const authorization = headers.authorization;
    const refreshToken = headers['x-refresh-token'] || headers['X-Refresh-Token'];
    
    console.log('Auth middleware - authorization:', authorization);
    console.log('Auth middleware - refreshToken:', refreshToken);
    
    if (!authorization) {
      set.status = HTTP_STATUS.UNAUTHORIZED;
      return {
        success: false,
        message: API_MESSAGES.ERROR.MISSING_AUTHORIZATION
      };
    }

    const token = authorization.replace('Bearer ', '');
    console.log('token:', token);
    if (!token) {
      set.status = HTTP_STATUS.UNAUTHORIZED;
      return {
        success: false,
        message: API_MESSAGES.ERROR.MISSING_BEARER_TOKEN
      };
    }

    // ตรวจสอบ access token ก่อน
    const user = await tokenService.verifyAccessToken(token);
    
    if (!user) {
      set.status = HTTP_STATUS.UNAUTHORIZED;
      return {
        success: false,
        message: API_MESSAGES.ERROR.INVALID_TOKEN
      };
    }

    // ถ้ามี refresh token ให้ตรวจสอบและสร้างใหม่
    let newRefreshToken: string | undefined;
    if (refreshToken) {
      const isValidRefreshToken = await tokenService.verifyRefreshToken(refreshToken);
      if (isValidRefreshToken && isValidRefreshToken.userId === user.userId) {
        // สร้าง refresh token ใหม่และลบตัวเก่า
        newRefreshToken = await tokenService.generateNewRefreshToken(user.userId, user.email, user.sessionId);
      }
    }

    return {
      user,
      newRefreshToken
    };
  });

// Optional authentication middleware (for routes that can work with or without auth)
export const optionalAuthMiddleware = new Elysia({ name: 'optionalAuth' })
  .derive(async ({ headers }) => {
    const authorization = headers.authorization;
    
    if (!authorization) {
      return {
        user: null
      };
    }

    const token = authorization.replace('Bearer ', '');
    console.log('token:', token);
    
    if (!token) {
      return {
        user: null
      };
    }

    const user = await tokenService.verifyAccessToken(token);
    
    return {
      user: user || null
    };
  });

// Admin middleware (example - you can extend this based on your needs)
export const adminMiddleware = new Elysia({ name: 'admin' })
  .derive(async ({ headers, set }) => {
    const authorization = headers.authorization;
    
    if (!authorization) {
      set.status = HTTP_STATUS.UNAUTHORIZED;
      return {
        success: false,
        message: API_MESSAGES.ERROR.MISSING_AUTHORIZATION
      };
    }

    const token = authorization.replace('Bearer ', '');
    console.log('token:', token);
    
    if (!token) {
      set.status = HTTP_STATUS.UNAUTHORIZED;
      return {
        success: false,
        message: API_MESSAGES.ERROR.MISSING_BEARER_TOKEN
      };
    }

    const user = await tokenService.verifyAccessToken(token);
    
    if (!user) {
      set.status = HTTP_STATUS.UNAUTHORIZED;
      return {
        success: false,
        message: API_MESSAGES.ERROR.INVALID_TOKEN
      };
    }

    // Add your admin role check logic here
    // For now, we'll just check if user exists
    if (!user) {
      set.status = HTTP_STATUS.FORBIDDEN;
      return {
        success: false,
        message: API_MESSAGES.ERROR.ADMIN_ACCESS_REQUIRED
      };
    }

    return {
      admin: user
    };
  });