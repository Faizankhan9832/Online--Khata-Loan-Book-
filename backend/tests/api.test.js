// Integration tests: run against a real MySQL database (DB_NAME defaults to khata_test).
process.env.JWT_SECRET = 'test-secret';
process.env.AUTH_RATE_LIMIT = '1000';
process.env.DB_NAME = process.env.DB_NAME || 'khata_test';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { createApp } = require('../src/app');
const { pool, ensureSchema } = require('../src/db/pool');

const app = createApp();
let tokenA;
let tokenB;

const auth = (t) => ({ Authorization: `Bearer ${t}` });

before(async () => {
  await ensureSchema();
  await pool.query('SET FOREIGN_KEY_CHECKS = 0');
  for (const t of ['transactions', 'customers', 'users']) await pool.query(`TRUNCATE TABLE ${t}`);
  await pool.query('SET FOREIGN_KEY_CHECKS = 1');
});

after(async () => {
  await pool.end();
});

test('register validates input and rejects duplicates', async () => {
  const bad = await request(app)
    .post('/auth/register')
    .send({ name: 'A', shop_name: '', email: 'nope', password: '123' });
  assert.equal(bad.status, 400);

  const a = await request(app)
    .post('/auth/register')
    .send({ name: 'Ali Khan', shop_name: 'Ali General Store', email: 'ali@test.com', password: 'password123' });
  assert.equal(a.status, 201);
  assert.ok(a.body.token);
  assert.equal(a.body.user.password_hash, undefined);
  tokenA = a.body.token;

  const dup = await request(app)
    .post('/auth/register')
    .send({ name: 'Ali Khan', shop_name: 'Ali General Store', email: 'ALI@test.com', password: 'password123' });
  assert.equal(dup.status, 409);

  const b = await request(app)
    .post('/auth/register')
    .send({ name: 'Bilal', shop_name: 'Bilal Tailors', email: 'bilal@test.com', password: 'password123' });
  tokenB = b.body.token;
});

test('login works and wrong password is rejected', async () => {
  const ok = await request(app).post('/auth/login').send({ email: 'ali@test.com', password: 'password123' });
  assert.equal(ok.status, 200);
  assert.ok(ok.body.token);

  const wrong = await request(app).post('/auth/login').send({ email: 'ali@test.com', password: 'wrongpass1' });
  assert.equal(wrong.status, 401);

  const me = await request(app).get('/auth/me').set(auth(ok.body.token));
  assert.equal(me.body.user.shop_name, 'Ali General Store');
});

test('protected routes require a token', async () => {
  assert.equal((await request(app).get('/customers')).status, 401);
  assert.equal((await request(app).get('/dashboard')).status, 401);
  assert.equal((await request(app).get('/customers').set(auth('garbage'))).status, 401);
});

test('customer CRUD, balance maths, search and pagination', async () => {
  const c = await request(app).post('/customers').set(auth(tokenA)).send({ name: 'Ahmed', phone: '03325920281' });
  assert.equal(c.status, 201);
  const id = c.body.id;

  await request(app).post('/customers').set(auth(tokenA)).send({ name: 'Zubair' });

  const badTx = await request(app).post(`/customers/${id}/transactions`).set(auth(tokenA)).send({ type: 'gave', amount: -5 });
  assert.equal(badTx.status, 400);
  const badType = await request(app).post(`/customers/${id}/transactions`).set(auth(tokenA)).send({ type: 'steal', amount: 5 });
  assert.equal(badType.status, 400);

  await request(app).post(`/customers/${id}/transactions`).set(auth(tokenA)).send({ type: 'gave', amount: 5000.5, note: 'Rashan' });
  await request(app).post(`/customers/${id}/transactions`).set(auth(tokenA)).send({ type: 'received', amount: 500.25, transaction_date: '2026-12-01' });
  const last = await request(app).post(`/customers/${id}/transactions`).set(auth(tokenA)).send({ type: 'gave', amount: 10 });
  assert.equal(last.status, 201);

  const detail = await request(app).get(`/customers/${id}`).set(auth(tokenA));
  assert.equal(detail.status, 200);
  assert.equal(detail.body.balance, 4510.25); // 5000.5 - 500.25 + 10

  const history = await request(app).get(`/customers/${id}/transactions`).set(auth(tokenA));
  assert.equal(history.body.data.length, 3);

  // delete a mistaken entry and the balance updates
  const del = await request(app).delete(`/transactions/${last.body.id}`).set(auth(tokenA));
  assert.equal(del.status, 204);
  const after = await request(app).get(`/customers/${id}`).set(auth(tokenA));
  assert.equal(after.body.balance, 4500.25);

  const search = await request(app).get('/customers?search=ahm').set(auth(tokenA));
  assert.equal(search.body.total, 1);
  assert.equal(search.body.data[0].balance, 4500.25);

  const page = await request(app).get('/customers?limit=1&page=2').set(auth(tokenA));
  assert.equal(page.body.data.length, 1);
  assert.equal(page.body.total_pages, 2);

  const upd = await request(app).put(`/customers/${id}`).set(auth(tokenA)).send({ name: 'Ahmed Raza', phone: '' });
  assert.equal(upd.status, 200);
});

test('dashboard totals are correct', async () => {
  const d = await request(app).get('/dashboard').set(auth(tokenA));
  assert.equal(d.status, 200);
  assert.equal(d.body.customer_count, 2);
  assert.equal(d.body.total_to_receive, 4500.25);
  assert.equal(d.body.top_debtors[0].name, 'Ahmed Raza');
  assert.equal(d.body.recent_transactions.length, 2);
});

test("one shopkeeper cannot touch another shopkeeper's data", async () => {
  const list = await request(app).get('/customers').set(auth(tokenA));
  const ahmedId = list.body.data.find((c) => c.name === 'Ahmed Raza').id;

  assert.equal((await request(app).get(`/customers/${ahmedId}`).set(auth(tokenB))).status, 404);
  assert.equal((await request(app).put(`/customers/${ahmedId}`).set(auth(tokenB)).send({ name: 'Hacked' })).status, 404);
  assert.equal((await request(app).get(`/customers/${ahmedId}/transactions`).set(auth(tokenB))).status, 404);
  assert.equal(
    (await request(app).post(`/customers/${ahmedId}/transactions`).set(auth(tokenB)).send({ type: 'gave', amount: 1 })).status,
    404
  );
  assert.equal((await request(app).delete(`/customers/${ahmedId}`).set(auth(tokenB))).status, 404);

  const [[tx]] = await pool.query('SELECT id FROM transactions WHERE customer_id = ? LIMIT 1', [ahmedId]);
  assert.equal((await request(app).delete(`/transactions/${tx.id}`).set(auth(tokenB))).status, 404);

  const bList = await request(app).get('/customers').set(auth(tokenB));
  assert.equal(bList.body.total, 0);
  const bDash = await request(app).get('/dashboard').set(auth(tokenB));
  assert.equal(bDash.body.total_to_receive, 0);
});

test('deleting a customer cascades to their transactions', async () => {
  const list = await request(app).get('/customers').set(auth(tokenA));
  const ahmedId = list.body.data.find((c) => c.name === 'Ahmed Raza').id;
  assert.equal((await request(app).delete(`/customers/${ahmedId}`).set(auth(tokenA))).status, 204);
  const [rows] = await pool.query('SELECT id FROM transactions WHERE customer_id = ?', [ahmedId]);
  assert.equal(rows.length, 0);
});
