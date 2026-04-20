const { pool } = require('../config/database');
const { sendSuccess, sendError, sendPaginated } = require('../utils/response');
const { getPaginationParams, buildPaginationMeta } = require('../utils/helpers');
const { auditLog } = require('../middleware/audit');

// ─── CREATE CUSTOMER BOOKING ─────────────────────────────────
const createCustomer = async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const {
      name, mobile, email, aadhar_number, pan_number, address,
      plot_id, promoter_id, booking_date, plc_discount
    } = req.body;

    if (!name || !mobile || !plot_id || !booking_date) {
      return sendError(res, 'name, mobile, plot_id and booking_date are required', 400);
    }

    // Validate plot
    const [plotRows] = await conn.query(
      'SELECT id, status, dimension_sqft, bsp_per_sqft, plc_charges, project_id FROM plots WHERE id = ? FOR UPDATE',
      [plot_id]
    );
    if (plotRows.length === 0) return sendError(res, 'Plot not found', 404);
    if (plotRows[0].status !== 'available' && plotRows[0].status !== 'hold') {
      return sendError(res, `Plot is currently ${plotRows[0].status} and cannot be booked`, 400);
    }

    // Validate promoter
    if (promoter_id) {
      const [prom] = await conn.query('SELECT id FROM associates WHERE id = ? AND status = "active"', [promoter_id]);
      if (prom.length === 0) return sendError(res, 'Promoter associate not found or inactive', 404);
    }

    const plot = plotRows[0];
    const baseAmount = parseFloat(plot.dimension_sqft) * parseFloat(plot.bsp_per_sqft);
    const plcCharges = parseFloat(plot.plc_charges) || 0;
    const discountAmt = parseFloat(plc_discount) || 0;
    const totalAmount = baseAmount + plcCharges - discountAmt;

    const [result] = await conn.query(
      `INSERT INTO customers
        (name, mobile, email, aadhar_number, pan_number, address,
         plot_id, promoter_id, booking_date, total_amount, amount_paid, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'active')`,
      [
        name.trim(), mobile.trim(), email || null, aadhar_number || null,
        pan_number || null, address || null,
        plot_id, promoter_id || null, booking_date,
        totalAmount
      ]
    );

    // Mark plot as booked
    await conn.query(
      "UPDATE plots SET status = 'booked', status_updated_at = NOW() WHERE id = ?",
      [plot_id]
    );

    await conn.commit();
    await auditLog(req.user.id, 'CREATE_CUSTOMER', 'customer', result.insertId,
      null, { name, mobile, plot_id, total_amount: totalAmount }, req);

    return sendSuccess(res, {
      id: result.insertId,
      total_amount: totalAmount,
      plot_status: 'booked'
    }, 'Customer booked successfully', 201);
  } catch (err) {
    await conn.rollback();
    console.error('Create customer error:', err);
    return sendError(res, 'Failed to create customer booking', 500);
  } finally {
    conn.release();
  }
};

// ─── GET ALL CUSTOMERS ────────────────────────────────────────
const getCustomers = async (req, res) => {
  try {
    const { page, limit, offset } = getPaginationParams(req.query);
    const { search, status, project_id, promoter_id } = req.query;

    const isAdmin = ['super_admin', 'manager'].includes(req.user.role);
    let where = 'WHERE 1=1';
    const params = [];

    // Associates only see their own customers
    if (!isAdmin) {
      where += ' AND c.promoter_id = ?';
      params.push(req.user.id);
    } else if (promoter_id) {
      where += ' AND c.promoter_id = ?';
      params.push(promoter_id);
    }

    if (status)     { where += ' AND c.status = ?';      params.push(status); }
    if (project_id) { where += ' AND pl.project_id = ?'; params.push(project_id); }
    if (search) {
      where += ' AND (c.name LIKE ? OR c.mobile LIKE ?)';
      const s = `%${search}%`;
      params.push(s, s);
    }

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) as total
       FROM customers c
       LEFT JOIN plots pl ON pl.id = c.plot_id
       ${where}`, params
    );

    const [rows] = await pool.query(
      `SELECT c.*,
          pl.plot_number, pl.dimension_sqft, pl.bsp_per_sqft, pl.plot_category, pl.block_code,
          pr.project_name, pr.id AS project_id,
          a.name AS promoter_name, a.associate_code AS promoter_code
       FROM customers c
       LEFT JOIN plots      pl ON pl.id = c.plot_id
       LEFT JOIN projects   pr ON pr.id = pl.project_id
       LEFT JOIN associates a  ON a.id  = c.promoter_id
       ${where}
       ORDER BY c.booking_date DESC, c.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return sendPaginated(res, rows, buildPaginationMeta(total, page, limit));
  } catch (err) {
    console.error('Get customers error:', err);
    return sendError(res, 'Failed to get customers', 500);
  }
};

// ─── GET SINGLE CUSTOMER ──────────────────────────────────────
const getCustomer = async (req, res) => {
  try {
    const { id } = req.params;
    const isAdmin = ['super_admin', 'manager'].includes(req.user.role);

    const [rows] = await pool.query(
      `SELECT c.*,
          pl.plot_number, pl.dimension_sqft, pl.bsp_per_sqft, pl.plc_charges,
          pl.plot_category, pl.plot_facing, pl.block_code, pl.status AS plot_status,
          pr.project_name, pr.id AS project_id,
          a.name AS promoter_name, a.associate_code AS promoter_code, a.commission_pct
       FROM customers c
       LEFT JOIN plots      pl ON pl.id = c.plot_id
       LEFT JOIN projects   pr ON pr.id = pl.project_id
       LEFT JOIN associates a  ON a.id  = c.promoter_id
       WHERE c.id = ? LIMIT 1`,
      [id]
    );

    if (rows.length === 0) return sendError(res, 'Customer not found', 404);
    if (!isAdmin && rows[0].promoter_id !== req.user.id) {
      return sendError(res, 'Access denied', 403);
    }

    // Get payment history
    const [payments] = await pool.query(
      `SELECT cp.*, a.name AS recorded_by_name
       FROM customer_payments cp
       LEFT JOIN associates a ON a.id = cp.created_by
       WHERE cp.customer_id = ?
       ORDER BY cp.deposit_date DESC, cp.id DESC`,
      [id]
    );

    return sendSuccess(res, { customer: rows[0], payments });
  } catch (err) {
    return sendError(res, 'Failed to get customer', 500);
  }
};

// ─── UPDATE CUSTOMER ──────────────────────────────────────────
const updateCustomer = async (req, res) => {
  try {
    const { id } = req.params;
    const [existing] = await pool.query('SELECT * FROM customers WHERE id = ?', [id]);
    if (existing.length === 0) return sendError(res, 'Customer not found', 404);

    const allowed = ['name', 'mobile', 'email', 'aadhar_number', 'pan_number', 'address'];
    const updates = {};
    allowed.forEach(f => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });
    if (Object.keys(updates).length === 0) return sendError(res, 'Nothing to update', 400);

    const setClauses = Object.keys(updates).map(k => `${k} = ?`).join(', ');
    await pool.query(`UPDATE customers SET ${setClauses} WHERE id = ?`, [...Object.values(updates), id]);
    await auditLog(req.user.id, 'UPDATE_CUSTOMER', 'customer', id, existing[0], updates, req);

    return sendSuccess(res, {}, 'Customer updated successfully');
  } catch (err) {
    return sendError(res, 'Failed to update customer', 500);
  }
};

// ─── ADD PAYMENT ──────────────────────────────────────────────
const addPayment = async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const { customer_id } = req.params;
    const {
      amount, payment_type, payment_mode,
      ref_chq_number, ref_chq_date, ref_chq_bank,
      deposit_date, due_date, remarks
    } = req.body;

    if (!amount || isNaN(amount) || parseFloat(amount) <= 0) {
      return sendError(res, 'Valid amount is required', 400);
    }
    if (!payment_mode) return sendError(res, 'Payment mode is required', 400);

    const [custRows] = await conn.query(
      'SELECT * FROM customers WHERE id = ? FOR UPDATE',
      [customer_id]
    );
    if (custRows.length === 0) return sendError(res, 'Customer not found', 404);

    const customer = custRows[0];
    const isAdmin = ['super_admin', 'manager'].includes(req.user.role);
    if (!isAdmin) return sendError(res, 'Only admin can record payments', 403);

    const paymentAmt = parseFloat(amount);
    const newAmountPaid = parseFloat(customer.amount_paid) + paymentAmt;

    // Insert payment record
    const [result] = await conn.query(
      `INSERT INTO customer_payments
        (customer_id, payment_type, payment_mode, ref_chq_number, ref_chq_date,
         ref_chq_bank, amount, deposit_date, due_date, remarks, status, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'received', ?)`,
      [
        customer_id,
        payment_type || 'custom_installment',
        payment_mode,
        ref_chq_number || null,
        ref_chq_date || null,
        ref_chq_bank || null,
        paymentAmt,
        deposit_date || null,
        due_date || null,
        remarks || null,
        req.user.id
      ]
    );

    // Update customer amount_paid
    await conn.query(
      'UPDATE customers SET amount_paid = ? WHERE id = ?',
      [newAmountPaid, customer_id]
    );

    // Auto mark sold_out if fully paid
    const totalAmount = parseFloat(customer.total_amount);
    if (newAmountPaid >= totalAmount) {
      await conn.query("UPDATE customers SET status = 'sold_out' WHERE id = ?", [customer_id]);
      if (customer.plot_id) {
        await conn.query(
          "UPDATE plots SET status = 'sold_out', status_updated_at = NOW() WHERE id = ?",
          [customer.plot_id]
        );
      }
    }

    await conn.commit();

    await auditLog(req.user.id, 'ADD_PAYMENT', 'customer_payment', result.insertId,
      null, { customer_id, amount: paymentAmt, payment_mode }, req);

    const balance = Math.max(0, totalAmount - newAmountPaid);

    return sendSuccess(res, {
      payment_id: result.insertId,
      amount_paid: newAmountPaid,
      balance_due: balance,
      is_fully_paid: balance <= 0,
    }, 'Payment recorded successfully', 201);
  } catch (err) {
    await conn.rollback();
    console.error('Add payment error:', err);
    return sendError(res, 'Failed to record payment', 500);
  } finally {
    conn.release();
  }
};

// ─── GET PAYMENTS FOR CUSTOMER ────────────────────────────────
const getPayments = async (req, res) => {
  try {
    const { customer_id } = req.params;
    const [rows] = await pool.query(
      `SELECT cp.*, a.name AS recorded_by_name, a.associate_code AS recorded_by_code
       FROM customer_payments cp
       LEFT JOIN associates a ON a.id = cp.created_by
       WHERE cp.customer_id = ?
       ORDER BY cp.deposit_date DESC, cp.id DESC`,
      [customer_id]
    );
    return sendSuccess(res, rows, 'Payments fetched');
  } catch (err) {
    return sendError(res, 'Failed to get payments', 500);
  }
};

// ─── UPDATE PAYMENT STATUS ────────────────────────────────────
const updatePayment = async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const { customer_id, payment_id } = req.params;
    const { status } = req.body;

    const validStatuses = ['received', 'bounced', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return sendError(res, `Status must be one of: ${validStatuses.join(', ')}`, 400);
    }

    const [payRows] = await conn.query(
      'SELECT * FROM customer_payments WHERE id = ? AND customer_id = ? FOR UPDATE',
      [payment_id, customer_id]
    );
    if (payRows.length === 0) return sendError(res, 'Payment record not found', 404);

    const oldStatus = payRows[0].status;
    if (oldStatus === status) return sendError(res, 'Payment already has this status', 400);

    await conn.query('UPDATE customer_payments SET status = ? WHERE id = ?', [status, payment_id]);

    // Recalculate amount_paid from all received payments
    const [[{ total }]] = await conn.query(
      "SELECT COALESCE(SUM(amount),0) as total FROM customer_payments WHERE customer_id = ? AND status = 'received'",
      [customer_id]
    );

    const [custRows] = await conn.query('SELECT total_amount, plot_id FROM customers WHERE id = ?', [customer_id]);
    const newAmountPaid = parseFloat(total);
    const totalAmount = parseFloat(custRows[0].total_amount);

    await conn.query('UPDATE customers SET amount_paid = ? WHERE id = ?', [newAmountPaid, customer_id]);

    // Update customer and plot status
    if (newAmountPaid >= totalAmount) {
      await conn.query("UPDATE customers SET status = 'sold_out' WHERE id = ?", [customer_id]);
      if (custRows[0].plot_id) {
        await conn.query("UPDATE plots SET status = 'sold_out' WHERE id = ?", [custRows[0].plot_id]);
      }
    } else {
      await conn.query("UPDATE customers SET status = 'active' WHERE id = ?", [customer_id]);
      if (custRows[0].plot_id) {
        await conn.query("UPDATE plots SET status = 'booked' WHERE id = ?", [custRows[0].plot_id]);
      }
    }

    await conn.commit();
    return sendSuccess(res, { new_amount_paid: newAmountPaid }, 'Payment status updated');
  } catch (err) {
    await conn.rollback();
    return sendError(res, 'Failed to update payment', 500);
  } finally {
    conn.release();
  }
};

// ─── MONTHLY BUSINESS REPORT ──────────────────────────────────
const getMonthlyBusiness = async (req, res) => {
  try {
    const { from_date, to_date, project_id, customer_name } = req.query;
    const isAdmin = ['super_admin', 'manager'].includes(req.user.role);

    let where = 'WHERE 1=1';
    const params = [];

    if (!isAdmin) {
      where += ' AND c.promoter_id = ?';
      params.push(req.user.id);
    }
    if (from_date) { where += ' AND cp.deposit_date >= ?'; params.push(from_date); }
    if (to_date)   { where += ' AND cp.deposit_date <= ?'; params.push(to_date); }
    if (project_id){ where += ' AND pr.id = ?';           params.push(project_id); }
    if (customer_name) {
      where += ' AND c.name LIKE ?';
      params.push(`%${customer_name}%`);
    }

    where += " AND cp.status = 'received'";

    const [rows] = await pool.query(
      `SELECT
          c.name AS customer_name, c.booking_date, c.mobile,
          pr.project_name, pl.plot_number, pl.dimension_sqft, pl.block_code,
          cp.id AS payment_id, cp.payment_type, cp.payment_mode,
          cp.ref_chq_number, cp.ref_chq_date, cp.ref_chq_bank,
          cp.amount, cp.deposit_date, cp.status AS payment_status,
          a.name AS promoter_name, a.associate_code AS promoter_code,
          cp.created_at
       FROM customer_payments cp
       JOIN customers   c  ON c.id  = cp.customer_id
       JOIN plots       pl ON pl.id = c.plot_id
       JOIN projects    pr ON pr.id = pl.project_id
       LEFT JOIN associates a ON a.id = c.promoter_id
       ${where}
       ORDER BY cp.deposit_date DESC, cp.id DESC`,
      params
    );

    const [[sumRow]] = await pool.query(
      `SELECT COALESCE(SUM(cp.amount),0) as total_amount, COUNT(*) as total_records
       FROM customer_payments cp
       JOIN customers c ON c.id = cp.customer_id
       JOIN plots pl ON pl.id = c.plot_id
       JOIN projects pr ON pr.id = pl.project_id
       ${where}`, params
    );

    return sendSuccess(res, {
      payments: rows,
      summary: {
        total_records: sumRow.total_records,
        total_amount: parseFloat(sumRow.total_amount),
      }
    }, 'Monthly business fetched');
  } catch (err) {
    console.error('Monthly business error:', err);
    return sendError(res, 'Failed to get monthly business', 500);
  }
};

// ─── CANCEL BOOKING ───────────────────────────────────────────
const cancelBooking = async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const { id } = req.params;

    const [rows] = await conn.query('SELECT * FROM customers WHERE id = ? FOR UPDATE', [id]);
    if (rows.length === 0) return sendError(res, 'Customer not found', 404);
    if (rows[0].status === 'cancelled') return sendError(res, 'Booking already cancelled', 400);

    await conn.query("UPDATE customers SET status = 'cancelled' WHERE id = ?", [id]);
    if (rows[0].plot_id) {
      await conn.query("UPDATE plots SET status = 'available', status_updated_at = NOW() WHERE id = ?", [rows[0].plot_id]);
    }

    await conn.commit();
    await auditLog(req.user.id, 'CANCEL_BOOKING', 'customer', id, rows[0], { status: 'cancelled' }, req);
    return sendSuccess(res, {}, 'Booking cancelled. Plot is now available again.');
  } catch (err) {
    await conn.rollback();
    return sendError(res, 'Failed to cancel booking', 500);
  } finally {
    conn.release();
  }
};

module.exports = {
  createCustomer, getCustomers, getCustomer, updateCustomer,
  addPayment, getPayments, updatePayment,
  getMonthlyBusiness, cancelBooking,
};
