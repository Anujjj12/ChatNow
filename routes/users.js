const express = require('express');
const router = express.Router();
const {
  getAllUsers,
  getUserById,
  getUsersByRole,
  updateUserStatus
} = require('../controllers/userController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);

router.get('/', getAllUsers);
router.get('/role/:role', getUsersByRole);
router.get('/:id', getUserById);
router.put('/status', updateUserStatus);

module.exports = router;

