import type { CollectionConfig } from 'payload'

import { teamOnly } from '@/access/roles'

/**
 * Protokoll der Entscheidungen (Konzept „Heute zu tun“ und „Erledigt“, 30.11.2026).
 * Jeder Statuswechsel einer Anfrage oder Bewerbung wird mit Wer, Wann und Von→Nach festgehalten.
 * Daraus entsteht „Erledigt“. Es wird nur von den Hooks geschrieben und nie geändert oder gelöscht.
 */
export const ActivityLog: CollectionConfig = {
  slug: 'activity-log',
  labels: { singular: 'Protokolleintrag', plural: 'Protokoll' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['createdAt', 'area', 'title', 'outcome', 'actor'],
    group: 'Einstellungen',
    description: 'Wer hat wann was entschieden. Wird automatisch geschrieben.',
  },
  defaultSort: '-createdAt',
  access: { read: teamOnly, create: () => false, update: () => false, delete: () => false },
  fields: [
    {
      name: 'area',
      type: 'select',
      required: true,
      label: 'Bereich',
      options: [
        { value: 'anfrage', label: 'Anfrage' },
        { value: 'bewerbung', label: 'Bewerbung' },
      ],
      index: true,
    },
    { name: 'docId', type: 'text', required: true, label: 'Nummer des Eintrags' },
    { name: 'title', type: 'text', required: true, label: 'Bezeichnung' },
    { name: 'from', type: 'text', label: 'Von' },
    { name: 'to', type: 'text', required: true, label: 'Nach' },
    { name: 'outcome', type: 'text', required: true, label: 'Ergebnis (Text für „Erledigt“)' },
    {
      name: 'actor',
      type: 'select',
      required: true,
      label: 'Durch',
      options: [
        { value: 'team', label: 'Team' },
        { value: 'kuenstler', label: 'Künstler*in' },
        { value: 'auto', label: 'Automatik' },
      ],
      index: true,
    },
    { name: 'user', type: 'relationship', relationTo: 'users', label: 'Wer' },
  ],
}
