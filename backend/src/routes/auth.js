const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const { pool } = require('../db/pool');
const { validate } = require('../middleware/validate');
const { requireAuth, signToken } = require('../middleware/auth');

const router = express.Router();

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  shop_name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email().max(150),
  password: z.string().min(8, 'Password must be at least 8 characters').max(100),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

function publicUser(row) {
  return { id: row.id, name: row.name, email: row.email, shop_name: row.shop_name };
}

router.post('/register', validate(registerSchema), async (req, res) => {
  const { name, shop_name, email, password } = req.valid.body;

  const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
  if (existing.length > 0) {
    return res.status(409).json({ error: 'An account with this email already exists' });
  }

  const password_hash = await bcrypt.hash(password, 10);
  const [result] = await pool.query(
    'INSERT INTO users (name, shop_name, email, password_hash) VALUES (?, ?, ?, ?)',
    [name, shop_name, email, password_hash]
  );

  const user = { id: result.insertId, name, email, shop_name };
  res.status(201).json({ token: signToken(user.id), user });
});

router.post('/login', validate(loginSchema), async (req, res) => {
  const { email, password } = req.valid.body;

  const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
  const row = rows[0];
  // Same message for unknown email and wrong password, so emails cannot be probed
  const ok = row && (await bcrypt.compare(password, row.password_hash));
  if (!ok) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  res.json({ token: signToken(row.id), user: publicUser(row) });
});

router.get('/me', requireAuth, async (req, res) => {
  const [rows] = await pool.query('SELECT id, name, email, shop_name FROM users WHERE id = ?', [
    req.user.id,
  ]);
  if (rows.length === 0) return res.status(401).json({ error: 'User no longer exists' });
  res.json({ user: rows[0] });
});

module.exports = router;
