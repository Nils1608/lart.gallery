import { artistCard, FORMATS, type Format } from '@/og/card'

/** Digitale Visitenkarte als Bild: ?format=post (4:5), story (9:16) oder og (Link-Vorschau). */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const q = new URL(req.url).searchParams
  const f = (q.get('format') ?? 'post') as Format
  if (!/^[a-z0-9-]{1,100}$/.test(slug) || !(f in FORMATS))
    return new Response('Not found', { status: 404 })
  const res = await artistCard(slug, f)
  if (!res) return new Response('Not found', { status: 404 })
  if (q.has('download'))
    res.headers.set('content-disposition', `attachment; filename="lart-${slug}-${f}.png"`)
  return res
}
