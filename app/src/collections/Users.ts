import { randomBytes } from 'node:crypto'

import type { CollectionConfig, FieldAccess } from 'payload'
import { APIError } from 'payload'

import { isAdmin, isTeam, ROLES, teamOnlyField } from '@/access/roles'
import { magicLinkEndpoints } from '@/auth/endpoints'

import { savedEndpoints } from './savedWorks'

/** 30 Tage Sitzung laut Konzept „Login per E-Mail-Link". */
export const SESSION_SECONDS = 60 * 60 * 24 * 30

/** Nur die Person selbst, auch das Team sieht fremde Merklisten nicht. */
const selfOnly: FieldAccess = ({ req, id }) => !!req.user && req.user.id === id

const selfOrTeam: FieldAccess = ({ req, id }) =>
  isTeam(req.user) || (!!req.user && req.user.id === id)

/**
 * Ein Konto für alle Rollen. Anmeldung nur über den Link per E-Mail
 * (siehe src/auth). Passwörter gibt es nicht: Payload braucht intern eins,
 * es wird zufällig erzeugt, nie angezeigt, und jede Passwort-Anmeldung ist gesperrt.
 */
export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: 'Nutzer*in', plural: 'Nutzer*innen' },
  admin: {
    useAsTitle: 'email',
    defaultColumns: ['email', 'name', 'role', 'updatedAt'],
    group: 'Nutzer*innen und Einstellungen',
  },
  auth: {
    tokenExpiration: SESSION_SECONDS,
    useSessions: true,
    maxLoginAttempts: 0,
    cookies: {
      sameSite: 'Lax',
      secure: process.env.NODE_ENV === 'production',
    },
  },
  access: {
    // Nur das Team kommt in den Payload-Admin. Künstler*innen nie (eigenes Frontend).
    admin: ({ req }) => isTeam(req.user),
    read: ({ req }) => {
      if (isTeam(req.user)) return true
      if (req.user) return { id: { equals: req.user.id } }
      return false
    },
    // Team-Konten legt nur der Admin an; die Redaktion lädt Künstler*innen ein.
    // Interessent*innen entstehen über die Anmeldung (src/auth).
    create: ({ req }) => isTeam(req.user),
    update: ({ req }) => {
      if (isTeam(req.user)) return true
      if (req.user) return { id: { equals: req.user.id } }
      return false
    },
    // Endgültig löschen: Admin; Interessent*innen löschen ihr Profil selbst (DSGVO).
    delete: ({ req }) => {
      if (isAdmin(req.user)) return true
      if (req.user && (req.user as { role?: string }).role === 'interessent')
        return { id: { equals: req.user.id } }
      return false
    },
  },
  endpoints: [...magicLinkEndpoints, ...savedEndpoints],
  hooks: {
    beforeOperation: [
      ({ operation }) => {
        if (
          operation === 'login' ||
          operation === 'forgotPassword' ||
          operation === 'resetPassword'
        ) {
          throw new APIError('Anmeldung nur per Link per E-Mail.', 403)
        }
      },
    ],
    beforeValidate: [
      ({ data, operation, originalDoc, req }) => {
        if (!data) return data
        if (operation === 'create' && !data.password) {
          data.password = randomBytes(32).toString('base64url')
        }
        // Rollen-Regeln: Team-Rollen vergibt nur der Admin.
        const teamRole = data.role === 'admin' || data.role === 'redaktion'
        if (teamRole && data.role !== originalDoc?.role) {
          if (req.user && !isAdmin(req.user)) {
            throw new APIError('Team-Rollen vergibt nur der Admin.', 403)
          }
        }
        return data
      },
    ],
  },
  fields: [
    { name: 'name', type: 'text', label: 'Name', access: { read: selfOrTeam } },
    {
      name: 'role',
      type: 'select',
      label: 'Rolle',
      required: true,
      defaultValue: 'interessent',
      options: ROLES.map((r) => ({
        value: r,
        label: {
          admin: 'Team, Admin',
          redaktion: 'Team, Redaktion',
          kuenstler: 'Künstler*in',
          interessent: 'Interessent*in',
        }[r],
      })),
      saveToJWT: true,
      access: { update: ({ req }) => isTeam(req.user) },
    },
    {
      name: 'artist',
      type: 'relationship',
      relationTo: 'artists',
      label: 'Künstler*innen-Profil',
      saveToJWT: true,
      admin: { condition: (d) => d?.role === 'kuenstler' },
      access: { update: teamOnlyField },
    },
    {
      name: 'emailConfirmedAt',
      type: 'date',
      label: 'E-Mail bestätigt am',
      admin: { readOnly: true },
      access: { update: () => false },
    },
    // ---- Team: Stellvertretung (Konzept „Stellvertretung") ----
    {
      type: 'collapsible',
      label: 'Abwesenheit und Vertretung',
      admin: { condition: (d) => d?.role === 'admin' || d?.role === 'redaktion' },
      fields: [
        { name: 'absent', type: 'checkbox', label: 'Abwesend' },
        {
          name: 'deputy',
          type: 'relationship',
          relationTo: 'users',
          label: 'Vertretung',
          filterOptions: { role: { in: ['admin', 'redaktion'] } },
        },
      ],
    },
    // ---- Interessent*in: Pflichtprofil Rolle + freiwillige Angaben ----
    {
      type: 'collapsible',
      label: 'Profil Interessent*in',
      admin: { condition: (d) => d?.role === 'interessent' },
      fields: [
        {
          name: 'interestRole',
          type: 'select',
          label: 'Rolle (Selbstangabe, nicht geprüft)',
          options: [
            { value: 'sammler', label: 'Sammler*in' },
            { value: 'kurator', label: 'Kurator*in' },
            { value: 'galerist', label: 'Galerist*in' },
          ],
        },
        { name: 'interests', type: 'textarea', label: 'Interessen (optional)' },
        { name: 'budget', type: 'text', label: 'Budgetrahmen (optional)' },
        { name: 'institution', type: 'text', label: 'Institution oder Projekt (optional)' },
        { name: 'exhibitionPlace', type: 'text', label: 'Ausstellungsort (optional)' },
        { name: 'exhibitionPeriod', type: 'text', label: 'Zeitraum (optional)' },
        { name: 'gallery', type: 'text', label: 'Galerie (optional)' },
        { name: 'website', type: 'text', label: 'Webseite (optional)' },
        { name: 'program', type: 'textarea', label: 'Programm (optional)' },
        {
          name: 'roleVerified',
          type: 'checkbox',
          label: 'Rolle geprüft',
          defaultValue: false,
          access: { update: teamOnlyField },
        },
      ],
    },
    {
      name: 'savedWorks',
      type: 'relationship',
      relationTo: 'works',
      hasMany: true,
      label: 'Merkliste',
      admin: { hidden: true },
      access: { read: selfOnly, update: selfOnly },
    },
    { name: 'locale', type: 'select', label: 'Sprache', options: ['de', 'en'], defaultValue: 'de' },
    {
      name: 'notes',
      type: 'textarea',
      label: 'Interne Notiz',
      access: { read: teamOnlyField, update: teamOnlyField },
    },
  ],
}
