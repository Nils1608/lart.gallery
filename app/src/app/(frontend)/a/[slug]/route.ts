import { redirect } from 'next/navigation'

import { publishedArtistExists, rememberedLocale } from '@/lib/share'

/** lart.gallery/a/<name> → Profil in der gemerkten Sprache (sonst Englisch). */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  if (!/^[a-z0-9-]{1,100}$/.test(slug) || !(await publishedArtistExists(slug)))
    return new Response('Not found', { status: 404 })
  redirect(`/${await rememberedLocale()}/artists/${slug}`)
}
