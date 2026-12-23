'use strict'

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

let transport = null

// Created on first use, so the server also starts without SMTP settings
const getTransport = () => {
  if (!transport) {
    const nodemailer = require('nodemailer')
    const port = Number(process.env.SMTP_PORT) || 587
    transport = nodemailer.createTransport({
      host:   process.env.SMTP_HOST,
      port,
      secure: port === 465, // other ports upgrade to TLS via STARTTLS
      auth:   process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    })
  }
  return transport
}

const sendPasswordResetEmail = async ({ to, firstName, link, log }) => {
  if (!process.env.SMTP_HOST) {
    if (process.env.NODE_ENV === 'development') {
      // No mail server on a developer machine: show the link in the terminal
      log.warn(`SMTP не налаштовано. Посилання для відновлення пароля (${to}): ${link}`)
      return
    }
    throw new Error('SMTP_HOST не задано, лист не надіслано')
  }

  await getTransport().sendMail({
    from:    process.env.MAIL_FROM || process.env.SMTP_USER,
    to,
    subject: 'Відновлення пароля Kindora',
    text: [
      `Вітаємо, ${firstName}!`,
      '',
      'Щоб задати новий пароль у Kindora, відкрийте посилання:',
      link,
      '',
      'Воно чинне 24 години і працює один раз.',
      'Якщо ви не просили змінити пароль, просто проігноруйте цей лист.',
    ].join('\n'),
    html: `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#1A1A2E">
        <h2 style="margin:0 0 16px">Відновлення пароля</h2>
        <p>Вітаємо, ${escapeHtml(firstName)}!</p>
        <p>Щоб задати новий пароль у Kindora, натисніть кнопку:</p>
        <p style="margin:24px 0">
          <a href="${escapeHtml(link)}" style="background:#FF6B9D;color:#fff;text-decoration:none;padding:12px 24px;border-radius:12px;font-weight:bold;display:inline-block">Задати новий пароль</a>
        </p>
        <p style="font-size:13px;color:#6B7280">Посилання чинне 24 години і працює один раз. Якщо ви не просили змінити пароль, просто проігноруйте цей лист.</p>
      </div>`,
  })
}

module.exports = { sendPasswordResetEmail }
