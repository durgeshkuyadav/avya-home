const { pool } = require('../config/database');
const { sendSuccess, sendError, sendPaginated } = require('../utils/response');
const { getPaginationParams, buildPaginationMeta } = require('../utils/helpers');
const { auditLog } = require('../middleware/audit');

// ─── CREATE PROJECT ───────────────────────────────────────────
const createProject = async (req, res) => {
  try {
    const { project_name, location, total_area, total_plots, base_price_sqft, launch_date, description } = req.body;
    if (!project_name || !project_name.trim()) return sendError(res, 'Project name is required', 400);
    const [exists] = await pool.query('SELECT id FROM projects WHERE project_name = ?', [project_name.trim()]);
    if (exists.length > 0) return sendError(res, 'Project with this name already exists', 409);
    const [result] = await pool.query(
      `INSERT INTO projects (project_name, location, total_area, total_plots, base_price_sqft, launch_date, description, status, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?)`,
      [project_name.trim(), location || null, total_area || null, total_plots || 0, base_price_sqft || null, launch_date || null, description || null, req.user.id]
    );
    await auditLog(req.user.id, 'CREATE_PROJECT', 'project', result.insertId, null, { project_name }, req);
    return sendSuccess(res, { id: result.insertId, project_name: project_name.trim() }, 'Project created successfully', 201);
  } catch (err) {
    console.error('Create project error:', err);
    return sendError(res, 'Failed to create project', 500);
  }
};

// ─── GET ALL PROJECTS ────────────────────────────────────────
const getAllProjects = async (req, res) => {
  try {
    const { status } = req.query;
    let where = 'WHERE 1=1';
    const params = [];
    if (status) { where += ' AND p.status = ?'; params.push(status); }
    const [rows] = await pool.query(
      `SELECT p.*,
        (SELECT COUNT(*) FROM plots WHERE project_id = p.id) AS actual_plots,
        (SELECT COUNT(*) FROM plots WHERE project_id = p.id AND status = 'available') AS available_count,
        (SELECT COUNT(*) FROM plots WHERE project_id = p.id AND status = 'hold') AS hold_count,
        (SELECT COUNT(*) FROM plots WHERE project_id = p.id AND status = 'booked') AS booked_count,
        (SELECT COUNT(*) FROM plots WHERE project_id = p.id AND status = 'sold_out') AS sold_count
       FROM projects p ${where} ORDER BY p.id DESC`,
      params
    );
    return sendSuccess(res, rows, 'Projects fetched');
  } catch (err) {
    console.error('Get projects error:', err);
    return sendError(res, 'Failed to get projects', 500);
  }
};

// ─── GET ONE PROJECT ─────────────────────────────────────────
const getProject = async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await pool.query(
      `SELECT p.*,
        (SELECT COUNT(*) FROM plots WHERE project_id = p.id) AS actual_plots,
        (SELECT COUNT(*) FROM plots WHERE project_id = p.id AND status = 'available') AS available_count,
        (SELECT COUNT(*) FROM plots WHERE project_id = p.id AND status = 'hold') AS hold_count,
        (SELECT COUNT(*) FROM plots WHERE project_id = p.id AND status = 'booked') AS booked_count,
        (SELECT COUNT(*) FROM plots WHERE project_id = p.id AND status = 'sold_out') AS sold_count,
        (SELECT COALESCE(SUM(dimension_sqft),0) FROM plots WHERE project_id = p.id) AS total_sqft
       FROM projects p WHERE p.id = ? LIMIT 1`,
      [id]
    );
    if (rows.length === 0) return sendError(res, 'Project not found', 404);
    return sendSuccess(res, rows[0], 'Project fetched');
  } catch (err) {
    return sendError(res, 'Failed to get project', 500);
  }
};

// ─── UPDATE PROJECT ───────────────────────────────────────────
const updateProject = async (req, res) => {
  try {
    const { id } = req.params;
    const [existing] = await pool.query('SELECT * FROM projects WHERE id = ?', [id]);
    if (existing.length === 0) return sendError(res, 'Project not found', 404);
    const allowed = ['project_name','location','total_area','total_plots','base_price_sqft','launch_date','description','status'];
    const updates = {};
    allowed.forEach(f => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });
    if (Object.keys(updates).length === 0) return sendError(res, 'Nothing to update', 400);
    const setClauses = Object.keys(updates).map(k => `${k} = ?`).join(', ');
    await pool.query(`UPDATE projects SET ${setClauses} WHERE id = ?`, [...Object.values(updates), id]);
    await auditLog(req.user.id, 'UPDATE_PROJECT', 'project', id, existing[0], updates, req);
    return sendSuccess(res, {}, 'Project updated successfully');
  } catch (err) {
    return sendError(res, 'Failed to update project', 500);
  }
};

// ─── DELETE PROJECT ───────────────────────────────────────────
const deleteProject = async (req, res) => {
  try {
    const { id } = req.params;
    const [plotCount] = await pool.query('SELECT COUNT(*) as count FROM plots WHERE project_id = ?', [id]);
    if (plotCount[0].count > 0) return sendError(res, `Cannot delete — project has ${plotCount[0].count} plots. Archive it instead.`, 400);
    await pool.query('DELETE FROM projects WHERE id = ?', [id]);
    await auditLog(req.user.id, 'DELETE_PROJECT', 'project', id, null, null, req);
    return sendSuccess(res, {}, 'Project deleted successfully');
  } catch (err) {
    return sendError(res, 'Failed to delete project', 500);
  }
};

module.exports = { createProject, getAllProjects, getProject, updateProject, deleteProject };
