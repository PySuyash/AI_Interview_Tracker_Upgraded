import { useState, useEffect, useCallback } from 'react';

const STORAGE_PREFIX = 'ai_it_otp_cooldown_until:';

function getStorageKey(email) {
  const normalized = String(email || '').trim().toLowerCase();
  return normalized ? `${STORAGE_PREFIX}${normalized}` : `${STORAGE_PREFIX}default`;
}

function readRemainingSeconds(email) {
  try {
    const raw = window.sessionStorage.getItem(getStorageKey(email));
    if (!raw) return 0;
    const expiresAt = Number(raw);
    if (!Number.isFinite(expiresAt)) return 0;
    const diff = Math.ceil((expiresAt - Date.now()) / 1000);
    if (diff <= 0) {
      window.sessionStorage.removeItem(getStorageKey(email));
      return 0;
    }
    return diff;
  } catch {
    return 0;
  }
}

export function formatCountdown(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const mins = String(Math.floor(safe / 60)).padStart(2, '0');
  const secs = String(safe % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

/**
 * Manages the 30-second resend cooldown timer, persisted across page refreshes
 * via sessionStorage (stores only expiry timestamp, never passwords or OTPs).
 */
export function useOtpCooldown(email, defaultSeconds = 30) {
  const [secondsLeft, setSecondsLeft] = useState(() => readRemainingSeconds(email));

  useEffect(() => {
    setSecondsLeft(readRemainingSeconds(email));
  }, [email]);

  useEffect(() => {
    if (secondsLeft <= 0) return undefined;
    const interval = window.setInterval(() => {
      const next = readRemainingSeconds(email);
      setSecondsLeft(next);
      if (next <= 0) {
        window.clearInterval(interval);
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [email, secondsLeft > 0]);

  const startCooldown = useCallback(
    (seconds = defaultSeconds) => {
      const duration = Math.max(1, Math.floor(Number(seconds) || defaultSeconds));
      const expiresAt = Date.now() + duration * 1000;
      try {
        window.sessionStorage.setItem(getStorageKey(email), String(expiresAt));
      } catch {
        // Ignore storage errors in restricted environments
      }
      setSecondsLeft(duration);
    },
    [email, defaultSeconds]
  );

  const clearCooldown = useCallback(() => {
    try {
      window.sessionStorage.removeItem(getStorageKey(email));
    } catch {
      // Ignore storage errors
    }
    setSecondsLeft(0);
  }, [email]);

  return {
    secondsLeft,
    isCoolingDown: secondsLeft > 0,
    formattedTime: formatCountdown(secondsLeft),
    startCooldown,
    clearCooldown,
  };
}
