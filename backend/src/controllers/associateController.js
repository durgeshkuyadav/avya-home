const bcrypt = require('bcryptjs');
const { pool } = require('../config/database');
const { sendSuccess, sendError, sendPaginated } = require('../utils/response');
const { generateAssociateCode } = require('../utils/helpers');
const { sendWelcomeEmail } = require('../utils/email');
const { auditLog } = require('../middleware/audit');
const { getPaginationParams, buildPaginationMeta } = require('../utils/helpers');

// ─── CREATE ASSOCIATE (Admin only) ───────────────────────────
const createAssociate = async (req, res) => {
  try {
    const { name, mobile, email, password, commission_pct, role, sponsor_id } = req.body;
    const [existing] = await pool.query('SELECT id FROM associates WHERE mobile = ?', [mobile]);
    if (existing.length > 0) {
      return sendError(res, 'Mobile number already registered', 409);
    }
    if (sponsor_id) {
      const [sponsor] = await pool.query('SELECT id FROM associates WHERE id = ?', [sponsor_id]);
      if (sponsor.length === 0) return sendError(res, 'Sponsor associate not found', 404);
    }
    const associate_code = await generateAssociateCode();
    const password_hash = await bcrypt.hash(password, 12);
    const [result] = await pool.query(
      `INSERT INTO associates (associate_code, name, mobile, email, password_hash, commission_pct, role, sponsor_id, joining_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURDATE())`,
      [associate_code, name.trim(), mobile.trim(), email || null, password_hash, commission_pct || 5.00, role || 'associate', sponsor_id || null]
    );
    const newId = result.insertId;
    if (email) {
      const joiningDate = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
      await sendWelcomeEmail(email, name, associate_code, joiningDate).catch(console.error);
    }
    await auditLog(req.user.id, 'CREATE_ASSOCIATE', 'associate', newId, null, { name, mobile, role, associate_code }, req);
    return sendSuccess(res, { id: newId, associate_code }, 'Associate created successfully', 201);
  } catch (err) {
    console.error('Create associate error:', err);
    return sendError(res, 'Failed to create associate', 500);
  }
};

// ─── GET ALL ASSOCIATES ───────────────────────────────────────
const getAllAssociates = async (req, res) => {
  try {
    const { page, limit, offset } = getPaginationParams(req.query);
    const { search, status, role } = req.query;
    let where = 'WHERE 1=1';
    const params = [];
    if (search) {
      where += ' AND (a.name LIKE ? OR a.mobile LIKE ? OR a.associate_code LIKE ?)';
      const s = `%${search}%`;
      params.push(s, s, s);
    }
    if (status) { where += ' AND a.status = ?'; params.push(status); }
    if (role) { where += ' AND a.role = ?'; params.push(role); }
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) as total FROM associates a ${where}`, params
    );
    const [rows] = await pool.query(
      `SELECT a.id, a.associate_code, a.name, a.mobile, a.email, a.role,
              a.commission_pct, a.status, a.joining_date, a.created_at,
              s.name as sponsor_name, s.associate_code as sponsor_code
       FROM associates a
       LEFT JOIN associates s ON s.id = a.sponsor_id
       ${where}
       ORDER BY a.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    return sendPaginated(res, rows, buildPaginationMeta(total, page, limit));
  } catch (err) {
    return sendError(res, 'Failed to get associates', 500);
  }
};

// ─── GET ONE ASSOCIATE ────────────────────────────────────────
const getAssociate = async (req, res) => {
  try {
    const { id } = req.params;
    const isSelf = req.user.id === parseInt(id);
    const isAdminRole = ['super_admin', 'manager'].includes(req.user.role);
    if (!isSelf && !isAdminRole) return sendError(res, 'Forbidden', 403);
    const [rows] = await pool.query(
      `SELECT a.*, s.name as sponsor_name, s.associate_code as sponsor_code
       FROM associates a
       LEFT JOIN associates s ON s.id = a.sponsor_id
       WHERE a.id = ? LIMIT 1`,
      [id]
    );
    if (rows.length === 0) return sendError(res, 'Associate not found', 404);
    const { password_hash, ...safe } = rows[0];
    const [directCount] = await pool.query(
      'SELECT COUNT(*) as count FROM associates WHERE sponsor_id = ?', [id]
    );
    const [businessTotal] = await pool.query(
      `SELECT COALESCE(SUM(cp.amount), 0) as total
       FROM customer_payments cp
       JOIN customers c ON c.id = cp.customer_id
       WHERE c.promoter_id = ? AND cp.status = 'received'`,
      [id]
    );
    return sendSuccess(res, {
      associate: safe,
      stats: {
        directMembers: directCount[0].count,
        totalBusiness: businessTotal[0].total,
      }
    });
  } catch (err) {
    return sendError(res, 'Failed to get associate', 500);
  }
};

// ─── UPDATE ASSOCIATE (Admin only) ───────────────────────────
const updateAssociate = async (req, res) => {
  try {
    const { id } = req.params;
    const [existing] = await pool.query('SELECT * FROM associates WHERE id = ?', [id]);
    if (existing.length === 0) return sendError(res, 'Associate not found', 404);
    const allowed = ['name','email','commission_pct','role','status','sponsor_id'];
    const updates = {};
    allowed.forEach(f => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });
    if (Object.keys(updates).length === 0) return sendError(res, 'Nothing to update', 400);
    const setClauses = Object.keys(updates).map(k => `${k} = ?`).join(', ');
    await pool.query(`UPDATE associates SET ${setClauses} WHERE id = ?`, [...Object.values(updates), id]);
    await auditLog(req.user.id, 'UPDATE_ASSOCIATE', 'associate', id, existing[0], updates, req);
    return sendSuccess(res, {}, 'Associate updated successfully');
  } catch (err) {
    return sendError(res, 'Failed to update associate', 500);
  }
};

// ─── RESET ASSOCIATE PASSWORD (Admin only) ───────────────────
const resetAssociatePassword = async (req, res) => {
  try {
    const { id } = req.params;
    const { newPassword } = req.body;
    if (!newPassword || newPassword.length < 8) return sendError(res, 'Password must be at least 8 characters', 400);
    const [rows] = await pool.query('SELECT id, name FROM associates WHERE id = ?', [id]);
    if (rows.length === 0) return sendError(res, 'Associate not found', 404);
    const hash = await bcrypt.hash(newPassword, 12);
    await pool.query('UPDATE associates SET password_hash = ? WHERE id = ?', [hash, id]);
    await pool.query('UPDATE refresh_tokens SET is_revoked = 1 WHERE associate_id = ?', [id]);
    await auditLog(req.user.id, 'ADMIN_RESET_PASSWORD', 'associate', id, null, { reset_for: rows[0].name }, req);
    return sendSuccess(res, {}, 'Password reset successfully');
  } catch (err) {
    return sendError(res, 'Failed to reset password', 500);
  }
};

// ─── GET DOWNLINE TREE ────────────────────────────────────────
const getDownlineTree = async (req, res) => {
  try {
    const rootId = req.params.id || req.user.id;
    const getChildren = async (parentId, depth = 0) => {
      if (depth > 5) return [];
      const [children] = await pool.query(
        `SELECT a.id, a.associate_code, a.name, a.mobile, a.role, a.commission_pct,
                a.status, a.joining_date,
                (SELECT COUNT(*) FROM associates WHERE sponsor_id = a.id) as direct_count
         FROM associates a WHERE a.sponsor_id = ? ORDER BY a.joining_date ASC`,
        [parentId]
      );
      for (const child of children) {
        child.children = await getChildren(child.id, depth + 1);
      }
      return children;
    };
    const [root] = await pool.query(
      'SELECT id, associate_code, name, mobile, role, commission_pct, status, joining_date FROM associates WHERE id = ?',
      [rootId]
    );
    if (root.length === 0) return sendError(res, 'Associate not found', 404);
    const tree = root[0];
    tree.children = await getChildren(rootId);
    return sendSuccess(res, { tree });
  } catch (err) {
    return sendError(res, 'Failed to get downline tree', 500);
  }
};

// ─── GET FLAT DOWNLINE LIST ───────────────────────────────────
const getDownlineFlat = async (req, res) => {
  try {
    const rootId = req.params.id || req.user.id;
    const { page, limit, offset } = getPaginationParams(req.query);
    const getAllDescendants = async (parentId) => {
      const ids = [];
      const queue = [parentId];
      while (queue.length) {
        const current = queue.shift();
        const [children] = await pool.query('SELECT id FROM associates WHERE sponsor_id = ?', [current]);
        children.forEach(c => { ids.push(c.id); queue.push(c.id); });
      }
      return ids;
    };
    const allIds = await getAllDescendants(rootId);
    if (allIds.length === 0) return sendPaginated(res, [], buildPaginationMeta(0, page, limit));
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) as total FROM associates WHERE id IN (${allIds.join(',')})`
    );
    const [rows] = await pool.query(
      `SELECT a.id, a.associate_code, a.name, a.mobile, a.commission_pct,
              a.status, a.joining_date, a.role,
              s.associate_code as sponsor_code, s.name as sponsor_name, a.address
       FROM associates a
       LEFT JOIN associates s ON s.id = a.sponsor_id
       WHERE a.id IN (${allIds.join(',')})
       ORDER BY a.joining_date DESC
       LIMIT ? OFFSET ?`,
      [limit, offset]
    );
    return sendPaginated(res, rows, buildPaginationMeta(total, page, limit));
  } catch (err) {
    return sendError(res, 'Failed to get downline', 500);
  }
};

module.exports = {
  createAssociate, getAllAssociates, getAssociate,
  updateAssociate, resetAssociatePassword,
  getDownlineTree, getDownlineFlat,
};
