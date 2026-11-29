import { redirect } from 'next/navigation'

import { rememberedLocale, resolveArtistSlug } from '@/lib/share'

/**
 * lart.gallery/a/<name> → Profil in der gemerkten Sprache (sonst Englisch).
 * Auch frühere Kurznamen funktionieren weiter (gedruckte QR-Codes).
 */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const current = /^[a-z0-9-]{1,100}$/.test(slug) ? await resolveArtistSlug(slug) : null
  if (!current) return new Response('Not found', { status: 404 })
  redirect(`/${await rememberedLocale()}/artists/${current}`)
}
