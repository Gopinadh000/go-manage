import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { db, executeTransaction } from '../db-config/mysql-config.js';
import { ReE, ReS } from '../utils/Res.utils.js';

const fail = (res, statusCode, statusMessage) =>
  ReE(res, { statusCode, statusMessage });

const getConversationDbId = async (conversationPublicId, userId, tenantId) => {
  const [rows] = await db.query(
    `SELECT c.id, c.public_id
     FROM chat_conversations c
     JOIN chat_conversation_members cm
       ON cm.conversation_id = c.id AND cm.tenant_id = c.tenant_id
     WHERE c.public_id = ? AND c.tenant_id = ? AND cm.user_id = ?
     LIMIT 1`,
    [conversationPublicId, tenantId, userId],
  );
  return rows[0] ?? null;
};

const publishToConversation = (req, conversationDbId, event, payload) => {
  const io = req.app.get('io');
  if (!io) return;
  void db
    .query(
      `SELECT user_id AS userId
       FROM chat_conversation_members
       WHERE tenant_id = ? AND conversation_id = ?`,
      [req.tenantId, conversationDbId],
    )
    .then(([members]) => {
      for (const member of members) {
        io.to(`user:${member.userId}`).emit(event, payload);
      }
    })
    .catch((error) => {
      console.error('Failed to publish chat event:', error);
    });
};

export const getChatUsers = async (req, res) => {
  try {
    const [users] = await db.query(
      `SELECT u.id,
              CONCAT_WS(' ', u.first_name, u.last_name) AS name,
              u.first_name AS firstName, u.last_name AS lastName,
              u.email, u.user_status AS userStatus,
              COALESCE(p.availability, 'offline') AS availability,
              p.last_seen_at AS lastSeenAt
       FROM users u
       LEFT JOIN chat_user_presence p
         ON p.tenant_id = u.tenant_id AND p.user_id = u.id
       WHERE u.tenant_id = ? AND u.id <> ? AND u.user_status = 'active'
       ORDER BY u.first_name, u.last_name`,
      [req.tenantId, req.userId],
    );
    return ReS(res, { data: { users } });
  } catch (error) {
    console.error('Failed to load chat users:', error);
    return fail(res, 500, 'Unable to load chat users');
  }
};

export const getConversations = async (req, res) => {
  try {
    const [conversations] = await db.query(
      `SELECT c.id, c.public_id AS conversationId, c.name,
              c.conversation_type AS type, c.created_at AS createdAt,
              cm.last_read_message_id AS lastReadMessageId,
              (SELECT CASE WHEN m.deleted_at IS NOT NULL
                           THEN 'Message deleted'
                           ELSE COALESCE(
                             m.message_text,
                             (SELECT f.original_name
                              FROM chat_file_blob f
                              WHERE f.message_id = m.id
                              ORDER BY f.id
                              LIMIT 1)
                           )
                      END
               FROM chat_messages m
               WHERE m.conversation_id = c.id
               ORDER BY m.id DESC LIMIT 1) AS lastMessage,
              (SELECT m.created_at
               FROM chat_messages m
               WHERE m.conversation_id = c.id
               ORDER BY m.id DESC LIMIT 1) AS lastMessageAt,
              (SELECT COUNT(*)
               FROM chat_messages m
               WHERE m.conversation_id = c.id
                 AND m.sender_id <> ?
                 AND m.deleted_at IS NULL
                 AND m.id > COALESCE(cm.last_read_message_id, 0)
              ) AS unreadCount
       FROM chat_conversations c
       JOIN chat_conversation_members cm
         ON cm.conversation_id = c.id AND cm.tenant_id = c.tenant_id
       WHERE c.tenant_id = ? AND cm.user_id = ?
       ORDER BY COALESCE(
         (SELECT MAX(m.created_at) FROM chat_messages m WHERE m.conversation_id = c.id),
         c.created_at
       ) DESC`,
      [req.userId, req.tenantId, req.userId],
    );

    if (!conversations.length) {
      return ReS(res, {
        data: { conversations: [], currentUserId: Number(req.userId) },
      });
    }

    const conversationIds = conversations.map(
      (conversation) => conversation.id,
    );
    const placeholders = conversationIds.map(() => '?').join(', ');
    const [members] = await db.query(
      `SELECT cm.conversation_id AS conversationDbId, u.id AS userId,
              CONCAT_WS(' ', u.first_name, u.last_name) AS name,
              u.email, u.user_status AS userStatus,
              COALESCE(p.availability, 'offline') AS availability,
              p.last_seen_at AS lastSeenAt,
              cm.last_read_message_id AS lastReadMessageId
       FROM chat_conversation_members cm
       JOIN users u ON u.id = cm.user_id AND u.tenant_id = cm.tenant_id
       LEFT JOIN chat_user_presence p
         ON p.tenant_id = cm.tenant_id AND p.user_id = cm.user_id
       WHERE cm.tenant_id = ? AND cm.conversation_id IN (${placeholders})
       ORDER BY u.first_name, u.last_name`,
      [req.tenantId, ...conversationIds],
    );
    const membersByConversation = new Map();
    for (const member of members) {
      const current = membersByConversation.get(member.conversationDbId) ?? [];
      current.push({
        id: Number(member.userId),
        name: member.name,
        email: member.email,
        userStatus: member.userStatus,
        availability:
          member.userStatus === 'active' ? member.availability : 'offline',
        lastSeenAt: member.lastSeenAt,
        lastReadMessageId: Number(member.lastReadMessageId ?? 0),
      });
      membersByConversation.set(member.conversationDbId, current);
    }

    const result = conversations.map((conversation) => {
      const participants = membersByConversation.get(conversation.id) ?? [];
      const otherParticipant = participants.find(
        (participant) => participant.id !== Number(req.userId),
      );
      return {
        id: conversation.conversationId,
        name:
          conversation.type === 'group'
            ? conversation.name
            : (otherParticipant?.name ?? 'Conversation'),
        type: conversation.type,
        participants,
        lastMessage: conversation.lastMessage ?? '',
        lastMessageAt: conversation.lastMessageAt,
        unreadCount: Number(conversation.unreadCount),
        lastReadMessageId: Number(conversation.lastReadMessageId ?? 0),
      };
    });

    return ReS(res, {
      data: { conversations: result, currentUserId: Number(req.userId) },
    });
  } catch (error) {
    console.error('Failed to load chat conversations:', error);
    return fail(res, 500, 'Unable to load conversations');
  }
};

export const createConversation = async (req, res) => {
  const { name } = req.body ?? {};
  const requestedMembers = req.body?.memberIds;
  const currentUserId = Number(req.userId);
  if (
    !Number.isSafeInteger(currentUserId) ||
    currentUserId <= 0 ||
    req.tenantId == null
  ) {
    return fail(res, 401, 'Authenticated user and workspace are required');
  }

  if (!Array.isArray(requestedMembers) || requestedMembers.length === 0) {
    return fail(res, 400, 'Select at least one person');
  }

  const memberIds = [...new Set(requestedMembers.map(Number))];
  if (
    memberIds.some(
      (memberId) => !Number.isSafeInteger(memberId) || memberId <= 0,
    )
  ) {
    return fail(res, 400, 'Member list is invalid');
  }
  if (!memberIds.includes(currentUserId)) {
    memberIds.push(currentUserId);
  }
  if (memberIds.length > 101) {
    return fail(res, 400, 'A conversation can have at most 100 other members');
  }

  const type = memberIds.length === 2 ? 'direct' : 'group';
  const conversationName =
    typeof name === 'string' ? name.trim().slice(0, 120) : '';
  if (type === 'group' && !conversationName) {
    return fail(res, 400, 'A name is required for a group chat');
  }

  try {
    const [currentUsers] = await db.query(
      `SELECT id
       FROM users
       WHERE id = ? AND tenant_id = ? AND user_status = 'active'
       LIMIT 1`,
      [currentUserId, req.tenantId],
    );
    if (!currentUsers.length) {
      return fail(
        res,
        403,
        'Your account is not an active member of this workspace',
      );
    }

    const selectedMemberIds = memberIds.filter(
      (memberId) => memberId !== currentUserId,
    );
    if (!selectedMemberIds.length) {
      return fail(res, 400, 'Select at least one other person');
    }
    const userPlaceholders = selectedMemberIds.map(() => '?').join(', ');
    const [users] = await db.query(
      `SELECT id FROM users
       WHERE tenant_id = ? AND user_status = 'active'
         AND id IN (${userPlaceholders})`,
      [req.tenantId, ...selectedMemberIds],
    );
    if (users.length !== selectedMemberIds.length) {
      return fail(
        res,
        400,
        'One or more selected users are not active members of this workspace',
      );
    }

    if (type === 'direct') {
      const [existing] = await db.query(
        `SELECT c.public_id AS conversationId
         FROM chat_conversations c
         JOIN chat_conversation_members first_member
           ON first_member.conversation_id = c.id
          AND first_member.user_id = ?
         JOIN chat_conversation_members second_member
           ON second_member.conversation_id = c.id
          AND second_member.user_id = ?
         WHERE c.tenant_id = ? AND c.conversation_type = 'direct'
         LIMIT 1`,
        [memberIds[0], memberIds[1], req.tenantId],
      );
      if (existing.length) {
        return ReS(res, {
          data: { conversationId: existing[0].conversationId, existing: true },
        });
      }
    }

    const conversationPublicId = randomUUID();
    await executeTransaction(async (connection) => {
      const [created] = await connection.query(
        `INSERT INTO chat_conversations
           (public_id, tenant_id, name, conversation_type, created_by)
         VALUES (?, ?, ?, ?, ?)`,
        [
          conversationPublicId,
          req.tenantId,
          type === 'group' ? conversationName : null,
          type,
          req.userId,
        ],
      );
      const values = memberIds.map(() => '(?, ?, ?)').join(', ');
      const memberParameters = memberIds.flatMap((memberId) => [
        req.tenantId,
        created.insertId,
        memberId,
      ]);
      await connection.query(
        `INSERT INTO chat_conversation_members
           (tenant_id, conversation_id, user_id)
         VALUES ${values}`,
        memberParameters,
      );
    });

    const io = req.app.get('io');
    for (const memberId of memberIds) {
      io?.to(`user:${memberId}`).emit('chat:conversation:new', {
        conversationId: conversationPublicId,
      });
    }

    return ReS(res, {
      statusCode: 201,
      statusMessage: 'Conversation created',
      data: { conversationId: conversationPublicId, existing: false },
    });
  } catch (error) {
    console.error('Failed to create chat conversation:', error);
    return fail(res, 500, 'Unable to create conversation');
  }
};

export const getMessages = async (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);
  const before = req.query.before ? Number(req.query.before) : null;
  if (before !== null && (!Number.isSafeInteger(before) || before <= 0)) {
    return fail(res, 400, 'Message cursor is invalid');
  }

  try {
    const conversation = await getConversationDbId(
      req.params.conversationId,
      req.userId,
      req.tenantId,
    );
    if (!conversation) return fail(res, 404, 'Conversation not found');

    const cursorClause = before ? 'AND m.id < ?' : '';
    const parameters = before
      ? [req.tenantId, conversation.id, before, limit]
      : [req.tenantId, conversation.id, limit];
    const [messages] = await db.query(
      `SELECT m.id AS messageCursor, m.public_id AS id, m.sender_id AS senderId,
              CONCAT_WS(' ', u.first_name, u.last_name) AS senderName,
              m.message_text AS text, m.created_at AS createdAt,
              m.deleted_at AS deletedAt,
              EXISTS (
                SELECT 1 FROM chat_conversation_members reader
                WHERE reader.conversation_id = m.conversation_id
                  AND reader.user_id <> m.sender_id
                  AND reader.last_read_message_id >= m.id
              ) AS seen
       FROM chat_messages m
       JOIN users u ON u.id = m.sender_id AND u.tenant_id = m.tenant_id
       WHERE m.tenant_id = ? AND m.conversation_id = ? ${cursorClause}
       ORDER BY m.id DESC
       LIMIT ?`,
      parameters,
    );

    const messageIds = messages.map((message) => message.messageCursor);
    let files = [];
    if (messageIds.length) {
      const placeholders = messageIds.map(() => '?').join(', ');
      [files] = await db.query(
        `SELECT id, message_id AS messageId, original_name AS fileName,
                mime_type AS mimeType, byte_size AS byteSize
         FROM chat_file_blob
         WHERE tenant_id = ? AND message_id IN (${placeholders})`,
        [req.tenantId, ...messageIds],
      );
    }

    const filesByMessage = new Map();
    for (const file of files) {
      const messageId = Number(file.messageId);
      const current = filesByMessage.get(messageId) ?? [];
      current.push({
        id: Number(file.id),
        fileName: file.fileName,
        mimeType: file.mimeType,
        byteSize: Number(file.byteSize),
      });
      filesByMessage.set(messageId, current);
    }

    return ReS(res, {
      data: {
        messages: messages.reverse().map((message) => ({
          id: message.id,
          cursor: Number(message.messageCursor),
          senderId: Number(message.senderId),
          senderName: message.senderName,
          text: message.deletedAt ? '' : (message.text ?? ''),
          deleted: Boolean(message.deletedAt),
          createdAt: message.createdAt,
          seen: Boolean(message.seen),
          files: filesByMessage.get(Number(message.messageCursor)) ?? [],
        })),
        hasMore: messages.length === limit,
        nextCursor: messages.length ? Number(messages[0].messageCursor) : null,
      },
    });
  } catch (error) {
    console.error('Failed to load chat messages:', error);
    return fail(res, 500, 'Unable to load messages');
  }
};

export const sendMessage = async (req, res) => {
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  const files = Array.isArray(req.files) ? req.files : [];
  if (!text && files.length === 0) {
    return fail(res, 400, 'Write a message or attach a file');
  }
  if (text.length > 10000) {
    return fail(res, 400, 'Messages cannot exceed 10,000 characters');
  }

  try {
    const conversation = await getConversationDbId(
      req.params.conversationId,
      req.userId,
      req.tenantId,
    );
    if (!conversation) return fail(res, 404, 'Conversation not found');

    const messagePublicId = randomUUID();
    const fileMetadata = [];
    let messageCursor;
    await executeTransaction(async (connection) => {
      const [created] = await connection.query(
        `INSERT INTO chat_messages
           (public_id, tenant_id, conversation_id, sender_id, message_text)
         VALUES (?, ?, ?, ?, ?)`,
        [
          messagePublicId,
          req.tenantId,
          conversation.id,
          req.userId,
          text || null,
        ],
      );
      messageCursor = Number(created.insertId);
      for (const file of files) {
        const fileName = path
          .basename(path.win32.basename(file.originalname))
          .replace(/[\u0000-\u001f]/g, '')
          .slice(0, 255);
        const [fileResult] = await connection.query(
          `INSERT INTO chat_file_blob
             (tenant_id, message_id, uploaded_by, original_name,
              mime_type, byte_size, file_blob)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            req.tenantId,
            messageCursor,
            req.userId,
            fileName,
            file.mimetype || 'application/octet-stream',
            file.size,
            file.buffer,
          ],
        );
        fileMetadata.push({
          id: Number(fileResult.insertId),
          fileName,
          mimeType: file.mimetype || 'application/octet-stream',
          byteSize: file.size,
        });
      }
      await connection.query(
        'UPDATE chat_conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ? AND tenant_id = ?',
        [conversation.id, req.tenantId],
      );
    });

    const [senders] = await db.query(
      "SELECT CONCAT_WS(' ', first_name, last_name) AS name FROM users WHERE id = ? AND tenant_id = ?",
      [req.userId, req.tenantId],
    );
    const message = {
      id: messagePublicId,
      cursor: messageCursor,
      senderId: Number(req.userId),
      senderName: senders[0]?.name ?? 'You',
      text,
      deleted: false,
      createdAt: new Date().toISOString(),
      seen: false,
      files: fileMetadata,
    };

    publishToConversation(req, conversation.id, 'chat:message:new', {
      conversationId: conversation.public_id,
      message,
    });
    return ReS(res, {
      statusCode: 201,
      statusMessage: 'Message sent',
      data: { message },
    });
  } catch (error) {
    console.error('Failed to send chat message:', error);
    return fail(res, 500, 'Unable to send message');
  }
};

export const markConversationRead = async (req, res) => {
  try {
    const conversation = await getConversationDbId(
      req.params.conversationId,
      req.userId,
      req.tenantId,
    );
    if (!conversation) return fail(res, 404, 'Conversation not found');

    const [latest] = await db.query(
      'SELECT COALESCE(MAX(id), 0) AS lastMessageId FROM chat_messages WHERE tenant_id = ? AND conversation_id = ?',
      [req.tenantId, conversation.id],
    );
    const lastReadMessageId = Number(latest[0].lastMessageId);
    await db.query(
      `UPDATE chat_conversation_members
       SET last_read_message_id = GREATEST(COALESCE(last_read_message_id, 0), ?)
       WHERE tenant_id = ? AND conversation_id = ? AND user_id = ?`,
      [lastReadMessageId, req.tenantId, conversation.id, req.userId],
    );

    publishToConversation(req, conversation.id, 'chat:read', {
      conversationId: conversation.public_id,
      userId: Number(req.userId),
      lastReadMessageId,
    });
    return ReS(res, { data: { lastReadMessageId } });
  } catch (error) {
    console.error('Failed to update chat read receipt:', error);
    return fail(res, 500, 'Unable to update read receipt');
  }
};

export const deleteMessage = async (req, res) => {
  try {
    const [messages] = await db.query(
      `SELECT m.id, m.conversation_id AS conversationDbId,
              c.public_id AS conversationId
       FROM chat_messages m
       JOIN chat_conversations c ON c.id = m.conversation_id
       WHERE m.public_id = ? AND m.tenant_id = ? AND m.sender_id = ?
         AND m.deleted_at IS NULL
       LIMIT 1`,
      [req.params.messageId, req.tenantId, req.userId],
    );
    if (!messages.length) return fail(res, 404, 'Message not found');

    await executeTransaction(async (connection) => {
      await connection.query(
        `UPDATE chat_messages
         SET message_text = NULL,
             deleted_at = CURRENT_TIMESTAMP,
             deleted_by = ?
         WHERE id = ? AND tenant_id = ? AND sender_id = ?`,
        [req.userId, messages[0].id, req.tenantId, req.userId],
      );
      await connection.query(
        'DELETE FROM chat_file_blob WHERE tenant_id = ? AND message_id = ?',
        [req.tenantId, messages[0].id],
      );
    });
    publishToConversation(
      req,
      messages[0].conversationDbId,
      'chat:message:deleted',
      {
        conversationId: messages[0].conversationId,
        messageId: req.params.messageId,
        deletedAt: new Date().toISOString(),
      },
    );
    return ReS(res, { statusMessage: 'Message deleted' });
  } catch (error) {
    console.error('Failed to delete chat message:', error);
    return fail(res, 500, 'Unable to delete message');
  }
};

export const downloadChatFile = async (req, res) => {
  try {
    const [files] = await db.query(
      `SELECT f.original_name AS fileName, f.mime_type AS mimeType,
              f.file_blob AS fileBlob
       FROM chat_file_blob f
       JOIN chat_messages m ON m.id = f.message_id AND m.tenant_id = f.tenant_id
       JOIN chat_conversation_members cm
         ON cm.conversation_id = m.conversation_id
        AND cm.tenant_id = m.tenant_id
       WHERE f.id = ? AND f.tenant_id = ? AND cm.user_id = ?
         AND m.deleted_at IS NULL
       LIMIT 1`,
      [req.params.fileId, req.tenantId, req.userId],
    );
    if (!files.length) return fail(res, 404, 'File not found');

    const file = files[0];
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
    );
    res.setHeader('Cache-Control', 'private, no-store');
    return res.send(file.fileBlob);
  } catch (error) {
    console.error('Failed to download chat file:', error);
    return fail(res, 500, 'Unable to download file');
  }
};
