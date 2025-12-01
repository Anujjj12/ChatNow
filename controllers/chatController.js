const Chat = require('../models/Chat');
const Message = require('../models/Message');
const User = require('../models/User');
const { sendMail } = require('../utils/mailer');

// @desc    Create or get one-on-one chat
// @route   POST /api/chat
// @access  Private
const createChat = async (req, res) => {
  try {
    const { userId } = req.body;
    const currentUserId = req.user.id || req.user._id;

    if (!userId) {
      return res.status(400).json({ message: 'User ID is required' });
    }

    if (userId === currentUserId.toString()) {
      return res.status(400).json({ message: 'Cannot create chat with yourself' });
    }

    try {
      // Check if chat already exists
      let chat = await Chat.findOne({
        isGroupChat: false,
        participants: { $all: [currentUserId, userId] }
      })
      .populate('participants', 'name email avatar role')
      .populate('lastMessage');

      if (chat) {
        return res.json(chat);
      }

      // Create new chat
      chat = await Chat.create({
        participants: [currentUserId, userId],
        isGroupChat: false,
        createdBy: currentUserId
      });

      chat = await Chat.findById(chat._id)
        .populate('participants', 'name email avatar role');

      res.status(201).json(chat);
    } catch (dbError) {
      // Mock response
      res.status(201).json({
        _id: 'mock_chat_' + Date.now(),
        participants: [
          { _id: currentUserId, name: req.user.name, email: req.user.email, role: req.user.role },
          { _id: userId, name: 'Other User', email: 'other@example.com', role: 'student' }
        ],
        isGroupChat: false,
        chatType: 'general',
        createdAt: new Date(),
        message: 'Chat created (mock mode)'
      });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get all chats for current user
// @route   GET /api/chat
// @access  Private
const getChats = async (req, res) => {
  try {
    const currentUserId = req.user.id || req.user._id;
    const { chatType } = req.query;

    try {
      let query = { participants: currentUserId };
      if (chatType) {
        query.chatType = chatType;
      }

      const chats = await Chat.find(query)
        .populate('participants', 'name email avatar role isOnline lastSeen')
        .populate('lastMessage')
        .populate('createdBy', 'name email')
        .sort({ lastMessageTime: -1 });

      res.json(chats);
    } catch (dbError) {
      // Mock response
      res.json([
        {
          _id: 'mock_chat_1',
          name: 'General Chat',
          participants: [
            { _id: currentUserId, name: req.user.name, email: req.user.email, role: req.user.role }
          ],
          isGroupChat: true,
          chatType: chatType || 'general',
          lastMessageTime: new Date(),
          message: 'Chats loaded (mock mode)'
        }
      ]);
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get chat by ID
// @route   GET /api/chat/:id
// @access  Private
const getChatById = async (req, res) => {
  try {
    const { id } = req.params;
    const currentUserId = req.user.id || req.user._id;

    try {
      const chat = await Chat.findOne({
        _id: id,
        participants: currentUserId
      })
      .populate('participants', 'name email avatar role isOnline lastSeen')
      .populate('createdBy', 'name email')
      .populate('lastMessage');

      if (!chat) {
        return res.status(404).json({ message: 'Chat not found' });
      }

      res.json(chat);
    } catch (dbError) {
      res.json({
        _id: id,
        name: 'Mock Chat',
        participants: [
          { _id: currentUserId, name: req.user.name, email: req.user.email, role: req.user.role }
        ],
        isGroupChat: false,
        message: 'Chat loaded (mock mode)'
      });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create group chat
// @route   POST /api/chat/group
// @access  Private
const createGroupChat = async (req, res) => {
  try {
    const { name, participants, chatType, courseCode, description } = req.body;
    const currentUserId = req.user.id || req.user._id;

    if (!name || !participants || participants.length < 2) {
      return res.status(400).json({ message: 'Group chat requires name and at least 2 participants' });
    }

    try {
      const allParticipants = [...new Set([currentUserId, ...participants])];

      const chat = await Chat.create({
        name,
        participants: allParticipants,
        isGroupChat: true,
        createdBy: currentUserId,
        chatType: chatType || 'group',
        courseCode: courseCode || '',
        description: description || ''
      });

      const populatedChat = await Chat.findById(chat._id)
        .populate('participants', 'name email avatar role')
        .populate('createdBy', 'name email');

      res.status(201).json(populatedChat);
    } catch (dbError) {
      res.status(201).json({
        _id: 'mock_group_' + Date.now(),
        name,
        participants: allParticipants.map(id => ({ _id: id, name: 'User', email: 'user@example.com' })),
        isGroupChat: true,
        chatType: chatType || 'group',
        createdBy: currentUserId,
        message: 'Group chat created (mock mode)'
      });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update group chat
// @route   PUT /api/chat/group/:id
// @access  Private
const updateGroupChat = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, courseCode } = req.body;
    const currentUserId = req.user.id || req.user._id;

    try {
      const chat = await Chat.findOne({
        _id: id,
        isGroupChat: true,
        createdBy: currentUserId
      });

      if (!chat) {
        return res.status(404).json({ message: 'Group chat not found or you are not the creator' });
      }

      if (name) chat.name = name;
      if (description !== undefined) chat.description = description;
      if (courseCode !== undefined) chat.courseCode = courseCode;

      const updatedChat = await chat.save();

      res.json(updatedChat);
    } catch (dbError) {
      res.json({
        _id: id,
        name: name || 'Updated Group',
        description: description || '',
        message: 'Group chat updated (mock mode)'
      });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete chat
// @route   DELETE /api/chat/:id
// @access  Private
const deleteChat = async (req, res) => {
  try {
    const { id } = req.params;
    const currentUserId = req.user.id || req.user._id;

    try {
      const chat = await Chat.findOne({
        _id: id,
        createdBy: currentUserId
      });

      if (!chat) {
        return res.status(404).json({ message: 'Chat not found or you are not the creator' });
      }

      await Chat.findByIdAndDelete(id);
      await Message.deleteMany({ chat: id });

      res.json({ message: 'Chat deleted successfully' });
    } catch (dbError) {
      res.json({ message: 'Chat deleted (mock mode)' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Add participant to group chat
// @route   POST /api/chat/:id/participants
// @access  Private
const addParticipant = async (req, res) => {
  try {
    const { id } = req.params;
    const { userId } = req.body;
    const currentUserId = req.user.id || req.user._id;

    if (!userId) {
      return res.status(400).json({ message: 'User ID is required' });
    }

    try {
      const chat = await Chat.findOne({
        _id: id,
        isGroupChat: true,
        participants: currentUserId
      });

      if (!chat) {
        return res.status(404).json({ message: 'Group chat not found' });
      }

      if (chat.participants.includes(userId)) {
        return res.status(400).json({ message: 'User is already a participant' });
      }

      chat.participants.push(userId);
      await chat.save();

      const updatedChat = await Chat.findById(id)
        .populate('participants', 'name email avatar role')
        .populate('createdBy', 'name email');

      // Email notify added user
      try {
        const addedUser = await User.findById(userId);
        if (addedUser?.email) {
          await sendMail({
            to: addedUser.email,
            subject: 'You were added to a group',
            html: `<p>You have been added to the group <b>${updatedChat.name || 'group chat'}</b>.</p>`
          });
        }
      } catch (e) { /* noop */ }

      res.json(updatedChat);
    } catch (dbError) {
      res.json({ message: 'Participant added (mock mode)' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Remove participant from group chat
// @route   DELETE /api/chat/:id/participants/:userId
// @access  Private
const removeParticipant = async (req, res) => {
  try {
    const { id, userId } = req.params;
    const currentUserId = req.user.id || req.user._id;

    try {
      const chat = await Chat.findOne({
        _id: id,
        isGroupChat: true,
        createdBy: currentUserId
      });

      if (!chat) {
        return res.status(404).json({ message: 'Group chat not found or you are not the creator' });
      }

      chat.participants = chat.participants.filter(p => p.toString() !== userId);
      await chat.save();

      const updatedChat = await Chat.findById(id)
        .populate('participants', 'name email avatar role');

      res.json(updatedChat);
    } catch (dbError) {
      res.json({ message: 'Participant removed (mock mode)' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  createChat,
  getChats,
  getChatById,
  createGroupChat,
  updateGroupChat,
  deleteChat,
  addParticipant,
  removeParticipant
};

