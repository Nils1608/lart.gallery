import type { CollectionConfig } from 'payload'

/**
 * Einmalige Anmeldelinks. Gespeichert wird nur der Hash des Tokens, nie das Token selbst.
 * Kein Zugriff über die API; nur der eigene Endpunkt (src/auth) arbeitet damit.
 */
export const LoginTokens: CollectionConfig = {
  slug: 'login-tokens',
  admin: { hidden: true },
  access: { read: () => false, create: () => false, update: () => false, delete: () => false },
  fields: [
    { name: 'tokenHash', type: 'text', required: true, unique: true, index: true },
    { name: 'user', type: 'relationship', relationTo: 'users', required: true },
    { name: 'expiresAt', type: 'date', required: true },
    { name: 'usedAt', type: 'date' },
    { name: 'redirect', type: 'text' },
  ],
}

/**
 * Jede Anforderung eines Links, für die Limits pro Adresse und pro Netzwerk.
 * Adresse und Netzwerk nur als Hash (mit dem Server-Geheimnis), nie im Klartext.
 */
export const LoginRequests: CollectionConfig = {
  slug: 'login-requests',
  admin: { hidden: true },
  access: { read: () => false, create: () => false, update: () => false, delete: () => false },
  fields: [
    { name: 'emailHash', type: 'text', index: true },
    { name: 'ipHash', type: 'text', index: true },
    { name: 'outcome', type: 'text' },
    // Hash der gelösten ALTCHA-Aufgabe: jede Lösung gilt nur einmal
    { name: 'altchaHash', type: 'text', index: true },
  ],
}
