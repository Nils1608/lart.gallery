/**
 * Legt das erste Admin-Konto an (ohne Passwort; Anmeldung per Link).
 * Aufruf:  pnpm create-admin nils@example.org "Nils Dorn"
 */
import { getPayload } from 'payload'

import config from '@payload-config'

const [email, name] = process.argv.slice(2).filter((a) => !a.endsWith('.ts'))
if (!email) {
  console.error('Aufruf: pnpm create-admin <email> "<Name>"')
  process.exit(1)
}

const payload = await getPayload({ config })
const existing = await payload.find({
  collection: 'users',
  where: { email: { equals: email.toLowerCase() } },
  limit: 1,
})
if (existing.docs[0]) {
  await payload.update({ collection: 'users', id: existing.docs[0].id, data: { role: 'admin' } })
  console.log(`${email} ist jetzt Admin.`)
} else {
  await payload.create({
    collection: 'users',
    data: { email: email.toLowerCase(), name: name || email, role: 'admin' },
  })
  console.log(`Admin ${email} angelegt. Anmeldung unter /admin per Link.`)
}
process.exit(0)
