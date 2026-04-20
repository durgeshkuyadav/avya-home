const router = require('express').Router();
const {
  login, refreshToken, logout,
  forgotPassword, resetPassword, changePassword,
  getMyProfile, updateMyProfile,
} = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const {
  loginValidation, changePasswordValidation,
  forgotPasswordValidation, resetPasswordValidation,
  updateProfileValidation,
} = require('../middleware/validators');
const rateLimit = require('express-rate-limit');

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { success: false, message: 'Too many login attempts. Try again after 15 minutes.' },
});

const otpLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: { success: false, message: 'Too many OTP requests. Try again after 1 hour.' },
});

router.post('/login',          loginLimiter, loginValidation, login);
router.post('/refresh-token',  refreshToken);
router.post('/logout',         authenticate, logout);
router.post('/forgot-password',otpLimiter, forgotPasswordValidation, forgotPassword);
router.post('/reset-password', resetPasswordValidation, resetPassword);
router.put('/change-password', authenticate, changePasswordValidation, changePassword);
router.get('/me',              authenticate, getMyProfile);
router.put('/me',              authenticate, updateProfileValidation, updateMyProfile);

module.exports = router;
