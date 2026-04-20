const { pool } = require('../config/database');

const auditLog = async (associateId, action, entityType, entityId, oldValues, newValues, req) => {
  try {
    await pool.query(
      `INSERT INTO audit_logs (associate_id, action, entity_type, entity_id, old_values, new_values, ip_address, user_agent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        associateId || null,
        action,
        entityType || null,
        entityId || null,
        oldValues ? JSON.stringify(oldValues) : null,
        newValues ? JSON.stringify(newValues) : null,
        req ? (req.ip || req.connection?.remoteAddress) : null,
        req ? req.headers['user-agent'] : null,
      ]
    );
  } catch (err) {
    console.error('Audit log error:', err.message);
  }
};

module.exports = { auditLog };
