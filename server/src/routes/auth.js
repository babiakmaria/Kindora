'use strict'

const crypto = require('crypto')
const bcrypt = require('bcrypt')
const {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  verifyResetTokenSchema,
  resetPasswordSchema,
} = require('../schemas/auth')
const { sendPasswordResetEmail } = require('../utils/mailer')

// Palette shared with the frontend — matches PRESET_COLORS used for member avatars
const AVATAR_COLORS = [
  '#FF6B9D', '#4CAF7D', '#8B5CF6', '#F59E0B', '#06B6D4',
  '#10B981', '#F97316', '#6366F1', '#EC4899', '#14B8A6',
]
const randomAvatarColor = () => AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)]

// Only the hash is stored, so a leaked table does not give working reset links
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex')

const RESET_ERRORS = {
  invalid: 'Недійсне посилання для відновлення пароля',
  used:    'Це посилання вже було використано',
  expired: 'Термін дії посилання минув',
}

async function authRoutes(fastify) {
  const { db } = fastify

  // POST /api/auth/register
  // Everyone starts as a volunteer (the column default). Only an admin can change
  // the role later, see PATCH /api/users/:id.
  fastify.post('/register', { schema: registerSchema }, async (req, reply) => {
    const { first_name, last_name, email, password } = req.body

    const existing = await db.query('SELECT id FROM users WHERE email = $1', [email])
    if (existing.rows.length) {
      return reply.conflict('Email вже використовується')
    }

    const password_hash = await bcrypt.hash(password, 12)
    const avatar_color  = randomAvatarColor()

    const { rows } = await db.query(
      `INSERT INTO users (first_name, last_name, email, password_hash, avatar_color, agreed_terms)
       VALUES ($1, $2, $3, $4, $5, TRUE)
       RETURNING id, first_name, last_name, email, system_role, avatar_color, joined_at`,
      [first_name, last_name, email, password_hash, avatar_color],
    )

    const user = rows[0]
    const token = fastify.jwt.sign({ id: user.id, role: user.system_role })
    return reply.code(201).send({ token, user })
  })

  // POST /api/auth/login
  fastify.post('/login', { schema: loginSchema }, async (req, reply) => {
    const { email, password } = req.body

    const { rows } = await db.query(
      `SELECT id, first_name, last_name, email, password_hash, system_role, avatar_color
       FROM users WHERE email = $1 AND is_active = TRUE`,
      [email],
    )

    const user = rows[0]
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return reply.unauthorized('Невірний email або пароль')
    }

    const token = fastify.jwt.sign({ id: user.id, role: user.system_role })
    const { password_hash: _, ...safeUser } = user
    return { token, user: safeUser }
  })

  // GET /api/auth/me
  fastify.get('/me', { onRequest: [fastify.authenticate] }, async (req) => {
    const { rows } = await db.query('SELECT * FROM user_stats WHERE id = $1', [req.user.id])
    return rows[0]
  })

  // Returns 'valid' | 'expired' | 'used' | 'invalid'
  const getResetTokenStatus = async (token) => {
    const { rows } = await db.query(
      `SELECT t.used_at IS NOT NULL AS used, t.expires_at <= NOW() AS expired
       FROM password_reset_tokens t
       JOIN users u ON u.id = t.user_id AND u.is_active = TRUE
       WHERE t.token = $1`,
      [hashToken(token)],
    )
    if (!rows[0])        return 'invalid'
    if (rows[0].used)    return 'used'
    if (rows[0].expired) return 'expired'
    return 'valid'
  }

  // Creates a token and emails the link. Runs after the response is sent.
  const issueResetToken = async (email, log) => {
    const { rows } = await db.query(
      `SELECT u.id, u.first_name, u.email,
              EXISTS (
                SELECT 1 FROM password_reset_tokens t
                WHERE t.user_id = u.id AND t.created_at > NOW() - INTERVAL '1 minute'
              ) AS sent_recently
       FROM users u
       WHERE LOWER(u.email) = LOWER($1) AND u.is_active = TRUE
       ORDER BY (u.email = $1) DESC
       LIMIT 1`,
      [email],
    )
    const user = rows[0]
    // At most one email per minute, so the form cannot be used to flood a mailbox
    if (!user || user.sent_recently) return

    const token = crypto.randomBytes(32).toString('hex')

    // Only the latest link works
    await db.query(
      'UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL',
      [user.id],
    )
    await db.query(
      `INSERT INTO password_reset_tokens (user_id, token, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '24 hours')`,
      [user.id, hashToken(token)],
    )

    // The token goes after "#": browsers do not send that part to any server
    const clientUrl = (process.env.CLIENT_URL || 'http://localhost:3000').replace(/\/$/, '')
    await sendPasswordResetEmail({
      to:        user.email,
      firstName: user.first_name,
      link:      `${clientUrl}/#reset-password=${token}`,
      log,
    })
  }

  // POST /api/auth/forgot-password  { email }
  // The answer is the same (and equally fast) whether or not the account exists.
  fastify.post('/forgot-password', { schema: forgotPasswordSchema }, async (req) => {
    issueResetToken(req.body.email, req.log).catch((err) => {
      req.log.error(err, 'Не вдалося надіслати лист для відновлення пароля')
    })
    return { sent: true }
  })

  // POST /api/auth/reset-password/verify  { token }
  // POST keeps the token out of URLs and server logs.
  fastify.post('/reset-password/verify', { schema: verifyResetTokenSchema }, async (req) => {
    return { status: await getResetTokenStatus(req.body.token) }
  })

  // POST /api/auth/reset-password  { token, password }
  fastify.post('/reset-password', { schema: resetPasswordSchema }, async (req, reply) => {
    const { token, password } = req.body

    const status = await getResetTokenStatus(token)
    if (status !== 'valid') return reply.badRequest(RESET_ERRORS[status])

    const password_hash = await bcrypt.hash(password, 12)

    const client = await db.connect()
    try {
      await client.query('BEGIN')
      // Conditions are checked again here: of two parallel requests only one succeeds
      const { rows } = await client.query(
        `UPDATE password_reset_tokens SET used_at = NOW()
         WHERE token = $1 AND used_at IS NULL AND expires_at > NOW()
         RETURNING user_id`,
        [hashToken(token)],
      )
      if (!rows[0]) {
        await client.query('ROLLBACK')
        return reply.badRequest(RESET_ERRORS.used)
      }
      await client.query('UPDATE users SET password_hash = $1 WHERE id = $2', [password_hash, rows[0].user_id])
      await client.query('COMMIT')
    } catch (err) {
      await client.query('ROLLBACK')
      throw err
    } finally {
      client.release()
    }

    return { success: true }
  })
}

module.exports = authRoutes
