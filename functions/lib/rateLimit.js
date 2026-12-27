const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 3;
// Enough for any honest burst; beyond it a flood of addresses can't grow the
// instance's memory without bound.
const MAX_TRACKED = 10_000;

// Per-instance in-memory limiter. Scaleway scales to zero on idle, so this
// resets on cold start — weaker than it was on Supabase, but still blunts
// rapid-fire abuse within a warm instance.
const ipRequests = new Map();

function makeRoom(now) {
  for (const [ip, entry] of ipRequests) {
    if (now >= entry.resetAt) ipRequests.delete(ip);
  }
  // Still full of live entries: forget the oldest (a Map iterates in insertion order).
  for (const ip of ipRequests.keys()) {
    if (ipRequests.size < MAX_TRACKED) break;
    ipRequests.delete(ip);
  }
}

export function isRateLimited(ip) {
  const now = Date.now();
  const entry = ipRequests.get(ip);

  if (!entry || now >= entry.resetAt) {
    if (!entry && ipRequests.size >= MAX_TRACKED) makeRoom(now);
    ipRequests.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }

  entry.count += 1;
  return entry.count > MAX_REQUESTS_PER_WINDOW;
}

export const trackedCount = () => ipRequests.size;

function header(event, name) {
  const headers = event?.headers ?? {};
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === name && typeof value === 'string') return value;
  }
  return '';
}

/**
 * The visitor's address. X-Envoy-External-Address is written by Scaleway's
 * edge from the connection itself, and a forged one is overwritten (checked on
 * the admin container, see admin-portal scripts/create-container.sh). The left-most
 * X-Forwarded-For entry is whatever the client sent, so it only counts when
 * the edge header is missing.
 */
export function clientIp(event) {
  const edge = header(event, 'x-envoy-external-address').trim();
  if (edge) return edge;
  return header(event, 'x-forwarded-for').split(',')[0].trim() || 'unknown';
}
