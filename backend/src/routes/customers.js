const express = require('express');
const { z } = require('zod');
const { pool } = require('../db/pool');
const { validate } = require('../middleware/validate');

const router = express.Router();

const phoneRegex = /^[+\d][\d\s-]{6,18}$/;

const customerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
  phone: z
    .string()
    .trim()
    .regex(phoneRegex, 'Enter a valid phone number')
    .optional()
    .or(z.literal('').transform(() => undefined)),
});

const listQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const idParam = (req, res, next) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid id' });
  req.customerId = id;
  next();
};

// Every query below is scoped with user_id = req.user.id, so one shopkeeper
// can never read or change another shopkeeper's customers by guessing ids.

const BALANCE_SELECT = `
  SELECT c.id, c.name, c.phone, c.created_at,
         COALESCE(SUM(CASE WHEN t.type = 'gave' THEN t.amount
                           WHEN t.type = 'received' THEN -t.amount END), 0) AS balance,
         MAX(t.transaction_date) AS last_transaction_date
  FROM customers c
  LEFT JOIN transactions t ON t.customer_id = c.id`;

router.get('/', validate(listQuerySchema, 'query'), async (req, res) => {
  const { search, page, limit } = req.valid.query;
  const params = [req.user.id];
  let where = 'WHERE c.user_id = ?';
  if (search) {
    where += ' AND (c.name LIKE ? OR c.phone LIKE ?)';
    const like = `%${search.replace(/[%_]/g, '\\$&')}%`;
    params.push(like, like);
  }

  const [[{ total }]] = await pool.query(
    `SELECT COUNT(*) AS total FROM customers c ${where}`,
    params
  );

  const [rows] = await pool.query(
    `${BALANCE_SELECT} ${where} GROUP BY c.id ORDER BY c.name ASC LIMIT ? OFFSET ?`,
    [...params, limit, (page - 1) * limit]
  );

  res.json({ data: rows, page, limit, total, total_pages: Math.max(1, Math.ceil(total / limit)) });
});

router.post('/', validate(customerSchema), async (req, res) => {
  const { name, phone } = req.valid.body;
  const [result] = await pool.query(
    'INSERT INTO customers (user_id, name, phone) VALUES (?, ?, ?)',
    [req.user.id, name, phone ?? null]
  );
  res.status(201).json({ id: result.insertId, name, phone: phone ?? null, balance: 0 });
});

router.get('/:id', idParam, async (req, res) => {
  const [rows] = await pool.query(`${BALANCE_SELECT} WHERE c.id = ? AND c.user_id = ? GROUP BY c.id`, [
    req.customerId,
    req.user.id,
  ]);
  if (rows.length === 0) return res.status(404).json({ error: 'Customer not found' });
  res.json(rows[0]);
});

router.put('/:id', idParam, validate(customerSchema), async (req, res) => {
  const { name, phone } = req.valid.body;
  const [result] = await pool.query(
    'UPDATE customers SET name = ?, phone = ? WHERE id = ? AND user_id = ?',
    [name, phone ?? null, req.customerId, req.user.id]
  );
  if (result.affectedRows === 0) return res.status(404).json({ error: 'Customer not found' });
  res.json({ id: req.customerId, name, phone: phone ?? null });
});

router.delete('/:id', idParam, async (req, res) => {
  const [result] = await pool.query('DELETE FROM customers WHERE id = ? AND user_id = ?', [
    req.customerId,
    req.user.id,
  ]);
  if (result.affectedRows === 0) return res.status(404).json({ error: 'Customer not found' });
  res.status(204).end();
});

// ---- Transactions nested under a customer ----

const transactionSchema = z.object({
  type: z.enum(['gave', 'received']),
  amount: z
    .number({ error: 'Amount must be a number' })
    .positive('Amount must be greater than 0')
    .max(99999999.99)
    .transform((n) => Math.round(n * 100) / 100),
  note: z
    .string()
    .trim()
    .max(255)
    .optional()
    .transform((s) => (s ? s : undefined)),
  transaction_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
    .refine((s) => !Number.isNaN(Date.parse(s)), 'Invalid date')
    .optional(),
});

async function ownsCustomer(customerId, userId) {
  const [rows] = await pool.query('SELECT id FROM customers WHERE id = ? AND user_id = ?', [
    customerId,
    userId,
  ]);
  return rows.length > 0;
}

router.get('/:id/transactions', idParam, async (req, res) => {
  if (!(await ownsCustomer(req.customerId, req.user.id))) {
    return res.status(404).json({ error: 'Customer not found' });
  }
  const [rows] = await pool.query(
    `SELECT id, type, amount, note, transaction_date, created_at
     FROM transactions WHERE customer_id = ?
     ORDER BY transaction_date DESC, id DESC`,
    [req.customerId]
  );
  res.json({ data: rows });
});

router.post('/:id/transactions', idParam, validate(transactionSchema), async (req, res) => {
  if (!(await ownsCustomer(req.customerId, req.user.id))) {
    return res.status(404).json({ error: 'Customer not found' });
  }
  const { type, amount, note, transaction_date } = req.valid.body;
  const date = transaction_date || new Date().toISOString().slice(0, 10);
  const [result] = await pool.query(
    'INSERT INTO transactions (customer_id, type, amount, note, transaction_date) VALUES (?, ?, ?, ?, ?)',
    [req.customerId, type, amount, note ?? null, date]
  );
  res
    .status(201)
    .json({ id: result.insertId, type, amount, note: note ?? null, transaction_date: date });
});

module.exports = router;
