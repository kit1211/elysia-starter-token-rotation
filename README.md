# 🔐 Bun Refresh Token API - ระบบ Authentication ที่ปลอดภัย

ระบบ API สำหรับการยืนยันตัวตนที่ใช้ Refresh Token Rotation เพื่อความปลอดภัยสูงสุด พัฒนาด้วย Bun และ Elysia Framework

## 📋 สารบัญ

- [🎯 ภาพรวมและคอนเซ็ปต์](#-ภาพรวมและคอนเซ็ปต์)
- [🔄 Flow การทำงาน](#-flow-การทำงาน)
- [🛡️ ทำไมต้องทำแบบนี้](#️-ทำไมต้องทำแบบนี้)
- [🔒 การป้องกันการแกะ API](#-การป้องกันการแกะ-api)
- [🏗️ โครงสร้างโปรเจค](#️-โครงสร้างโปรเจค)
- [💡 หัวใจหลักของระบบ](#-หัวใจหลักของระบบ)
- [📚 ความรู้พื้นฐานที่ต้องมี](#-ความรู้พื้นฐานที่ต้องมี)
- [📦 Dependencies](#-dependencies)
- [⚙️ Environment Variables](#️-environment-variables)
- [🛠️ เครื่องมือและ Tools](#️-เครื่องมือและ-tools)
- [🚀 การติดตั้งและใช้งาน](#-การติดตั้งและใช้งาน)
- [📖 API Documentation](#-api-documentation)
- [🔧 การพัฒนาต่อ](#-การพัฒนาต่อ)

## 🎯 ภาพรวมและคอนเซ็ปต์

### Refresh Token Rotation คืออะไร?

**Refresh Token Rotation** เป็นเทคนิคความปลอดภัยที่ใช้ในการจัดการ Token สำหรับการยืนยันตัวตน โดยมีหลักการดังนี้:

1. **Access Token** - Token ที่ใช้เข้าถึง API มีอายุสั้น (15 นาที)
2. **Refresh Token** - Token ที่ใช้สร้าง Access Token ใหม่ มีอายุยาว (7 วัน)
3. **Token Rotation** - ทุกครั้งที่ใช้ Refresh Token จะสร้าง Refresh Token ใหม่และลบตัวเก่า

### ข้อดีของ Refresh Token Rotation

- **ความปลอดภัยสูง**: หาก Refresh Token ถูกขโมย จะหมดอายุทันทีเมื่อมีการใช้งาน
- **การตรวจจับการขโมย Token**: สามารถตรวจจับได้เมื่อมีการใช้ Refresh Token เก่า
- **การควบคุม Session**: สามารถยกเลิก Session ทั้งหมดได้ทันทีเมื่อพบการใช้งานผิดปกติ

## 🔄 Flow การทำงาน

### 1. การ Login
```
ผู้ใช้ → POST /auth/login (email, password)
↓
ตรวจสอบข้อมูลผู้ใช้
↓
สร้าง Access Token (15 นาที) + Refresh Token (7 วัน)
↓
เก็บ Session ใน Redis
↓
ส่ง Token ทั้งคู่กลับไป
```

### 2. การเข้าถึง API ที่ต้องยืนยันตัวตน
```
Client → API Request + Access Token
↓
ตรวจสอบ Access Token
↓
ถ้า Token ยังไม่หมดอายุ → อนุญาตเข้าถึง
ถ้า Token หมดอายุ → ส่ง Error 401
```

### 3. การ Refresh Token
```
Client → POST /auth/refresh + Refresh Token
↓
ตรวจสอบ Refresh Token
↓
สร้าง Access Token ใหม่ + Refresh Token ใหม่
↓
ลบ Refresh Token เก่า
↓
ส่ง Token ทั้งคู่ใหม่กลับไป
```

### 4. การตรวจจับการขโมย Token
```
Client A → ใช้ Refresh Token เก่า
↓
ระบบตรวจพบว่า Refresh Token ไม่ตรงกับที่เก็บไว้
↓
ยกเลิก Session ทั้งหมดของผู้ใช้คนนั้น
↓
ส่ง Error "Token theft detected"
```

## 🛡️ ทำไมต้องทำแบบนี้

### ปัญหาของระบบ Authentication แบบเดิม

1. **JWT แบบธรรมดา**: Token มีอายุยาว ทำให้เสี่ยงต่อการถูกขโมย
2. **Session แบบธรรมดา**: ต้องเก็บ Session ใน Database ทำให้ช้า
3. **Refresh Token แบบธรรมดา**: ไม่มีการหมุนเวียน ทำให้เสี่ยงต่อการถูกขโมย

### ข้อดีของระบบนี้

1. **ความปลอดภัยสูง**: Token มีอายุสั้น + การหมุนเวียน
2. **ประสิทธิภาพดี**: ใช้ Redis แทน Database
3. **การควบคุมที่ดี**: สามารถยกเลิก Session ได้ทันที
4. **การตรวจจับภัยคุกคาม**: รู้ทันทีเมื่อมีการใช้งานผิดปกติ

## 🔒 การป้องกันการแกะ API

### 1. Token Theft Detection
```typescript
// ตรวจสอบว่า Refresh Token ที่ใช้เป็นตัวล่าสุดหรือไม่
const currentRefreshTokenData = await redisService.getRefreshToken(decoded.userId);
if (!currentRefreshTokenData || currentRefreshTokenData.sessionId !== decoded.sessionId) {
    // พบการขโมย Token! ยกเลิก Session ทั้งหมด
    await redisService.revokeAllUserSessions(decoded.userId);
    return null;
}
```

### 2. Session Management
- **Session ID**: สร้างด้วย `randomBytes(32)` ทำให้เดาไม่ได้
- **TTL**: Session มีอายุ 7 วัน และหมดอายุอัตโนมัติ
- **Redis Storage**: เก็บข้อมูล Session ใน Redis แทน Database

### 3. Password Security
```typescript
// Hash รหัสผ่านด้วย bcrypt
const hashedPassword = await bcrypt.hash(password, 10);
```

### 4. JWT Security
- **Secret Key**: ใช้ Secret Key ที่แข็งแกร่ง
- **Expiration**: Access Token หมดอายุใน 15 นาที
- **Issuer/Audience**: ระบุ Issuer และ Audience เพื่อความปลอดภัย

### 5. Request Validation
- ตรวจสอบ Authorization Header
- ตรวจสอบ Bearer Token format
- ตรวจสอบ Token signature และ expiration

## 🏗️ โครงสร้างโปรเจค

```
bun-refreshToken/
├── src/
│   ├── controllers/          # จัดการ HTTP Request/Response
│   │   └── auth.controller.ts
│   ├── services/             # ตรรกะทางธุรกิจและบริการภายนอก
│   │   ├── token.service.ts  # จัดการ JWT Token
│   │   └── redis.service.ts  # จัดการ Redis
│   ├── middleware/           # Middleware สำหรับ Authentication
│   │   └── index.ts
│   ├── routes/              # กำหนด Route ทั้งหมด
│   │   ├── auth.routes.ts   # Route สำหรับ Authentication
│   │   └── index.ts         # รวม Route ทั้งหมด
│   ├── types/               # TypeScript Type Definitions
│   │   └── index.ts
│   ├── config/              # การตั้งค่าและค่าคงที่
│   │   ├── index.ts         # การตั้งค่าหลัก
│   │   └── constants.ts      # ค่าคงที่ต่างๆ
│   ├── utils/               # ฟังก์ชันช่วยเหลือ
│   │   └── index.ts
│   └── index.ts             # Export ทั้งหมด
├── app.ts                   # จุดเริ่มต้นของแอปพลิเคชัน
├── package.json
├── tsconfig.json
└── README.md
```

### อธิบายแต่ละโฟลเดอร์

#### 📁 `controllers/`
- **หน้าที่**: จัดการ HTTP Request และ Response
- **ตัวอย่าง**: `auth.controller.ts` จัดการ Login, Logout, Refresh Token
- **หลักการ**: รับข้อมูลจาก Client → เรียกใช้ Service → ส่ง Response กลับ

#### 📁 `services/`
- **หน้าที่**: ตรรกะทางธุรกิจและการเชื่อมต่อบริการภายนอก
- **`token.service.ts`**: จัดการสร้าง, ตรวจสอบ, และหมุนเวียน Token
- **`redis.service.ts`**: จัดการการเชื่อมต่อและข้อมูลใน Redis

#### 📁 `middleware/`
- **หน้าที่**: ประมวลผล Request ก่อนถึง Controller
- **`authMiddleware`**: ตรวจสอบ Token และเพิ่มข้อมูล User ใน Context
- **`optionalAuthMiddleware`**: ตรวจสอบ Token แบบไม่บังคับ

#### 📁 `routes/`
- **หน้าที่**: กำหนด URL Pattern และ HTTP Method
- **`auth.routes.ts`**: Route สำหรับ Authentication
- **`index.ts`**: รวม Route ทั้งหมดเข้าด้วยกัน

#### 📁 `types/`
- **หน้าที่**: กำหนด TypeScript Types และ Interfaces
- **ตัวอย่าง**: `TokenPayload`, `SessionData`, `AuthResponse`

#### 📁 `config/`
- **หน้าที่**: การตั้งค่าแอปพลิเคชันและค่าคงที่
- **`index.ts`**: การตั้งค่าหลัก (JWT, Redis, Server)
- **`constants.ts`**: ค่าคงที่ (HTTP Status, API Messages)

#### 📁 `utils/`
- **หน้าที่**: ฟังก์ชันช่วยเหลือที่ใช้ร่วมกัน
- **ตัวอย่าง**: `hashPassword`, `formatResponse`, `extractTokenFromHeader`

## 💡 หัวใจหลักของระบบ

### 1. **Token Service** - จัดการ Token ทั้งหมด
```typescript
class TokenService {
    // สร้าง Token Pair (Access + Refresh)
    async generateTokenPair(userId: string, email: string): Promise<TokenPair>
    
    // หมุนเวียน Token (สร้างใหม่และลบเก่า)
    async refreshTokens(refreshToken: string): Promise<TokenPair | null>
    
    // ตรวจสอบ Access Token
    async verifyAccessToken(token: string): Promise<TokenPayload | null>
    
    // ตรวจสอบ Refresh Token
    async verifyRefreshToken(token: string): Promise<TokenPayload | null>
}
```

### 2. **Redis Service** - จัดการ Session และ Token
```typescript
class RedisService {
    // เก็บ Session Data
    async setSession(sessionId: string, sessionData: SessionData): Promise<void>
    
    // ดึง Session Data
    async getSession(sessionId: string): Promise<SessionData | null>
    
    // เก็บ Refresh Token
    async setRefreshToken(userId: string, refreshToken: string, data: RefreshTokenData): Promise<void>
    
    // ยกเลิก Session ทั้งหมดของผู้ใช้
    async revokeAllUserSessions(userId: string): Promise<void>
}
```

### 3. **Auth Middleware** - ตรวจสอบ Authentication
```typescript
export const authMiddleware = new Elysia({ name: 'auth' })
    .derive(async ({ headers, set }) => {
        // ตรวจสอบ Authorization Header
        // ตรวจสอบ Access Token
        // ถ้ามี Refresh Token ให้หมุนเวียน
        // ส่งข้อมูล User ไปยัง Controller
    });
```

### 4. **Controller** - จัดการ HTTP Request
```typescript
// Login
.post('/login', async ({ body, set }) => {
    // ตรวจสอบ email/password
    // สร้าง Token Pair
    // ส่ง Response
})

// Refresh Token
.post('/refresh', async ({ body, set }) => {
    // ตรวจสอบ Refresh Token
    // สร้าง Token ใหม่
    // ลบ Token เก่า
    // ส่ง Response
})
```

## 📚 ความรู้พื้นฐานที่ต้องมี

### 1. **JavaScript/TypeScript**
- **ES6+ Features**: Arrow functions, async/await, destructuring
- **TypeScript**: Interfaces, types, generics
- **Node.js**: Event loop, modules, streams

### 2. **Web Development**
- **HTTP Protocol**: Methods, headers, status codes
- **RESTful API**: Design principles, endpoints
- **JSON**: Data format, parsing, stringifying

### 3. **Authentication & Security**
- **JWT (JSON Web Token)**: Structure, signing, verification
- **bcrypt**: Password hashing, salt rounds
- **CORS**: Cross-origin resource sharing
- **HTTPS**: SSL/TLS encryption

### 4. **Database & Caching**
- **Redis**: Key-value store, TTL, data structures
- **Session Management**: Storage, expiration, cleanup

### 5. **Framework Knowledge**
- **Bun**: JavaScript runtime, package manager
- **Elysia**: Web framework, middleware, routing

## 📦 Dependencies

### Production Dependencies
```json
{
  "elysia": "^1.1.0",           // Web framework สำหรับ Bun
  "redis": "^4.6.0",           // Redis client สำหรับ Node.js
  "bcrypt": "^5.1.0",          // Library สำหรับ hash รหัสผ่าน
  "jsonwebtoken": "^9.0.0",    // Library สำหรับสร้างและตรวจสอบ JWT
  "@types/jsonwebtoken": "^9.0.0",  // TypeScript types สำหรับ JWT
  "@types/bcrypt": "^5.0.0"    // TypeScript types สำหรับ bcrypt
}
```

### Development Dependencies
```json
{
  "@types/bun": "latest",      // TypeScript types สำหรับ Bun
  "typescript": "^5"           // TypeScript compiler
}
```

### อธิบายแต่ละ Package

#### 🚀 **Elysia** (`^1.1.0`)
- **หน้าที่**: Web framework ที่ออกแบบมาสำหรับ Bun
- **ข้อดี**: เร็ว, TypeScript support ดี, API เรียบง่าย
- **ใช้ใน**: สร้าง HTTP server, routing, middleware

#### 🔴 **Redis** (`^4.6.0`)
- **หน้าที่**: Client สำหรับเชื่อมต่อ Redis database
- **ใช้ใน**: เก็บ Session data, Refresh token, Cache
- **ข้อดี**: รวดเร็ว, รองรับ TTL, ข้อมูลหายไปอัตโนมัติ

#### 🔐 **bcrypt** (`^5.1.0`)
- **หน้าที่**: Hash รหัสผ่านให้ปลอดภัย
- **ใช้ใน**: Hash รหัสผ่านก่อนเก็บใน database
- **ข้อดี**: Salt อัตโนมัติ, ใช้เวลานานในการ crack

#### 🎫 **jsonwebtoken** (`^9.0.0`)
- **หน้าที่**: สร้างและตรวจสอบ JWT token
- **ใช้ใน**: สร้าง Access token และ Refresh token
- **ข้อดี**: Standard, ปลอดภัย, รองรับ expiration

## ⚙️ Environment Variables

สร้างไฟล์ `.env` ในโฟลเดอร์หลัก:

```env
# Server Configuration
PORT=3000                    # Port ที่ server จะรัน
HOST=localhost               # Host address
NODE_ENV=development         # Environment (development/production)

# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
# ⚠️ สำคัญ: เปลี่ยนเป็น secret key ที่แข็งแกร่งใน production

# Redis Configuration
REDIS_HOST=localhost         # Redis server address
REDIS_PORT=6379             # Redis port
REDIS_PASSWORD=             # Redis password (ถ้ามี)
REDIS_DB=0                  # Redis database number
```

### อธิบายแต่ละตัวแปร

#### 🌐 **Server Configuration**
- **`PORT`**: Port ที่ server จะ listen (default: 3000)
- **`HOST`**: IP address หรือ hostname (default: localhost)
- **`NODE_ENV`**: Environment mode (development/production)

#### 🔐 **JWT Configuration**
- **`JWT_SECRET`**: Secret key สำหรับ sign JWT token
  - ⚠️ **สำคัญ**: ต้องเป็น random string ที่แข็งแกร่ง
  - ⚠️ **ห้าม**: ใช้ค่า default ใน production
  - 💡 **แนะนำ**: ใช้ `openssl rand -base64 32` สร้าง

#### 🔴 **Redis Configuration**
- **`REDIS_HOST`**: ที่อยู่ของ Redis server
- **`REDIS_PORT`**: Port ของ Redis (default: 6379)
- **`REDIS_PASSWORD`**: รหัสผ่าน Redis (ถ้าเปิดใช้)
- **`REDIS_DB`**: Database number ใน Redis (0-15)

## 🛠️ เครื่องมือและ Tools

### 1. **Bun** - JavaScript Runtime
```bash
# ติดตั้ง Bun
curl -fsSL https://bun.sh/install | bash

# ตรวจสอบเวอร์ชัน
bun --version

# ติดตั้ง dependencies
bun install

# รัน development server
bun run dev

# Build สำหรับ production
bun run build
```

**ข้อดีของ Bun:**
- ⚡ เร็วกว่า Node.js มาก
- 📦 มี package manager ในตัว
- 🔧 รองรับ TypeScript โดยตรง
- 🚀 Hot reload ในโหมด development

### 2. **Redis** - In-Memory Database
```bash
# ติดตั้ง Redis (Ubuntu/Debian)
sudo apt update
sudo apt install redis-server

# ติดตั้ง Redis (macOS)
brew install redis

# ติดตั้ง Redis (Windows)
# ดาวน์โหลดจาก https://github.com/microsoftarchive/redis/releases

# เริ่ม Redis server
redis-server

# เชื่อมต่อ Redis CLI
redis-cli
```

**คำสั่ง Redis ที่สำคัญ:**
```bash
# ดู keys ทั้งหมด
KEYS *

# ดูข้อมูลใน key
GET session:abc123

# ตั้งค่า TTL
SETEX key 3600 value

# ลบ key
DEL key
```

### 3. **Postman** - API Testing
- **หน้าที่**: ทดสอบ API endpoints
- **ใช้สำหรับ**: ส่ง HTTP requests, ดู responses
- **ข้อดี**: GUI ใช้งานง่าย, รองรับ environment variables

### 4. **VS Code** - Code Editor
**Extensions ที่แนะนำ:**
- **TypeScript Importer**: Auto import types
- **REST Client**: ทดสอบ API ใน VS Code
- **Redis**: เชื่อมต่อ Redis ใน VS Code
- **Thunder Client**: Alternative สำหรับ Postman

### 5. **Git** - Version Control
```bash
# Clone repository
git clone <repository-url>

# สร้าง branch ใหม่
git checkout -b feature/new-feature

# Commit changes
git add .
git commit -m "Add new feature"

# Push to remote
git push origin feature/new-feature
```

## 🚀 การติดตั้งและใช้งาน

### 1. **เตรียมเครื่องมือ**
```bash
# ติดตั้ง Bun
curl -fsSL https://bun.sh/install | bash

# ติดตั้ง Redis
# Ubuntu/Debian
sudo apt install redis-server

# macOS
brew install redis

# Windows - ดาวน์โหลดจาก GitHub
```

### 2. **Clone และติดตั้ง Dependencies**
```bash
# Clone repository
git clone <repository-url>
cd bun-refreshToken

# ติดตั้ง dependencies
bun install
```

### 3. **ตั้งค่า Environment**
```bash
# สร้างไฟล์ .env
cp .env.example .env

# แก้ไขค่าต่างๆ ใน .env
nano .env
```

### 4. **เริ่ม Redis Server**
```bash
# เริ่ม Redis
redis-server

# ตรวจสอบว่า Redis รันอยู่
redis-cli ping
# ควรได้ PONG
```

### 5. **รัน Development Server**
```bash
# รันในโหมด development (มี hot reload)
bun run dev

# หรือรันในโหมด production
bun run start
```

### 6. **ทดสอบ API**
```bash
# ทดสอบด้วย curl
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password"}'
```

## 📖 API Documentation

### 🔐 Authentication Endpoints

#### 1. **Login** - เข้าสู่ระบบ
```http
POST /auth/login
Content-Type: application/json

{
  "email": "test@example.com",
  "password": "password"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "expiresIn": 900
  }
}
```

#### 2. **Refresh Token** - ต่ออายุ Token
```http
POST /auth/refresh
Content-Type: application/json

{
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Response:**
```json
{
  "success": true,
  "message": "Tokens refreshed successfully",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "expiresIn": 900
  }
}
```

#### 3. **Get User Info** - ดูข้อมูลผู้ใช้
```http
GET /auth/me
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
X-Refresh-Token: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Response:**
```json
{
  "success": true,
  "message": "User info retrieved successfully",
  "data": {
    "id": "1",
    "email": "test@example.com",
    "createdAt": "2024-01-01T00:00:00.000Z"
  },
  "newRefreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

#### 4. **Logout** - ออกจากระบบ
```http
POST /auth/logout
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Response:**
```json
{
  "success": true,
  "message": "Logout successful"
}
```

#### 5. **Get Sessions** - ดู Session ทั้งหมด
```http
GET /auth/sessions
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
X-Refresh-Token: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Response:**
```json
{
  "success": true,
  "message": "Sessions retrieved successfully",
  "data": [
    {
      "userId": "1",
      "sessionId": "abc123...",
      "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "createdAt": "2024-01-01T00:00:00.000Z",
      "expiresAt": "2024-01-08T00:00:00.000Z"
    }
  ],
  "newRefreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

#### 6. **Revoke Session** - ยกเลิก Session เฉพาะ
```http
POST /auth/revoke-session
Content-Type: application/json

{
  "sessionId": "abc123..."
}
```

**Response:**
```json
{
  "success": true,
  "message": "Session revoked successfully"
}
```

### 📊 HTTP Status Codes

| Code | Status | Description |
|------|--------|-------------|
| 200 | OK | Request สำเร็จ |
| 201 | Created | สร้างข้อมูลสำเร็จ |
| 400 | Bad Request | ข้อมูลที่ส่งมาไม่ถูกต้อง |
| 401 | Unauthorized | ไม่มีสิทธิ์เข้าถึง |
| 403 | Forbidden | ถูกห้ามเข้าถึง |
| 404 | Not Found | ไม่พบข้อมูล |
| 500 | Internal Server Error | ข้อผิดพลาดของ Server |

### 🔒 Error Responses

```json
{
  "success": false,
  "message": "Invalid credentials"
}
```

**Error Messages ที่เป็นไปได้:**
- `Invalid credentials` - Email หรือ Password ผิด
- `Invalid or expired access token` - Access Token ไม่ถูกต้องหรือหมดอายุ
- `Invalid or expired refresh token` - Refresh Token ไม่ถูกต้องหรือหมดอายุ
- `Missing authorization header` - ไม่มี Authorization header
- `Token theft detected. All sessions revoked.` - ตรวจพบการขโมย Token

## 🔧 การพัฒนาต่อ

### 1. **เพิ่ม User Registration**
```typescript
// ใน auth.controller.ts
.post('/register', async ({ body, set }) => {
  const { email, password, name } = body as RegisterRequest;
  
  // ตรวจสอบว่า email มีอยู่แล้วหรือไม่
  const existingUser = findUserByEmail(email);
  if (existingUser) {
    set.status = HTTP_STATUS.BAD_REQUEST;
    return formatResponse(false, 'Email already exists');
  }
  
  // Hash password
  const hashedPassword = await hashPassword(password);
  
  // สร้าง user ใหม่
  const newUser = {
    id: generateId(),
    email,
    password: hashedPassword,
    name,
    createdAt: new Date()
  };
  
  // เก็บใน database (ในตัวอย่างนี้ใช้ array)
  users.push(newUser);
  
  return formatResponse(true, 'User created successfully');
});
```

### 2. **เพิ่ม Role-Based Access Control**
```typescript
// เพิ่มใน types/index.ts
export interface User {
  id: string;
  email: string;
  password: string;
  role: 'user' | 'admin';
  createdAt: Date;
}

// สร้าง middleware สำหรับ admin
export const adminMiddleware = new Elysia({ name: 'admin' })
  .use(authMiddleware)
  .derive(async ({ user, set }) => {
    if (!user) {
      set.status = HTTP_STATUS.UNAUTHORIZED;
      return { success: false, message: 'Authentication required' };
    }
    
    if (user.role !== 'admin') {
      set.status = HTTP_STATUS.FORBIDDEN;
      return { success: false, message: 'Admin access required' };
    }
    
    return { admin: user };
  });
```

### 3. **เพิ่ม Rate Limiting**
```typescript
// ติดตั้ง package
// bun add @elysiajs/rate-limit

import { rateLimit } from '@elysiajs/rate-limit';

// เพิ่มใน app.ts
const app = new Elysia()
  .use(rateLimit({
    max: 100, // 100 requests per window
    window: '1m' // 1 minute window
  }))
  .use(routes);
```

### 4. **เพิ่ม Database Integration**
```typescript
// ติดตั้ง Prisma
// bun add prisma @prisma/client
// bunx prisma init

// สร้าง schema.prisma
model User {
  id        String   @id @default(cuid())
  email     String   @unique
  password  String
  role      Role     @default(USER)
  createdAt DateTime @default(now())
  sessions  Session[]
}

model Session {
  id           String   @id @default(cuid())
  userId       String
  refreshToken String
  expiresAt    DateTime
  createdAt    DateTime @default(now())
  user         User     @relation(fields: [userId], references: [id])
}

enum Role {
  USER
  ADMIN
}
```

### 5. **เพิ่ม Email Verification**
```typescript
// ติดตั้ง nodemailer
// bun add nodemailer @types/nodemailer

// สร้าง email service
class EmailService {
  async sendVerificationEmail(email: string, token: string) {
    // ส่ง email verification
  }
  
  async sendPasswordResetEmail(email: string, token: string) {
    // ส่ง email reset password
  }
}
```

### 6. **เพิ่ม Logging**
```typescript
// ติดตั้ง winston
// bun add winston

// สร้าง logger
import winston from 'winston';

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: 'error.log', level: 'error' }),
    new winston.transports.File({ filename: 'combined.log' })
  ]
});

// ใช้ใน middleware
export const loggingMiddleware = new Elysia({ name: 'logging' })
  .onRequest(({ request }) => {
    logger.info(`${request.method} ${request.url}`);
  })
  .onError(({ error }) => {
    logger.error(error);
  });
```

### 7. **เพิ่ม Unit Tests**
```typescript
// ติดตั้ง testing framework
// bun add bun:test

// สร้างไฟล์ test
import { test, expect } from 'bun:test';
import { tokenService } from '../src/services/token.service';

test('should generate token pair', async () => {
  const tokens = await tokenService.generateTokenPair('1', 'test@example.com');
  
  expect(tokens).toBeDefined();
  expect(tokens.accessToken).toBeDefined();
  expect(tokens.refreshToken).toBeDefined();
  expect(tokens.expiresIn).toBe(900);
});

// รัน tests
// bun test
```

### 8. **เพิ่ม API Documentation**
```typescript
// ติดตั้ง Swagger
// bun add @elysiajs/swagger

import { swagger } from '@elysiajs/swagger';

const app = new Elysia()
  .use(swagger({
    documentation: {
      info: {
        title: 'Bun Refresh Token API',
        version: '1.0.0',
        description: 'A secure authentication API with refresh token rotation'
      }
    }
  }))
  .use(routes);
```

## 🚀 Deployment

### 1. **Docker Deployment**
```dockerfile
# Dockerfile
FROM oven/bun:1 as base
WORKDIR /app

# Copy package files
COPY package.json bun.lockb ./
RUN bun install --frozen-lockfile

# Copy source code
COPY . .

# Build application
RUN bun run build

# Production stage
FROM oven/bun:1-slim
WORKDIR /app

# Copy built application
COPY --from=base /app/dist ./dist
COPY --from=base /app/node_modules ./node_modules
COPY --from=base /app/package.json ./

# Expose port
EXPOSE 3000

# Start application
CMD ["bun", "run", "start"]
```

```yaml
# docker-compose.yml
version: '3.8'
services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - REDIS_HOST=redis
      - JWT_SECRET=your-production-secret
    depends_on:
      - redis

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data

volumes:
  redis_data:
```

### 2. **Environment-Specific Configuration**
```typescript
// config/production.ts
export const productionConfig = {
  server: {
    port: process.env.PORT || 3000,
    host: '0.0.0.0',
    env: 'production'
  },
  jwt: {
    secret: process.env.JWT_SECRET!,
    accessTokenExpiry: '15m',
    refreshTokenExpiry: 7 * 24 * 60 * 60
  },
  redis: {
    host: process.env.REDIS_HOST!,
    port: parseInt(process.env.REDIS_PORT || '6379'),
    password: process.env.REDIS_PASSWORD,
    db: parseInt(process.env.REDIS_DB || '0')
  }
};
```

## 📚 เอกสารเพิ่มเติม

### 🔗 Links ที่เป็นประโยชน์
- [Bun Documentation](https://bun.sh/docs)
- [Elysia Documentation](https://elysiajs.com/)
- [JWT.io](https://jwt.io/) - JWT Debugger
- [Redis Documentation](https://redis.io/docs/)
- [bcrypt Documentation](https://www.npmjs.com/package/bcrypt)

### 📖 Books ที่แนะนำ
- "Web Application Security" by Andrew Hoffman
- "JWT Handbook" by Auth0
- "Redis in Action" by Josiah Carlson

### 🎓 Courses ที่แนะนำ
- Node.js Security Best Practices
- JWT Authentication Deep Dive
- Redis for Developers

---

## 📄 License

MIT License - ดูรายละเอียดในไฟล์ [LICENSE](LICENSE)

## 🤝 Contributing

1. Fork repository
2. สร้าง feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. เปิด Pull Request

## 📞 Support

หากมีคำถามหรือต้องการความช่วยเหลือ:
- 📧 Email: your-email@example.com
- 🐛 Issues: [GitHub Issues](https://github.com/your-username/bun-refreshToken/issues)
- 💬 Discussions: [GitHub Discussions](https://github.com/your-username/bun-refreshToken/discussions)

---

**สร้างด้วย ❤️ โดยใช้ Bun และ Elysia**
