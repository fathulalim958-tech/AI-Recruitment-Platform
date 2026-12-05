import { env, isValidGroqApiKey } from '../../config/env.js';

/**
 * Safely format an API key identifier showing ONLY its 1-based pool index
 * and last 4 characters. Never exposes the full key.
 */
export function maskApiKey(key, index) {
  const safeStr = typeof key === 'string' ? key.trim() : '';
  const suffix = safeStr.length >= 8 ? safeStr.slice(-4) : '****';
  return `Key #${index + 1} (...${suffix})`;
}

/**
 * Centralized Groq Multi-API Key Pool Manager.
 * Implements Round-Robin load distribution with automatic cooldown and
 * transparent request failover on HTTP 429, quota exhaustion, and 401/403 errors.
 */
export class GroqKeyPool {
  constructor(keys = [], options = {}) {
    const uniqueValidKeys = [
      ...new Set(
        (Array.isArray(keys) ? keys : [])
          .map((k) => String(k || '').trim())
          .filter(isValidGroqApiKey)
      ),
    ];

    this.rateLimitCooldownMs = options.rateLimitCooldownMs ?? 60_000;
    this.quotaCooldownMs = options.quotaCooldownMs ?? 120_000;
    this.authCooldownMs = options.authCooldownMs ?? 300_000;
    this.nowFn = options.nowFn ?? (() => Date.now());
    this.logger = options.logger ?? console;
    this.rrIndex = 0;

    this.entries = uniqueValidKeys.map((key, index) => ({
      index,
      key,
      suffix: key.length >= 8 ? key.slice(-4) : '****',
      label: maskApiKey(key, index),
      cooldownUntil: 0,
      cooldownReason: null,
      wasCoolingDown: false,
      totalRequests: 0,
      totalFailures: 0,
    }));
  }

  hasKeys() {
    return this.entries.length > 0;
  }

  size() {
    return this.entries.length;
  }

  _refreshExpiredCooldowns(now) {
    for (const entry of this.entries) {
      if (entry.cooldownUntil > 0 && now >= entry.cooldownUntil) {
        entry.cooldownUntil = 0;
        entry.cooldownReason = null;
        if (entry.wasCoolingDown) {
          entry.wasCoolingDown = false;
          this.logger.info?.(
            `[GroqKeyPool] ${entry.label} cooldown expired; restored to active rotation.`
          );
        }
      }
    }
  }

  /**
   * Classify whether a non-2xx Groq HTTP response is caused by a key-level
   * failure (rate limit, quota exhausted, or auth/permission error) that warrants
   * placing the key into cooldown and retrying on the next key.
   */
  classifyFailure(status, errMsg = '', errCode = '', headers = null) {
    const combined = `${errCode || ''} ${errMsg || ''}`;

    if (
      status === 401 ||
      status === 403 ||
      /invalid_api_key|api[_\s-]?key.*(invalid|expired|revoked)|unauthorized|organization_restricted|permission_denied/i.test(
        combined
      )
    ) {
      return {
        rotatable: true,
        reason: 'AUTH_ERROR',
        cooldownMs: this.authCooldownMs,
      };
    }

    if (
      status === 402 ||
      /insufficient_quota|quota[_\s-]?exceeded|spend_limit|billing_hard_limit/i.test(combined)
    ) {
      return {
        rotatable: true,
        reason: 'QUOTA_EXCEEDED',
        cooldownMs: this.quotaCooldownMs,
      };
    }

    if (
      status === 429 ||
      /rate[_\s-]?limit|too many requests|tokens per (minute|day)|requests per (minute|day)/i.test(
        combined
      )
    ) {
      let cooldownMs = this.rateLimitCooldownMs;
      const retryAfterRaw = headers?.get?.('retry-after');
      if (retryAfterRaw !== null && retryAfterRaw !== undefined) {
        const retrySeconds = Number(retryAfterRaw);
        if (Number.isFinite(retrySeconds) && retrySeconds * 1000 > cooldownMs) {
          cooldownMs = Math.min(retrySeconds * 1000, 300_000);
        }
      }
      return {
        rotatable: true,
        reason: 'RATE_LIMIT',
        cooldownMs,
      };
    }

    return {
      rotatable: false,
      reason: null,
      cooldownMs: 0,
    };
  }

  markCooldown(entry, reason, cooldownMs) {
    const now = this.nowFn();
    entry.cooldownUntil = now + cooldownMs;
    entry.cooldownReason = reason;
    entry.wasCoolingDown = true;
    entry.totalFailures += 1;
  }

  /**
   * Select the next key using Round-Robin across active (non-cooldown) keys.
   * Skips keys already attempted during the current request (`triedIndices`).
   */
  pickNextEntry(triedIndices = new Set()) {
    const count = this.entries.length;
    if (count === 0) return null;

    const now = this.nowFn();
    this._refreshExpiredCooldowns(now);

    for (let offset = 0; offset < count; offset++) {
      const idx = (this.rrIndex + offset) % count;
      const entry = this.entries[idx];
      if (!triedIndices.has(idx) && now >= entry.cooldownUntil) {
        this.rrIndex = (idx + 1) % count;
        return entry;
      }
    }

    // Best-effort single attempt if all keys are currently in cooldown at request start
    if (triedIndices.size === 0) {
      let earliest = null;
      for (const entry of this.entries) {
        if (entry.cooldownReason === 'AUTH_ERROR') continue;
        if (!earliest || entry.cooldownUntil < earliest.cooldownUntil) {
          earliest = entry;
        }
      }
      if (!earliest) {
        earliest = this.entries.reduce((min, cur) =>
          cur.cooldownUntil < min.cooldownUntil ? cur : min
        );
      }

      this.rrIndex = (earliest.index + 1) % count;
      const remainingSec = Math.max(1, Math.ceil((earliest.cooldownUntil - now) / 1000));
      this.logger.warn?.(
        `[GroqKeyPool] All ${count} key(s) are in cooldown; attempting ${earliest.label} (${remainingSec}s cooldown remaining).`
      );
      return earliest;
    }

    return null;
  }

  /**
   * Execute an HTTP request against Groq using Round-Robin key selection and
   * automatic failover to the next active key on 429 / quota / 401 / 403 errors.
   */
  async fetchWithRotation({ context = 'groq', requestFn }) {
    if (!this.hasKeys()) {
      return {
        ok: false,
        reason: 'NO_API_KEY',
        error: 'GROQ_API_KEYS / GROQ_API_KEY is not configured on the server.',
      };
    }

    const triedIndices = new Set();
    let entry = this.pickNextEntry(triedIndices);
    let lastStatus = 500;
    let lastErrPayload = {};
    let lastErrMsg = 'No available Groq API keys.';
    let lastFailureReason = null;

    while (entry) {
      triedIndices.add(entry.index);
      entry.totalRequests += 1;

      const response = await requestFn(entry.key);

      if (response.ok) {
        return {
          ok: true,
          response,
          keyMeta: {
            index: entry.index + 1,
            label: entry.label,
          },
        };
      }

      const errPayload = await response.json().catch(() => ({}));
      const errMsg =
        errPayload?.error?.message ||
        errPayload?.message ||
        response.statusText ||
        `HTTP ${response.status}`;
      const errCode = errPayload?.error?.code || errPayload?.error?.type || '';

      const classification = this.classifyFailure(
        response.status,
        errMsg,
        errCode,
        response.headers
      );

      if (!classification.rotatable) {
        return {
          ok: false,
          reason: 'HTTP_ERROR',
          status: response.status,
          errPayload,
          errMsg,
          keyMeta: {
            index: entry.index + 1,
            label: entry.label,
          },
        };
      }

      this.markCooldown(entry, classification.reason, classification.cooldownMs);
      lastStatus = response.status;
      lastErrPayload = errPayload;
      lastErrMsg = errMsg;
      lastFailureReason = classification.reason;

      const cooldownSec = Math.round(classification.cooldownMs / 1000);
      const nextEntry = this.pickNextEntry(triedIndices);

      if (nextEntry) {
        this.logger.warn?.(
          `[GroqKeyPool] ${entry.label} encountered ${classification.reason} (HTTP ${response.status}) on ${context}; cooldown ${cooldownSec}s. Switching to ${nextEntry.label}.`
        );
      } else {
        this.logger.warn?.(
          `[GroqKeyPool] ${entry.label} encountered ${classification.reason} (HTTP ${response.status}) on ${context}; cooldown ${cooldownSec}s. No active backup keys remaining in pool.`
        );
      }

      entry = nextEntry;
    }

    return {
      ok: false,
      reason: 'ALL_KEYS_FAILED',
      lastFailureReason,
      status: lastStatus,
      errPayload: lastErrPayload,
      errMsg: lastErrMsg,
    };
  }

  /**
   * Return non-sensitive pool statistics for health checks and diagnostics.
   */
  getStats() {
    const now = this.nowFn();
    this._refreshExpiredCooldowns(now);
    const activeKeys = this.entries.filter((e) => now >= e.cooldownUntil).length;

    return {
      totalKeys: this.entries.length,
      activeKeys,
      coolingDownKeys: this.entries.length - activeKeys,
      nextRoundRobinKeyIndex: this.entries.length > 0 ? this.rrIndex + 1 : null,
      keys: this.entries.map((e) => ({
        keyIndex: e.index + 1,
        maskedKey: `...${e.suffix}`,
        status: now >= e.cooldownUntil ? 'active' : 'cooldown',
        cooldownRemainingSeconds:
          now < e.cooldownUntil ? Math.ceil((e.cooldownUntil - now) / 1000) : 0,
        lastCooldownReason: e.cooldownReason,
        totalRequests: e.totalRequests,
        totalFailures: e.totalFailures,
      })),
    };
  }
}

export const groqKeyPool = new GroqKeyPool(env.GROQ_API_KEYS, {
  rateLimitCooldownMs: env.GROQ_KEY_COOLDOWN_MS,
});
