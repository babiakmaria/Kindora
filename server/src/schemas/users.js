'use strict'

const updateUserSchema = {
  params: {
    type: 'object',
    properties: { id: { type: 'string', format: 'uuid' } },
  },
  body: {
    type: 'object',
    minProperties: 1,
    properties: {
      system_role: { type: 'string', enum: ['volunteer', 'admin'] },
      is_active:   { type: 'boolean' },
    },
    additionalProperties: false,
  },
}

module.exports = { updateUserSchema }
