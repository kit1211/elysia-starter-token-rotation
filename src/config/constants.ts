// HTTP Status Codes
export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  INTERNAL_SERVER_ERROR: 500
} as const;

// API Response Messages
export const API_MESSAGES = {
  SUCCESS: {
    LOGIN: 'Login successful',
    LOGOUT: 'Logout successful',
    TOKENS_REFRESHED: 'Tokens refreshed successfully',
    SESSION_REVOKED: 'Session revoked successfully',
    USER_INFO_RETRIEVED: 'User info retrieved successfully',
    SESSIONS_RETRIEVED: 'Sessions retrieved successfully'
  },
  ERROR: {
    INVALID_CREDENTIALS: 'Invalid credentials',
    INVALID_TOKEN: 'Invalid or expired access token',
    INVALID_REFRESH_TOKEN: 'Invalid or expired refresh token',
    MISSING_AUTHORIZATION: 'Authorization header is required',
    MISSING_BEARER_TOKEN: 'Bearer token is required',
    MISSING_EMAIL_PASSWORD: 'Email and password are required',
    MISSING_REFRESH_TOKEN: 'Refresh token is required',
    MISSING_SESSION_ID: 'Session ID is required',
    USER_NOT_FOUND: 'User not found',
    SESSION_NOT_FOUND: 'Session not found',
    ADMIN_ACCESS_REQUIRED: 'Admin access required',
    INTERNAL_SERVER_ERROR: 'Internal server error',
    TOKEN_THEFT_DETECTED: 'Token theft detected. All sessions revoked.'
  }
} as const;

// Redis Keys
export const REDIS_KEYS = {
  SESSION_PREFIX: 'session:',
  REFRESH_TOKEN_PREFIX: 'refresh_token:',
  USER_SESSIONS_PREFIX: 'user_sessions:'
} as const;

// Token Types
export const TOKEN_TYPES = {
  ACCESS: 'access',
  REFRESH: 'refresh'
} as const;
