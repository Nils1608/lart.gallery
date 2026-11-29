import { publishedArtistExists, qrPng, shortUrl } from '@/lib/share'

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  if (!/^[a-z0-9-]{1,100}$/.test(slug) || !(await publishedArtistExists(slug)))
    return new Response('Not found', { status: 404 })
  return new Response(new Uint8Array(await qrPng(shortUrl(slug))), {
    headers: {
      'content-type': 'image/png',
      'cache-control': 'public, max-age=3600',
      'content-disposition': `attachment; filename="lart-${slug}-qr.png"`,
    },
  })
}
