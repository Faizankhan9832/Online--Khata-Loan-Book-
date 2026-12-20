require('dotenv').config();

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is missing. Copy .env.example to .env and set it.');
  process.exit(1);
}

const { createApp } = require('./app');
const { ensureSchema } = require('./db/pool');

const PORT = process.env.PORT || 4000;

ensureSchema()
  .then(() => {
    createApp().listen(PORT, () => console.log(`Khata API running on port ${PORT}`));
  })
  .catch((err) => {
    console.error('Could not connect to the database:', err.message);
    process.exit(1);
  });
