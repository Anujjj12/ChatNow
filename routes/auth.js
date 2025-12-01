const express = require('express');
const router = express.Router();
const { register, login, getMe, updateProfile, sendVerification, confirmVerification, sendVerificationPublic, confirmVerificationPublic } = require('../controllers/authController');
const { protect } = require('../middleware/auth');

router.post('/register', register);
router.post('/login', login);
router.get('/me', protect, getMe);
router.put('/profile', protect, updateProfile);

// Email verification
router.post('/verify/send', protect, sendVerification);
router.post('/verify/confirm', protect, confirmVerification);
router.post('/verify/send-public', sendVerificationPublic);
router.post('/verify/confirm-public', confirmVerificationPublic);

module.exports = router;

