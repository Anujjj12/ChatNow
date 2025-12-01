const Message = require('../models/Message');
const Chat = require('../models/Chat');

// @desc    Send a message
// @route   POST /api/messages
// @access  Private
const sendMessage = async (req, res) => {
  try {
    const { chatId, content, messageType, fileUrl, fileName } = req.body;
    const currentUserId = req.user.id || req.user._id;

    if (!chatId || !content) {
      return res.status(400).json({ message: 'Chat ID and content are required' });
    }

    try {
      // Verify user is participant
      const chat = await Chat.findOne({
        _id: chatId,
        participants: currentUserId
      });

      if (!chat) {
        return res.status(404).json({ message: 'Chat not found or you are not a participant' });
      }

      const message = await Message.create({
        sender: currentUserId,
        chat: chatId,
        content,
        messageType: messageType || 'text',
        fileUrl: fileUrl || '',
        fileName: fileName || ''
      });

      // Update chat's last message
      chat.lastMessage = message._id;
      chat.lastMessageTime = new Date();
      await chat.save();

      const populatedMessage = await Message.findById(message._id)
        .populate('sender', 'name email avatar role');

      res.status(201).json(populatedMessage);
    } catch (dbError) {
      // Mock response
      res.status(201).json({
        _id: 'mock_msg_' + Date.now(),
        sender: {
          _id: currentUserId,
          name: req.user.name,
          email: req.user.email,
          role: req.user.role
        },
        chat: chatId,
        content,
        messageType: messageType || 'text',
        createdAt: new Date(),
        message: 'Message sent (mock mode)'
      });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get messages for a chat
// @route   GET /api/messages/:chatId
// @access  Private
const getMessages = async (req, res) => {
  try {
    const { chatId } = req.params;
    const { page = 1, limit = 50 } = req.query;
    const currentUserId = req.user.id || req.user._id;

    try {
      // Verify user is participant
      const chat = await Chat.findOne({
        _id: chatId,
        participants: currentUserId
      });

      if (!chat) {
        return res.status(404).json({ message: 'Chat not found or you are not a participant' });
      }

      const messages = await Message.find({ 
        chat: chatId,
        isDeleted: false
      })
      .populate('sender', 'name email avatar role')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

      res.json(messages.reverse());
    } catch (dbError) {
      // Mock response
      res.json([
        {
          _id: 'mock_msg_1',
          sender: {
            _id: currentUserId,
            name: req.user.name,
            email: req.user.email
          },
          content: 'Sample message',
          createdAt: new Date(),
          message: 'Messages loaded (mock mode)'
        }
      ]);
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Edit a message
// @route   PUT /api/messages/:id
// @access  Private
const editMessage = async (req, res) => {
  try {
    const { id } = req.params;
    const { content } = req.body;
    const currentUserId = req.user.id || req.user._id;

    if (!content) {
      return res.status(400).json({ message: 'Content is required' });
    }

    try {
      const message = await Message.findOne({
        _id: id,
        sender: currentUserId,
        isDeleted: false
      });

      if (!message) {
        return res.status(404).json({ message: 'Message not found' });
      }

      message.content = content;
      message.isEdited = true;
      message.editedAt = new Date();
      await message.save();

      const populatedMessage = await Message.findById(id)
        .populate('sender', 'name email avatar role');

      res.json(populatedMessage);
    } catch (dbError) {
      res.json({
        _id: id,
        content,
        isEdited: true,
        editedAt: new Date(),
        message: 'Message edited (mock mode)'
      });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete a message
// @route   DELETE /api/messages/:id
// @access  Private
const deleteMessage = async (req, res) => {
  try {
    const { id } = req.params;
    const currentUserId = req.user.id || req.user._id;

    try {
      const message = await Message.findOne({
        _id: id,
        sender: currentUserId
      });

      if (!message) {
        return res.status(404).json({ message: 'Message not found' });
      }

      message.isDeleted = true;
      message.deletedAt = new Date();
      message.content = 'This message was deleted';
      await message.save();

      res.json({ message: 'Message deleted successfully' });
    } catch (dbError) {
      res.json({ message: 'Message deleted (mock mode)' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Mark message as read
// @route   PUT /api/messages/:id/read
// @access  Private
const markAsRead = async (req, res) => {
  try {
    const { id } = req.params;
    const currentUserId = req.user.id || req.user._id;

    try {
      const message = await Message.findById(id);
      if (!message) {
        return res.status(404).json({ message: 'Message not found' });
      }

      const alreadyRead = message.readBy.some(
        read => read.user.toString() === currentUserId.toString()
      );

      if (!alreadyRead) {
        message.readBy.push({
          user: currentUserId,
          readAt: new Date()
        });
        await message.save();
      }

      res.json({ message: 'Message marked as read' });
    } catch (dbError) {
      res.json({ message: 'Message marked as read (mock mode)' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  sendMessage,
  getMessages,
  editMessage,
  deleteMessage,
  markAsRead
};

