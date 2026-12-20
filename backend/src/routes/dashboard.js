const express = require('express');
const { pool } = require('../db/pool');

const router = express.Router();

router.get('/', async (req, res) => {
  const userId = req.user.id;

  // Per-customer balances for this shopkeeper only
  const [balances] = await pool.query(
    `SELECT c.id, c.name, c.phone,
            COALESCE(SUM(CASE WHEN t.type = 'gave' THEN t.amount
                              WHEN t.type = 'received' THEN -t.amount END), 0) AS balance
     FROM customers c
     LEFT JOIN transactions t ON t.customer_id = c.id
     WHERE c.user_id = ?
     GROUP BY c.id`,
    [userId]
  );

  const total_to_receive = balances.filter((b) => b.balance > 0).reduce((s, b) => s + b.balance, 0);
  const total_to_give = balances.filter((b) => b.balance < 0).reduce((s, b) => s + -b.balance, 0);
  const top_debtors = balances
    .filter((b) => b.balance > 0)
    .sort((a, b) => b.balance - a.balance)
    .slice(0, 5);

  const [recent] = await pool.query(
    `SELECT t.id, t.type, t.amount, t.note, t.transaction_date, c.id AS customer_id, c.name AS customer_name
     FROM transactions t JOIN customers c ON c.id = t.customer_id
     WHERE c.user_id = ?
     ORDER BY t.transaction_date DESC, t.id DESC LIMIT 5`,
    [userId]
  );

  const round = (n) => Math.round(n * 100) / 100;
  res.json({
    customer_count: balances.length,
    customers_with_balance: balances.filter((b) => b.balance > 0).length,
    total_to_receive: round(total_to_receive),
    total_to_give: round(total_to_give),
    top_debtors,
    recent_transactions: recent,
  });
});

module.exports = router;
