# Avya Home Private Limited — CRM System
## Phase 1: Authentication & User Management — COMPLETE

---

## Project Structure

```
avya-home/
├── backend/                  ← Node.js + Express API
│   ├── src/
│   │   ├── app.js            ← Main server entry point
│   │   ├── config/
│   │   │   ├── database.js   ← MySQL connection pool
│   │   │   └── schema.sql    ← All 8 database tables + seed data
│   │   ├── controllers/
│   │   │   ├── authController.js       ← Login, OTP, profile
│   │   │   └── associateController.js  ← Create/manage associates
│   │   ├── middleware/
│   │   │   ├── auth.js       ← JWT authentication
│   │   │   ├── audit.js      ← Audit logging
│   │   │   └── validators.js ← Input validation
│   │   ├── routes/
│   │   │   ├── auth.routes.js
│   │   │   ├── associate.routes.js
│   │   │   └── dashboard.routes.js
│   │   └── utils/
│   │       ├── jwt.js        ← Token generation
│   │       ├── response.js   ← Standard responses
│   │       ├── helpers.js    ← ID generator, TDS calc
│   │       └── email.js      ← Welcome + OTP emails
│   └── .env.example
│
└── frontend/                 ← React + Vite
    ├── src/
    │   ├── App.jsx           ← Routing
    │   ├── main.jsx          ← Entry point
    │   ├── index.css         ← Global styles
    │   ├── context/
    │   │   └── AuthContext.jsx
    │   ├── utils/
    │   │   └── api.js        ← Axios + all API calls
    │   ├── components/
    │   │   └── layout/
    │   │       ├── Layout.jsx
    │   │       ├── Sidebar.jsx
    │   │       └── Topbar.jsx
    │   └── pages/
    │       ├── LoginPage.jsx
    │       ├── ForgotPasswordPage.jsx
    │       ├── DashboardPage.jsx
    │       ├── ProfilePage.jsx
    │       ├── WelcomeLetterPage.jsx
    │       ├── ChangePasswordPage.jsx
    │       ├── DownlinePage.jsx
    │       ├── ReferralTreePage.jsx
    │       ├── AdminAssociatesPage.jsx
    │       └── PlaceholderPages.jsx  ← Phase 2-4 pages
    └── vite.config.js
```

---

## SETUP INSTRUCTIONS — Follow exactly

### Step 1: Install MySQL
Download and install MySQL 8.0 from: https://dev.mysql.com/downloads/
- Remember the root password you set during installation

### Step 2: Create the database
Open MySQL command line or MySQL Workbench and run:
```sql
-- Option A: Command line
mysql -u root -p < backend/src/config/schema.sql

-- Option B: MySQL Workbench
-- Open schema.sql file and run it
```

### Step 3: Setup Backend
```bash
cd avya-home/backend

# Copy environment file
cp .env.example .env

# Edit .env file — change these values:
# DB_PASSWORD=your_mysql_root_password
# JWT_SECRET=any_long_random_string_here
# SMTP_USER=your_gmail (optional — for OTP emails)
# SMTP_PASS=your_gmail_app_password (optional)

# Install dependencies
npm install

# Install nodemon for development
npm install -g nodemon

# Start the backend
npm run dev
```

You should see:
```
✅ Database connected successfully
🏠 Avya Home CRM API running on port 5000
```

### Step 4: Setup Frontend
```bash
# Open a NEW terminal window
cd avya-home/frontend

# Install dependencies
npm install

# Start the frontend
npm run dev
```

Open browser: http://localhost:3000

---

## Default Login Credentials

| Field    | Value         |
|----------|---------------|
| Mobile   | 9999999999    |
| Password | Admin@123     |
| Role     | Super Admin   |

**IMPORTANT: Change this password immediately after first login!**

---

## All API Endpoints — Phase 1

### Authentication
| Method | URL                          | Description              | Auth Required |
|--------|------------------------------|--------------------------|---------------|
| POST   | /api/auth/login              | Login with mobile + pass | No            |
| POST   | /api/auth/logout             | Logout (revoke token)    | Yes           |
| POST   | /api/auth/refresh-token      | Get new access token     | No            |
| POST   | /api/auth/forgot-password    | Send OTP to mobile/email | No            |
| POST   | /api/auth/reset-password     | Reset using OTP          | No            |
| PUT    | /api/auth/change-password    | Change password (logged in) | Yes        |
| GET    | /api/auth/me                 | Get my profile           | Yes           |
| PUT    | /api/auth/me                 | Update my profile        | Yes           |

### Associates (Admin only)
| Method | URL                              | Description             |
|--------|----------------------------------|-------------------------|
| POST   | /api/associates                  | Create new associate    |
| GET    | /api/associates                  | List all associates     |
| GET    | /api/associates/:id              | Get one associate       |
| PUT    | /api/associates/:id              | Update associate        |
| PUT    | /api/associates/:id/reset-password | Reset password        |
| GET    | /api/associates/downline         | My flat downline list   |
| GET    | /api/associates/downline/tree    | My tree structure       |

### Dashboard
| Method | URL             | Description            |
|--------|-----------------|------------------------|
| GET    | /api/dashboard  | Get all dashboard data |

---

## Test API with curl

```bash
# Login
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"mobile":"9999999999","password":"Admin@123"}'

# Get dashboard (replace TOKEN with actual token)
curl http://localhost:5000/api/dashboard \
  -H "Authorization: Bearer TOKEN"

# Create associate
curl -X POST http://localhost:5000/api/associates \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Test User","mobile":"9876543210","password":"Test@1234","commission_pct":5,"role":"associate"}'
```

---

## Phase 1 — What is COMPLETE

- [x] MySQL database with all 8 tables (associates, otps, refresh_tokens, audit_logs, projects, plots, customers, payouts, payout_payments)
- [x] Secure login with JWT access + refresh tokens
- [x] Forgot password with OTP (email or console log in dev mode)
- [x] Change password (logged in)
- [x] Role-based access control (super_admin, manager, associate, sub_associate)
- [x] Create associate (admin only) — auto generates ID (AH10001)
- [x] Welcome email on registration
- [x] Profile edit — all 20+ fields
- [x] Downline tree — recursive unlimited depth
- [x] Flat downline list with pagination and search
- [x] Audit logs — every action recorded
- [x] Rate limiting on login (10 attempts per 15 min)
- [x] React frontend — Login page, Dashboard, Sidebar, all Phase 1 pages
- [x] Referral tree — visual clickable tree
- [x] Welcome letter — printable PDF view

---

## Next Phases

| Phase | What gets built |
|-------|----------------|
| Phase 2 | Projects + Plot inventory + Plot status grid map |
| Phase 3 | Customer booking + Payment recording + Balance tracking |
| Phase 4 | Commission engine + TDS + Payouts + Bonus system |
| Phase 5 | Reports + Excel export + PDF statements |
| Phase 6 | Admin dashboard + Full analytics |

---

## Common Issues & Fixes

**"Database connection failed"**
- Check MySQL is running
- Check DB_PASSWORD in .env matches your MySQL password
- Run schema.sql first

**"Cannot GET /api/..."**
- Make sure backend is running on port 5000
- Check no other service uses port 5000

**Frontend blank screen**
- Check browser console for errors
- Make sure both backend AND frontend are running
- Vite proxy requires backend running on port 5000

**OTP not received**
- In development mode, OTP is printed in the backend console
- Check terminal running `npm run dev` for the OTP
- For real OTP emails, configure SMTP in .env
