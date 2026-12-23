'use strict'

const registerSchema = {
  body: {
    type: 'object',
    required: ['first_name', 'last_name', 'email', 'password'],
    properties: {
      first_name:  { type: 'string', minLength: 1, maxLength: 100 },
      last_name:   { type: 'string', minLength: 1, maxLength: 100 },
      email:       { type: 'string', format: 'email' },
      password:    { type: 'string', minLength: 8 },
      system_role: { type: 'string', enum: ['volunteer', 'admin'] },
    },
    additionalProperties: false,
  },
}

const loginSchema = {
  body: {
    type: 'object',
    required: ['email', 'password'],
    properties: {
      email:    { type: 'string', format: 'email' },
      password: { type: 'string' },
    },
    additionalProperties: false,
  },
}

const forgotPasswordSchema = {
  body: {
    type: 'object',
    required: ['email'],
    properties: {
      email: { type: 'string', format: 'email' },
    },
    additionalProperties: false,
  },
}

const verifyResetTokenSchema = {
  body: {
    type: 'object',
    required: ['token'],
    properties: {
      token: { type: 'string', minLength: 1, maxLength: 200 },
    },
    additionalProperties: false,
  },
}

const resetPasswordSchema = {
  body: {
    type: 'object',
    required: ['token', 'password'],
    properties: {
      token:    { type: 'string', minLength: 1, maxLength: 200 },
      password: { type: 'string', minLength: 8 },
    },
    additionalProperties: false,
  },
}

module.exports = {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  verifyResetTokenSchema,
  resetPasswordSchema,
}
