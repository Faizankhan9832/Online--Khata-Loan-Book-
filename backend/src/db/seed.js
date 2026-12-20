// Creates (or resets) a demo shopkeeper with sample customers and entries.
// Usage: npm run seed
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { pool, ensureSchema } = require('./pool');

const DEMO = {
  name: 'Demo Shopkeeper',
  shop_name: 'Ali General Store',
  email: process.env.DEMO_EMAIL || 'demo@khata.app',
  password: process.env.DEMO_PASSWORD || 'demo12345',
};

// [name, phone, [[type, amount, note, daysAgo], ...]]
const CUSTOMERS = [
  ['Ahmed Raza', '0300 1234567', [['gave', 4500, 'Monthly rashan', 20], ['received', 1500, 'Part payment', 9], ['gave', 1200, 'Cooking oil and ghee', 3]]],
  ['Bilal Hussain', '0321 7654321', [['gave', 2800, 'Cloth and stitching', 15], ['received', 1000, null, 5]]],
  ['Chaudhry Saeed', '0345 5551122', [['gave', 9500, 'Wheat bags', 30], ['received', 4000, 'Cash', 18], ['gave', 1750, 'Sugar and tea', 2]]],
  ['Fatima Bibi', '0333 9876543', [['gave', 650, 'Medicines', 6], ['received', 650, 'Paid in full', 1]]],
  ['Gul Khan', null, [['gave', 3200, 'Mobile recharge cards', 12]]],
  ['Haji Karim', '0312 4443322', [['gave', 1500, 'Groceries', 8], ['received', 2000, 'Advance given', 4]]],
  ['Imran Tailors', '0301 2223344', [['gave', 5200, 'Stitching material', 25], ['received', 2200, null, 10]]],
];

function dateDaysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

async function main() {
  await ensureSchema();
  // Remove any previous demo account (cascades to its customers and entries)
  await pool.query('DELETE FROM users WHERE email = ?', [DEMO.email]);

  const hash = await bcrypt.hash(DEMO.password, 10);
  const [u] = await pool.query(
    'INSERT INTO users (name, shop_name, email, password_hash) VALUES (?, ?, ?, ?)',
    [DEMO.name, DEMO.shop_name, DEMO.email, hash]
  );

  for (const [name, phone, entries] of CUSTOMERS) {
    const [c] = await pool.query('INSERT INTO customers (user_id, name, phone) VALUES (?, ?, ?)', [
      u.insertId,
      name,
      phone,
    ]);
    for (const [type, amount, note, daysAgo] of entries) {
      await pool.query(
        'INSERT INTO transactions (customer_id, type, amount, note, transaction_date) VALUES (?, ?, ?, ?, ?)',
        [c.insertId, type, amount, note, dateDaysAgo(daysAgo)]
      );
    }
  }

  console.log(`Demo account ready: ${DEMO.email} / ${DEMO.password}`);
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
