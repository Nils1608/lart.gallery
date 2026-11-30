import type { Locale } from './magicLink'

/**
 * Texte der Anmelde-Mail. Anrede "du" (Nils Dorn, 30.11.2026: auch Interessent*innen werden geduzt); der Wortlaut ist noch Platzhalter.
 */
export function loginMail(locale: Locale, link: string, minutes: number) {
  if (locale === 'en') {
    const subject = "Your sign-in link for L'ART"
    const text = `Sign in to L'ART with this link:\n\n${link}\n\nThe link works once and is valid for ${minutes} minutes.\nIf you did not request it, you can ignore this email.\n\nlart.gallery never asks for passwords or payment details.`
    return {
      subject,
      text,
      html: html(
        'en',
        subject,
        link,
        `The link works once and is valid for ${minutes} minutes. If you did not request it, you can ignore this email.`,
        'Sign in →',
      ),
    }
  }
  const subject = "Dein Anmeldelink für L'ART"
  const text = `Mit diesem Link meldest du dich bei L'ART an:\n\n${link}\n\nDer Link gilt einmal und ${minutes} Minuten lang.\nIst er abgelaufen, fordere einfach einen neuen an.\nWenn du ihn nicht angefordert hast, kannst du diese E-Mail ignorieren.\n\nlart.gallery fragt nie nach Passwörtern oder Zahlungsdaten.`
  return {
    subject,
    text,
    html: html(
      'de',
      subject,
      link,
      `Der Link gilt einmal und ${minutes} Minuten lang. Wenn du ihn nicht angefordert hast, kannst du diese E-Mail ignorieren.`,
      'Anmelden →',
    ),
  }
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function html(lang: string, title: string, link: string, note: string, cta: string) {
  return `<!doctype html><html lang="${lang}"><body style="margin:0;padding:32px;background:#fff;color:#26292D;font-family:Helvetica,Arial,sans-serif">
<p style="font-size:14px;letter-spacing:.08em;margin:0 0 24px">L'ART</p>
<h1 style="font-weight:400;font-size:22px;margin:0 0 16px">${esc(title)}</h1>
<p style="margin:0 0 24px"><a href="${esc(link)}" style="color:#26292D;text-decoration:none;border-bottom:2px solid #F58220;padding-bottom:2px;font-size:18px">${esc(cta)}</a></p>
<p style="font-size:14px;line-height:1.5;margin:0">${esc(note)}</p>
</body></html>`
}
