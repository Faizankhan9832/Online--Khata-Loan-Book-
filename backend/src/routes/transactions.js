const express = require('express');
const { pool } = require('../db/pool');

const router = express.Router();

// Delete a mistaken entry. Ownership is checked through the customer's user_id.
router.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid id' });

  const [result] = await pool.query(
    `DELETE t FROM transactions t
     JOIN customers c ON c.id = t.customer_id
     WHERE t.id = ? AND c.user_id = ?`,
    [id, req.user.id]
  );
  if (result.affectedRows === 0) return res.status(404).json({ error: 'Transaction not found' });
  res.status(204).end();
});

module.exports = router;
