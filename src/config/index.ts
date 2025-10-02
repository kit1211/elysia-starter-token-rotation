export const config = {
  // Server configuration
  server: {
    port: process.env.PORT || 3000,
    host: process.env.HOST || 'localhost',
    env: process.env.NODE_ENV || 'development'
  },

  // JWT configuration
  jwt: {
    secret: process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-this-in-production',
    accessTokenExpiry: '15m', // 15 minutes
    refreshTokenExpiry: 7 * 24 * 60 * 60, // 7 days in seconds
    issuer: 'bun-refreshtoken',
    audience: 'bun-refreshtoken-client'
  },

  // Redis configuration
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    password: process.env.REDIS_PASSWORD || undefined,
    db: parseInt(process.env.REDIS_DB || '0')
  },

  // API configuration
  api: {
    version: '1.0.0',
    name: 'Bun Refresh Token API',
    description: 'A secure authentication API with refresh token rotation'
  }
} as const;

export type Config = typeof config;
