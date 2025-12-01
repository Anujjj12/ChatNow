const express = require('express');
const router = express.Router();
const {
  createChat,
  getChats,
  getChatById,
  createGroupChat,
  updateGroupChat,
  deleteChat,
  addParticipant,
  removeParticipant
} = require('../controllers/chatController');
const { protect } = require('../middleware/auth');

router.use(protect);

router.post('/', createChat);
router.get('/', getChats);
router.get('/:id', getChatById);
router.post('/group', createGroupChat);
router.put('/group/:id', updateGroupChat);
router.delete('/:id', deleteChat);
router.post('/:id/participants', addParticipant);
router.delete('/:id/participants/:userId', removeParticipant);

module.exports = router;

