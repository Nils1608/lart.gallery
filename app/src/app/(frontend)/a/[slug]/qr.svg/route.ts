import { publishedArtistExists, qrSvg, shortUrl } from '@/lib/share'

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  if (!/^[a-z0-9-]{1,100}$/.test(slug) || !(await publishedArtistExists(slug)))
    return new Response('Not found', { status: 404 })
  const download = new URL(req.url).searchParams.has('download')
  return new Response(await qrSvg(shortUrl(slug)), {
    headers: {
      'content-type': 'image/svg+xml',
      'cache-control': 'public, max-age=3600',
      ...(download ? { 'content-disposition': `attachment; filename="lart-${slug}-qr.svg"` } : {}),
    },
  })
}
