'use strict'

const fp = require('fastify-plugin')

async function authPlugin(fastify) {
  fastify.register(require('@fastify/jwt'), {
    secret: process.env.JWT_SECRET,
    sign: { expiresIn: '7d' },
  })

  // The token lives for 7 days, so the role and the block flag are read from the DB:
  // a demoted or blocked user loses access at once, not when the token expires
  const loadUser = async (request) => {
    await request.jwtVerify()
    const { rows } = await fastify.db.query(
      'SELECT system_role FROM users WHERE id = $1 AND is_active = TRUE',
      [request.user.id],
    )
    request.user = rows[0] ? { ...request.user, role: rows[0].system_role } : null
  }

  // Attach to routes via: { onRequest: [fastify.authenticate] }
  fastify.decorate('authenticate', async function (request, reply) {
    try {
      await loadUser(request)
    } catch (err) {
      // A database failure is not an authorization error
      if (!err.statusCode || err.statusCode >= 500) throw err
      return reply.unauthorized('Необхідна авторизація')
    }
    if (!request.user) return reply.unauthorized('Обліковий запис заблоковано або видалено')
  })

  // Optional auth — attaches user if token present, does not reject
  fastify.decorate('optionalAuth', async function (request) {
    try {
      await loadUser(request)
    } catch {
      // no-op
    }
  })
}

module.exports = fp(authPlugin, { name: 'auth', dependencies: ['db'] })
