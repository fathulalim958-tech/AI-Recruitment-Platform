import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query, withTransaction } from '../db/pool.js';
import { generateSessionToken, hashToken, recordAuditLog, createNotification } from '../middleware/auth.js';
import { dispatchTransactionalEmail } from '../services/email/emailService.js';
import { env } from '../config/env.js';

const registerSchema = z
  .object({
    role: z.enum(['user', 'company']),
    name: z.string().trim().min(2, 'Nama minimal 2 karakter').max(180),
    email: z.string().trim().email('Format email tidak valid').max(255),
    password: z.string().min(8, 'Password minimal 8 karakter').max(128),
    passwordConfirmation: z.string(),
  })
  .refine((d) => d.password === d.passwordConfirmation, {
    path: ['passwordConfirmation'],
    message: 'Konfirmasi password tidak cocok.',
  });

const quickLoginSchema = z.object({
  role: z.enum(['user', 'company']),
});

const loginSchema = z.object({
  email: z.string().trim().email('Format email tidak valid'),
  password: z.string().min(1, 'Password wajib diisi'),
});

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(8, 'Password baru minimal 8 karakter').max(128),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Konfirmasi password baru tidak cocok.',
  });

async function buildAccountPayload(userId, role) {
  const userRes = await query(`SELECT id, email, role, created_at FROM users WHERE id = $1`, [userId]);
  const user = userRes.rows[0];
  if (role === 'user') {
    const profRes = await query(`SELECT * FROM candidate_profiles WHERE user_id = $1`, [userId]);
    return { user, candidateProfile: profRes.rows[0] || null, companyProfile: null };
  }
  const compRes = await query(`SELECT * FROM company_profiles WHERE user_id = $1`, [userId]);
  const settingsRes = compRes.rows[0]
    ? await query(`SELECT * FROM company_settings WHERE company_id = $1`, [compRes.rows[0].id])
    : { rows: [] };
  return {
    user,
    candidateProfile: null,
    companyProfile: compRes.rows[0] || null,
    companySettings: settingsRes.rows[0] || null,
  };
}

export async function register(req, res, next) {
  try {
    const payload = registerSchema.parse(req.body);
    const normalizedEmail = payload.email.toLowerCase();

    const existing = await query(`SELECT id FROM users WHERE email = $1 LIMIT 1`, [normalizedEmail]);
    if (existing.rows.length > 0) {
      return res.status(409).json({
        success: false,
        error: { code: 'EMAIL_EXISTS', message: 'Email tersebut sudah terdaftar. Silakan masuk.' },
      });
    }

    if (payload.role === 'company') {
      const existingCompany = await query(`SELECT id FROM users WHERE role = 'company' LIMIT 1`);
      if (existingCompany.rows.length > 0) {
        return res.status(409).json({
          success: false,
          error: {
            code: 'COMPANY_ALREADY_EXISTS',
            message: 'Platform ini hanya untuk 1 perusahaan. Akun perusahaan sudah terdaftar, silakan masuk.',
          },
        });
      }
    }

    const passwordHash = await bcrypt.hash(payload.password, 12);
    const rawToken = generateSessionToken();
    const tokenHash = hashToken(rawToken);

    const createdUserId = await withTransaction(async (txQuery) => {
      const uRes = await txQuery(
        `INSERT INTO users (email, password_hash, role) VALUES ($1, $2, $3) RETURNING id`,
        [normalizedEmail, passwordHash, payload.role]
      );
      const userId = uRes.rows[0].id;

      if (payload.role === 'user') {
        await txQuery(
          `INSERT INTO candidate_profiles (user_id, full_name, email) VALUES ($1, $2, $3)`,
          [userId, payload.name, normalizedEmail]
        );
      } else {
        const cRes = await txQuery(
          `INSERT INTO company_profiles (user_id, company_name, contact_email, profile_status)
           VALUES ($1, $2, $3, 'active') RETURNING id`,
          [userId, payload.name, normalizedEmail]
        );
        await txQuery(
          `INSERT INTO company_settings (company_id) VALUES ($1)`,
          [cRes.rows[0].id]
        );
      }

      await txQuery(
        `INSERT INTO user_sessions (user_id, token_hash, expires_at)
         VALUES ($1, $2, NOW() + INTERVAL '14 days')`,
        [userId, tokenHash]
      );

      return userId;
    });

    await recordAuditLog({
      actorUserId: createdUserId,
      action: 'AUTH_REGISTER',
      entityType: 'user',
      entityId: createdUserId,
      metadata: { role: payload.role },
    });

    await createNotification({
      userId: createdUserId,
      title: 'Selamat Datang di AI Recruitment!',
      message:
        payload.role === 'company'
          ? 'Lengkapi profil perusahaan Anda dan publikasikan lowongan kerja pertama Anda.'
          : 'Lengkapi profil kandidat atau unggah CV Anda untuk mulai melamar dan berlatih wawancara AI.',
    });

    const account = await buildAccountPayload(createdUserId, payload.role);

    return res.status(201).json({
      success: true,
      data: {
        token: rawToken,
        ...account,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const payload = loginSchema.parse(req.body);
    const normalizedEmail = payload.email.toLowerCase();

    const userRes = await query(
      `SELECT id, email, password_hash, role FROM users WHERE email = $1 LIMIT 1`,
      [normalizedEmail]
    );

    if (userRes.rows.length === 0) {
      return res.status(401).json({
        success: false,
        error: { code: 'INVALID_CREDENTIALS', message: 'Email atau password salah.' },
      });
    }

    const user = userRes.rows[0];
    const valid = await bcrypt.compare(payload.password, user.password_hash);
    if (!valid) {
      return res.status(401).json({
        success: false,
        error: { code: 'INVALID_CREDENTIALS', message: 'Email atau password salah.' },
      });
    }

    const rawToken = generateSessionToken();
    const tokenHash = hashToken(rawToken);

    await query(
      `INSERT INTO user_sessions (user_id, token_hash, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '14 days')`,
      [user.id, tokenHash]
    );

    await recordAuditLog({
      actorUserId: user.id,
      action: 'AUTH_LOGIN',
      entityType: 'user',
      entityId: user.id,
      metadata: { role: user.role },
    });

    const account = await buildAccountPayload(user.id, user.role);

    return res.json({
      success: true,
      data: {
        token: rawToken,
        ...account,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(req, res, next) {
  try {
    if (req.auth?.tokenHash) {
      await query(`DELETE FROM user_sessions WHERE token_hash = $1`, [req.auth.tokenHash]);
      await recordAuditLog({
        actorUserId: req.auth.userId,
        action: 'AUTH_LOGOUT',
        entityType: 'user',
        entityId: req.auth.userId,
      });
    }
    return res.json({ success: true, data: { loggedOut: true } });
  } catch (err) {
    next(err);
  }
}

export async function getMe(req, res, next) {
  try {
    const account = await buildAccountPayload(req.auth.userId, req.auth.role);
    const notifRes = await query(
      `SELECT id, title, message, is_read, created_at
       FROM notifications
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 15`,
      [req.auth.userId]
    );
    return res.json({
      success: true,
      data: {
        ...account,
        notifications: notifRes.rows,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function changePassword(req, res, next) {
  try {
    const payload = changePasswordSchema.parse(req.body);
    const uRes = await query(`SELECT password_hash FROM users WHERE id = $1`, [req.auth.userId]);
    const match = await bcrypt.compare(payload.currentPassword, uRes.rows[0].password_hash);
    if (!match) {
      return res.status(400).json({
        success: false,
        error: { code: 'WRONG_PASSWORD', message: 'Password saat ini tidak sesuai.' },
      });
    }
    const newHash = await bcrypt.hash(payload.newPassword, 12);
    await query(`UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2`, [
      newHash,
      req.auth.userId,
    ]);
    await recordAuditLog({
      actorUserId: req.auth.userId,
      action: 'AUTH_PASSWORD_CHANGED',
      entityType: 'user',
      entityId: req.auth.userId,
    });
    return res.json({ success: true, data: { updated: true } });
  } catch (err) {
    next(err);
  }
}

export async function markNotificationsRead(req, res, next) {
  try {
    await query(`UPDATE notifications SET is_read = TRUE WHERE user_id = $1`, [req.auth.userId]);
    return res.json({ success: true, data: { markedRead: true } });
  } catch (err) {
    next(err);
  }
}

export async function getAuthMeta(_req, res, next) {
  try {
    const compRes = await query(
      `SELECT company_name, industry, description
       FROM company_profiles
       ORDER BY id ASC
       LIMIT 1`
    );
    const hasCompany = compRes.rows.length > 0;
    return res.json({
      success: true,
      data: {
        singleCompanyMode: true,
        hasCompany,
        companyName: hasCompany ? compRes.rows[0].company_name : null,
        industry: hasCompany ? compRes.rows[0].industry : null,
        description: hasCompany ? compRes.rows[0].description : null,
      },
    });
  } catch (err) {
    return next(err);
  }
}

const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Format email tidak valid').max(255),
});

const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(10, 'Token reset tidak valid.'),
    newPassword: z.string().min(8, 'Password baru minimal 8 karakter').max(128),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Konfirmasi password baru tidak cocok.',
  });

export async function forgotPassword(req, res, next) {
  try {
    const payload = forgotPasswordSchema.parse(req.body);
    const normalizedEmail = payload.email.toLowerCase();

    const userRes = await query(`SELECT id, email FROM users WHERE email = $1 LIMIT 1`, [
      normalizedEmail,
    ]);

    if (userRes.rows.length > 0) {
      const user = userRes.rows[0];
      const rawToken = generateSessionToken();
      const tokenHash = hashToken(rawToken);

      await query(`DELETE FROM password_reset_tokens WHERE user_id = $1 AND used_at IS NULL`, [
        user.id,
      ]);
      await query(
        `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
         VALUES ($1, $2, NOW() + INTERVAL '1 hour')`,
        [user.id, tokenHash]
      );

      const baseUrl = (env.CLIENT_ORIGIN || 'http://localhost:3002').replace(/\/+$/, '');
      const resetUrl = `${baseUrl.replace(/\/$/, '')}/?resetToken=${encodeURIComponent(rawToken)}`;

      await dispatchTransactionalEmail({
        to: user.email,
        subject: 'Reset Kata Sandi - AI Recruitment',
        text: `Anda meminta reset kata sandi. Buka tautan berikut (berlaku 1 jam): ${resetUrl}`,
        html: `<p>Anda meminta reset kata sandi untuk akun <strong>AI Recruitment</strong>.</p><p><a href="${resetUrl}">Klik di sini untuk mengatur ulang kata sandi</a> (berlaku 1 jam).</p><p>Jika Anda tidak meminta ini, abaikan email ini.</p>`,
        eventType: 'AUTH_PASSWORD_RESET_REQUEST',
      });

      await recordAuditLog({
        actorUserId: user.id,
        action: 'AUTH_FORGOT_PASSWORD',
        entityType: 'user',
        entityId: user.id,
      });
    }

    return res.json({
      success: true,
      data: {
        message: 'Jika email terdaftar, tautan reset kata sandi telah dikirim.',
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const payload = resetPasswordSchema.parse(req.body);
    const tokenHash = hashToken(payload.token);

    const tokenRes = await query(
      `SELECT id, user_id
       FROM password_reset_tokens
       WHERE token_hash = $1 AND used_at IS NULL AND expires_at > NOW()
       LIMIT 1`,
      [tokenHash]
    );

    if (tokenRes.rows.length === 0) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_RESET_TOKEN',
          message: 'Token reset tidak valid atau sudah kedaluwarsa.',
        },
      });
    }

    const { id: tokenId, user_id: userId } = tokenRes.rows[0];
    const passwordHash = await bcrypt.hash(payload.newPassword, 10);

    await withTransaction(async (txQuery) => {
      await txQuery(`UPDATE users SET password_hash = $1 WHERE id = $2`, [passwordHash, userId]);
      await txQuery(`UPDATE password_reset_tokens SET used_at = NOW() WHERE id = $1`, [tokenId]);
      await txQuery(`DELETE FROM user_sessions WHERE user_id = $1`, [userId]);
    });

    await recordAuditLog({
      actorUserId: userId,
      action: 'AUTH_PASSWORD_RESET',
      entityType: 'user',
      entityId: userId,
    });

    return res.json({
      success: true,
      data: {
        message: 'Kata sandi berhasil diatur ulang. Silakan masuk dengan kata sandi baru.',
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function quickLogin(req, res, next) {
  try {
    const { role } = quickLoginSchema.parse(req.body);

    let userRes = await query(
      `SELECT id, email, role FROM users WHERE role = $1 ORDER BY id ASC LIMIT 1`,
      [role]
    );

    let userId;
    if (userRes.rows.length > 0) {
      userId = userRes.rows[0].id;
    } else {
      const defaultEmail = role === 'company' ? 'hr@perusahaan.local' : 'kandidat@demo.local';
      const defaultName = role === 'company' ? 'PT Teknologi Nusantara' : 'Kandidat Demo';
      const randomPassword = crypto.randomBytes(32).toString('base64url');
      const passwordHash = await bcrypt.hash(randomPassword, 12);

      userId = await withTransaction(async (txQuery) => {
        const uRes = await txQuery(
          `INSERT INTO users (email, password_hash, role) VALUES ($1, $2, $3) RETURNING id`,
          [defaultEmail, passwordHash, role]
        );
        const newId = uRes.rows[0].id;

        if (role === 'user') {
          await txQuery(
            `INSERT INTO candidate_profiles (user_id, full_name, email) VALUES ($1, $2, $3)`,
            [newId, defaultName, defaultEmail]
          );
        } else {
          const cRes = await txQuery(
            `INSERT INTO company_profiles (user_id, company_name, contact_email, industry, profile_status)
             VALUES ($1, $2, $3, 'Teknologi', 'active') RETURNING id`,
            [newId, defaultName, defaultEmail]
          );
          await txQuery(`INSERT INTO company_settings (company_id) VALUES ($1)`, [cRes.rows[0].id]);
        }

        return newId;
      });
    }

    const rawToken = generateSessionToken();
    const tokenHash = hashToken(rawToken);

    await query(
      `INSERT INTO user_sessions (user_id, token_hash, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '14 days')`,
      [userId, tokenHash]
    );

    await recordAuditLog({
      actorUserId: userId,
      action: 'AUTH_QUICK_LOGIN',
      entityType: 'user',
      entityId: userId,
      metadata: { role },
    });

    const account = await buildAccountPayload(userId, role);

    return res.json({
      success: true,
      data: {
        token: rawToken,
        ...account,
      },
    });
  } catch (err) {
    return next(err);
  }
}

