import { payloadClient } from '@/lib/data'

/** Termin als Kalenderdatei (.ics), auch ohne Anmeldung. */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ locale: string; file: string }> },
) {
  const { locale, file } = await params
  const id = Number(file.replace(/\.ics$/, ''))
  if (!Number.isFinite(id)) return new Response('Not found', { status: 404 })
  const payload = await payloadClient()
  const e = await payload.findByID({
    collection: 'events',
    id,
    locale: locale === 'en' ? 'en' : 'de',
    depth: 1,
    disableErrors: true,
  })
  if (!e) return new Response('Not found', { status: 404 })
  const stamp = (d: string | Date) =>
    new Date(d)
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}/, '')
  const esc = (s: string) => s.replace(/[\;,]/g, (m) => `\\${m}`).replace(/\n/g, '\\n')
  const artist = typeof e.artist === 'object' && e.artist ? e.artist.name : ''
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    "PRODID:-//L'ART//lart.gallery//DE",
    'BEGIN:VEVENT',
    `UID:event-${e.id}@lart.gallery`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(e.start)}`,
    ...(e.end ? [`DTEND:${stamp(e.end)}`] : []),
    `SUMMARY:${esc([e.title, artist].filter(Boolean).join(' – '))}`,
    `LOCATION:${esc(e.place)}`,
    ...(e.link ? [`URL:${e.link}`] : []),
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')
  return new Response(ics, {
    headers: {
      'content-type': 'text/calendar; charset=utf-8',
      'content-disposition': `attachment; filename="lart-${e.id}.ics"`,
    },
  })
}
