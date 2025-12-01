const Message = require('../models/Message');
const Chat = require('../models/Chat');
const Notification = require('../models/Notification');

const handleSocketConnection = (io, socket) => {
  const userId = socket.userId;

  // Join user's personal room
  socket.join(`user_${userId}`);
  console.log(`User ${userId} joined personal room: user_${userId}`);

  // Join all user's chats
  const joinUserChats = async () => {
    try {
      const chats = await Chat.find({ participants: userId }).select('_id');
      chats.forEach(chat => {
        const roomName = `chat_${chat._id}`;
        socket.join(roomName);
        console.log(`User ${userId} joined chat room: ${roomName}`);
      });
    } catch (error) {
      console.log('Error joining chats:', error.message);
    }
  };

  joinUserChats();

  // Handle joining a chat room
  socket.on('join_chat', async (chatId) => {
    try {
      const chatIdStr = chatId.toString();
      const chat = await Chat.findOne({
        _id: chatIdStr,
        participants: userId
      });

      if (chat) {
        const roomName = `chat_${chatIdStr}`;
        socket.join(roomName);
        console.log(`✓ User ${userId} joined chat room: ${roomName}`);
        socket.emit('joined_chat', chatIdStr);
        
        // Also ensure user is in their personal room
        socket.join(`user_${userId}`);
      } else {
        console.log(`✗ User ${userId} tried to join unauthorized chat: ${chatIdStr}`);
        socket.emit('join_error', { message: 'Chat not found or access denied' });
      }
    } catch (error) {
      console.log('Error joining chat:', error.message);
      socket.emit('join_error', { message: error.message });
    }
  });

  // Handle leaving a chat room
  socket.on('leave_chat', (chatId) => {
    socket.leave(`chat_${chatId}`);
    socket.emit('left_chat', chatId);
  });

  // Handle sending a message
  socket.on('send_message', async (data) => {
    try {
      const { chatId, content, messageType, fileUrl, fileName } = data;

      // Verify user is participant
      const chat = await Chat.findOne({
        _id: chatId,
        participants: userId
      });

      if (!chat) {
        return socket.emit('error', { message: 'Chat not found or access denied' });
      }

      // Create message
      const message = await Message.create({
        sender: userId,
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

      // Populate message with sender info
      const populatedMessage = await Message.findById(message._id)
        .populate('sender', 'name email avatar role');
      
      // Convert to plain object and ensure chat ID is string for consistent comparison
      let messageObj;
      if (populatedMessage.toObject) {
        messageObj = populatedMessage.toObject();
      } else if (populatedMessage.toJSON) {
        messageObj = populatedMessage.toJSON();
      } else {
        messageObj = { ...populatedMessage };
      }
      
      // Ensure chat ID is always a string
      messageObj.chat = chatId.toString();
      messageObj._id = messageObj._id.toString();
      
      console.log('Emitting new_message to chat:', chatId.toString(), 'Message object:', {
        _id: messageObj._id,
        chat: messageObj.chat,
        content: messageObj.content,
        sender: messageObj.sender?._id
      });

      // Send to all participants in the chat room
      io.to(`chat_${chatId.toString()}`).emit('new_message', messageObj);
      console.log(`✓ Emitted to chat_${chatId.toString()} room`);
      
      // Also send to each participant's personal room (in case they're viewing the chat)
      const participants = chat.participants.map(p => p.toString());
      participants.forEach(participantId => {
        const roomName = `user_${participantId}`;
        io.to(roomName).emit('new_message', messageObj);
        console.log(`✓ Emitted to ${roomName} room`);
      });

      // Create notifications for offline participants
      const otherParticipants = chat.participants.filter(p => p.toString() !== userId.toString());
      for (const participantId of otherParticipants) {
        try {
          const participant = await require('../models/User').findById(participantId);
          if (participant && !participant.isOnline) {
            await Notification.create({
              recipient: participantId,
              sender: userId,
              type: 'message',
              title: 'New Message',
              message: `New message in ${chat.isGroupChat ? chat.name : 'chat'}`,
              relatedChat: chatId
            });
          }
          
          // Emit notification to user if they're online (but not in the chat room)
          io.to(`user_${participantId}`).emit('new_notification', {
            type: 'message',
            title: 'New Message',
            message: `New message in ${chat.isGroupChat ? chat.name : 'chat'}`,
            chatId: chatId
          });
        } catch (err) {
          console.log('Error creating notification:', err.message);
        }
      }

      socket.emit('message_sent', { messageId: message._id });
    } catch (error) {
      socket.emit('error', { message: error.message });
    }
  });

  // Handle typing indicator
  socket.on('typing', (data) => {
    const { chatId, isTyping } = data;
    socket.to(`chat_${chatId}`).emit('user_typing', {
      userId,
      userName: socket.user.name,
      isTyping
    });
  });

  // Handle message read
  socket.on('mark_read', async (data) => {
    try {
      const { messageId } = data;

      const message = await Message.findById(messageId);
      if (message && message.chat.participants.includes(userId)) {
        const alreadyRead = message.readBy.some(
          read => read.user.toString() === userId.toString()
        );

        if (!alreadyRead) {
          message.readBy.push({
            user: userId,
            readAt: new Date()
          });
          await message.save();

          // Emit read receipt
          io.to(`chat_${message.chat}`).emit('message_read', {
            messageId,
            userId,
            readAt: new Date()
          });
        }
      }
    } catch (error) {
      console.log('Error marking message as read:', error.message);
    }
  });

  // Handle disconnect
  socket.on('disconnect', async () => {
    try {
      // Update user offline status
      await require('../models/User').findByIdAndUpdate(userId, {
        isOnline: false,
        lastSeen: new Date()
      });
    } catch (error) {
      console.log('Error updating user status:', error.message);
    }
    console.log('User disconnected:', userId);
  });
};

module.exports = { handleSocketConnection };

