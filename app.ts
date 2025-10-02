import { Elysia } from 'elysia';
import { rateLimit } from 'elysia-rate-limit'
import { HttpStatusEnum } from 'elysia-http-status-code/status'
import { ip } from "elysia-ip";

import { cors } from '@elysiajs/cors'
import { routes } from './src/routes';
import { redisService } from './src/services/redis.service';
import { config } from './src/config';

export class RateLimitError extends Error {
    constructor(
        public message: string = 'rate-limited',
        public detail: string = '',
        public status: number = HttpStatusEnum.HTTP_429_TOO_MANY_REQUESTS // or just 429
    ) {
        super(message)
    }
}


const app = new Elysia()
    .use(cors())
    .use(ip())
    .use(
        rateLimit({
            max: 10,
            duration: 60000,
            errorResponse: new RateLimitError(),
            generator: (request, server, ip) => {
                const ipx = ip.server.address;
                console.log(`Rate limit check for IP: ${ip}`);
                return ipx;
            },
            skip: (request) => {
                // Skip rate limiting for health check endpoint
                return request.url.includes('/health');
            }
        })
    )
    .error({
        rateLimited: RateLimitError,
    })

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
                'GET /auth/sessions': 'Get all active sessions for current user (requires authentication)',
                'GET /test-rate-limit': 'Test rate limiting (10 requests per minute)'
            }
        };
    })

    .get('/test-rate-limit', ({ request, server }) => {
        const ip = request.headers.get('x-forwarded-for') || 
                  request.headers.get('x-real-ip') || 
                  server?.requestIP(request)?.address || 
                  '127.0.0.1';
        console.log(`✅ Rate limit test request from IP: ${ip}`);
        return {
            success: true,
            message: 'Rate limit test successful',
            timestamp: new Date().toISOString(),
            ip: ip,
            note: 'Send this request more than 10 times in 1 minute to test rate limiting'
        };
    })

    .use(routes)
    
    .onError(({ error, set, code }) => {
        // console.error('Application error:', error);
        set.status = 500;
        switch (code) {
            case 'rateLimited':
                // console.log(`🚫 Rate limit exceeded: ${error.message}`);
                set.status = 429;
                return {
                    success: false,
                    message: String(error),
                    data: {}
                }
                break
            case 'NOT_FOUND':
                set.status = 404;
                return {
                    success: false,
                    message: String(error),
                    data: {}
                }
            case 'VALIDATION':
                set.status = 400;
                return {
                    success: false,
                    message: error,
                    data: {}
                }
                break
            default:
                set.status = 500;
        }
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