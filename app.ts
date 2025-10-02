import { Elysia } from 'elysia';
import { routes } from './src/routes';
import { redisService } from './src/services/redis.service';
import { config } from './src/config';

const app = new Elysia()
    .get('/', () => {
        return {
            message: config.api.name,
            version: config.api.version,
            description: config.api.description,
            endpoints: {
                'POST /auth/login': 'Login with email and password',
                'POST /auth/refresh': 'Refresh access token using refresh token',
                'POST /auth/logout': 'Logout and revoke current session',
                'POST /auth/revoke-session': 'Revoke specific session',
                'GET /auth/me': 'Get current user info (requires authentication)',
                'GET /auth/sessions': 'Get all active sessions for current user (requires authentication)'
            }
        };
    })
    .use(routes)
    .onError(({ error, set }) => {
        console.error('Application error:', error);
        set.status = 500;
        return {
            success: false,
            message: 'Internal server error',
            error: config.server.env === 'development' ? String(error) : undefined
        };
    })
    .listen(config.server.port);

console.log(`🚀 Server is running at http://${config.server.host}:${app.server?.port}`);

// Graceful shutdown
process.on('SIGINT', async () => {
    console.log('\n🛑 Shutting down server...');
    await redisService.disconnect();
    process.exit(0);
});

process.on('SIGTERM', async () => {
    console.log('\n🛑 Shutting down server...');
    await redisService.disconnect();
    process.exit(0);
});