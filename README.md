# AI Interview Tracker

## 1. Project Overview
**AI Interview Tracker** is a full-stack AI-powered interview preparation platform designed to help students, freshers, and software engineers prepare systematically for Technical, Coding, HR, Behavioral, Resume-Based, and Company-Specific interviews.

Key capabilities include:
- **Interactive Adaptive Gemini Interviewer**: Generates role-, skill-, resume-, and job-description-tailored questions dynamically and adapts difficulty turn-by-turn based on performance.
- **6-Criterion AI Answer Evaluation**: Evaluates answers across Technical Accuracy, Conceptual Understanding, Completeness, Relevance, Communication Clarity, and Problem Solving using strict backend JSON schemas with transparent AI score disclaimers.
- **Browser-Sandboxed Coding Interviews**: Runs JavaScript coding test cases inside an isolated client-side Web Worker with a hard execution timeout, then submits code and real test results to Gemini for complexity and code-quality review.
- **Interactive Visual Skill Map & Weakness Detection**: Tracks longitudinal attempts across core domains (`JavaScript`, `React`, `HTML`, `CSS`, `TypeScript`, `Data Structures`, `Problem Solving`, `Communication`) plus custom interview topics—honestly labeling unassessed skills as `"Not yet assessed"`.
- **Resume Analyzer & Job Description Matcher**: Extracts PDF text, stores resumes in Supabase Storage when configured, audits strengths/gaps, compares against a target Job Description, and generates resume-grounded interview questions.
- **Complete Preparation Workspace**: Includes Personalized AI Coach Recommendations, Study Planner, STAR Answer Builder, Company-Specific Tracks, Daily Challenges & Streaks, Job Application Tracker (Kanban & List), Post-Interview Reflections, Downloadable PDF Reports, Dark/Light Theme Toggle, and strict 3-state separation between Public, Explicit Demo Mode, and Authenticated Live Mode.

---

## 2. Technologies Used
- **Frontend**: React, JavaScript, Vite, Tailwind CSS, React Router DOM, Recharts, Lucide React, Motion (`motion/react`), jsPDF
- **Backend**: Node.js, Express.js, REST APIs, Zod schema validation, Multer, `unpdf`, `express-rate-limit`
- **Database, Auth & Storage**: Supabase PostgreSQL, Supabase Authentication, Supabase Storage (private `resumes` bucket), Row Level Security (RLS)
- **Artificial Intelligence**: Google Gemini API (`@google/genai`) configured exclusively on the backend via `GEMINI_API_KEY` and `GEMINI_MODEL`

---

## 3. Folder Structure
```text
.
├── client/
│   └── .env.example                 # Frontend environment template
├── server/
│   ├── .env.example                 # Backend environment template
│   ├── app.js                       # Express app, CORS, rate limiting, API mounting
│   ├── config/
│   │   ├── runtimeMode.js           # Strict Live vs Demo mode & integration status checks
│   │   └── supabase.js              # Modular Supabase client & Storage helpers
│   ├── db/
│   │   ├── seedData.js              # Clearly isolated Demo Mode seed dataset
│   │   └── store.js                 # Local JSON persistence fallback for dev/demo
│   ├── middleware/
│   │   └── auth.js                  # JWT / Supabase token verification & user isolation
│   ├── routes/
│   │   ├── ai.js                    # Recommendations, weakness diagnosis, code review
│   │   ├── auth.js                  # Register, login, profile/onboarding, explicit Demo entry
│   │   ├── interviews.js            # Adaptive interview engine, evaluation, reports
│   │   ├── resumes.js               # PDF upload, Supabase Storage, JD matching
│   │   └── workspace.js             # Dashboard analytics, planner, STAR, jobs, admin
│   ├── services/gemini/
│   │   ├── client.js                # Official @google/genai SDK wrapper with timeouts & JSON validation
│   │   ├── questionGenerator.js     # Dynamic + adaptive question & coding problem generation
│   │   ├── answerEvaluator.js       # 6-criterion evaluation + coding submission review
│   │   ├── interviewReportGenerator.js
│   │   ├── recommendationsGenerator.js
│   │   ├── resumeAnalyzer.js        # Resume + optional Job Description comparison
│   │   └── ...                      # Follow-up, study plan, STAR coach, weakness analyzer
│   └── utils/
│       ├── scoring.js               # Pure scoring & difficulty adaptation logic
│       ├── runtimeMode.test.js      # Unit tests for Live/Demo/missing-credentials behavior
│       ├── scoring.test.js          # Unit tests for rubric scoring & streaks
│       └── security.test.js         # Unit tests for password hashing, JWT, URL & PDF checks
├── database/
│   └── migrations/
│       └── 001_initial_schema.sql   # PostgreSQL schema, indexes, RLS & Storage bucket policies
├── scripts/
│   └── lint.js                      # JavaScript/JSX syntax and import checker
├── src/
│   ├── main.jsx                     # React entry point
│   ├── App.jsx                      # Client routes and providers
│   ├── config/                      # Frontend env & optional Supabase browser client
│   ├── context/                     # AuthContext (3-state), ThemeContext, ToastContext
│   ├── components/                  # DashboardLayout (Demo banner, theme toggle), UiKit
│   ├── pages/                       # Landing, Auth/Onboarding, Dashboard, Interview, Skills, Resume, etc.
│   └── utils/                       # codingSandbox.js (Web Worker), pdfReport.js
├── server.js                        # Unified Express + Vite dev/production server entry
├── vite.config.js                   # Vite JavaScript/JSX build configuration
├── package.json
├── package-lock.json
└── README.md
```

---

## 4. Requirements & Frontend Setup
1. **Requirements**:
   - **Node.js 20+** (recommended: Node.js 22 LTS)
   - **npm 10+** (bundled with Node.js)
   - Verify installation:
     ```bash
     node -v
     npm -v
     ```
2. Install project dependencies from the workspace root using npm:
   ```bash
   npm install
   ```
3. Copy `client/.env.example` (or root `.env.example`) to `.env` and fill in your public Supabase URL and Publishable Key (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`).

---

## 5. Backend Setup
1. Copy `server/.env.example` (or root `.env.example`) to `.env`.
2. Configure `GEMINI_API_KEY`, `GEMINI_MODEL`, and your Supabase credentials (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`) in the server `.env` file.
3. Never commit `.env` files to Git—only `.env.example` templates are tracked in version control.

---

## 6. How to Create `.env` Files from `.env.example`

### Frontend (`client/.env.example`)
```bash
cp client/.env.example client/.env
```
Variables:
- `VITE_SUPABASE_URL` — Your Supabase project URL
- `VITE_SUPABASE_PUBLISHABLE_KEY` — Your Supabase public Publishable (anon) key
- `VITE_API_BASE_URL` — Backend API URL (e.g., `http://localhost:5000` when running standalone, or leave empty when served from the same origin)

### Backend (`server/.env.example`)
```bash
cp server/.env.example server/.env
```
Variables:
- `PORT=5000` — Backend server port (`3000` when running the unified AI Studio preview server)
- `NODE_ENV=development`
- `SUPABASE_URL` — Your Supabase project URL
- `SUPABASE_PUBLISHABLE_KEY` — Your Supabase Publishable key
- `SUPABASE_SECRET_KEY` — Your Supabase Secret (service role) key (backend-only, NEVER expose to the browser)
- `GEMINI_API_KEY` — Your Google Gemini API key (backend-only, NEVER expose to the browser)
- `GEMINI_MODEL` — Configurable Gemini model name (e.g., `gemini-2.5-flash` or your preferred model)
- `ADMIN_BOOTSTRAP_PASSCODE` — Optional passcode for initial admin role bootstrap
- `CLIENT_URL=http://localhost:5173` — Allowed frontend origin for CORS

---

## 7. Where to Obtain Supabase Credentials
1. Sign in to the Supabase Dashboard at **https://supabase.com/dashboard**.
2. Create a new project (or select an existing project).
3. Go to **Project Settings → API** (or **API Keys**):
   - Copy the **Project URL** into `SUPABASE_URL` and `VITE_SUPABASE_URL`.
   - Copy the **Publishable Key** (anon/public key) into `SUPABASE_PUBLISHABLE_KEY` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
   - Copy the **Secret Key** (service_role key) into `SUPABASE_SECRET_KEY` on the **backend only**.

---

## 8. How to Obtain a Gemini API Key
1. Visit Google AI Studio at **https://aistudio.google.com/**.
2. Sign in with your Google account and open **Get API key**.
3. Click **Create API key**, copy the generated key, and paste it into `GEMINI_API_KEY` in your backend `.env` file.
4. Set `GEMINI_MODEL` to your preferred Gemini model alias (for example `gemini-2.5-flash`). All Gemini API requests run exclusively on the Node.js/Express backend so your key is never exposed in browser code.

---

## 9. Database Migrations
1. Open your project in **https://supabase.com/dashboard**.
2. Navigate to **SQL Editor → New Query**.
3. Copy the entire contents of `database/migrations/001_initial_schema.sql` and run it.
4. This creates all required tables (`profiles`, `interviews`, `interview_questions`, `interview_answers`, `interview_reports`, `resumes`, `resume_analyses`, `skill_progress`, `study_plans`, `study_tasks`, `job_applications`, `interview_rounds`, `user_achievements`, `question_bank`, `bookmarked_questions`, `daily_challenges`, `user_streaks`, `post_interview_reflections`, `notifications`), indexes, strict `auth.uid() = user_id` Row Level Security (RLS) policies, and the private `resumes` Storage bucket with per-user Storage RLS policies.

---

## 10. Supabase Authentication Configuration
1. In **https://supabase.com/dashboard**, go to **Authentication → Providers**.
2. Enable **Email** sign-in (and optionally adjust Email Confirmation settings for local development).
3. Under **Authentication → URL Configuration**, add your local frontend URL (e.g., `http://localhost:5173` or `http://localhost:3000`) and your production deployment URL to **Site URL** and **Redirect URLs**.

---

## 11. Running Locally & Production Builds
Install dependencies:
```bash
npm install
```
Run the unified development server (Express backend API + Vite React frontend):
```bash
npm run dev
```
Or run with automatic Node file watching during backend edits:
```bash
npm run dev:server
```
Or run the standalone Vite frontend dev server:
```bash
npm run dev:frontend
```
Run JavaScript syntax/import validation and unit tests (native Node.js test runner):
```bash
npm run lint
npm test
```
Create a production build and preview/start it:
```bash
npm run build
npm run preview
```
Run the full production server (serves `dist/` + `/api/*` routes):
```bash
NODE_ENV=production npm start
```

---

## 12. Demo Mode Functionality
- **Public Visitor State**: Unauthenticated visitors see only the public landing page with illustrative feature previews—never fake personal accounts or fake user history. Attempting to open any protected route redirects to `/login`.
- **Explicit Demo Mode**: Demo Mode starts **only** when a user explicitly clicks **"Try Demo"** (or visits `/?demo=1`).
- **Clear Visual Separation**: Demo Mode displays a permanent banner: `"DEMO MODE — Sample data, not your personal information."` with **Create Account** and **Exit Demo** buttons.
- **Zero Contamination**: Demo data is never inserted into Supabase and is never copied when a user registers a personal account.

---

## 13. Live Mode Configuration
- Registering or logging into a personal account puts the app in **Live Mode**.
- Brand-new user accounts start completely clean (`0` interviews, `0` fake scores, Skill Map nodes labeled `"Not yet assessed"`, empty AI Coach history).
- All interview generation, 6-criterion evaluation, end-of-interview reports, resume analysis, and recommendations run live through Google Gemini on the backend.
- If `GEMINI_API_KEY` is missing in Live Mode, the backend returns HTTP `503` (`GEMINI_NOT_CONFIGURED`) with a clear configuration message rather than silently substituting mock AI output.

---

## 14. Deployment Instructions
1. Provision a Supabase project and run `database/migrations/001_initial_schema.sql`.
2. Deploy the application (Node.js/Express backend + built Vite frontend, or separate frontend on Vercel/Netlify and backend on Render/Railway/Cloud Run).
3. Set all environment variables from `client/.env.example` and `server/.env.example` in your hosting provider's secret/environment panel:
   - Never expose `GEMINI_API_KEY` or `SUPABASE_SECRET_KEY` to the frontend build.
   - Set `CLIENT_URL` on the backend to your deployed frontend origin.
   - Set `VITE_API_BASE_URL` on the frontend if the backend runs on a separate domain.
4. Build with `npm run build` and start the production server with `npm start`.
