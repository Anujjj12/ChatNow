const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const { validationResult } = require('express-validator');
const { sendMail } = require('../utils/mailer');
const crypto = require('crypto');

function getClientBase(req) {
  const origin = req.headers?.origin || '';
  const configured = (process.env.CLIENT_URL || 'http://localhost:5181');
  // Prefer configured CLIENT_URL if the origin is the backend (e.g., :5000) or missing
  if (!origin || origin.includes('localhost:5000')) {
    return configured.replace(/\/$/, '');
  }
  if (origin.startsWith('http://localhost')) {
    return origin.replace(/\/$/, ''); // respect any localhost port
  }
  return configured.replace(/\/$/, '');
}

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public
const register = async (req, res) => {
  try {
    const { name, email, password, role, department, year, bio } = req.body;

    // Validation
    if (!name || !email || !password || !role) {
      return res.status(400).json({ message: 'Please provide all required fields' });
    }

    if (!['faculty', 'student', 'senior'].includes(role)) {
      return res.status(400).json({ message: 'Invalid role. Must be faculty, student, or senior' });
    }

    try {
      // Check if user exists
      const userExists = await User.findOne({ email: email.toLowerCase() });
      if (userExists) {
        return res.status(400).json({ message: 'User already exists' });
      }

      // Create user
      const user = await User.create({
        name,
        email: email.toLowerCase(),
        password,
        role,
        department: department || '',
        year: year || null,
        bio: bio || ''
      });

      // Email verification
      const code = (Math.floor(100000 + Math.random() * 900000)).toString();
      user.emailVerificationCode = crypto.createHash('sha256').update(code).digest('hex');
      user.emailVerificationExpires = new Date(Date.now() + 15 * 60 * 1000);
      await user.save();
      
      const base = getClientBase(req);
      try {
        await sendMail({
          to: user.email,
          subject: 'Verify your account',
          html: `<p>Your verification code is <b>${code}</b>. It expires in 15 minutes.</p>
                 <p>You can also click this link to verify directly:</p>
                 <p><a href="${base}/verify?email=${encodeURIComponent(user.email)}&code=${code}">Verify my email</a></p>`
        });

        console.log('Email sent to:', user.email);
        console.log('Code:', code);
      } catch (mailErr) {
        console.log('Email send failed (register):', mailErr?.message);
      }

      // Generate token
      const token = generateToken(user._id, user.email, user.role, user.name);

      res.status(201).json({
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department,
        year: user.year,
        token,
        emailVerified: user.emailVerified,
        message: 'Verification code sent to your email'
      });
    } catch (dbError) {
      // If MongoDB not connected, return mock response
      console.log('Database error, using mock data:', dbError.message);
      const mockUserId = 'mock_' + Date.now();
      const token = generateToken(mockUserId, email.toLowerCase(), role, name);

      res.status(201).json({
        _id: mockUserId,
        name,
        email: email.toLowerCase(),
        role,
        department: department || '',
        year: year || null,
        token,
        message: 'Registration successful (mock mode - MongoDB not connected)'
      });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Please provide email and password' });
    }

    try {
      // Find user and include password for comparison
      const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
      
      if (!user) {
        return res.status(401).json({ message: 'Invalid credentials' });
      }

      // Check password
      const isMatch = await user.comparePassword(password);
      if (!isMatch) {
        return res.status(401).json({ message: 'Invalid credentials' });
      }

      // Update online status
      user.isOnline = true;
      user.lastSeen = new Date();
      await user.save();

      const token = generateToken(user._id, user.email, user.role, user.name);

      res.json({
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department,
        year: user.year,
        token
      });
    } catch (dbError) {
      // Mock login for testing (should not be used in production)
      console.log('Database error, using mock data:', dbError.message);
      const mockUserId = 'mock_' + Date.now();
      const token = generateToken(mockUserId, email.toLowerCase(), 'student', 'Mock User');

      res.json({
        _id: mockUserId,
        name: 'Mock User',
        email: email.toLowerCase(),
        role: 'student',
        token,
        message: 'Login successful (mock mode - MongoDB not connected)'
      });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get current user
// @route   GET /api/auth/me
// @access  Private
const getMe = async (req, res) => {
  try {
    try {
      const user = await User.findById(req.user.id || req.user._id);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }
      res.json(user);
    } catch (dbError) {
      // Return user from token if DB not available
      res.json({
        _id: req.user.id,
        name: req.user.name || 'User',
        email: req.user.email,
        role: req.user.role,
        message: 'User data (mock mode)'
      });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update user profile
// @route   PUT /api/auth/profile
// @access  Private
const updateProfile = async (req, res) => {
  try {
    const { name, bio, department, year, avatar } = req.body;

    try {
      const user = await User.findById(req.user.id || req.user._id);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      if (name) user.name = name;
      if (bio !== undefined) user.bio = bio;
      if (department !== undefined) user.department = department;
      if (year !== undefined) user.year = year;
      if (avatar !== undefined) user.avatar = avatar;

      const updatedUser = await user.save();

      res.json(updatedUser);
    } catch (dbError) {
      res.json({
        ...req.user,
        name: name || req.user.name,
        bio: bio || req.user.bio,
        department: department || req.user.department,
        year: year || req.user.year,
        message: 'Profile updated (mock mode)'
      });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Send verification code again
// @route   POST /api/auth/verify/send
// @access  Private
const sendVerification = async (req, res) => {
  try {
    const user = await User.findById(req.user.id || req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    const code = (Math.floor(100000 + Math.random() * 900000)).toString();
    user.emailVerificationCode = crypto.createHash('sha256').update(code).digest('hex');
    user.emailVerificationExpires = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();
    await sendMail({
      to: user.email,
      subject: 'Verify your account',
      html: `<p>Your verification code is <b>${code}</b>. It expires in 15 minutes.</p>
             <p><a href="${getClientBase(req)}/verify?email=${encodeURIComponent(user.email)}&code=${code}">Verify my email</a></p>`
    });
    res.json({ message: 'Verification code sent' });
    console.log('Verification code sent to:', user.email);
    console.log('Code:', code);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// @desc    Confirm verification code
// @route   POST /api/auth/verify/confirm
// @access  Private
const confirmVerification = async (req, res) => {
  try {
    const { code } = req.body;
    if (!code) return res.status(400).json({ message: 'Code is required' });
    const user = await User.findById(req.user.id || req.user._id).select('+emailVerificationCode +emailVerificationExpires');
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (!user.emailVerificationCode || !user.emailVerificationExpires) {
      return res.status(400).json({ message: 'No verification in progress' });
    }
    const hash = crypto.createHash('sha256').update(code.toString()).digest('hex');
    if (hash !== user.emailVerificationCode) {
      return res.status(400).json({ message: 'Invalid code' });
    }
    if (user.emailVerificationExpires < new Date()) {
      return res.status(400).json({ message: 'Code expired' });
    }
    user.emailVerified = true;
    user.emailVerificationCode = undefined;
    user.emailVerificationExpires = undefined;
    await user.save();
    res.json({ message: 'Email verified successfully', emailVerified: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// @desc    Send verification code (public)
// @route   POST /api/auth/verify/send-public
// @access  Public
const sendVerificationPublic = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: 'Email is required' });
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) return res.status(404).json({ message: 'User not found' });
    const code = (Math.floor(100000 + Math.random() * 900000)).toString();
    user.emailVerificationCode = crypto.createHash('sha256').update(code).digest('hex');
    user.emailVerificationExpires = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();
    const base = getClientBase(req);
    await sendMail({ 
      to: user.email, 
      subject: 'Verify your account', 
      html: `<p>Your code: <b>${code}</b></p>
             <p>Or click to verify: <a href="${base}/verify?email=${encodeURIComponent(user.email)}&code=${code}">Verify my email</a></p>` 
    });
    res.json({ message: 'Verification code sent' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// @desc    Confirm verification code (public)
// @route   POST /api/auth/verify/confirm-public
// @access  Public
const confirmVerificationPublic = async (req, res) => {
  try {
    const { email, code } = req.body;
    if (!email || !code) return res.status(400).json({ message: 'Email and code are required' });
    const user = await User.findOne({ email: email.toLowerCase() }).select('+emailVerificationCode +emailVerificationExpires');
    if (!user) return res.status(404).json({ message: 'User not found' });
    const hash = crypto.createHash('sha256').update(code.toString()).digest('hex');
    if (hash !== user.emailVerificationCode) return res.status(400).json({ message: 'Invalid code' });
    if (user.emailVerificationExpires < new Date()) return res.status(400).json({ message: 'Code expired' });
    user.emailVerified = true;
    user.emailVerificationCode = undefined;
    user.emailVerificationExpires = undefined;
    await user.save();
    res.json({ message: 'Email verified successfully', emailVerified: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

module.exports = {
  register,
  login,
  getMe,
  updateProfile,
  sendVerification,
  confirmVerification,
  sendVerificationPublic,
  confirmVerificationPublic
};

