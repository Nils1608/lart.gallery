import path from 'path'
import { fileURLToPath } from 'url'

import { postgresAdapter } from '@payloadcms/db-postgres'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { s3Storage } from '@payloadcms/storage-s3'
import { de } from '@payloadcms/translations/languages/de'
import { en } from '@payloadcms/translations/languages/en'
import { buildConfig } from 'payload'
import sharp from 'sharp'

import { Applications } from './collections/Applications'
import { Artists } from './collections/Artists'
import { Documents } from './collections/Documents'
import { Events } from './collections/Events'
import { Exhibitions } from './collections/Exhibitions'
import { ActivityLog } from './collections/ActivityLog'
import { Inquiries } from './collections/Inquiries'
import { LoginRequests, LoginTokens } from './collections/LoginTokens'
import { Media } from './collections/Media'
import { Pages } from './collections/Pages'
import { Series } from './collections/Series'
import { Tags } from './collections/Tags'
import { Users } from './collections/Users'
import { Works } from './collections/Works'
import { email } from './email'
import { sendDailyMail } from './lib/dailyMail'
import { notifyOverdue, notifyReview } from './lib/instantMail'
import { sendArtistReminders, sendSaleQueries } from './lib/inquiryMail'
import { Home } from './globals/Home'
import { Settings } from './globals/Settings'
import { migrations } from './migrations'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

if (!process.env.PAYLOAD_SECRET && process.env.NODE_ENV === 'production') {
  throw new Error('PAYLOAD_SECRET fehlt')
}

/**
 * Bildspeicher über eine S3-kompatible Schnittstelle, ohne festen Anbieter.
 * Ist S3_ENDPOINT gesetzt, gehen Bilder und Dateien dorthin (zum Start ein
 * S3-Dienst auf dem eigenen Server). Ohne S3_ENDPOINT (nur lokal) auf die Festplatte.
 */
const useS3 = !!process.env.S3_ENDPOINT

export default buildConfig({
  serverURL: process.env.SERVER_URL || 'http://localhost:3000',
  // Warteschlange (Konzept „Automatik und Benachrichtigung"): läuft im Server-Prozess.
  // Zeiten gelten in der Zeitzone des Servers (TZ=Europe/Berlin im Container setzen).
  jobs: {
    tasks: [
      {
        slug: 'tages-mail',
        label: 'Tages-Mail ans Team',
        // Jeden Morgen um 7 Uhr
        schedule: [{ cron: '0 0 7 * * *', queue: 'tagesgeschaeft' }],
        handler: async ({ req }) => {
          const r = await sendDailyMail(req.payload)
          return { output: { sent: r.sent, skipped: r.skipped ?? null } }
        },
      },
      {
        slug: 'sofort-mail-pruefung',
        label: 'Sofort-Mail: Anfrage zur Prüfung',
        // Wird von der Anfrage selbst eingereiht (siehe Inquiries), nicht nach Zeitplan
        handler: async ({ req }) => {
          const r = await notifyReview(req.payload)
          // Wartende Fälle (Mindestabstand zwischen zwei Mails): später noch einmal versuchen
          if (r.retryAt)
            await req.payload.jobs.queue({
              task: 'sofort-mail-pruefung',
              input: {},
              queue: 'tagesgeschaeft',
              waitUntil: r.retryAt,
            })
          return { output: { sent: r.sent, cases: r.cases } }
        },
      },
      {
        slug: 'ueberfaellig-mail',
        label: 'Sofort-Mail: überfällige Anfragen',
        // Stündlich von 8 bis 20 Uhr; was nachts überfällig wird, steht in der Tages-Mail um 7 Uhr
        schedule: [{ cron: '0 0 8-20 * * *', queue: 'tagesgeschaeft' }],
        handler: async ({ req }) => {
          const r = await notifyOverdue(req.payload)
          return { output: { sent: r.sent, cases: r.cases } }
        },
      },
      {
        slug: 'erinnerung-kuenstler',
        label: 'Erinnerung an Künstler*innen nach 48 Stunden',
        // Stündlich von 8 bis 20 Uhr, keine Mails in der Nacht
        schedule: [{ cron: '0 0 8-20 * * *', queue: 'tagesgeschaeft' }],
        handler: async ({ req }) => {
          const r = await sendArtistReminders(req.payload)
          return { output: { sent: r.sent } }
        },
      },
      {
        slug: 'verkaufsabfrage',
        label: 'Verkaufsabfrage nach etwa vier Wochen',
        // Stündlich von 8 bis 20 Uhr, keine Mails in der Nacht
        schedule: [{ cron: '0 0 8-20 * * *', queue: 'tagesgeschaeft' }],
        handler: async ({ req }) => {
          const r = await sendSaleQueries(req.payload)
          return { output: { sent: r.sent, items: r.items } }
        },
      },
    ],
    // Prüft jede Minute, ob etwas fällig ist. Abschaltbar für Tests und Befehle (JOBS_AUTORUN=false).
    autoRun:
      process.env.JOBS_AUTORUN === 'false'
        ? []
        : [{ cron: '0 * * * * *', queue: 'tagesgeschaeft', limit: 10 }],
  },
  admin: {
    user: Users.slug,
    importMap: { baseDir: path.resolve(dirname) },
    components: {
      beforeLogin: ['@/components/MagicLinkLogin'],
      beforeDashboard: ['@/components/admin/Today'],
      graphics: { Logo: '@/components/admin/Logo', Icon: '@/components/admin/Icon' },
    },
    meta: {
      titleSuffix: " – L'ART Redaktion",
      icons: [{ rel: 'icon', type: 'image/svg+xml', url: '/favicon.svg' }],
    },
    // Kein Gravatar: würde die E-Mail-Adresse (gehasht) an einen Fremddienst schicken.
    avatar: 'default',
  },
  // Oberfläche des Redaktionsbereichs auf Deutsch (Standardmittel von Payload).
  i18n: { supportedLanguages: { de, en }, fallbackLanguage: 'de' },
  // Sprachen: Deutsch und Englisch (Französisch zurückgestellt).
  localization: {
    locales: [
      { code: 'de', label: 'Deutsch' },
      { code: 'en', label: 'English' },
    ],
    defaultLocale: 'de',
    fallback: true,
  },
  collections: [
    Artists,
    Works,
    Series,
    Exhibitions,
    Events,
    Inquiries,
    ActivityLog,
    Applications,
    Pages,
    Tags,
    Media,
    Documents,
    Users,
    LoginTokens,
    LoginRequests,
  ],
  globals: [Home, Settings],
  // Erstes Admin-Konto auf dem Server: BOOTSTRAP_ADMIN_EMAIL setzen, starten, anmelden, Variable wieder entfernen.
  // Greift nur, solange es noch kein einziges Konto gibt.
  onInit: async (payload) => {
    const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase()
    if (!email) return
    const { totalDocs } = await payload.count({ collection: 'users', overrideAccess: true })
    if (totalDocs > 0) return
    await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: { email, name: email, role: 'admin' },
    })
    payload.logger.info(`Erstes Admin-Konto angelegt: ${email}`)
  },
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || 'nur-lokal-unsicher',
  typescript: { outputFile: path.resolve(dirname, 'payload-types.ts') },
  db: postgresAdapter({
    pool: { connectionString: process.env.DATABASE_URL || '' },
    // Lokal passt sich die Datenbank automatisch an; auf dem Server nur über Migrationen.
    push: process.env.PAYLOAD_DB_PUSH === 'true',
    migrationDir: path.resolve(dirname, 'migrations'),
    // Auf dem Server laufen offene Migrationen beim Start automatisch.
    prodMigrations: migrations,
  }),
  email: email(),
  sharp,
  telemetry: false,
  plugins: [
    s3Storage({
      enabled: useS3,
      collections: { media: true, documents: true },
      bucket: process.env.S3_BUCKET || 'lart',
      config: {
        endpoint: process.env.S3_ENDPOINT,
        region: process.env.S3_REGION || 'eu-central-1',
        forcePathStyle: true,
        credentials: {
          accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
          secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
        },
      },
    }),
  ],
})
