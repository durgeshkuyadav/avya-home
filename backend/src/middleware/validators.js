const { body, validationResult } = require('express-validator');
const { sendError } = require('../utils/response');

const handleValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return sendError(res, 'Validation failed', 422, errors.array().map(e => ({ field: e.path, message: e.msg })));
  }
  next();
};

const loginValidation = [
  body('mobile').trim().matches(/^[6-9]\d{9}$/).withMessage('Enter valid 10-digit mobile number'),
  body('password').notEmpty().withMessage('Password is required'),
  handleValidation,
];

const changePasswordValidation = [
  body('oldPassword').notEmpty().withMessage('Old password is required'),
  body('newPassword')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/).withMessage('Password must contain uppercase, lowercase and number'),
  body('confirmPassword').custom((val, { req }) => {
    if (val !== req.body.newPassword) throw new Error('Passwords do not match');
    return true;
  }),
  handleValidation,
];

const forgotPasswordValidation = [
  body('mobile').trim().matches(/^[6-9]\d{9}$/).withMessage('Enter valid 10-digit mobile number'),
  handleValidation,
];

const resetPasswordValidation = [
  body('mobile').trim().matches(/^[6-9]\d{9}$/).withMessage('Enter valid mobile number'),
  body('otp').isLength({ min: 6, max: 6 }).isNumeric().withMessage('Enter valid 6-digit OTP'),
  body('newPassword')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/).withMessage('Must contain uppercase, lowercase and number'),
  handleValidation,
];

const createAssociateValidation = [
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2–100 characters'),
  body('mobile').trim().matches(/^[6-9]\d{9}$/).withMessage('Enter valid 10-digit mobile number'),
  body('password')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/).withMessage('Must contain uppercase, lowercase and number'),
  body('commission_pct').isFloat({ min: 0, max: 100 }).withMessage('Commission must be 0–100'),
  body('role').isIn(['manager','associate','sub_associate']).withMessage('Invalid role'),
  handleValidation,
];

const updateProfileValidation = [
  body('name').optional().trim().isLength({ min: 2 }).withMessage('Name too short'),
  body('email').optional().isEmail().withMessage('Invalid email'),
  body('pan_number').optional().matches(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/).withMessage('Invalid PAN format'),
  body('bank_account_no').optional().isLength({ min: 9, max: 18 }).withMessage('Invalid account number'),
  body('bank_ifsc').optional().matches(/^[A-Z]{4}0[A-Z0-9]{6}$/).withMessage('Invalid IFSC code'),
  handleValidation,
];

module.exports = {
  loginValidation,
  changePasswordValidation,
  forgotPasswordValidation,
  resetPasswordValidation,
  createAssociateValidation,
  updateProfileValidation,
};
