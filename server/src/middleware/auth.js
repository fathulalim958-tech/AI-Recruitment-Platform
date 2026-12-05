import crypto from 'crypto';
import { query } from '../db/pool.js';

export function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

export function generateSessionToken() {
  return crypto.randomBytes(32).toString('hex');
}

export async function recordAuditLog({ actorUserId = null, action, entityType, entityId = null, metadata = {} }) {
  try {
    await query(
      `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
       VALUES ($1, $2, $3, $4, $5::jsonb)`,
      [actorUserId, action, entityType, entityId, JSON.stringify(metadata)]
    );
  } catch (err) {
    console.warn('[AuditLog] Failed to write audit log:', err?.message);
  }
}

export async function createNotification({ userId, title, message }) {
  try {
    await query(
      `INSERT INTO notifications (user_id, title, message) VALUES ($1, $2, $3)`,
      [userId, title, message]
    );
  } catch (err) {
    console.warn('[Notification] Failed to create notification:', err?.message);
  }
}

export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    if (!token) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Sesi login diperlukan. Silakan masuk terlebih dahulu.' },
      });
    }

    const tokenHash = hashToken(token);
    const { rows } = await query(
      `SELECT s.id AS session_id, s.expires_at, u.id AS user_id, u.email, u.role
       FROM user_sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = $1 AND s.expires_at > NOW()
       LIMIT 1`,
      [tokenHash]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        error: { code: 'SESSION_EXPIRED', message: 'Sesi telah berakhir. Silakan login kembali.' },
      });
    }

    const user = rows[0];
    req.auth = {
      userId: user.user_id,
      email: user.email,
      role: user.role,
      tokenHash,
    };

    if (user.role === 'user') {
      const candRes = await query(`SELECT id, full_name FROM candidate_profiles WHERE user_id = $1 LIMIT 1`, [user.user_id]);
      req.auth.candidateId = candRes.rows[0]?.id || null;
      req.auth.displayName = candRes.rows[0]?.full_name || user.email;
    } else if (user.role === 'company') {
      const compRes = await query(`SELECT id, company_name FROM company_profiles WHERE user_id = $1 LIMIT 1`, [user.user_id]);
      req.auth.companyId = compRes.rows[0]?.id || null;
      req.auth.displayName = compRes.rows[0]?.company_name || user.email;
    }

    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(allowedRole) {
  return (req, res, next) => {
    if (!req.auth || req.auth.role !== allowedRole) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN_ROLE',
          message: 'Anda tidak memiliki izin akses untuk halaman atau tindakan ini.',
        },
      });
    }
    next();
  };
}
