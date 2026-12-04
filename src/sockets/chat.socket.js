import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import { db } from '../db-config/mysql-config.js';
import { AUTH_COOKIE_KEY } from '../middlewares/jwt/jwtToken.js';

const readCookie = (header, cookieName) => {
  for (const part of (header ?? '').split(';')) {
    const separator = part.indexOf('=');
    if (separator < 0) continue;
    if (part.slice(0, separator).trim() === cookieName) {
      return decodeURIComponent(part.slice(separator + 1).trim());
    }
  }
  return null;
};

export const initializeChatSocket = (httpServer, allowedOrigins = []) => {
  const io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
    },
  });
  const connectedUsers = new Map();

  io.use(async (socket, next) => {
    try {
      const requestOrigin = socket.request.headers.origin;
      if (requestOrigin && !allowedOrigins.includes(requestOrigin)) {
        return next(new Error('Origin is not allowed'));
      }

      const token = readCookie(
        socket.request.headers.cookie,
        AUTH_COOKIE_KEY,
      );
      if (!token) return next(new Error('Authentication required'));

      const claims = jwt.verify(token, process.env.APP_JWT_SECRET_KEY);
      const [users] = await db.query(
        `SELECT id, tenant_id AS tenantId, user_status AS userStatus
         FROM users WHERE id = ? AND tenant_id = ? LIMIT 1`,
        [claims.userId, claims.tenantId],
      );
      if (!users.length || users[0].userStatus !== 'active') {
        return next(new Error('User is not active'));
      }

      socket.data.user = {
        id: Number(users[0].id),
        tenantId: Number(users[0].tenantId),
      };
      return next();
    } catch (error) {
      return next(new Error('Invalid chat session'));
    }
  });

  io.on('connection', async (socket) => {
    const { id: userId, tenantId } = socket.data.user;
    const tenantRoom = `tenant:${tenantId}`;
    socket.join(`user:${userId}`);
    socket.join(tenantRoom);

    const sockets = connectedUsers.get(userId) ?? new Set();
    sockets.add(socket.id);
    connectedUsers.set(userId, sockets);

    try {
      await db.query(
        `INSERT INTO chat_user_presence (tenant_id, user_id, availability)
         VALUES (?, ?, 'online')
         ON DUPLICATE KEY UPDATE availability = 'online'`,
        [tenantId, userId],
      );
      const [presence] = await db.query(
        `SELECT user_id AS userId, availability, last_seen_at AS lastSeenAt
         FROM chat_user_presence WHERE tenant_id = ?`,
        [tenantId],
      );
      socket.emit('presence:snapshot', presence);
      io.to(tenantRoom).emit('presence:update', {
        userId,
        availability: 'online',
        lastSeenAt: null,
      });
    } catch (error) {
      console.error('Failed to initialize chat presence:', error);
    }

    socket.on('presence:set', async (availability) => {
      if (!['online', 'away', 'busy'].includes(availability)) return;
      try {
        await db.query(
          `INSERT INTO chat_user_presence (tenant_id, user_id, availability)
           VALUES (?, ?, ?)
           ON DUPLICATE KEY UPDATE availability = VALUES(availability)`,
          [tenantId, userId, availability],
        );
        io.to(tenantRoom).emit('presence:update', {
          userId,
          availability,
          lastSeenAt: null,
        });
      } catch (error) {
        console.error('Failed to update chat presence:', error);
        socket.emit('chat:error', { message: 'Unable to update status' });
      }
    });

    socket.on('disconnect', async () => {
      const currentSockets = connectedUsers.get(userId);
      currentSockets?.delete(socket.id);
      if (currentSockets?.size) return;
      connectedUsers.delete(userId);
      try {
        const [result] = await db.query(
          `UPDATE chat_user_presence
           SET availability = 'offline', last_seen_at = CURRENT_TIMESTAMP
           WHERE tenant_id = ? AND user_id = ?
             AND availability IN ('online', 'away', 'busy')`,
          [tenantId, userId],
        );
        if (result.affectedRows) {
          io.to(tenantRoom).emit('presence:update', {
            userId,
            availability: 'offline',
            lastSeenAt: new Date().toISOString(),
          });
        }
      } catch (error) {
        console.error('Failed to update disconnected chat presence:', error);
      }
    });
  });

  return io;
};
