const router = require('express').Router();
const { createProject, getAllProjects, getProject, updateProject, deleteProject } = require('../controllers/projectController');
const { authenticate, isAdmin, isSuperAdmin } = require('../middleware/auth');
const { body } = require('express-validator');
const { sendError } = require('../utils/response');
const { validationResult } = require('express-validator');

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return sendError(res, 'Validation failed', 422, errors.array().map(e => ({ field: e.path, message: e.msg })));
  next();
};

const projectValidation = [
  body('project_name').trim().isLength({ min: 2, max: 150 }).withMessage('Project name must be 2–150 characters'),
  body('base_price_sqft').optional().isFloat({ min: 1 }).withMessage('Base price must be a positive number'),
  body('total_plots').optional().isInt({ min: 0 }).withMessage('Total plots must be a non-negative integer'),
  validate,
];

router.use(authenticate);

router.get('/',      getAllProjects);
router.get('/:id',   getProject);
router.post('/',     isAdmin, projectValidation, createProject);
router.put('/:id',   isAdmin, updateProject);
router.delete('/:id',isSuperAdmin, deleteProject);

module.exports = router;
