const WINDOW_MS = 15 * 60 * 1000; // 15 minutes

type LimitResult = {
  allowed: boolean;
  retryAfterMs: number;
};

const requestMap = new Map<string, number>();

function normalize(value: string) {
  return value.trim().toLowerCase();
}

function cleanupExpired(now: number) {
  for (const [key, timestamp] of requestMap.entries()) {
    if (now - timestamp >= WINDOW_MS) {
      requestMap.delete(key);
    }
  }
}

export function checkTransactionalRequestLimit(action: string, identity: string, windowMs = WINDOW_MS): LimitResult {
  const now = Date.now();
  cleanupExpired(now);

  const key = `${normalize(action)}:${normalize(identity)}`;
  const previous = requestMap.get(key);

  if (previous && now - previous < windowMs) {
    return {
      allowed: false,
      retryAfterMs: windowMs - (now - previous),
    };
  }

  requestMap.set(key, now);
  return { allowed: true, retryAfterMs: 0 };
}

export function getTransactionalRetryMessage() {
  return "Please wait 15 minutes before sending this request again.";
}
