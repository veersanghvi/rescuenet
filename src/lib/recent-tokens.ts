export type RecentCaseToken = {
  id: string;
  token: string;
  species: string;
  location: string;
  createdAt: string;
};

const CASE_TOKENS_KEY = "rescuenear.recent_cases";
const LF_TOKENS_KEY = "rescuenear.lf_tokens";
const SESSION_KEY = "report_session_id";

export function getOrCreateReportSessionId(): string {
  if (typeof window === "undefined") return "";
  try {
    const existing = localStorage.getItem(SESSION_KEY);
    if (existing) return existing;
    const created = crypto.randomUUID();
    localStorage.setItem(SESSION_KEY, created);
    return created;
  } catch {
    return "";
  }
}

export function getReportSessionId(): string {
  if (typeof window === "undefined") return "";
  try {
    return localStorage.getItem(SESSION_KEY) || "";
  } catch {
    return "";
  }
}

export function getRecentCaseTokens(): RecentCaseToken[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CASE_TOKENS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRecentCaseToken(entry: RecentCaseToken): void {
  if (typeof window === "undefined") return;
  try {
    const list = getRecentCaseTokens().filter((x) => x.token !== entry.token);
    list.unshift(entry);
    localStorage.setItem(CASE_TOKENS_KEY, JSON.stringify(list.slice(0, 10)));
  } catch {
    // ignore storage errors
  }
}

export function saveLostFoundToken(id: string, token: string): void {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(LF_TOKENS_KEY);
    const map: Record<string, string> = raw ? JSON.parse(raw) : {};
    map[id] = token;
    localStorage.setItem(LF_TOKENS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function getLostFoundToken(id: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(LF_TOKENS_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, string>;
    return typeof map[id] === "string" ? map[id] : null;
  } catch {
    return null;
  }
}
