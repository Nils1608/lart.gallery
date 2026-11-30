import type { Endpoint } from 'payload'

/**
 * Anfrage aus dem Blatt eines Werks. Nur für Angemeldete (Konzept: Profil vor der ersten Anfrage).
 * Spam-Schutz ohne Fremddienst: Honigtopf, Mindest-Ausfüllzeit, höchstens 5 Anfragen pro Stunde.
 * Normale Anfragen gehen sofort an die Künstler*in; Galerist*innen und Auffälliges landen „Zur Prüfung".
 */
export const inquirySubmit: Endpoint = {
  path: '/submit',
  method: 'post',
  handler: async (req) => {
    const user = req.user as {
      id: number
      email: string
      name?: string
      role?: string
      interestRole?: string
    } | null
    if (!user) return Response.json({ ok: false, error: 'sign-in' }, { status: 401 })
    const b = ((await req.json?.()) ?? {}) as Record<string, unknown>
    const message = String(b.message ?? '')
      .trim()
      .slice(0, 4000)
    const workId = Number(b.work)
    const types = ['kauf', 'leihgabe', 'ausstellung', 'presse', 'sonstiges']
    const interestType = types.includes(String(b.interestType))
      ? String(b.interestType)
      : 'sonstiges'
    if (!message || !Number.isFinite(workId))
      return Response.json({ ok: false, error: 'invalid' }, { status: 400 })

    const { payload } = req

    // Pflichtprofil: Interessent*innen tragen Name und Rolle einmalig bei der ersten Anfrage ein
    const roles = ['sammler', 'kurator', 'galerist']
    if (user.role === 'interessent' && (!user.name || !user.interestRole)) {
      const name = String(b.name ?? user.name ?? '')
        .trim()
        .slice(0, 200)
      const role = String(b.interestRole ?? user.interestRole ?? '')
      if (!name || !roles.includes(role))
        return Response.json({ ok: false, error: 'profile' }, { status: 400 })
      await payload.update({
        collection: 'users',
        id: user.id,
        overrideAccess: true,
        data: { name, interestRole: role as 'sammler' },
      })
      user.name = name
      user.interestRole = role
    }

    const tooFast = typeof b.startedAt !== 'number' || Date.now() - (b.startedAt as number) < 3000
    const spam = (typeof b.website === 'string' && b.website.trim() !== '') || tooFast

    const hourAgo = new Date(Date.now() - 3600_000).toISOString()
    const recent = await payload.count({
      collection: 'inquiries',
      overrideAccess: true,
      where: { and: [{ inquirer: { equals: user.id } }, { createdAt: { greater_than: hourAgo } }] },
    })
    if (recent.totalDocs >= 5)
      return Response.json({ ok: false, error: 'rate-limited' }, { status: 429 })

    const work = await payload.findByID({
      collection: 'works',
      id: workId,
      depth: 1,
      overrideAccess: false,
      user,
      disableErrors: true,
    })
    if (!work || typeof work.artist !== 'object')
      return Response.json({ ok: false, error: 'invalid' }, { status: 400 })
    const artist = work.artist
    // „Kauf" gibt es nur bei verfügbaren Werken
    if (interestType === 'kauf' && work.availability !== 'verfuegbar')
      return Response.json({ ok: false, error: 'invalid' }, { status: 400 })

    const review = spam
      ? 'Spam-Treffer'
      : user.interestRole === 'galerist'
        ? 'Anfrage von Galerist*in'
        : null
    const status = spam ? 'spam' : review ? 'zur-pruefung' : 'weitergeleitet'
    const roleLabel =
      { sammler: 'Sammler*in', kurator: 'Kurator*in', galerist: 'Galerist*in' }[
        user.interestRole ?? ''
      ] ?? ''

    const doc = await payload.create({
      collection: 'inquiries',
      overrideAccess: true,
      data: {
        kind: 'anfrage',
        subject: `${work.title} – ${user.name || user.email}`,
        status,
        artist: artist.id,
        work: work.id,
        interestType: interestType as 'kauf',
        message,
        inquirer: user.id,
        reviewReason: review,
        // Pflichtangaben; weitere Angaben gibt die Interessent*in später pro Anfrage frei
        sharedContact: {
          name: user.name,
          email: user.email,
          role: roleLabel ? `${roleLabel} (nicht geprüft)` : undefined,
        },
      },
    })

    if (status === 'weitergeleitet') {
      const owner = await payload.find({
        collection: 'users',
        overrideAccess: true,
        limit: 1,
        where: { artist: { equals: artist.id } },
      })
      const to = owner.docs[0]?.email
      if (to) {
        await payload.sendEmail({
          to,
          replyTo: user.email,
          subject: `Anfrage zu „${work.title}" über L'ART`,
          // PLATZHALTER-Text, Wortlaut noch nicht entschieden
          text: `${user.name || user.email} (${roleLabel || 'Rolle nicht angegeben'}, nicht geprüft) fragt an: ${interestType}\n\n${message}\n\nAntworten Sie direkt auf diese E-Mail.\n\nlart.gallery fragt nie nach Zahlungsdaten oder Passwörtern.`,
        })
      } else {
        payload.logger.info(
          `Anfrage ${doc.id}: keine Künstler*innen-Adresse hinterlegt, bleibt im Redaktionsbereich.`,
        )
      }
    }
    return Response.json({ ok: true })
  },
}
