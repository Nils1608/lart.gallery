import type { CollectionConfig } from 'payload'

import { adminOnly, isTeam, teamOnly } from '@/access/roles'

/** Über und Rechtsseiten, je Sprache. Rechtsseiten pflegt laut Konzept der Admin. */
export const Pages: CollectionConfig = {
  slug: 'pages',
  labels: { singular: 'Seite', plural: 'Seiten' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'kind', 'slug', '_status'],
    group: 'Seite',
  },
  versions: { drafts: true, maxPerDoc: 30 },
  access: {
    read: ({ req }) => (isTeam(req.user) ? true : { _status: { equals: 'published' } }),
    create: teamOnly,
    update: ({ req }) => {
      if (!isTeam(req.user)) return false
      // Rechtsseiten nur Admin
      if ((req.user as { role?: string }).role === 'admin') return true
      return { kind: { not_equals: 'recht' } }
    },
    delete: adminOnly,
  },
  fields: [
    { name: 'title', type: 'text', required: true, localized: true, label: 'Titel' },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      label: 'Adresse (z. B. about, imprint)',
    },
    {
      name: 'kind',
      type: 'select',
      required: true,
      defaultValue: 'ueber',
      label: 'Art',
      options: [
        { value: 'ueber', label: 'Über' },
        { value: 'recht', label: 'Rechtsseite (Impressum, Datenschutz)' },
        { value: 'sonstige', label: 'Sonstige' },
      ],
    },
    {
      name: 'description',
      type: 'textarea',
      localized: true,
      label: 'Kurzbeschreibung (für Suche und KI)',
    },
    { name: 'content', type: 'richText', localized: true, label: 'Inhalt' },
  ],
}
