import express from 'express';
import multer from 'multer';
import {
  createConversation,
  deleteMessage,
  downloadChatFile,
  getChatUsers,
  getConversations,
  getMessages,
  markConversationRead,
  sendMessage,
} from '../../controllers/chat.controller.js';
import { ReE } from '../../utils/Res.utils.js';

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 5,
  },
});
const receiveFiles = (req, res, next) => {
  upload.array('files', 5)(req, res, (error) => {
    if (!error) return next();
    const statusCode = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    return ReE(res, {
      statusCode,
      statusMessage:
        statusCode === 413
          ? 'Each attachment must be 10 MB or smaller'
          : 'Unable to process attachments',
    });
  });
};

router.get('/users', getChatUsers);
router.get('/conversations', getConversations);
router.post('/conversations', createConversation);
router.get('/conversations/:conversationId/messages', getMessages);
router.post(
  '/conversations/:conversationId/messages',
  receiveFiles,
  sendMessage,
);
router.post('/conversations/:conversationId/read', markConversationRead);
router.delete('/messages/:messageId', deleteMessage);
router.get('/files/:fileId', downloadChatFile);

export default router;
