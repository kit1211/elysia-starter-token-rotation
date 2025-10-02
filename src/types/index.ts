export interface User {
  id: string;
  email: string;
  password: string;
  createdAt: Date;
}

export interface TokenPayload {
  userId: string;
  email: string;
  type: 'access' | 'refresh';
  sessionId: string;
  iat?: number;
  exp?: number;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface RefreshTokenData {
  userId: string;
  sessionId: string;
  createdAt: Date;
  expiresAt: Date;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RefreshRequest {
  refreshToken: string;
}

export interface AuthResponse {
  success: boolean;
  message: string;
  data?: TokenPair;
}

export interface SessionData {
  userId: string;
  sessionId: string;
  refreshToken: string;
  createdAt: Date;
  expiresAt: Date;
}

export interface RevokeSessionRequest {
  sessionId: string;
}

export interface ErrorResponse {
  success: false;
  message: string;
  code?: string;
}
