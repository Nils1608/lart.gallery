import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import { getPayload } from 'payload'

import config from '@/payload.config'

let cached: Payload | undefined

export async function testPayload(): Promise<Payload> {
  if (!cached) cached = await getPayload({ config })
  return cached
}

/** Leert alle Tabellen der Test-Datenbank. */
export async function resetDb(payload: Payload) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = (payload.db as any).drizzle
  const res = await db.execute(sql`SELECT tablename FROM pg_tables WHERE schemaname = 'public'`)
  const tables = (res.rows ?? res).map((r: { tablename: string }) => `"${r.tablename}"`)
  if (tables.length)
    await db.execute(sql.raw(`TRUNCATE ${tables.join(', ')} RESTART IDENTITY CASCADE`))
}

/** Fängt verschickte Mails ab, statt sie zu senden. */
export function captureMail(payload: Payload) {
  const sent: { to: string; subject: string; text: string }[] = []
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  payload.sendEmail = (async (m: any) => {
    sent.push({ to: m.to, subject: m.subject, text: m.text })
    return {}
  }) as Payload['sendEmail']
  return sent
}

export const tokenFromMail = (text: string) => {
  const m = text.match(/token=([A-Za-z0-9_\-%]+)/)
  if (!m) throw new Error('kein Link in der Mail')
  return decodeURIComponent(m[1])
}

/** Formular wurde vor 10 Sekunden angezeigt: besteht die Mindest-Ausfüllzeit. */
export const human = () => ({ startedAt: Date.now() - 10_000 })
