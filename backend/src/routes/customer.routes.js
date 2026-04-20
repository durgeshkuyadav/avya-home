const router = require('express').Router();
const {
  createCustomer, getCustomers, getCustomer, updateCustomer,
  addPayment, getPayments, updatePayment,
  getMonthlyBusiness, cancelBooking,
} = require('../controllers/customerController');
const { authenticate, isAdmin } = require('../middleware/auth');
const { body, validationResult } = require('express-validator');
const { sendError } = require('../utils/response');

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return sendError(res, 'Validation failed', 422,
    errors.array().map(e => ({ field: e.path, message: e.msg })));
  next();
};

const customerValidation = [
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2–100 characters'),
  body('mobile').trim().matches(/^[6-9]\d{9}$/).withMessage('Enter valid 10-digit mobile number'),
  body('plot_id').isInt({ min: 1 }).withMessage('Valid plot_id required'),
  body('booking_date').isDate().withMessage('Valid booking_date required (YYYY-MM-DD)'),
  validate,
];

const paymentValidation = [
  body('amount').isFloat({ min: 1 }).withMessage('Amount must be greater than 0'),
  body('payment_mode').isIn(['rtgs_neft','cheque','cash','online']).withMessage('Invalid payment mode'),
  validate,
];

router.use(authenticate);

router.get('/monthly-business',             getMonthlyBusiness);
router.get('/',                             getCustomers);
router.get('/:id',                          getCustomer);
router.post('/',          isAdmin,          customerValidation, createCustomer);
router.put('/:id',        isAdmin,          updateCustomer);
router.post('/:id/cancel',isAdmin,          cancelBooking);
router.get('/:customer_id/payments',        getPayments);
router.post('/:customer_id/payments',       isAdmin, paymentValidation, addPayment);
router.patch('/:customer_id/payments/:payment_id', isAdmin, updatePayment);

module.exports = router;
