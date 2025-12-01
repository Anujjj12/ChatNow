const User = require('../models/User');

// @desc    Get all users
// @route   GET /api/users
// @access  Private
const getAllUsers = async (req, res) => {
  try {
    const currentUserId = req.user.id || req.user._id;
    const { role, department, search } = req.query;

    try {
      let query = { _id: { $ne: currentUserId } };

      if (role) {
        query.role = role;
      }

      if (department) {
        query.department = department;
      }

      if (search) {
        query.$or = [
          { name: { $regex: search, $options: 'i' } },
          { email: { $regex: search, $options: 'i' } }
        ];
      }

      const users = await User.find(query)
        .select('name email avatar role department year isOnline lastSeen')
        .sort({ name: 1 });

      res.json(users);
    } catch (dbError) {
      // Mock response
      res.json([
        {
          _id: 'mock_user_1',
          name: 'Faculty Member',
          email: 'faculty@example.com',
          role: 'faculty',
          department: 'Computer Science',
          isOnline: true
        },
        {
          _id: 'mock_user_2',
          name: 'Senior Student',
          email: 'senior@example.com',
          role: 'senior',
          department: 'Computer Science',
          isOnline: false
        }
      ]);
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get user by ID
// @route   GET /api/users/:id
// @access  Private
const getUserById = async (req, res) => {
  try {
    const { id } = req.params;

    try {
      const user = await User.findById(id)
        .select('-password');

      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      res.json(user);
    } catch (dbError) {
      res.json({
        _id: id,
        name: 'Sample User',
        email: 'user@example.com',
        role: 'student',
        message: 'User data (mock mode)'
      });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get users by role
// @route   GET /api/users/role/:role
// @access  Private
const getUsersByRole = async (req, res) => {
  try {
    const { role } = req.params;

    if (!['faculty', 'student', 'senior'].includes(role)) {
      return res.status(400).json({ message: 'Invalid role' });
    }

    try {
      const users = await User.find({ role })
        .select('name email avatar role department year isOnline lastSeen')
        .sort({ name: 1 });

      res.json(users);
    } catch (dbError) {
      res.json([
        {
          _id: 'mock_' + role + '_1',
          name: `${role.charAt(0).toUpperCase() + role.slice(1)} User`,
          email: `${role}@example.com`,
          role,
          isOnline: true
        }
      ]);
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update user online status
// @route   PUT /api/users/status
// @access  Private
const updateUserStatus = async (req, res) => {
  try {
    const { isOnline } = req.body;
    const currentUserId = req.user.id || req.user._id;

    try {
      const user = await User.findById(currentUserId);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      user.isOnline = isOnline !== undefined ? isOnline : true;
      user.lastSeen = new Date();
      await user.save();

      res.json(user);
    } catch (dbError) {
      res.json({
        ...req.user,
        isOnline: isOnline !== undefined ? isOnline : true,
        lastSeen: new Date(),
        message: 'Status updated (mock mode)'
      });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getAllUsers,
  getUserById,
  getUsersByRole,
  updateUserStatus
};

