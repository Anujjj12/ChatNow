const express = require('express');
const router = express.Router();
const {
  sendMessage,
  getMessages,
  editMessage,
  deleteMessage,
  markAsRead
} = require('../controllers/messageController');
const { protect } = require('../middleware/auth');

router.use(protect);

router.post('/', sendMessage);
router.get('/:chatId', getMessages);
router.put('/:id', editMessage);
router.delete('/:id', deleteMessage);
router.put('/:id/read', markAsRead);

module.exports = router;

