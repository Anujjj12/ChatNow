const jwt = require('jsonwebtoken');

const generateToken = (id, email, role, name) => {
  return jwt.sign(
    { id, email, role, name },
    process.env.JWT_SECRET || 'your_jwt_secret_key_change_this_in_production',
    { expiresIn: process.env.JWT_EXPIRE || '7d' }
  );
};

module.exports = generateToken;

