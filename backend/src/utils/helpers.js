const { pool } = require('../config/database');
require('dotenv').config();

const generateAssociateCode = async () => {
  const prefix = process.env.ASSOCIATE_ID_PREFIX || 'AH';
  const [rows] = await pool.query(
    `SELECT associate_code FROM associates 
     WHERE associate_code LIKE ? 
     ORDER BY id DESC LIMIT 1`,
    [`${prefix}%`]
  );
  if (rows.length === 0) {
    const start = parseInt(process.env.ASSOCIATE_ID_START || '10001');
    return `${prefix}${start}`;
  }
  const lastCode = rows[0].associate_code;
  const lastNum = parseInt(lastCode.replace(prefix, ''));
  return `${prefix}${lastNum + 1}`;
};

const generatePayoutCode = async () => {
  const [rows] = await pool.query(
    `SELECT payout_code FROM payouts ORDER BY id DESC LIMIT 1`
  );
  if (rows.length === 0) return 'PY001';
  const last = rows[0].payout_code;
  const num = parseInt(last.replace('PY', ''));
  return `PY${String(num + 1).padStart(3, '0')}`;
};

const calculateTDS = (amount, hasPAN = true) => {
  const rate = hasPAN ? 5 : 20;
  const tds = (amount * rate) / 100;
  return { rate, tds: parseFloat(tds.toFixed(2)) };
};

const formatCurrency = (amount) => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
  }).format(amount);
};

const getPaginationParams = (query) => {
  const page = Math.max(1, parseInt(query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit) || 20));
  const offset = (page - 1) * limit;
  return { page, limit, offset };
};

const buildPaginationMeta = (total, page, limit) => {
  const totalPages = Math.ceil(total / limit);
  return {
    total,
    page,
    limit,
    totalPages,
    hasNext: page < totalPages,
    hasPrev: page > 1,
  };
};

module.exports = {
  generateAssociateCode,
  generatePayoutCode,
  calculateTDS,
  formatCurrency,
  getPaginationParams,
  buildPaginationMeta,
};
