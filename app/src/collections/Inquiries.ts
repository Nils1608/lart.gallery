import type { Access, CollectionConfig, FieldAccess, Where } from 'payload'

import { adminOnly, isArtist, isTeam, ownArtistId, teamOnly, teamOnlyField } from '@/access/roles'

import { logStatusChange } from '@/lib/activity'

import { inquiryAnswered, inquirySale } from './inquiryAnswered'
import { inquirySubmit } from './inquirySubmit'

export const INQUIRY_STATUS = [
  { value: 'neu', label: 'Neu' },
  { value: 'weitergeleitet', label: 'Weitergeleitet' },
  { value: 'beantwortet', label: 'Beantwortet' },
  { value: 'verkauft', label: 'Verkauft' },
  { value: 'abgeschlossen', label: 'Abgeschlossen (kein Kauf)' },
  { value: 'zur-pruefung', label: 'Zur Prüfung' },
  { value: 'spam', label: 'Spam' },
] as const

const readInquiries: Access = ({ req }) => {
  if (isTeam(req.user)) return true
  const own = ownArtistId(req.user)
  // Künstler*innen sehen ihren Teil; Spam und „Zur Prüfung" erst nach Freigabe durch das Team.
  if (own !== undefined)
    return {
      and: [{ artist: { equals: own } }, { status: { not_in: ['spam', 'zur-pruefung'] } }],
    } as Where
  return false
}

const updateInquiries: Access = ({ req }) => {
  if (isTeam(req.user)) return true
  const own = ownArtistId(req.user)
  return own !== undefined ? { artist: { equals: own } } : false
}

/** Künstler*innen setzen nur den Stand „beantwortet" oder „verkauft"; alles andere setzt das Team. */
const statusUpdate: FieldAccess = ({ req, data }) => {
  if (isTeam(req.user)) return true
  if (isArtist(req.user)) return data?.status === 'beantwortet' || data?.status === 'verkauft'
  return false
}

/**
 * Eine Anfrage pro Künstler*in. Sammelanfragen werden in je eine Anfrage pro
 * Künstler*in aufgeteilt und über die Sammel-ID verknüpft.
 * Öffentliches Anlegen kommt mit dem Anfrageformular in Schritt 2 (eigener Endpunkt mit Spam-Schutz).
 */
export const Inquiries: CollectionConfig = {
  slug: 'inquiries',
  labels: { singular: 'Anfrage', plural: 'Anfragen' },
  admin: {
    useAsTitle: 'subject',
    defaultColumns: ['subject', 'artist', 'status', 'assignee', 'createdAt'],
    group: 'Anfragen',
  },
  access: { read: readInquiries, create: teamOnly, update: updateInquiries, delete: adminOnly },
  endpoints: [inquirySubmit, ...inquiryAnswered, ...inquirySale],
  hooks: {
    afterChange: [
      async ({ doc, previousDoc, operation, req }) => {
        const from = operation === 'update' ? previousDoc?.status : undefined
        if (doc.status === from) return doc
        // Sofort-Mail ans Team, wenn eine Anfrage „Zur Prüfung" liegt (läuft über die Warteschlange)
        if (doc.status === 'zur-pruefung') {
          try {
            await req.payload.jobs.queue({
              task: 'sofort-mail-pruefung',
              input: {},
              queue: 'tagesgeschaeft',
            })
          } catch (err) {
            req.payload.logger.error({ err }, 'Sofort-Mail konnte nicht eingereiht werden')
          }
        }
        // Protokoll: Statuswechsel (beim Anlegen nur „weitergeleitet“, also was von selbst läuft)
        if (operation === 'create' && doc.status !== 'weitergeleitet') return doc
        await logStatusChange(req, {
          area: 'anfrage',
          docId: doc.id,
          title: doc.subject || `Anfrage ${doc.id}`,
          from,
          to: doc.status,
        })
        return doc
      },
    ],
    beforeChange: [
      ({ data, originalDoc }) => {
        if (!data) return data
        const now = new Date().toISOString()
        if (data.status && data.status !== originalDoc?.status) {
          if (data.status === 'weitergeleitet' && !data.forwardedAt) data.forwardedAt = now
          if (data.status === 'beantwortet' && !data.answeredAt) data.answeredAt = now
        }
        return data
      },
    ],
  },
  fields: [
    {
      name: 'kind',
      type: 'select',
      required: true,
      defaultValue: 'anfrage',
      label: 'Art',
      options: [
        { value: 'anfrage', label: 'Anfrage' },
        {
          value: 'suchauftrag',
          label: 'Suchauftrag (noch kein Werk gewählt, nur an lart.gallery)',
        },
      ],
      access: { update: teamOnlyField },
    },
    {
      name: 'subject',
      type: 'text',
      label: 'Kurzbezeichnung',
      admin: { description: 'Wird automatisch gesetzt, wenn leer.' },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'neu',
      label: 'Status',
      options: [...INQUIRY_STATUS],
      access: { update: statusUpdate },
      index: true,
    },
    {
      name: 'artist',
      type: 'relationship',
      relationTo: 'artists',
      label: 'Künstler*in',
      index: true,
      admin: { condition: (d) => d?.kind !== 'suchauftrag' },
      access: { update: teamOnlyField },
      validate: (value: unknown, { siblingData }: { siblingData: { kind?: string } }) =>
        siblingData?.kind === 'suchauftrag' ||
        !!value ||
        'Eine Anfrage gehört zu genau einer Künstler*in.',
    },
    {
      name: 'work',
      type: 'relationship',
      relationTo: 'works',
      label: 'Werk (leer = Kontakt über das Profil)',
      access: { update: teamOnlyField },
    },
    {
      name: 'interestType',
      type: 'select',
      label: 'Art des Interesses',
      options: [
        { value: 'kauf', label: 'Kauf' },
        { value: 'leihgabe', label: 'Leihgabe' },
        { value: 'ausstellung', label: 'Ausstellung' },
        { value: 'presse', label: 'Presse' },
        { value: 'sonstiges', label: 'Sonstiges' },
      ],
      access: { update: teamOnlyField },
    },
    {
      name: 'message',
      type: 'textarea',
      required: true,
      label: 'Nachricht',
      access: { update: teamOnlyField },
    },
    {
      name: 'source',
      type: 'text',
      label: 'Wie aufmerksam geworden (optional)',
      access: { update: teamOnlyField },
    },
    {
      name: 'inquirer',
      type: 'relationship',
      relationTo: 'users',
      label: 'Interessent*in (Konto)',
      access: { read: teamOnlyField, update: teamOnlyField },
    },
    {
      name: 'sharedContact',
      type: 'group',
      label: 'Für die Künstler*in freigegebene Angaben',
      admin: {
        description: 'Die Interessent*in entscheidet pro Anfrage, was die Künstler*in sieht.',
      },
      access: { update: teamOnlyField },
      fields: [
        { name: 'name', type: 'text', label: 'Name' },
        { name: 'email', type: 'email', label: 'E-Mail' },
        { name: 'role', type: 'text', label: 'Rolle (nicht geprüft)' },
        { name: 'extra', type: 'textarea', label: 'Weitere freigegebene Angaben' },
      ],
    },
    {
      type: 'collapsible',
      label: 'Sammelanfrage',
      fields: [
        {
          name: 'collectionId',
          type: 'text',
          index: true,
          label: 'Sammel-ID',
          access: { update: teamOnlyField },
        },
        {
          name: 'collectionFrame',
          type: 'group',
          label: 'Gemeinsamer Rahmen',
          access: { update: teamOnlyField },
          fields: [
            { name: 'place', type: 'text', label: 'Ort' },
            { name: 'period', type: 'text', label: 'Zeitraum' },
            {
              name: 'mode',
              type: 'select',
              label: 'Leihgabe oder Ankauf',
              options: [
                { value: 'leihgabe', label: 'Leihgabe' },
                { value: 'ankauf', label: 'Ankauf' },
              ],
            },
            { name: 'note', type: 'textarea', label: 'Rahmen' },
          ],
        },
      ],
    },
    {
      type: 'collapsible',
      label: 'Bearbeitung (Team)',
      fields: [
        {
          name: 'assignee',
          type: 'relationship',
          relationTo: 'users',
          label: 'Zuständig',
          filterOptions: { role: { in: ['admin', 'redaktion'] } },
          access: { read: teamOnlyField, update: teamOnlyField },
        },
        {
          name: 'forwardedAt',
          type: 'date',
          label: 'Weitergeleitet am',
          access: { update: teamOnlyField },
        },
        { name: 'answeredAt', type: 'date', label: 'Beantwortet am' },
        {
          name: 'followUpSentAt',
          type: 'date',
          label: 'Nachfassen gesendet am',
          access: { update: teamOnlyField },
        },
        {
          name: 'saleCheckSentAt',
          type: 'date',
          label: 'Verkaufsabfrage gesendet am',
          access: { update: teamOnlyField },
        },
        {
          name: 'saleQuerySentAt',
          type: 'date',
          label: 'Verkaufsabfrage gesendet am',
          access: { update: teamOnlyField },
        },
        {
          name: 'reviewReason',
          type: 'text',
          label: 'Grund für „Zur Prüfung"',
          access: { read: teamOnlyField, update: teamOnlyField },
        },
        {
          name: 'internalNotes',
          type: 'textarea',
          label: 'Interne Notiz',
          access: { read: teamOnlyField, update: teamOnlyField },
        },
      ],
    },
  ],
}
