'use strict'

async function applicationRoutes(fastify) {
  const { db } = fastify

  // ── GET /api/applications ──────────────────────────────────
  // admin → всі pending; user → власні з будь-яким статусом
  fastify.get('/', { onRequest: [fastify.authenticate] }, async (req) => {
    if (req.user.role === 'admin') {
      const { rows } = await db.query(
        `SELECT pa.*, p.title AS project_title, p.icon AS project_icon,
                u.first_name, u.last_name, u.avatar_color
         FROM project_applications pa
         JOIN projects p ON p.id = pa.project_id
         JOIN users    u ON u.id = pa.user_id
         WHERE pa.status = 'pending'
         ORDER BY pa.applied_at DESC`,
      )
      return rows
    }

    const { rows } = await db.query(
      `SELECT pa.*, p.title AS project_title, p.icon AS project_icon
       FROM project_applications pa
       JOIN projects p ON p.id = pa.project_id
       WHERE pa.user_id = $1
       ORDER BY pa.applied_at DESC`,
      [req.user.id],
    )
    return rows
  })

  // ── GET /api/applications/incoming ─────────────────────────
  // Заявки на розгляді до проєктів, які створив поточний користувач
  fastify.get('/incoming', { onRequest: [fastify.authenticate] }, async (req) => {
    const { rows } = await db.query(
      `SELECT pa.id, pa.project_id, pa.user_id, pa.message, pa.applied_at,
              p.title AS project_title, p.icon AS project_icon, p.icon_bg AS project_icon_bg,
              u.first_name, u.last_name, u.avatar_color
       FROM project_applications pa
       JOIN projects p ON p.id = pa.project_id
       JOIN users    u ON u.id = pa.user_id
       WHERE pa.status = 'pending' AND p.created_by = $1 AND u.is_active = TRUE
       ORDER BY pa.applied_at DESC`,
      [req.user.id],
    )
    return rows
  })

  // ── POST /api/applications — подати заявку ─────────────────
  fastify.post('/', { onRequest: [fastify.authenticate] }, async (req, reply) => {
    const { project_id, message } = req.body ?? {}
    if (!project_id) return reply.badRequest('project_id обовʼязковий')

    const { rows: projects } = await db.query(
      'SELECT status, created_by FROM projects WHERE id = $1',
      [project_id],
    )
    if (!projects[0]) return reply.notFound('Проєкт не знайдено')
    if (['completed', 'archived'].includes(projects[0].status)) {
      return reply.conflict('Проєкт завершено, заявки не приймаються')
    }

    // Перевірка чи вже є учасником
    const { rows: member } = await db.query(
      `SELECT id FROM project_members WHERE project_id = $1 AND user_id = $2 AND is_active = TRUE`,
      [project_id, req.user.id],
    )
    if (member[0]) return reply.conflict('Ви вже є учасником цього проєкту')

    // Один запис на пару «проєкт – користувач». Повторно подати заявку можна,
    // якщо попередню відкликано або учасник після схвалення вийшов із проєкту.
    const { rows } = await db.query(
      `INSERT INTO project_applications (project_id, user_id, message)
       VALUES ($1, $2, $3)
       ON CONFLICT (project_id, user_id) DO UPDATE
         SET status = 'pending', message = EXCLUDED.message, applied_at = NOW(),
             reviewed_by = NULL, reviewed_at = NULL
         WHERE project_applications.status IN ('withdrawn', 'approved')
       RETURNING *`,
      [project_id, req.user.id, message ?? null],
    )
    if (!rows[0]) return reply.conflict('Заявку на цей проєкт вже подано')

    // Нотифікуємо того, хто створив проєкт
    await db.query(
      `INSERT INTO notifications (recipient_id, actor_id, project_id, type, payload)
       VALUES ($1, $2, $3, 'user_joined', $4)`,
      [projects[0].created_by, req.user.id, project_id, JSON.stringify({ action: 'application_submitted' })],
    )

    return reply.code(201).send(rows[0])
  })

  // ── PATCH /api/applications/:id — approve / reject ─────────
  // Рішення приймає той, хто створив проєкт, або адміністратор платформи
  fastify.patch('/:id', { onRequest: [fastify.authenticate] }, async (req, reply) => {
    const { status } = req.body ?? {}
    if (!['approved', 'rejected'].includes(status)) {
      return reply.badRequest('status має бути "approved" або "rejected"')
    }

    const { rows: found } = await db.query(
      `SELECT p.created_by FROM project_applications pa
       JOIN projects p ON p.id = pa.project_id
       WHERE pa.id = $1`,
      [req.params.id],
    )
    if (!found[0]) return reply.notFound('Заявку не знайдено')
    if (found[0].created_by !== req.user.id && req.user.role !== 'admin') {
      return reply.forbidden('Розглядати заявки може лише власник проєкту або адміністратор')
    }

    // Рішення, членство та сповіщення зберігаються разом або не зберігаються зовсім
    const client = await db.connect()
    try {
      await client.query('BEGIN')

      const { rows } = await client.query(
        `UPDATE project_applications
         SET status = $1, reviewed_by = $2, reviewed_at = NOW()
         WHERE id = $3 AND status = 'pending' RETURNING *`,
        [status, req.user.id, req.params.id],
      )
      const application = rows[0]
      if (!application) {
        await client.query('ROLLBACK')
        return reply.conflict('Заявку вже розглянуто')
      }

      if (status === 'approved') {
        await client.query(
          `INSERT INTO project_members (project_id, user_id)
           VALUES ($1, $2)
           ON CONFLICT (project_id, user_id) DO UPDATE SET is_active = TRUE`,
          [application.project_id, application.user_id],
        )
        // Решта учасників дізнається про нового учасника
        await client.query(
          `INSERT INTO notifications (recipient_id, actor_id, project_id, type, payload)
           SELECT user_id, $2, $1, 'user_joined', '{}'::jsonb
           FROM project_members
           WHERE project_id = $1 AND is_active = TRUE AND user_id NOT IN ($2, $3)`,
          [application.project_id, application.user_id, req.user.id],
        )
      }

      // Нотифікуємо заявника про результат
      await client.query(
        `INSERT INTO notifications (recipient_id, actor_id, project_id, type, payload)
         VALUES ($1, $2, $3, 'application_reviewed', $4)`,
        [application.user_id, req.user.id, application.project_id, JSON.stringify({ status })],
      )

      await client.query('COMMIT')
      return application
    } catch (err) {
      await client.query('ROLLBACK')
      throw err
    } finally {
      client.release()
    }
  })

  // ── PATCH /api/applications/:id/withdraw — відкликати заявку
  fastify.patch('/:id/withdraw', { onRequest: [fastify.authenticate] }, async (req, reply) => {
    const { rows } = await db.query(
      `UPDATE project_applications
       SET status = 'withdrawn'
       WHERE id = $1 AND user_id = $2 AND status = 'pending'
       RETURNING *`,
      [req.params.id, req.user.id],
    )
    if (!rows[0]) return reply.notFound('Заявку не знайдено або вона вже розглянута')
    return rows[0]
  })
}

module.exports = applicationRoutes
