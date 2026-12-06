import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { buildDemoState, buildDailyChallengesForDate } from './seedData.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '../../data');
const DB_FILE = path.join(DATA_DIR, 'interview-tracker-db.json');

let state = null;

function ensureLoaded() {
  if (state) return state;
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      state = JSON.parse(raw);
      // Ensure all collections exist
      const defaults = buildDemoState();
      for (const key of Object.keys(defaults)) {
        if (state[key] === undefined) {
          state[key] = defaults[key];
        }
      }
      return state;
    }
  } catch (err) {
    console.warn('Initializing fresh database store:', err.message);
  }
  state = buildDemoState();
  persist();
  return state;
}

export function persist() {
  if (!state) return;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(tmpFile, DB_FILE);
  } catch (err) {
    console.error('Failed to persist store:', err.message);
  }
}

export function getDb() {
  return ensureLoaded();
}

export function newId() {
  return crypto.randomUUID();
}

export function getDailyChallenges(dateStr) {
  const targetDate = dateStr || new Date().toISOString().slice(0, 10);
  return buildDailyChallengesForDate(targetDate);
}

export function getOrCreateStreak(userId) {
  const db = getDb();
  let streak = db.user_streaks.find((s) => s.user_id === userId);
  if (!streak) {
    streak = {
      user_id: userId,
      current_streak: 0,
      longest_streak: 0,
      total_points: 0,
      completed_challenge_keys: [],
      badges: [],
      last_active_date: null,
    };
    db.user_streaks.push(streak);
    persist();
  }
  return streak;
}

export function addNotification(userId, title, message, category = 'system') {
  const db = getDb();
  const notif = {
    id: newId(),
    user_id: userId,
    title,
    message,
    category,
    is_read: false,
    created_at: new Date().toISOString(),
  };
  db.notifications.unshift(notif);
  persist();
  return notif;
}

export function deleteUserAccountData(userId) {
  const db = getDb();
  db.users = db.users.filter((u) => u.id !== userId);
  db.resumes = db.resumes.filter((r) => r.user_id !== userId);
  db.interviews = db.interviews.filter((i) => i.user_id !== userId);
  db.skill_progress = db.skill_progress.filter((s) => s.user_id !== userId);
  db.study_plans = db.study_plans.filter((p) => p.user_id !== userId);
  db.study_tasks = db.study_tasks.filter((t) => t.user_id !== userId);
  db.job_applications = db.job_applications.filter((a) => a.user_id !== userId);
  db.star_answers = db.star_answers.filter((a) => a.user_id !== userId);
  db.reflections = db.reflections.filter((r) => r.user_id !== userId);
  db.user_streaks = db.user_streaks.filter((s) => s.user_id !== userId);
  db.notifications = db.notifications.filter((n) => n.user_id !== userId);
  db.bookmarked_questions = db.bookmarked_questions.filter((b) => b.user_id !== userId);
  persist();
}
