const { pool } = require('../config/database');
const { sendSuccess, sendError, sendPaginated } = require('../utils/response');
const { getPaginationParams, buildPaginationMeta } = require('../utils/helpers');
const { auditLog } = require('../middleware/audit');

// ─── CREATE SINGLE PLOT ───────────────────────────────────────
const createPlot = async (req, res) => {
  try {
    const { project_id, plot_number, block_code, dimension_sqft, plot_category, plot_facing, bsp_per_sqft, plc_charges } = req.body;
    if (!project_id || !plot_number || !dimension_sqft || !bsp_per_sqft) {
      return sendError(res, 'project_id, plot_number, dimension_sqft and bsp_per_sqft are required', 400);
    }
    const [proj] = await pool.query('SELECT id FROM projects WHERE id = ?', [project_id]);
    if (proj.length === 0) return sendError(res, 'Project not found', 404);
    const [exists] = await pool.query('SELECT id FROM plots WHERE project_id = ? AND plot_number = ?', [project_id, plot_number.trim()]);
    if (exists.length > 0) return sendError(res, `Plot ${plot_number} already exists in this project`, 409);
    const [result] = await pool.query(
      `INSERT INTO plots (project_id, plot_number, block_code, dimension_sqft, plot_category, plot_facing, bsp_per_sqft, plc_charges, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'available')`,
      [project_id, plot_number.trim(), block_code || null, parseFloat(dimension_sqft), plot_category || null, plot_facing || null, parseFloat(bsp_per_sqft), parseFloat(plc_charges) || 0]
    );
    await pool.query('UPDATE projects SET total_plots = (SELECT COUNT(*) FROM plots WHERE project_id = ?) WHERE id = ?', [project_id, project_id]);
    await auditLog(req.user.id, 'CREATE_PLOT', 'plot', result.insertId, null, { project_id, plot_number }, req);
    return sendSuccess(res, { id: result.insertId, plot_number: plot_number.trim() }, 'Plot created successfully', 201);
  } catch (err) {
    console.error('Create plot error:', err);
    return sendError(res, 'Failed to create plot', 500);
  }
};

// ─── BULK CREATE PLOTS ────────────────────────────────────────
const bulkCreatePlots = async (req, res) => {
  try {
    const { project_id, plots } = req.body;
    if (!project_id || !Array.isArray(plots) || plots.length === 0) {
      return sendError(res, 'project_id and plots array are required', 400);
    }
    if (plots.length > 500) return sendError(res, 'Maximum 500 plots per bulk import', 400);
    const [proj] = await pool.query('SELECT id FROM projects WHERE id = ?', [project_id]);
    if (proj.length === 0) return sendError(res, 'Project not found', 404);
    let created = 0, skipped = 0, errors = [];
    for (const plot of plots) {
      try {
        if (!plot.plot_number || !plot.dimension_sqft || !plot.bsp_per_sqft) {
          errors.push(`Row skipped: missing required fields for plot ${plot.plot_number || 'unknown'}`);
          skipped++;
          continue;
        }
        const [exists] = await pool.query('SELECT id FROM plots WHERE project_id = ? AND plot_number = ?', [project_id, plot.plot_number.toString().trim()]);
        if (exists.length > 0) { skipped++; continue; }
        await pool.query(
          `INSERT INTO plots (project_id, plot_number, block_code, dimension_sqft, plot_category, plot_facing, bsp_per_sqft, plc_charges, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'available')`,
          [project_id, plot.plot_number.toString().trim(), plot.block_code || null, parseFloat(plot.dimension_sqft), plot.plot_category || null, plot.plot_facing || null, parseFloat(plot.bsp_per_sqft), parseFloat(plot.plc_charges) || 0]
        );
        created++;
      } catch (e) {
        errors.push(`Plot ${plot.plot_number}: ${e.message}`);
        skipped++;
      }
    }
    await pool.query('UPDATE projects SET total_plots = (SELECT COUNT(*) FROM plots WHERE project_id = ?) WHERE id = ?', [project_id, project_id]);
    await auditLog(req.user.id, 'BULK_CREATE_PLOTS', 'plot', null, null, { project_id, created, skipped }, req);
    return sendSuccess(res, { created, skipped, errors }, `Bulk import done: ${created} created, ${skipped} skipped`);
  } catch (err) {
    console.error('Bulk create error:', err);
    return sendError(res, 'Bulk import failed', 500);
  }
};

// ─── GET PLOTS (with all filters) ────────────────────────────
const getPlots = async (req, res) => {
  try {
    const { page, limit, offset } = getPaginationParams(req.query);
    const { project_id, status, plot_category, dimension_sqft, block_code, search, plot_facing } = req.query;
    let where = 'WHERE 1=1';
    const params = [];
    if (project_id) { where += ' AND p.project_id = ?'; params.push(project_id); }
    if (status) { where += ' AND p.status = ?'; params.push(status); }
    if (plot_category) { where += ' AND p.plot_category = ?'; params.push(plot_category); }
    if (dimension_sqft) { where += ' AND p.dimension_sqft = ?'; params.push(parseFloat(dimension_sqft)); }
    if (block_code) { where += ' AND p.block_code = ?'; params.push(block_code); }
    if (plot_facing) { where += ' AND p.plot_facing = ?'; params.push(plot_facing); }
    if (search) {
      where += ' AND (p.plot_number LIKE ? OR p.block_code LIKE ?)';
      const s = `%${search}%`;
      params.push(s, s);
    }
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) as total FROM plots p ${where}`, params);
    const [rows] = await pool.query(
      `SELECT p.*, pr.project_name,
        p.dimension_sqft * p.bsp_per_sqft AS calculated_total
       FROM plots p
       JOIN projects pr ON pr.id = p.project_id
       ${where}
       ORDER BY p.plot_number ASC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    return sendPaginated(res, rows, buildPaginationMeta(total, page, limit));
  } catch (err) {
    console.error('Get plots error:', err);
    return sendError(res, 'Failed to get plots', 500);
  }
};

// ─── GET PLOT STATUS SUMMARY ──────────────────────────────────
const getPlotStatusSummary = async (req, res) => {
  try {
    const { project_id, plot_category, dimension_sqft } = req.query;
    let where = 'WHERE 1=1';
    const params = [];
    if (project_id) { where += ' AND project_id = ?'; params.push(project_id); }
    if (plot_category) { where += ' AND plot_category = ?'; params.push(plot_category); }
    if (dimension_sqft) { where += ' AND dimension_sqft = ?'; params.push(parseFloat(dimension_sqft)); }
    const [summary] = await pool.query(
      `SELECT
        COUNT(*) AS total,
        SUM(status = 'available') AS available,
        SUM(status = 'hold') AS hold,
        SUM(status = 'booked') AS booked,
        SUM(status = 'sold_out') AS sold_out
       FROM plots ${where}`,
      params
    );
    return sendSuccess(res, summary[0], 'Summary fetched');
  } catch (err) {
    return sendError(res, 'Failed to get summary', 500);
  }
};

// ─── GET SINGLE PLOT ──────────────────────────────────────────
const getPlot = async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await pool.query(
      `SELECT p.*, pr.project_name,
        p.dimension_sqft * p.bsp_per_sqft AS calculated_total
       FROM plots p
       JOIN projects pr ON pr.id = p.project_id
       WHERE p.id = ? LIMIT 1`,
      [id]
    );
    if (rows.length === 0) return sendError(res, 'Plot not found', 404);
    return sendSuccess(res, rows[0]);
  } catch (err) {
    return sendError(res, 'Failed to get plot', 500);
  }
};

// ─── UPDATE PLOT ──────────────────────────────────────────────
const updatePlot = async (req, res) => {
  try {
    const { id } = req.params;
    const [existing] = await pool.query('SELECT * FROM plots WHERE id = ?', [id]);
    if (existing.length === 0) return sendError(res, 'Plot not found', 404);
    const allowed = ['block_code','plot_category','plot_facing','bsp_per_sqft','plc_charges','dimension_sqft'];
    const updates = {};
    allowed.forEach(f => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });
    if (Object.keys(updates).length === 0) return sendError(res, 'Nothing to update', 400);
    const setClauses = Object.keys(updates).map(k => `${k} = ?`).join(', ');
    await pool.query(`UPDATE plots SET ${setClauses} WHERE id = ?`, [...Object.values(updates), id]);
    await auditLog(req.user.id, 'UPDATE_PLOT', 'plot', id, existing[0], updates, req);
    return sendSuccess(res, {}, 'Plot updated successfully');
  } catch (err) {
    return sendError(res, 'Failed to update plot', 500);
  }
};

// ─── CHANGE PLOT STATUS (admin only) ─────────────────────────
const changePlotStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, reason } = req.body;
    const validStatuses = ['available', 'hold', 'sold_out'];
    if (!validStatuses.includes(status)) return sendError(res, `Status must be one of: ${validStatuses.join(', ')}`, 400);
    const [existing] = await pool.query('SELECT * FROM plots WHERE id = ?', [id]);
    if (existing.length === 0) return sendError(res, 'Plot not found', 404);
    if (existing[0].status === 'booked' || existing[0].status === 'sold_out') {
      const [custCheck] = await pool.query("SELECT id FROM customers WHERE plot_id = ? AND status != 'cancelled' LIMIT 1", [id]);
      if (custCheck.length > 0) return sendError(res, 'Cannot change status — plot has an active customer booking. Cancel the booking first.', 400);
    }
    await pool.query("UPDATE plots SET status = ?, status_updated_at = NOW() WHERE id = ?", [status, id]);
    await auditLog(req.user.id, 'CHANGE_PLOT_STATUS', 'plot', id, { status: existing[0].status }, { status, reason }, req);
    return sendSuccess(res, {}, `Plot status changed to ${status}`);
  } catch (err) {
    return sendError(res, 'Failed to change plot status', 500);
  }
};

// ─── GET DISTINCT FILTER VALUES ───────────────────────────────
const getPlotFilterOptions = async (req, res) => {
  try {
    const { project_id } = req.query;
    let where = project_id ? 'WHERE project_id = ?' : '';
    const params = project_id ? [project_id] : [];
    const [categories] = await pool.query(`SELECT DISTINCT plot_category FROM plots ${where} AND plot_category IS NOT NULL ORDER BY plot_category`, params);
    const [dimensions] = await pool.query(`SELECT DISTINCT dimension_sqft FROM plots ${where} AND dimension_sqft IS NOT NULL ORDER BY dimension_sqft`.replace('AND', project_id ? 'AND' : 'WHERE'), params);
    const [blocks] = await pool.query(`SELECT DISTINCT block_code FROM plots ${where} AND block_code IS NOT NULL ORDER BY block_code`.replace('AND', project_id ? 'AND' : 'WHERE'), params);
    const [facings] = await pool.query(`SELECT DISTINCT plot_facing FROM plots ${where} AND plot_facing IS NOT NULL ORDER BY plot_facing`.replace('AND', project_id ? 'AND' : 'WHERE'), params);
    return sendSuccess(res, {
      categories: categories.map(r => r.plot_category),
      dimensions: dimensions.map(r => parseFloat(r.dimension_sqft)),
      blocks: blocks.map(r => r.block_code),
      facings: facings.map(r => r.plot_facing),
    });
  } catch (err) {
    return sendError(res, 'Failed to get filter options', 500);
  }
};

// ─── DELETE PLOT ──────────────────────────────────────────────
const deletePlot = async (req, res) => {
  try {
    const { id } = req.params;
    const [existing] = await pool.query('SELECT * FROM plots WHERE id = ?', [id]);
    if (existing.length === 0) return sendError(res, 'Plot not found', 404);
    if (['booked','sold_out'].includes(existing[0].status)) return sendError(res, 'Cannot delete a booked or sold plot', 400);
    await pool.query('DELETE FROM plots WHERE id = ?', [id]);
    await pool.query('UPDATE projects SET total_plots = (SELECT COUNT(*) FROM plots WHERE project_id = ?) WHERE id = ?', [existing[0].project_id, existing[0].project_id]);
    await auditLog(req.user.id, 'DELETE_PLOT', 'plot', id, existing[0], null, req);
    return sendSuccess(res, {}, 'Plot deleted');
  } catch (err) {
    return sendError(res, 'Failed to delete plot', 500);
  }
};

module.exports = {
  createPlot, bulkCreatePlots, getPlots, getPlot,
  getPlotStatusSummary, getPlotFilterOptions,
  updatePlot, changePlotStatus, deletePlot,
};
