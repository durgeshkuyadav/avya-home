const bcrypt = require('bcryptjs');
const { pool } = require('../config/database');
const { generateAccessToken, generateRefreshToken, verifyRefreshToken, hashToken, generateOTP } = require('../utils/jwt');
const { sendSuccess, sendError } = require('../utils/response');
const { sendOTPEmail } = require('../utils/email');
const { auditLog } = require('../middleware/audit');
require('dotenv').config();

// ─── LOGIN ────────────────────────────────────────────────────
const login = async (req, res) => {
  try {
    const { mobile, password } = req.body;
    const [rows] = await pool.query(
      `SELECT id, associate_code, name, mobile, email, password_hash, role, status, commission_pct
       FROM associates WHERE mobile = ? LIMIT 1`,
      [mobile.trim()]
    );
    if (rows.length === 0) {
      return sendError(res, 'Invalid mobile number or password', 401);
    }
    const associate = rows[0];
    if (associate.status === 'suspended') {
      return sendError(res, 'Your account has been suspended. Contact admin.', 403);
    }
    if (associate.status === 'inactive') {
      return sendError(res, 'Your account is inactive. Contact admin.', 403);
    }
    const isMatch = await bcrypt.compare(password, associate.password_hash);
    if (!isMatch) {
      return sendError(res, 'Invalid mobile number or password', 401);
    }
    const payload = {
      id: associate.id,
      associate_code: associate.associate_code,
      role: associate.role,
    };
    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);
    const tokenHash = hashToken(refreshToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await pool.query(
      `INSERT INTO refresh_tokens (associate_id, token_hash, expires_at, ip_address, user_agent)
       VALUES (?, ?, ?, ?, ?)`,
      [associate.id, tokenHash, expiresAt, req.ip, req.headers['user-agent']]
    );
    await auditLog(associate.id, 'LOGIN', 'associate', associate.id, null, { mobile: associate.mobile }, req);
    const { password_hash, ...safeAssociate } = associate;
    return sendSuccess(res, {
      associate: safeAssociate,
      accessToken,
      refreshToken,
    }, 'Login successful');
  } catch (err) {
    console.error('Login error:', err);
    return sendError(res, 'Login failed. Please try again.', 500);
  }
};

// ─── REFRESH TOKEN ────────────────────────────────────────────
const refreshToken = async (req, res) => {
  try {
    const { refreshToken: token } = req.body;
    if (!token) return sendError(res, 'Refresh token required', 400);
    const decoded = verifyRefreshToken(token);
    const tokenHash = hashToken(token);
    const [rows] = await pool.query(
      `SELECT rt.id, a.id as associate_id, a.role, a.status, a.associate_code
       FROM refresh_tokens rt
       JOIN associates a ON a.id = rt.associate_id
       WHERE rt.token_hash = ? AND rt.is_revoked = 0 AND rt.expires_at > NOW()`,
      [tokenHash]
    );
    if (rows.length === 0) {
      return sendError(res, 'Invalid or expired refresh token', 401);
    }
    const { associate_id, role, status, associate_code } = rows[0];
    if (status !== 'active') return sendError(res, 'Account is not active', 403);
    const newAccessToken = generateAccessToken({ id: associate_id, associate_code, role });
    return sendSuccess(res, { accessToken: newAccessToken }, 'Token refreshed');
  } catch (err) {
    return sendError(res, 'Invalid refresh token', 401);
  }
};

// ─── LOGOUT ───────────────────────────────────────────────────
const logout = async (req, res) => {
  try {
    const { refreshToken: token } = req.body;
    if (token) {
      const tokenHash = hashToken(token);
      await pool.query('UPDATE refresh_tokens SET is_revoked = 1 WHERE token_hash = ?', [tokenHash]);
    }
    await auditLog(req.user.id, 'LOGOUT', 'associate', req.user.id, null, null, req);
    return sendSuccess(res, {}, 'Logged out successfully');
  } catch (err) {
    return sendError(res, 'Logout failed', 500);
  }
};

// ─── FORGOT PASSWORD — SEND OTP ───────────────────────────────
const forgotPassword = async (req, res) => {
  try {
    const { mobile } = req.body;
    const [rows] = await pool.query(
      'SELECT id, name, email FROM associates WHERE mobile = ? AND status = "active" LIMIT 1',
      [mobile.trim()]
    );
    if (rows.length === 0) {
      return sendSuccess(res, {}, 'If this mobile is registered, an OTP has been sent');
    }
    const associate = rows[0];
    await pool.query(
      'UPDATE otps SET is_used = 1 WHERE mobile = ? AND purpose = "forgot_password" AND is_used = 0',
      [mobile]
    );
    const otp = generateOTP();
    const expiresAt = new Date(Date.now() + (parseInt(process.env.OTP_EXPIRES_MINUTES) || 10) * 60 * 1000);
    await pool.query(
      'INSERT INTO otps (mobile, email, otp_code, purpose, expires_at) VALUES (?, ?, ?, "forgot_password", ?)',
      [mobile, associate.email, otp, expiresAt]
    );
    if (associate.email) {
      await sendOTPEmail(associate.email, otp, associate.name).catch(console.error);
    }
    console.log(`[OTP] Mobile: ${mobile} | OTP: ${otp}`);
    return sendSuccess(res, {
      message: 'OTP sent successfully',
      expiresIn: `${process.env.OTP_EXPIRES_MINUTES || 10} minutes`,
      ...(process.env.NODE_ENV === 'development' && { otp }),
    }, 'OTP sent successfully');
  } catch (err) {
    console.error('Forgot password error:', err);
    return sendError(res, 'Failed to send OTP', 500);
  }
};

// ─── RESET PASSWORD ───────────────────────────────────────────
const resetPassword = async (req, res) => {
  try {
    const { mobile, otp, newPassword } = req.body;
    const [otpRows] = await pool.query(
      `SELECT id, attempts FROM otps
       WHERE mobile = ? AND otp_code = ? AND purpose = "forgot_password"
         AND is_used = 0 AND expires_at > NOW()
       ORDER BY id DESC LIMIT 1`,
      [mobile.trim(), otp]
    );
    if (otpRows.length === 0) {
      return sendError(res, 'Invalid or expired OTP', 400);
    }
    if (otpRows[0].attempts >= 3) {
      return sendError(res, 'Too many wrong attempts. Request a new OTP.', 400);
    }
    const [assocRows] = await pool.query(
      'SELECT id FROM associates WHERE mobile = ? AND status = "active" LIMIT 1',
      [mobile.trim()]
    );
    if (assocRows.length === 0) return sendError(res, 'Account not found', 404);
    const passwordHash = await bcrypt.hash(newPassword, 12);
    await pool.query('UPDATE associates SET password_hash = ? WHERE id = ?', [passwordHash, assocRows[0].id]);
    await pool.query('UPDATE otps SET is_used = 1 WHERE id = ?', [otpRows[0].id]);
    await pool.query('UPDATE refresh_tokens SET is_revoked = 1 WHERE associate_id = ?', [assocRows[0].id]);
    await auditLog(assocRows[0].id, 'PASSWORD_RESET', 'associate', assocRows[0].id, null, null, req);
    return sendSuccess(res, {}, 'Password reset successfully. Please login with your new password.');
  } catch (err) {
    console.error('Reset password error:', err);
    return sendError(res, 'Password reset failed', 500);
  }
};

// ─── CHANGE PASSWORD (logged in) ─────────────────────────────
const changePassword = async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;
    const [rows] = await pool.query('SELECT password_hash FROM associates WHERE id = ?', [req.user.id]);
    const isMatch = await bcrypt.compare(oldPassword, rows[0].password_hash);
    if (!isMatch) return sendError(res, 'Old password is incorrect', 400);
    const passwordHash = await bcrypt.hash(newPassword, 12);
    await pool.query('UPDATE associates SET password_hash = ? WHERE id = ?', [passwordHash, req.user.id]);
    await auditLog(req.user.id, 'PASSWORD_CHANGED', 'associate', req.user.id, null, null, req);
    return sendSuccess(res, {}, 'Password changed successfully');
  } catch (err) {
    return sendError(res, 'Failed to change password', 500);
  }
};

// ─── GET MY PROFILE ───────────────────────────────────────────
const getMyProfile = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, associate_code, name, mobile, email, role, commission_pct,
              father_name, date_of_birth, anniversary_date, gender, marital_status,
              current_occupation, work_company, pan_number, aadhar_number, address,
              nominee_name, nominee_relation, nominee_age, nominee_mobile, nominee_gender,
              bank_account_no, bank_ifsc, bank_name, bank_branch,
              status, joining_date, created_at
       FROM associates WHERE id = ? LIMIT 1`,
      [req.user.id]
    );
    if (rows.length === 0) return sendError(res, 'Profile not found', 404);
    const [sponsorRows] = await pool.query(
      'SELECT id, associate_code, name, mobile FROM associates WHERE id = (SELECT sponsor_id FROM associates WHERE id = ?)',
      [req.user.id]
    );
    return sendSuccess(res, {
      profile: rows[0],
      sponsor: sponsorRows[0] || null,
    }, 'Profile fetched');
  } catch (err) {
    return sendError(res, 'Failed to get profile', 500);
  }
};

// ─── UPDATE MY PROFILE ────────────────────────────────────────
const updateMyProfile = async (req, res) => {
  try {
    const allowed = [
      'father_name','date_of_birth','anniversary_date','gender','marital_status',
      'current_occupation','work_company','pan_number','aadhar_number','address','email',
      'nominee_name','nominee_relation','nominee_age','nominee_mobile','nominee_gender',
      'bank_account_no','bank_ifsc','bank_name','bank_branch',
    ];
    const updates = {};
    allowed.forEach(field => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });
    if (Object.keys(updates).length === 0) {
      return sendError(res, 'No valid fields to update', 400);
    }
    const [oldRows] = await pool.query('SELECT * FROM associates WHERE id = ?', [req.user.id]);
    const setClauses = Object.keys(updates).map(k => `${k} = ?`).join(', ');
    const values = [...Object.values(updates), req.user.id];
    await pool.query(`UPDATE associates SET ${setClauses} WHERE id = ?`, values);
    await auditLog(req.user.id, 'PROFILE_UPDATED', 'associate', req.user.id, oldRows[0], updates, req);
    return sendSuccess(res, {}, 'Profile updated successfully');
  } catch (err) {
    console.error('Update profile error:', err);
    return sendError(res, 'Failed to update profile', 500);
  }
};

module.exports = {
  login, refreshToken, logout,
  forgotPassword, resetPassword, changePassword,
  getMyProfile, updateMyProfile,
};
