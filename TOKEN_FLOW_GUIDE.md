# Token Flow Guide

## Flow ใหม่ของระบบ Token

### 1. Login
```bash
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

### 2. เรียกใช้ API ที่ต้องการ Authentication
```bash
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

### 3. เรียกใช้ API อื่นๆ ต่อ
```bash
GET /auth/sessions
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...  # access token เดิม
X-Refresh-Token: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...      # refresh token ใหม่จากขั้นตอนที่ 2
```

## สิ่งสำคัญที่ต้องจำ

1. **Access Token** - ใช้สำหรับ authentication และส่งใน header `Authorization: Bearer <token>`
2. **Refresh Token** - ส่งใน header `X-Refresh-Token: <token>` และจะได้ตัวใหม่กลับมาทุกครั้งที่เรียกใช้ API
3. **Refresh Token ใช้ได้แค่ครั้งเดียว** - เมื่อใช้แล้วจะถูกลบและสร้างใหม่ทันที
4. **Access Token เดิม** - สามารถใช้ต่อได้จนกว่าจะหมดอายุ (15 นาที)

## การจัดการ Token ใน Frontend

```javascript
// เก็บ tokens
let accessToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...';
let refreshToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...';

// ฟังก์ชันเรียก API
async function callAPI(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'X-Refresh-Token': refreshToken,
      'Content-Type': 'application/json',
      ...options.headers
    }
  });

  const data = await response.json();
  
  // ถ้ามี refresh token ใหม่ ให้อัปเดต
  if (data.newRefreshToken) {
    refreshToken = data.newRefreshToken;
    // บันทึกใน localStorage หรือ state management
    localStorage.setItem('refreshToken', refreshToken);
  }
  
  return data;
}

// ใช้งาน
const userInfo = await callAPI('/auth/me');
console.log('User:', userInfo.data);
console.log('New refresh token:', userInfo.newRefreshToken);
```

## React Hook Example

```javascript
import { useState, useEffect } from 'react';

function useAuth() {
  const [accessToken, setAccessToken] = useState(localStorage.getItem('accessToken'));
  const [refreshToken, setRefreshToken] = useState(localStorage.getItem('refreshToken'));

  const callAPI = async (url, options = {}) => {
    const response = await fetch(url, {
      ...options,
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'X-Refresh-Token': refreshToken,
        'Content-Type': 'application/json',
        ...options.headers
      }
    });

    const data = await response.json();
    
    // ถ้ามี refresh token ใหม่ ให้อัปเดต
    if (data.newRefreshToken) {
      setRefreshToken(data.newRefreshToken);
      localStorage.setItem('refreshToken', data.newRefreshToken);
    }
    
    return data;
  };

  return { callAPI, accessToken, refreshToken };
}

// ใช้งานใน component
function UserProfile() {
  const { callAPI } = useAuth();
  const [user, setUser] = useState(null);

  useEffect(() => {
    const fetchUser = async () => {
      const data = await callAPI('/auth/me');
      setUser(data.data);
    };
    fetchUser();
  }, []);

  return <div>{user?.email}</div>;
}
```

## Security Features

1. **Token Rotation** - Refresh token จะถูกเปลี่ยนทุกครั้งที่ใช้
2. **Single Use** - Refresh token ใช้ได้แค่ครั้งเดียว
3. **Session Management** - สามารถจัดการ sessions หลายตัวได้
4. **Token Theft Detection** - ถ้าเจอ refresh token ที่ไม่ตรงกับในระบบ จะ revoke ทุก sessions

## Error Handling

```javascript
async function callAPIWithRetry(url, options = {}) {
  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'X-Refresh-Token': refreshToken,
        'Content-Type': 'application/json',
        ...options.headers
      }
    });

    if (response.status === 401) {
      // Token หมดอายุ - ลองใช้ refresh token
      const refreshResponse = await fetch('/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken })
      });

      if (refreshResponse.ok) {
        const newTokens = await refreshResponse.json();
        accessToken = newTokens.data.accessToken;
        refreshToken = newTokens.data.refreshToken;
        
        // ลองเรียก API อีกครั้ง
        return await callAPIWithRetry(url, options);
      } else {
        // Refresh token หมดอายุ - ต้อง login ใหม่
        throw new Error('Session expired');
      }
    }

    const data = await response.json();
    
    // ถ้ามี refresh token ใหม่ ให้อัปเดต
    if (data.newRefreshToken) {
      refreshToken = data.newRefreshToken;
      localStorage.setItem('refreshToken', refreshToken);
    }
    
    return data;
  } catch (error) {
    console.error('API call failed:', error);
    throw error;
  }
}
```

## Testing with Postman

1. **Login Request:**
   - Method: POST
   - URL: `{{base_url}}/auth/login`
   - Body: `{"email": "test@example.com", "password": "password"}`

2. **Protected API Request:**
   - Method: GET
   - URL: `{{base_url}}/auth/me`
   - Headers:
     - `Authorization: Bearer {{accessToken}}`
     - `X-Refresh-Token: {{refreshToken}}`

3. **Update Variables:**
   - หลังจากได้ response จาก `/auth/me` ให้อัปเดต `refreshToken` ด้วยค่า `newRefreshToken` ที่ได้กลับมา
