const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();
const path = require('path');
console.log('Running from:', __dirname);
console.log('Looking for .env at:', path.join(__dirname, '.env'));


const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: process.env.NODE_ENV === 'production' 
      ? (process.env.CLIENT_URL || "http://localhost:3000")
      : true, // Allow all origins in development
    methods: ["GET", "POST"],
    credentials: true
  }
});

// Middleware - CORS configuration
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || origin.startsWith('http://localhost')) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static('uploads'));

console.log('SMTP_HOST:', process.env.SMTP_HOST);

// Import Routes
const authRoutes = require('./routes/auth');
const chatRoutes = require('./routes/chat');
const messageRoutes = require('./routes/messages');
const resourceRoutes = require('./routes/resources');
const notificationRoutes = require('./routes/notifications');
const searchRoutes = require('./routes/search');
const userRoutes = require('./routes/users');

// Use Routes
app.use('/api/auth', authRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/resources', resourceRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/users', userRoutes);

// Socket.IO Connection Handling
const { socketAuth } = require('./middleware/socketAuth');
const { handleSocketConnection } = require('./sockets/chatSocket');

io.use(socketAuth);

io.on('connection', (socket) => {
  console.log('User connected:', socket.userId);
  handleSocketConnection(io, socket);
});

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/chatapp', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => {
  console.log('MongoDB Connected Successfully');
})
.catch((err) => {
  console.log('MongoDB Connection Error:', err.message);
  console.log('Server will continue with mock data if routes are configured');
});

// Health Check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'Server is running',
    mongoConnected: mongoose.connection.readyState === 1
  });
});

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

module.exports = { app, io };

