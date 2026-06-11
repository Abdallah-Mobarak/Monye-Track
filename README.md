# 💰 Monye Track

> A clean, full-featured personal **money tracker** — track income & expenses, set category budgets with smart daily limits, save toward goals, and visualize everything. Built with **Node.js, Express, EJS & PostgreSQL**, with a fully **RTL Arabic** UI and **dark mode**.

![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-4.x-000000?logo=express&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-13%2B-4169E1?logo=postgresql&logoColor=white)
![EJS](https://img.shields.io/badge/EJS-templates-B4CA65)
![License](https://img.shields.io/badge/License-MIT-yellow.svg)

---

## ✨ Features

- 👥 **Multi-user** — secure sign-up / login, sessions stored in PostgreSQL, passwords hashed with bcrypt.
- 💸 **Income & expenses** — log transactions with categories, notes, and dates; running balance.
- 🏷️ **Custom categories** — colored, per-user, with sensible defaults created on registration.
- 📊 **Dashboard** — monthly summary cards, an expense-by-category doughnut chart, and a 6-month income/expense trend that follows the selected month.
- 🎯 **Savings goals** — set a target + deadline, make manual deposits, and the app computes progress and **how much you need to save per month** to hit the deadline. Deposits are deducted from your **available balance** (you can't save money you don't have).
- 🧮 **Daily budgets (envelope-style)** — set monthly budgets per category (and an overall cap). The app derives a **daily allowance**, a **safe-to-spend-per-day** figure that auto-adjusts, and a **pace indicator** that tells you whether you're over or under where you should be by today.
- 🌙 **Dark mode** — system-aware, remembered across visits, with no flash of the wrong theme.
- 🌐 **RTL Arabic UI** throughout.

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Runtime | Node.js 18+ |
| Web framework | Express 4 |
| Views | EJS + express-ejs-layouts (server-rendered) |
| Database | PostgreSQL (`pg`) |
| Auth/Sessions | express-session + connect-pg-simple + bcryptjs |
| Charts | Chart.js |

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) 18 or newer
- [PostgreSQL](https://www.postgresql.org/) 13 or newer (running locally or remotely)

### Installation

```bash
# 1) Clone the repo
git clone https://github.com/Abdallah-Mobarak/Monye-Track.git
cd Monye-Track

# 2) Install dependencies
npm install

# 3) Configure environment
cp .env.example .env
#    Open .env and set your PostgreSQL connection in DATABASE_URL

# 4) Create the database & tables
npm run migrate

# 5) (optional) Seed demo data — logs in with demo@monye.app / 123456
npm run seed

# 6) Start the app
npm start          # production
npm run dev        # development (auto-reload)
```

Open **http://localhost:3000** 🎉

## ⚙️ Environment Variables

| Variable | Description |
|----------|-------------|
| `PORT` | Server port (default `3000`) |
| `NODE_ENV` | `development` or `production` |
| `SESSION_SECRET` | Secret used to sign session cookies — **change this** |
| `DATABASE_URL` | Postgres connection string (`postgresql://user:pass@host:5432/monye_track`) |
| `PGHOST` / `PGPORT` / `PGUSER` / `PGPASSWORD` / `PGDATABASE` | Used if `DATABASE_URL` is not set |
| `DEFAULT_CURRENCY` | Currency label for new users (default `ج.م`) |

> See [`.env.example`](.env.example) for a template. **Never commit your real `.env`** — it's gitignored.

## 📁 Project Structure

```
src/
├── config.js               # env + database config
├── server.js               # app entry point, middleware & routes wiring
├── db/
│   ├── pool.js             # PostgreSQL connection pool
│   ├── schema.sql          # tables (users, categories, transactions, goals, budgets, sessions)
│   ├── migrate.js          # creates the database & runs the schema
│   └── seed.js             # optional demo data
├── models/                 # data-access layer (SQL queries)
├── services/               # cross-cutting logic (e.g. available balance)
├── middleware/auth.js      # route protection
├── routes/                 # auth, dashboard, transactions, categories, goals, budget
├── utils/helpers.js        # view helpers & budget/goal math
└── views/                  # EJS templates (RTL) + dark-mode-aware layout
public/css/style.css        # styling with CSS variables (light/dark themes)
```

## 🔐 Security Notes

- Passwords are hashed with **bcrypt**.
- In production: set a strong `SESSION_SECRET`, run with `NODE_ENV=production` (enables secure cookies over HTTPS), and use a managed PostgreSQL instance.
- The `.env` file is gitignored and must never be committed.

## 📄 License

[MIT](LICENSE) © Abdullah Mubarak
