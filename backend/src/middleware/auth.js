const { verifyAccessToken } = require('../utils/jwt');
const { sendError } = require('../utils/response');
const { pool } = require('../config/database');

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return sendError(res, 'Access token required', 401);
    }
    const token = authHeader.split(' ')[1];
    const decoded = verifyAccessToken(token);
    const [rows] = await pool.query(
      'SELECT id, associate_code, name, mobile, email, role, status FROM associates WHERE id = ? AND status = "active"',
      [decoded.id]
    );
    if (rows.length === 0) {
      return sendError(res, 'Account not found or suspended', 401);
    }
    req.user = rows[0];
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return sendError(res, 'Token expired, please login again', 401);
    }
    return sendError(res, 'Invalid token', 401);
  }
};

const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return sendError(res, 'You do not have permission to perform this action', 403);
    }
    next();
  };
};

const isAdmin = authorize('super_admin', 'manager');
const isSuperAdmin = authorize('super_admin');

module.exports = { authenticate, authorize, isAdmin, isSuperAdmin };
