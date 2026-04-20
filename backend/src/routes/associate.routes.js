const router = require('express').Router();
const {
  createAssociate, getAllAssociates, getAssociate,
  updateAssociate, resetAssociatePassword,
  getDownlineTree, getDownlineFlat,
} = require('../controllers/associateController');
const { authenticate, isAdmin, isSuperAdmin } = require('../middleware/auth');
const { createAssociateValidation } = require('../middleware/validators');

router.use(authenticate);

router.post('/',                    isAdmin, createAssociateValidation, createAssociate);
router.get('/',                     isAdmin, getAllAssociates);
router.get('/downline',             getDownlineFlat);
router.get('/downline/tree',        getDownlineTree);
router.get('/:id',                  getAssociate);
router.put('/:id',                  isAdmin, updateAssociate);
router.put('/:id/reset-password',   isSuperAdmin, resetAssociatePassword);
router.get('/:id/downline',         getDownlineFlat);
router.get('/:id/downline/tree',    getDownlineTree);

module.exports = router;
