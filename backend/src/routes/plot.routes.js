const router = require('express').Router();
const {
  createPlot, bulkCreatePlots, getPlots, getPlot,
  getPlotStatusSummary, getPlotFilterOptions,
  updatePlot, changePlotStatus, deletePlot,
} = require('../controllers/plotController');
const { authenticate, isAdmin, isSuperAdmin } = require('../middleware/auth');

router.use(authenticate);

router.get('/summary',        getPlotStatusSummary);
router.get('/filter-options', getPlotFilterOptions);
router.get('/',               getPlots);
router.get('/:id',            getPlot);
router.post('/',              isAdmin, createPlot);
router.post('/bulk',          isAdmin, bulkCreatePlots);
router.put('/:id',            isAdmin, updatePlot);
router.patch('/:id/status',   isAdmin, changePlotStatus);
router.delete('/:id',         isSuperAdmin, deletePlot);

module.exports = router;
