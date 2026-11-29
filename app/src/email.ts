import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import nodemailer from 'nodemailer'

/**
 * E-Mail-Versand über das Postfach beim Hosting (SMTP). Zugangsdaten nur als
 * Umgebungsvariablen. Ohne SMTP_HOST (lokal, Tests) werden Mails nicht verschickt,
 * sondern im Terminal ausgegeben.
 */
export function email() {
  const from = {
    defaultFromAddress: process.env.MAIL_FROM_ADDRESS || 'noreply@lart.gallery',
    defaultFromName: process.env.MAIL_FROM_NAME || "L'ART",
  }
  if (process.env.SMTP_HOST) {
    return nodemailerAdapter({
      ...from,
      transportOptions: {
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 465),
        secure: (process.env.SMTP_SECURE ?? 'true') === 'true',
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      },
    })
  }
  return nodemailerAdapter({
    ...from,
    skipVerify: true,
    transport: nodemailer.createTransport({ jsonTransport: true }),
  })
}
