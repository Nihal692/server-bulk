from fastapi import FastAPI, APIRouter, HTTPException, WebSocket, WebSocketDisconnect, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
import aiomysql
import os
import logging
import json
from pathlib import Path
from pydantic import BaseModel
from typing import List, Optional
import uuid
import jwt
import bcrypt
from datetime import datetime, timezone, timedelta
import asyncio
import paramiko
import io

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MySQL connection pool
pool = None

async def get_db_pool():
    global pool
    if pool is None:
        pool = await aiomysql.create_pool(
            host=os.environ.get('MYSQL_HOST', 'localhost'),
            port=int(os.environ.get('MYSQL_PORT', 3306)),
            user=os.environ.get('MYSQL_USER', 'root'),
            password=os.environ.get('MYSQL_PASSWORD', ''),
            db=os.environ.get('MYSQL_DB', 'server_manager'),
            autocommit=True
        )
    return pool

# JWT settings
JWT_SECRET = os.environ.get('JWT_SECRET', 'your-secret-key-change-in-production')
JWT_ALGORITHM = 'HS256'
JWT_EXPIRATION_HOURS = 24

security = HTTPBearer()

app = FastAPI()
api_router = APIRouter(prefix="/api")

# Models
class UserRegister(BaseModel):
    username: str
    password: str
    email: str

class UserLogin(BaseModel):
    username: str
    password: str

class ServerCreate(BaseModel):
    name: str
    host: str
    port: int
    username: str
    password: Optional[str] = None
    ssh_key: Optional[str] = None
    category: str  # main_app, router, worker

class ServerUpdate(BaseModel):
    name: Optional[str] = None
    host: Optional[str] = None
    port: Optional[int] = None
    username: Optional[str] = None
    password: Optional[str] = None
    ssh_key: Optional[str] = None
    category: Optional[str] = None

class BroadcastCommand(BaseModel):
    command: str
    server_ids: List[str]

# WebSocket connection manager
class ConnectionManager:
    def __init__(self):
        self.active_connections: dict = {}

    async def connect(self, websocket: WebSocket, client_id: str):
        await websocket.accept()
        self.active_connections[client_id] = websocket

    def disconnect(self, client_id: str):
        if client_id in self.active_connections:
            del self.active_connections[client_id]

    async def send_message(self, message: str, client_id: str):
        if client_id in self.active_connections:
            await self.active_connections[client_id].send_text(message)

manager = ConnectionManager()

# Auth helpers
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_access_token(user_id: str) -> str:
    expiration = datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS)
    return jwt.encode({'user_id': user_id, 'exp': expiration}, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = payload.get('user_id')
        if not user_id:
            raise HTTPException(status_code=401, detail='Invalid token')
        return user_id
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail='Token expired')
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail='Invalid token')

# Initialize database
async def init_db():
    pool = await get_db_pool()
    async with pool.acquire() as conn:
        async with conn.cursor() as cursor:
            # Users table
            await cursor.execute("""
                CREATE TABLE IF NOT EXISTS users (
                    id VARCHAR(36) PRIMARY KEY,
                    username VARCHAR(255) UNIQUE NOT NULL,
                    email VARCHAR(255) UNIQUE NOT NULL,
                    password_hash VARCHAR(255) NOT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            """)
            
            # Servers table
            await cursor.execute("""
                CREATE TABLE IF NOT EXISTS servers (
                    id VARCHAR(36) PRIMARY KEY,
                    user_id VARCHAR(36) NOT NULL,
                    name VARCHAR(255) NOT NULL,
                    host VARCHAR(255) NOT NULL,
                    port INT NOT NULL,
                    username VARCHAR(255) NOT NULL,
                    password TEXT,
                    ssh_key TEXT,
                    category VARCHAR(50) NOT NULL,
                    status VARCHAR(50) DEFAULT 'offline',
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
                )
            """)

# Auth routes
@api_router.post("/auth/register")
async def register(user: UserRegister):
    pool = await get_db_pool()
    user_id = str(uuid.uuid4())
    password_hash = hash_password(user.password)
    
    async with pool.acquire() as conn:
        async with conn.cursor() as cursor:
            try:
                await cursor.execute(
                    "INSERT INTO users (id, username, email, password_hash) VALUES (%s, %s, %s, %s)",
                    (user_id, user.username, user.email, password_hash)
                )
                token = create_access_token(user_id)
                return {'token': token, 'username': user.username}
            except Exception as e:
                raise HTTPException(status_code=400, detail='Username or email already exists')

@api_router.post("/auth/login")
async def login(user: UserLogin):
    pool = await get_db_pool()
    
    async with pool.acquire() as conn:
        async with conn.cursor(aiomysql.DictCursor) as cursor:
            await cursor.execute(
                "SELECT id, password_hash, username FROM users WHERE username = %s",
                (user.username,)
            )
            result = await cursor.fetchone()
            
            if not result or not verify_password(user.password, result['password_hash']):
                raise HTTPException(status_code=401, detail='Invalid credentials')
            
            token = create_access_token(result['id'])
            return {'token': token, 'username': result['username']}

# Server management routes
@api_router.post("/servers")
async def create_server(server: ServerCreate, user_id: str = Depends(get_current_user)):
    pool = await get_db_pool()
    server_id = str(uuid.uuid4())
    
    async with pool.acquire() as conn:
        async with conn.cursor() as cursor:
            await cursor.execute(
                """INSERT INTO servers (id, user_id, name, host, port, username, password, ssh_key, category)
                   VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)""",
                (server_id, user_id, server.name, server.host, server.port, server.username,
                 server.password, server.ssh_key, server.category)
            )
    
    return {'id': server_id, 'message': 'Server added successfully'}

@api_router.get("/servers")
async def get_servers(user_id: str = Depends(get_current_user)):
    pool = await get_db_pool()
    
    async with pool.acquire() as conn:
        async with conn.cursor(aiomysql.DictCursor) as cursor:
            await cursor.execute(
                "SELECT id, name, host, port, username, category, status, created_at FROM servers WHERE user_id = %s",
                (user_id,)
            )
            servers = await cursor.fetchall()
    
    return servers

@api_router.get("/servers/{server_id}")
async def get_server(server_id: str, user_id: str = Depends(get_current_user)):
    pool = await get_db_pool()
    
    async with pool.acquire() as conn:
        async with conn.cursor(aiomysql.DictCursor) as cursor:
            await cursor.execute(
                "SELECT * FROM servers WHERE id = %s AND user_id = %s",
                (server_id, user_id)
            )
            server = await cursor.fetchone()
            
            if not server:
                raise HTTPException(status_code=404, detail='Server not found')
    
    return server

@api_router.put("/servers/{server_id}")
async def update_server(server_id: str, server_update: ServerUpdate, user_id: str = Depends(get_current_user)):
    pool = await get_db_pool()
    
    update_fields = []
    values = []
    
    if server_update.name:
        update_fields.append("name = %s")
        values.append(server_update.name)
    if server_update.host:
        update_fields.append("host = %s")
        values.append(server_update.host)
    if server_update.port:
        update_fields.append("port = %s")
        values.append(server_update.port)
    if server_update.username:
        update_fields.append("username = %s")
        values.append(server_update.username)
    if server_update.password:
        update_fields.append("password = %s")
        values.append(server_update.password)
    if server_update.ssh_key:
        update_fields.append("ssh_key = %s")
        values.append(server_update.ssh_key)
    if server_update.category:
        update_fields.append("category = %s")
        values.append(server_update.category)
    
    if not update_fields:
        raise HTTPException(status_code=400, detail='No fields to update')
    
    values.extend([server_id, user_id])
    
    async with pool.acquire() as conn:
        async with conn.cursor() as cursor:
            query = f"UPDATE servers SET {', '.join(update_fields)} WHERE id = %s AND user_id = %s"
            await cursor.execute(query, values)
    
    return {'message': 'Server updated successfully'}

@api_router.delete("/servers/{server_id}")
async def delete_server(server_id: str, user_id: str = Depends(get_current_user)):
    pool = await get_db_pool()
    
    async with pool.acquire() as conn:
        async with conn.cursor() as cursor:
            await cursor.execute(
                "DELETE FROM servers WHERE id = %s AND user_id = %s",
                (server_id, user_id)
            )
    
    return {'message': 'Server deleted successfully'}

# Broadcast command
@api_router.post("/servers/broadcast")
async def broadcast_command(broadcast: BroadcastCommand, user_id: str = Depends(get_current_user)):
    pool = await get_db_pool()
    results = []
    
    async with pool.acquire() as conn:
        async with conn.cursor(aiomysql.DictCursor) as cursor:
            for server_id in broadcast.server_ids:
                await cursor.execute(
                    "SELECT * FROM servers WHERE id = %s AND user_id = %s",
                    (server_id, user_id)
                )
                server = await cursor.fetchone()
                
                if server:
                    # Simulate command execution (in production, use paramiko for real SSH)
                    result = {
                        'server_id': server_id,
                        'server_name': server['name'],
                        'command': broadcast.command,
                        'output': f'[SIMULATED] Command executed on {server["name"]}',
                        'status': 'success'
                    }
                    results.append(result)
    
    return {'results': results}

# File browser endpoint
@api_router.get("/servers/{server_id}/files")
async def list_files(server_id: str, path: str = '/', user_id: str = Depends(get_current_user)):
    pool = await get_db_pool()
    
    async with pool.acquire() as conn:
        async with conn.cursor(aiomysql.DictCursor) as cursor:
            await cursor.execute(
                "SELECT * FROM servers WHERE id = %s AND user_id = %s",
                (server_id, user_id)
            )
            server = await cursor.fetchone()
            
            if not server:
                raise HTTPException(status_code=404, detail='Server not found')
    
    # Simulate file listing (in production, use paramiko SFTP)
    files = [
        {'name': 'home', 'type': 'directory', 'size': 4096, 'modified': datetime.now(timezone.utc).isoformat()},
        {'name': 'var', 'type': 'directory', 'size': 4096, 'modified': datetime.now(timezone.utc).isoformat()},
        {'name': 'etc', 'type': 'directory', 'size': 4096, 'modified': datetime.now(timezone.utc).isoformat()},
        {'name': 'app.log', 'type': 'file', 'size': 1024, 'modified': datetime.now(timezone.utc).isoformat()},
    ]
    
    return {'path': path, 'files': files}

# WebSocket for terminal
@app.websocket("/ws/terminal/{server_id}")
async def terminal_websocket(websocket: WebSocket, server_id: str):
    await manager.connect(websocket, server_id)
    
    try:
        # Send welcome message
        await manager.send_message(json.dumps({
            'type': 'output',
            'data': '\r\n\x1b[32mConnected to server terminal\x1b[0m\r\n'
        }), server_id)
        
        await manager.send_message(json.dumps({
            'type': 'output',
            'data': '\x1b[33m[SIMULATED TERMINAL]\x1b[0m\r\n$ '
        }), server_id)
        
        while True:
            data = await websocket.receive_text()
            message = json.loads(data)
            
            if message['type'] == 'input':
                command = message['data']
                # Simulate command execution
                output = f"\r\n\x1b[36m[Simulated] Executing: {command}\x1b[0m\r\n"
                output += f"Output for: {command}\r\n$ "
                
                await manager.send_message(json.dumps({
                    'type': 'output',
                    'data': output
                }), server_id)
    
    except WebSocketDisconnect:
        manager.disconnect(server_id)

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("startup")
async def startup_event():
    await init_db()
    logger.info("Database initialized")

@app.on_event("shutdown")
async def shutdown_event():
    global pool
    if pool:
        pool.close()
        await pool.wait_closed()
