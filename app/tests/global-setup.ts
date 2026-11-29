import dotenv from 'dotenv'
import pg from 'pg'

/** Vor jedem Testlauf: Test-Datenbank leeren, damit Payload das Schema frisch anlegt (ohne Rückfrage). */
export default async function setup() {
  dotenv.config({ path: '.env.test', override: true })
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL })
  await client.connect()
  await client.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;')
  await client.end()
}
