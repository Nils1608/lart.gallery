import path from 'node:path'

import type { Payload } from 'payload'
import { beforeAll, describe, expect, it } from 'vitest'

import { resetDb, testPayload } from './helpers'

/**
 * Läuft nur, wenn ein S3-kompatibler Speicher angegeben ist, z. B.:
 *   S3_ENDPOINT=http://127.0.0.1:9000 S3_ACCESS_KEY_ID=test S3_SECRET_ACCESS_KEY=test pnpm test
 */
const enabled = !!process.env.S3_ENDPOINT

describe.skipIf(!enabled)('Bildablage über S3-Schnittstelle', () => {
  let payload: Payload
  beforeAll(async () => {
    payload = await testPayload()
    await resetDb(payload)
  })

  it('Original und Größen landen im S3-Speicher', async () => {
    const doc = await payload.create({
      collection: 'media',
      data: { alt: 'S3' },
      filePath: path.resolve(process.cwd(), 'tests/fixtures/panorama-4000x1000.jpg'),
    })
    expect(doc.aspectRatio).toBe(4)
    const bucket = process.env.S3_BUCKET || 'lart'
    const res = await fetch(`${process.env.S3_ENDPOINT}/${bucket}?list-type=2`)
    const xml = await res.text()
    expect(xml).toContain(doc.filename!)
    // 7 Größen + Original
    expect((xml.match(/<Key>/g) ?? []).length).toBeGreaterThanOrEqual(8)
  })
})
