import { FRONTEND_ENV } from '../config/env.js';

let authToken = null;
let appMode = FRONTEND_ENV.appMode === 'demo' ? 'demo' : 'live';

export function setApiCredentials({ token, mode }) {
  if (token !== undefined) authToken = token;
  if (mode !== undefined) appMode = mode;
}

export function getApiMode() {
  return appMode;
}

export async function apiRequest(path, { method = 'GET', body = null, isFormData = false } = {}) {
  const headers = {
    'X-App-Mode': appMode,
  };

  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  if (!isFormData && body !== null) {
    headers['Content-Type'] = 'application/json';
  }

  const url = path.startsWith('http') ? path : `${FRONTEND_ENV.apiBaseUrl}${path}`;
  const response = await fetch(url, {
    method,
    headers,
    body: body === null ? undefined : isFormData ? body : JSON.stringify(body),
  });

  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text || 'Unexpected server response.' };
  }

  if (!response.ok) {
    const detailMsg = Array.isArray(data?.details) && data.details.length
      ? `${data.error}: ${data.details.map((d) => d.message).join(', ')}`
      : data?.error || `Request failed (${response.status})`;
    const error = new Error(detailMsg);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}
