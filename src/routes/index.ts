import { Elysia } from 'elysia';
import { authRoutes } from './auth.routes';

// Combine all routes
export const routes = new Elysia()
  .use(authRoutes);

export { authRoutes } from './auth.routes';
