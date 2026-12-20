# Digital Khata

A mobile-first credit ledger (udhaar khata) for small shopkeepers. It replaces the paper notebook where shops write down who owes them money.

A shopkeeper keeps a list of customers, records what they **gave** on credit and what they **got** back, and the app calculates every customer's balance automatically. When someone is late, one tap opens a pre-written **WhatsApp reminder**.

| Dashboard | Customers | Customer detail |
|---|---|---|
| ![Dashboard](docs/dashboard.png) | ![Customers](docs/customers.png) | ![Customer detail](docs/customer-detail.png) |

**Live demo:** _add your deployed link here_ (use the "Try the demo account" button on the login page)

## Features

- Register / login with JWT authentication and bcrypt password hashing
- Add, edit and delete customers (name + phone)
- Record **You gave** and **You got** entries with amount, note and date; delete mistaken entries
- Automatic balance per customer, with the running balance shown after every entry
- Dashboard: total to receive, who owes the most, recent activity
- Search by name or phone, with pagination
- WhatsApp reminder button (`wa.me` link with a pre-filled message; `0300...` is converted to `92300...`)
- Mobile-first layout (designed for 360px wide screens), loading, error and empty states
- Each shopkeeper only ever sees their own data

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | React 19, TypeScript, Vite, React Router, TanStack Query, React Hook Form + Zod, Axios, plain CSS |
| Backend | Node.js, Express 5, MySQL (`mysql2`), JWT, bcryptjs, Zod, Helmet, CORS, express-rate-limit |
| Tests | Node test runner + Supertest (integration tests against a real MySQL database) |

## Project structure

```
khata/
  backend/
    src/
      app.js              Express app: security middleware + routes
      server.js           Entry point
      db/                 schema.sql, connection pool, seed script
      middleware/         auth (JWT) and request validation (Zod)
      routes/             auth, customers (+ nested transactions), transactions, dashboard
    tests/api.test.js     Integration tests
  frontend/
    src/
      api/                Axios client + typed API functions
      components/         Layout, Modal, forms, shared UI
      hooks/              useAuth, useDebounce
      lib/format.ts       Money/date formatting, WhatsApp link builder
      pages/              Login, Register, Dashboard, Customers, CustomerDetail
      types/              Shared TypeScript interfaces
```

## Database

```
users         (id, name, email UNIQUE, password_hash, shop_name, created_at)
customers     (id, user_id -> users.id, name, phone, created_at)
transactions  (id, customer_id -> customers.id, type ENUM('gave','received'),
               amount DECIMAL(12,2), note, transaction_date, created_at)
```

- Money is stored as `DECIMAL`, never `FLOAT`, to avoid rounding errors.
- Foreign keys use `ON DELETE CASCADE`: deleting a customer removes their entries.
- A customer's balance is never stored. It is calculated on read as `SUM(gave) - SUM(received)`, so it cannot drift out of sync.
- Tables are created automatically when the server starts.

## Run it locally

You need Node 20+ and a MySQL (or MariaDB) server.

**1. Create a database**

```sql
CREATE DATABASE khata;
```

**2. Backend**

```bash
cd backend
npm install
cp .env.example .env      # then edit DB_USER, DB_PASSWORD and set a long random JWT_SECRET
npm run seed              # optional: creates the demo account with sample customers
npm run dev               # API on http://localhost:4000
```

**3. Frontend** (in a second terminal)

```bash
cd frontend
npm install
cp .env.example .env
npm run dev               # app on http://localhost:5173
```

Open http://localhost:5173. If you ran the seed, click **Try the demo account** (`demo@khata.app` / `demo12345`).

**4. Run the tests**

```bash
cd backend
# uses a separate database so your real data is untouched
mysql -e "CREATE DATABASE khata_test"
DB_USER=root DB_PASSWORD=yourpassword npm test
```

The tests cover registration and login, protected routes, balance maths, search and pagination, the dashboard, cascade deletes, and that one shopkeeper cannot read or change another shopkeeper's data.

## API reference

All routes except `/auth/*` and `/health` need an `Authorization: Bearer <token>` header.

| Method | Route | Purpose |
|---|---|---|
| POST | `/auth/register` | Create a shopkeeper account |
| POST | `/auth/login` | Log in, returns a JWT |
| GET | `/auth/me` | Current user |
| GET | `/customers?search=&page=&limit=` | List customers with balances (paginated) |
| POST | `/customers` | Add a customer |
| GET | `/customers/:id` | One customer with balance |
| PUT | `/customers/:id` | Edit a customer |
| DELETE | `/customers/:id` | Delete a customer and their entries |
| GET | `/customers/:id/transactions` | Entry history |
| POST | `/customers/:id/transactions` | Add a gave/received entry |
| DELETE | `/transactions/:id` | Delete a mistaken entry |
| GET | `/dashboard` | Totals, top debtors, recent activity |
| GET | `/health` | Health check |

## Security notes

- Passwords are hashed with bcrypt; login returns the same error for an unknown email and a wrong password.
- **Per-user data isolation:** every customer and transaction query is scoped with `user_id`, so guessing another shop's IDs returns 404. This is covered by an automated test.
- All input is validated with Zod on the server (and again in the forms on the client).
- SQL uses parameterised queries only. Search wildcards are escaped.
- Helmet security headers, a CORS allow-list, a 50 KB body limit, and rate limiting on login/register.
- JWTs expire after 7 days; an expired token logs the user out automatically.

## Deploying

The frontend and backend deploy separately. Free tiers change often, so check each provider's current limits.

**1. Database:** create a managed MySQL database (Aiven, Railway, or any MySQL host). Note the host, port, user, password and database name. If the provider requires SSL, set `DB_SSL=true`.

**2. Backend (Render, Railway, or similar)**
- Root directory: `backend`, build command: `npm install`, start command: `npm start`
- Environment variables: `JWT_SECRET` (long random string), `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSL`, and `CORS_ORIGIN` set to your frontend URL (for example `https://your-app.vercel.app`, no trailing slash)
- Check `https://your-api-url/health` returns `{"status":"ok"}`

**3. Frontend (Vercel or Netlify)**
- Root directory: `frontend`, build command: `npm run build`, output directory: `dist`
- Environment variables: `VITE_API_URL` (your backend URL), plus `VITE_DEMO_EMAIL` and `VITE_DEMO_PASSWORD` if you want the demo button
- `vercel.json` and `public/_redirects` are included so page refreshes on routes like `/customers/3` work

**4. Demo account:** from the `backend` folder on your computer, run the seed against the production database:

```bash
DB_HOST=... DB_PORT=... DB_USER=... DB_PASSWORD=... DB_NAME=... DB_SSL=true npm run seed
```

The demo credentials are public, so never put real data in that account.

## Ideas for next steps

- Urdu / English language toggle
- Export a customer statement as PDF
- Edit existing entries
- Docker setup and a CI workflow that runs the tests
- Offline support (PWA) for poor connections
