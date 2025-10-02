import { Elysia, t } from 'elysia';
import { tokenService } from '../services/token.service';
// import { authMiddleware } from '../middleware';
import { formatResponse, extractTokenFromHeader } from '../utils';
import { API_MESSAGES, HTTP_STATUS } from '../config/constants';
import type { LoginRequest, RefreshRequest, AuthResponse, RevokeSessionRequest } from '../types';

// Mock user database (in production, use a real database)
const users = [
    {
        id: '1',
        email: 'test@example.com',
        password: '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', // password
        createdAt: new Date()
    },
    {
        id: '2',
        email: 'admin@example.com',
        password: '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', // password
        createdAt: new Date()
    }
];

// Helper function to find user by email
function findUserByEmail(email: string) {
    return users.find(user => user.email === email);
}

// Public routes (no authentication required)
export const publicAuthRoutes = new Elysia({ prefix: '/auth' })
    // Login endpoint
    .post('/login', async ({ body, set }) => {
        try {
            const { email, password }: LoginRequest = body as LoginRequest;

            if (!email || !password) {
                set.status = HTTP_STATUS.BAD_REQUEST;
                return formatResponse(false, API_MESSAGES.ERROR.MISSING_EMAIL_PASSWORD) as AuthResponse;
            }

            const user = findUserByEmail(email);
            if (!user) {
                set.status = HTTP_STATUS.UNAUTHORIZED;
                return formatResponse(false, API_MESSAGES.ERROR.INVALID_CREDENTIALS) as AuthResponse;
            }

            const { verifyPassword } = await import('../utils');
            const isPasswordValid = await verifyPassword(password, user.password);
            if (!isPasswordValid) {
                set.status = HTTP_STATUS.UNAUTHORIZED;
                return formatResponse(false, API_MESSAGES.ERROR.INVALID_CREDENTIALS) as AuthResponse;
            }

            // Generate tokens
            const tokens = await tokenService.generateTokenPair(user.id, user.email);

            return formatResponse(true, API_MESSAGES.SUCCESS.LOGIN, tokens) as AuthResponse;

        } catch (error) {
            console.error('Login error:', error);
            set.status = 400;
            return formatResponse(false, API_MESSAGES.ERROR.INTERNAL_SERVER_ERROR) as AuthResponse;
        }
    },{
        body: t.Object({
            email: t.String(),
            password: t.String()
        })
    })

    // Refresh token endpoint
    .post('/refresh', async ({ body, set }) => {
        try {
            const { refreshToken }: RefreshRequest = body as RefreshRequest;

            if (!refreshToken) {
                set.status = HTTP_STATUS.BAD_REQUEST;
                return formatResponse(false, API_MESSAGES.ERROR.MISSING_REFRESH_TOKEN) as AuthResponse;
            }

            const newTokens = await tokenService.refreshTokens(refreshToken);

            if (!newTokens) {
                set.status = HTTP_STATUS.UNAUTHORIZED;
                return formatResponse(false, API_MESSAGES.ERROR.INVALID_REFRESH_TOKEN) as AuthResponse;
            }

            return formatResponse(true, API_MESSAGES.SUCCESS.TOKENS_REFRESHED, newTokens) as AuthResponse;

        } catch (error) {
            console.error('Refresh token error:', error);
            set.status = HTTP_STATUS.INTERNAL_SERVER_ERROR;
            return formatResponse(false, API_MESSAGES.ERROR.INTERNAL_SERVER_ERROR) as AuthResponse;
        }
    })

    // Logout endpoint (revoke current session)
    .post('/logout', async ({ headers, set }) => {
        try {
            const authorization = headers.authorization;

            if (!authorization) {
                set.status = HTTP_STATUS.UNAUTHORIZED;
                return formatResponse(false, API_MESSAGES.ERROR.MISSING_AUTHORIZATION);
            }

            const token = extractTokenFromHeader(authorization);
            if (!token) {
                set.status = HTTP_STATUS.UNAUTHORIZED;
                return formatResponse(false, API_MESSAGES.ERROR.MISSING_BEARER_TOKEN);
            }

            const user = await tokenService.verifyAccessToken(token);

            if (!user) {
                set.status = HTTP_STATUS.UNAUTHORIZED;
                return formatResponse(false, API_MESSAGES.ERROR.INVALID_TOKEN);
            }

            await tokenService.revokeSession(user.sessionId);

            return formatResponse(true, API_MESSAGES.SUCCESS.LOGOUT);

        } catch (error) {
            console.error('Logout error:', error);
            set.status = HTTP_STATUS.INTERNAL_SERVER_ERROR;
            return formatResponse(false, API_MESSAGES.ERROR.INTERNAL_SERVER_ERROR);
        }
    })

    // Revoke specific session endpoint
    .post('/revoke-session', async ({ body, set }) => {
        try {
            const { sessionId }: RevokeSessionRequest = body as RevokeSessionRequest;

            if (!sessionId) {
                set.status = HTTP_STATUS.BAD_REQUEST;
                return formatResponse(false, API_MESSAGES.ERROR.MISSING_SESSION_ID);
            }

            const revoked = await tokenService.revokeSession(sessionId);

            if (!revoked) {
                set.status = HTTP_STATUS.NOT_FOUND;
                return formatResponse(false, API_MESSAGES.ERROR.SESSION_NOT_FOUND);
            }

            return formatResponse(true, API_MESSAGES.SUCCESS.SESSION_REVOKED);

        } catch (error) {
            console.error('Revoke session error:', error);
            set.status = HTTP_STATUS.INTERNAL_SERVER_ERROR;
            return formatResponse(false, API_MESSAGES.ERROR.INTERNAL_SERVER_ERROR);
        }
    });

// Protected routes (authentication required)
export const protectedAuthRoutes = new Elysia({ prefix: '/auth' })
    .derive(async ({ headers, set }) => {
        console.log('headers:', headers);
        const authorization = headers.authorization;
        const refreshToken = headers['x-refresh-token'] || headers['X-Refresh-Token'];

        console.log('Auth middleware - authorization:', authorization);
        console.log('Auth middleware - refreshToken:', refreshToken);

        let user = null;
        let newRefreshToken: string | undefined;
        let authError = null;

        if (!authorization) {
            authError = {
                success: false,
                message: API_MESSAGES.ERROR.MISSING_AUTHORIZATION
            };
        } else {
            const token = authorization.replace('Bearer ', '');
            console.log('token:', token);

            if (!token) {
                authError = {
                    success: false,
                    message: API_MESSAGES.ERROR.MISSING_BEARER_TOKEN
                };
            } else {
                // ตรวจสอบ access token ก่อน
                user = await tokenService.verifyAccessToken(token);

                if (!user) {
                    authError = {
                        success: false,
                        message: API_MESSAGES.ERROR.INVALID_TOKEN
                    };
                } else {
                    // ถ้ามี refresh token ให้ตรวจสอบและสร้างใหม่
                    if (refreshToken) {
                        const isValidRefreshToken = await tokenService.verifyRefreshToken(refreshToken);
                        if (isValidRefreshToken && isValidRefreshToken.userId === user.userId) {
                            // สร้าง refresh token ใหม่และลบตัวเก่า
                            newRefreshToken = await tokenService.generateNewRefreshToken(user.userId, user.email, user.sessionId);
                        }
                    }
                }
            }
        }

        return {
            user,
            newRefreshToken,
            authError
        };
    })
    // Get user info endpoint (protected)
    .get('/me', async ({ user, newRefreshToken, authError, set }: any) => {
        try {
            if (authError) {
                set.status = HTTP_STATUS.UNAUTHORIZED;
                return authError;
            }

            if (!user) {
                set.status = HTTP_STATUS.UNAUTHORIZED;
                return formatResponse(false, API_MESSAGES.ERROR.MISSING_AUTHORIZATION);
            }

            const userData = findUserByEmail(user.email);
            if (!userData) {
                set.status = HTTP_STATUS.NOT_FOUND;
                return formatResponse(false, API_MESSAGES.ERROR.USER_NOT_FOUND);
            }

            const response: any = formatResponse(true, API_MESSAGES.SUCCESS.USER_INFO_RETRIEVED, {
                id: userData.id,
                email: userData.email,
                createdAt: userData.createdAt
            });

            // ถ้ามี refresh token ใหม่ ให้ส่งกลับไปด้วย
            if (newRefreshToken) {
                response.newRefreshToken = newRefreshToken;
            }

            return response;

        } catch (error) {
            console.error('Get user info error:', error);
            set.status = HTTP_STATUS.INTERNAL_SERVER_ERROR;
            return formatResponse(false, API_MESSAGES.ERROR.INTERNAL_SERVER_ERROR);
        }
    })

    // Get all active sessions for current user
    .get('/sessions', async ({ user, newRefreshToken, authError, set }: any) => {
        try {
            if (authError) {
                set.status = HTTP_STATUS.UNAUTHORIZED;
                return authError;
            }

            if (!user) {
                set.status = HTTP_STATUS.UNAUTHORIZED;
                return formatResponse(false, API_MESSAGES.ERROR.MISSING_AUTHORIZATION);
            }

            const sessions = await tokenService.getUserSessions(user.userId);

            const response: any = formatResponse(true, API_MESSAGES.SUCCESS.SESSIONS_RETRIEVED, sessions);

            // ถ้ามี refresh token ใหม่ ให้ส่งกลับไปด้วย
            if (newRefreshToken) {
                response.newRefreshToken = newRefreshToken;
            }

            return response;

        } catch (error) {
            console.error('Get sessions error:', error);
            set.status = HTTP_STATUS.INTERNAL_SERVER_ERROR;
            return formatResponse(false, API_MESSAGES.ERROR.INTERNAL_SERVER_ERROR);
        }
    });

// Combined auth routes
export const authRoutes = new Elysia()
    .use(publicAuthRoutes)
    .use(protectedAuthRoutes);
