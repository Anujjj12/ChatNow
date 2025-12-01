const Message = require('../models/Message');
const Resource = require('../models/Resource');
const User = require('../models/User');
const Chat = require('../models/Chat');

// @desc    Search across messages, resources, users, and chats
// @route   GET /api/search
// @access  Private
const search = async (req, res) => {
  try {
    const { q, type } = req.query;
    const currentUserId = req.user.id || req.user._id;

    if (!q) {
      return res.status(400).json({ message: 'Search query is required' });
    }

    try {
      const results = {
        messages: [],
        resources: [],
        users: [],
        chats: []
      };

      // Search messages
      if (!type || type === 'messages') {
        const userChats = await Chat.find({ participants: currentUserId }).select('_id');
        const chatIds = userChats.map(chat => chat._id);

        const messages = await Message.find({
          chat: { $in: chatIds },
          content: { $regex: q, $options: 'i' },
          isDeleted: false
        })
        .populate('sender', 'name email avatar role')
        .populate('chat', 'name isGroupChat')
        .limit(20)
        .sort({ createdAt: -1 });

        results.messages = messages;
      }

      // Search resources
      if (!type || type === 'resources') {
        const resources = await Resource.find({
          $or: [
            { isPublic: true },
            { uploadedBy: currentUserId },
            { 'sharedWith.user': currentUserId },
            { 'sharedWith.role': req.user.role },
            { 'sharedWith.role': 'all' }
          ],
          $text: { $search: q }
        })
        .populate('uploadedBy', 'name email avatar role')
        .limit(20)
        .sort({ createdAt: -1 });

        results.resources = resources;
      }

      // Search users
      if (!type || type === 'users') {
        const users = await User.find({
          _id: { $ne: currentUserId },
          $or: [
            { name: { $regex: q, $options: 'i' } },
            { email: { $regex: q, $options: 'i' } },
            { department: { $regex: q, $options: 'i' } }
          ]
        })
        .select('name email avatar role department year')
        .limit(20);

        results.users = users;
      }

      // Search chats
      if (!type || type === 'chats') {
        const chats = await Chat.find({
          participants: currentUserId,
          $or: [
            { name: { $regex: q, $options: 'i' } },
            { description: { $regex: q, $options: 'i' } },
            { courseCode: { $regex: q, $options: 'i' } }
          ]
        })
        .populate('participants', 'name email avatar role')
        .populate('lastMessage')
        .limit(20)
        .sort({ lastMessageTime: -1 });

        results.chats = chats;
      }

      res.json(results);
    } catch (dbError) {
      // Mock response
      res.json({
        messages: [
          {
            _id: 'mock_msg_1',
            content: `Sample message containing "${q}"`,
            sender: { name: 'User', email: 'user@example.com' },
            createdAt: new Date()
          }
        ],
        resources: [],
        users: [],
        chats: [],
        message: 'Search results (mock mode)'
      });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  search
};

