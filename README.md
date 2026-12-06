# AI Interview Tracker

## 1. What AI Interview Tracker Does
**AI Interview Tracker** is a full-stack AI-powered interview preparation platform built for students, freshers, and software engineers preparing for Technical, Coding, HR, Behavioral, Resume-Based, and Company-Specific interviews.

Core features include:
- **Interactive Adaptive Gemini Interviewer**: Generates role-, skill-, resume-, and job-description-tailored interview questions dynamically and adjusts difficulty turn-by-turn.
- **6-Criterion AI Answer Evaluation**: Evaluates answers across Technical Accuracy, Conceptual Understanding, Completeness, Relevance, Communication Clarity, and Problem Solving with structured JSON validation and transparent AI score disclaimers.
- **Browser-Sandboxed Coding Interviews**: Runs JavaScript test cases safely in a client-side Web Worker with hard timeouts and submits code + results to Gemini for complexity and quality review.
- **Interactive Visual Skill Map & Weakness Detection**: Tracks attempts over time across core engineering competencies (`JavaScript`, `React`, `HTML`, `CSS`, `TypeScript`, `Data Structures`, `Problem Solving`, `Communication`) plus custom topics.
- **Resume Analyzer & Job Description Matcher**: Extracts PDF text, stores resumes in Supabase Storage when configured, compares resumes against Job Descriptions, and creates resume-grounded interview questions.
- **Email OTP Verification with Resend Cooldown**: Supports Supabase email OTP registration verification with a 6-digit OTP input flow, real Supabase resend requests, a 30-second countdown timer, and backend rate limiting.
- **Complete Preparation Workspace**: Personalized AI Coach Recommendations, Study Planner, STAR Answer Builder, Company Prep Tracks, Daily Challenges & Streaks, Job Application Tracker, Post-Interview Reflections, PDF Reports, Dark/Light Mode, and strict separation between Public Visitor, Explicit Demo Mode, and Authenticated Live Mode.

---

## 2. Folder Structure

The project is cleanly separated into an independent React/Vite **`client/`** frontend and an independent Node.js/Express **`server/`** backend:

```text
AI-Interview-Tracker/
├── client/
│   ├── public/                          # Static public assets
│   ├── src/
│   │   ├── assets/                      # Images and bundled static assets
│   │   ├── components/                  # Layout shell (Demo banner, theme toggle) & UI Kit
│   │   ├── config/                      # Frontend VITE_* env reader & Supabase browser client
│   │   ├── context/                     # AuthContext (Supabase OTP + 3-state), ThemeContext, ToastContext
│   │   ├── hooks/
│   │   │   └── useOtpCooldown.js        # 30-second persisted resend cooldown timer hook
│   │   ├── pages/
│   │   │   ├── Auth/
│   │   │   │   ├── AuthPages.jsx        # Login (Candidate + Admin), Sign Up (Confirm Password), Onboarding
│   │   │   │   └── VerifyEmailPage.jsx  # Dedicated Email OTP verification & Resend Code screen
│   │   │   ├── Dashboard/
│   │   │   ├── Interview/
│   │   │   ├── Resume/
│   │   │   ├── AICoach/
│   │   │   ├── Analytics/
│   │   │   ├── StudyPlanner/
│   │   │   ├── JobTracker/
│   │   │   ├── Settings/
│   │   │   └── Admin/
│   │   ├── services/                    # HTTP API client using VITE_API_BASE_URL
│   │   ├── utils/                       # codingSandbox.js (Web Worker), pdfReport.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example                     # Frontend environment variable template
│   ├── index.html
│   ├── package.json                     # Independent frontend dependencies & scripts
│   ├── package-lock.json
│   └── vite.config.js
│
├── server/
│   ├── config/
│   │   ├── runtimeMode.js               # Live vs Demo mode & integration status resolver
│   │   └── supabase.js                  # Modular server-side Supabase client & Storage helpers
│   ├── controllers/
│   │   └── authVerificationController.js # Server-side OTP resend rate limiting & Supabase verification
│   ├── database/
│   │   ├── seedData.js                  # Isolated Demo Mode sample dataset
│   │   └── store.js                     # Local JSON persistence fallback for dev/demo
│   ├── middleware/
│   │   ├── auth.js                      # JWT / Supabase token & email verification guard
│   │   └── errorHandler.js
│   ├── routes/                          # auth, interviews, resumes, ai, workspace, admin
│   ├── services/gemini/                 # Official @google/genai SDK services
│   ├── utils/                           # scoring, security, otpVerification + node:test suites
│   ├── .env.example                     # Backend environment variable template
│   ├── package.json                     # Independent backend dependencies & scripts
│   ├── package-lock.json
│   └── server.js                        # Standalone Express server entry point (default port 5000)
│
├── database/
│   ├── migrations/
│   │   └── 001_initial_schema.sql       # PostgreSQL tables, indexes, RLS & Storage bucket policies
│   └── seed/
│       └── 001_seed_question_bank.sql
│
├── scripts/
│   ├── dev.js                           # Starts both server/ and client/ together from root
│   └── lint.js                          # Pure JS/JSX syntax and import validator
│
├── .gitignore
├── package.json                         # Optional root convenience scripts
└── README.md
```

---

## 3. Prerequisites
- **Node.js 20+** (Node.js 22 LTS recommended)
- **npm 10+** (included with Node.js)

Verify your installation:
```bash
node -v
npm -v
```

---

## 4. Installing Dependencies

### Option A — Install frontend and backend independently
Frontend:
```bash
cd client
npm install
```

Backend:
```bash
cd server
npm install
```

### Option B — Install everything from the project root
```bash
npm install
npm run install:all
```

---

## 5. Configuring Environment Variables

Never commit real `.env` files to version control. Copy the provided `.env.example` templates instead:

### Frontend (`client/.env`)
```bash
cp client/.env.example client/.env
```
```env
VITE_API_BASE_URL=http://localhost:5000
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
```
- `VITE_API_BASE_URL`: URL of your Express backend (`http://localhost:5000` in local two-terminal development).
- `VITE_SUPABASE_URL`: Your Supabase project URL.
- `VITE_SUPABASE_PUBLISHABLE_KEY`: Your Supabase public **Publishable (anon)** key.
- Optional: `VITE_SUPABASE_OTP_LENGTH=6` (defaults to `6`; set to `8` if you changed Supabase's OTP length to 8 digits).

> **Security**: Never place `GEMINI_API_KEY`, `SUPABASE_SECRET_KEY`, or `ADMIN_BOOTSTRAP_PASSCODE` in `client/.env`.

### Backend (`server/.env`)
```bash
cp server/.env.example server/.env
```
```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

SUPABASE_URL=
SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=

GEMINI_API_KEY=
GEMINI_MODEL=

ADMIN_BOOTSTRAP_PASSCODE=
```

---

## 6. Connecting Supabase & Database Migrations

1. Open **https://supabase.com/dashboard** and create or select your project.
2. Go to **Project Settings → API** (or **API Keys**):
   - Copy **Project URL** to `SUPABASE_URL` (`server/.env`) and `VITE_SUPABASE_URL` (`client/.env`).
   - Copy **Publishable / anon key** to `SUPABASE_PUBLISHABLE_KEY` (`server/.env`) and `VITE_SUPABASE_PUBLISHABLE_KEY` (`client/.env`).
   - Copy **Secret / service_role key** to `SUPABASE_SECRET_KEY` (`server/.env` **only**).
3. Open **SQL Editor → New Query** in Supabase, paste the entire contents of `database/migrations/001_initial_schema.sql`, and click **Run**. This creates all tables, Row Level Security (`auth.uid() = user_id`) policies, and the private `resumes` Storage bucket policies.

---

## 7. Configuring Google Gemini AI

1. Visit **https://aistudio.google.com/** and open **Get API key**.
2. Create an API key and paste it into `GEMINI_API_KEY` inside `server/.env`.
3. Optionally set `GEMINI_MODEL` (for example `gemini-2.5-flash` or another supported model alias). All Gemini requests execute exclusively on the Express backend.

---

## 8. How Email OTP Verification & Resend Code Work

### Registration & Verification Flow
1. On **Sign Up** (`/register`), the user enters Full Name, Email, Password, and Confirm Password and clicks **Create Account**.
2. When Supabase is configured, the client calls `supabase.auth.signUp()` which creates the pending account and sends a 6-digit OTP email.
3. The user is redirected to **Verify Your Email Address** (`/verify-email`), displaying their registered email and 6 individual OTP input boxes (supporting auto-advance, full-code paste, and backspace navigation).
4. Unverified users cannot access `/dashboard` or protected workspace routes until OTP verification succeeds (`supabase.auth.verifyOtp({ email, token, type: 'signup' })`).
5. Upon successful verification, the real Supabase session is preserved and the user is routed into onboarding / dashboard.

### How Resend Verification Code Works
1. If the email takes time to arrive or the code expires, clicking **Resend Code** triggers a real Supabase resend request (`supabase.auth.resend({ type: 'signup', email })`) via `POST /api/auth/resend-verification` (or directly via Supabase browser SDK).
2. A **30-second countdown timer** (`Resend available in 00:30`) immediately disables the button, updates every second, prevents simultaneous duplicate requests, and survives page refreshes.
3. The backend enforces per-email cooldown (30s) and burst limits (5 requests / 15 minutes) alongside Supabase's built-in email rate limits, returning clear errors for expired codes, invalid codes, rate limits, or network issues.

### Required Supabase Email Configuration (Important!)
To send a **6-digit OTP code** in your signup verification email:
1. In **Supabase Dashboard → Authentication → Providers → Email**, make sure **Confirm email** is enabled.
2. Go to **Authentication → Email Templates → Confirm signup**.
3. Make sure your template body includes `{{ .Token }}` so users receive the 6-digit code directly in the email (for example: `Your AI Interview Tracker verification code is: {{ .Token }}`).
4. Under **Authentication → URL Configuration**, add `http://localhost:5173` (and your production domain) to **Site URL** and **Redirect URLs**.
5. **Faster Email Delivery (Recommended for Production)**: Supabase's built-in default mailer has strict hourly rate limits and occasional delivery delays. For reliable, instant OTP emails, configure a **Custom SMTP provider** (such as Resend, Postmark, SendGrid, or Brevo) under **Project Settings → Authentication → SMTP Settings**.

---

## 9. Starting Frontend and Backend

### Run independently in two terminals
**Frontend:**
```bash
cd client
npm install
npm run dev
```
Runs Vite at `http://localhost:5173`.

**Backend:**
```bash
cd server
npm install
npm run dev
```
Runs Express API at `http://localhost:5000`.

### Or run both together in one terminal from the root
```bash
npm run dev
```
Starts the Express backend on port `5000` and the Vite frontend on port `3000` (with `/api` automatically proxied to the backend).

### Run backend unit tests & syntax/import lint
```bash
npm test
npm run lint
```

---

## 10. Building for Production

Build the frontend bundle (`client/dist/`):
```bash
cd client
npm run build
npm run preview
```
Or build and run the unified production server from the project root:
```bash
npm run build
npm start
```

---

## 11. Demo Mode & Admin Login
- **Demo Mode**: Starts **only** when clicking **Try Demo** (or visiting `/?demo=1`). Displays a permanent `"DEMO MODE — Sample data, not your personal information."` banner and never touches Supabase or real user records.
- **Direct Admin Login**: Set `ADMIN_BOOTSTRAP_PASSCODE` in `server/.env`, restart the backend, open `/login`, switch to the **Admin Login** tab, and enter your passcode to open `/admin`.
