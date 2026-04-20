const router = require('express').Router();
const { pool } = require('../config/database');
const { authenticate } = require('../middleware/auth');
const { sendSuccess, sendError } = require('../utils/response');

router.use(authenticate);

router.get('/', async (req, res) => {
  try {
    const id = req.user.id;

    const getAllDescendants = async (parentId) => {
      const ids = [];
      const queue = [parentId];
      while (queue.length) {
        const cur = queue.shift();
        const [ch] = await pool.query('SELECT id FROM associates WHERE sponsor_id = ?', [cur]);
        ch.forEach(c => { ids.push(c.id); queue.push(c.id); });
      }
      return ids;
    };

    const [directRows] = await pool.query(
      'SELECT COUNT(*) as count FROM associates WHERE sponsor_id = ?', [id]
    );
    const teamIds = await getAllDescendants(id);
    const teamCount = teamIds.length;

    const [selfBus] = await pool.query(
      `SELECT COALESCE(SUM(cp.amount),0) as total
       FROM customer_payments cp
       JOIN customers c ON c.id = cp.customer_id
       WHERE c.promoter_id = ? AND cp.status = 'received'`, [id]
    );

    const [monthSelf] = await pool.query(
      `SELECT COALESCE(SUM(cp.amount),0) as total
       FROM customer_payments cp
       JOIN customers c ON c.id = cp.customer_id
       WHERE c.promoter_id = ? AND cp.status = 'received'
         AND MONTH(cp.deposit_date) = MONTH(CURDATE())
         AND YEAR(cp.deposit_date) = YEAR(CURDATE())`, [id]
    );

    let monthTeam = 0;
    if (teamIds.length > 0) {
      const [[mt]] = await pool.query(
        `SELECT COALESCE(SUM(cp.amount),0) as total
         FROM customer_payments cp
         JOIN customers c ON c.id = cp.customer_id
         WHERE c.promoter_id IN (${teamIds.join(',')}) AND cp.status='received'
           AND MONTH(cp.deposit_date)=MONTH(CURDATE())
           AND YEAR(cp.deposit_date)=YEAR(CURDATE())`
      );
      monthTeam = mt.total;
    }

    const [payoutTotals] = await pool.query(
      `SELECT COALESCE(SUM(net_payable),0) as payout,
              COALESCE(SUM(tds_amount),0) as tds
       FROM payouts WHERE associate_id = ? AND status = 'paid'`, [id]
    );

    const [bookingStats] = await pool.query(
      `SELECT COUNT(*) as total_bookings,
              COALESCE(SUM(p.dimension_sqft),0) as total_sqft
       FROM customers c
       JOIN plots p ON p.id = c.plot_id
       WHERE c.promoter_id = ?`, [id]
    );

    const [monthBooking] = await pool.query(
      `SELECT COUNT(*) as count FROM customers c
       WHERE c.promoter_id = ?
         AND MONTH(c.booking_date)=MONTH(CURDATE())
         AND YEAR(c.booking_date)=YEAR(CURDATE())`, [id]
    );

    const [analytics] = await pool.query(
      `SELECT DATE_FORMAT(cp.deposit_date,'%b %Y') as month,
              YEAR(cp.deposit_date) as yr,
              MONTH(cp.deposit_date) as mn,
              COALESCE(SUM(cp.amount),0) as total
       FROM customer_payments cp
       JOIN customers c ON c.id = cp.customer_id
       WHERE c.promoter_id = ? AND cp.status='received'
         AND cp.deposit_date >= DATE_SUB(CURDATE(), INTERVAL 11 MONTH)
       GROUP BY yr, mn, month
       ORDER BY yr ASC, mn ASC`, [id]
    );

    return sendSuccess(res, {
      directMembers: directRows[0].count,
      teamMembers: teamCount,
      totalSelfBusiness: parseFloat(selfBus[0].total),
      monthlyBusinessSelf: parseFloat(monthSelf[0].total),
      monthlyBusinessTeam: parseFloat(monthTeam),
      myPayout: parseFloat(payoutTotals[0].payout),
      myPayment: parseFloat(payoutTotals[0].payout),
      balance: 0,
      totalBookings: bookingStats[0].total_bookings,
      totalSqft: parseFloat(bookingStats[0].total_sqft),
      monthlyBookings: monthBooking[0].count,
      analytics,
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    return sendError(res, 'Failed to load dashboard', 500);
  }
});

module.exports = router;
