import type { CollectionConfig } from 'payload'

import { adminOnly, teamOnly } from '@/access/roles'
import { logStatusChange } from '@/lib/activity'

/**
 * Bewerbungen sind nie öffentlich. Zugriff vorerst nur fürs Team.
 * Die Beirat-Rolle (lesen und abstimmen) kommt, sobald der Beirat steht.
 */
export const Applications: CollectionConfig = {
  slug: 'applications',
  labels: { singular: 'Bewerbung', plural: 'Bewerbungen' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'status', 'createdAt'],
    group: 'Künstler*innen',
  },
  access: { read: teamOnly, create: teamOnly, update: teamOnly, delete: adminOnly },
  hooks: {
    afterChange: [
      async ({ doc, previousDoc, operation, req }) => {
        // Protokoll: jede Änderung des Stands (nicht das Anlegen)
        if (operation !== 'update' || doc.status === previousDoc?.status) return doc
        await logStatusChange(req, {
          area: 'bewerbung',
          docId: doc.id,
          title: doc.name,
          from: previousDoc?.status,
          to: doc.status,
        })
        return doc
      },
    ],
  },
  fields: [
    { name: 'name', type: 'text', required: true, label: 'Name' },
    { name: 'email', type: 'email', required: true, label: 'E-Mail' },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'eingeladen',
      label: 'Stand',
      options: [
        { value: 'eingeladen', label: 'Eingeladen (Upload-Link verschickt)' },
        { value: 'hochgeladen', label: 'Unterlagen hochgeladen' },
        { value: 'abstimmung', label: 'In Abstimmung' },
        { value: 'aufgenommen', label: 'Aufgenommen' },
        { value: 'abgelehnt', label: 'Abgelehnt' },
      ],
    },
    { name: 'invitedBy', type: 'text', label: 'Eingeladen von' },
    {
      name: 'portfolio',
      type: 'upload',
      relationTo: 'documents',
      hasMany: true,
      label: 'Portfolio',
    },
    { name: 'statement', type: 'upload', relationTo: 'documents', label: 'Statement' },
    { name: 'cv', type: 'upload', relationTo: 'documents', label: 'CV' },
    { name: 'priceList', type: 'upload', relationTo: 'documents', label: 'Preisliste' },
    {
      name: 'votes',
      type: 'array',
      label: 'Stimmen des Beirats',
      fields: [
        {
          name: 'member',
          type: 'relationship',
          relationTo: 'users',
          required: true,
          label: 'Mitglied',
        },
        {
          name: 'vote',
          type: 'select',
          required: true,
          label: 'Stimme',
          options: [
            { value: 'zustimmung', label: 'Zustimmung' },
            { value: 'ablehnung', label: 'Ablehnung' },
            { value: 'frage', label: 'Frage' },
          ],
        },
        { name: 'comment', type: 'textarea', label: 'Kommentar' },
        { name: 'votedAt', type: 'date', label: 'Datum' },
      ],
    },
    { name: 'decision', type: 'textarea', label: 'Beschluss' },
    { name: 'decidedAt', type: 'date', label: 'Beschlossen am' },
    {
      name: 'artist',
      type: 'relationship',
      relationTo: 'artists',
      label: 'Künstler*innen-Profil (nach Aufnahme)',
    },
  ],
}
