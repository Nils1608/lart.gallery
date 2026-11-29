import type { Access, CollectionConfig } from 'payload'

import { adminOnly, isTeam, ownArtistId, teamOnly, teamOnlyField } from '@/access/roles'
import { RoomTextPanel, RoomWork } from '@/blocks/walls'
import { slugify } from '@/lib/slug'

const readArtists: Access = ({ req }) => {
  if (isTeam(req.user)) return true
  const own = ownArtistId(req.user)
  const published = { _status: { equals: 'published' } }
  return own !== undefined ? { or: [{ id: { equals: own } }, published] } : published
}

const updateArtists: Access = ({ req }) => {
  if (isTeam(req.user)) return true
  const own = ownArtistId(req.user)
  return own !== undefined ? { id: { equals: own } } : false
}

/**
 * Künstler*in mit Profil und genau einem Raum (Konzept „Ordnung der Werke").
 * Der Raum ist eine geordnete Folge aus Werken und Texttafeln.
 */
export const Artists: CollectionConfig = {
  slug: 'artists',
  labels: { singular: 'Künstler*in', plural: 'Künstler*innen' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'location', '_status', 'updatedAt'],
    group: 'Künstler*innen',
  },
  versions: { drafts: true, maxPerDoc: 50 },
  access: {
    read: readArtists,
    create: teamOnly,
    update: updateArtists,
    delete: adminOnly,
  },
  hooks: {
    beforeChange: [
      ({ data }) => {
        if (data && !data.slug && data.name) data.slug = slugify(data.name)
        return data
      },
    ],
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Profil',
          fields: [
            { name: 'name', type: 'text', required: true, label: 'Name' },
            {
              name: 'slug',
              type: 'text',
              index: true,
              unique: true,
              label: 'Adresse (artist-name)',
            },
            {
              name: 'location',
              type: 'text',
              localized: true,
              label: 'Ort („lebt und arbeitet in …")',
            },
            {
              name: 'listedAsWoman',
              type: 'checkbox',
              label: 'Im Filter „Künstlerinnen" zeigen',
              admin: {
                description:
                  'Konzept „Künstlerinnen im Fokus": fester Bereich mit allen Künstlerinnen. Nur nach Absprache mit der Künstler*in setzen.',
              },
            },
            { name: 'isNew', type: 'checkbox', label: 'Als „neu" kennzeichnen' },
            {
              name: 'quote',
              type: 'textarea',
              localized: true,
              label: 'Zitat (ein bis zwei Sätze, optional)',
            },
            {
              name: 'shortText',
              type: 'textarea',
              localized: true,
              label: 'Kurztext (höchstens etwa 150 Wörter)',
            },
            {
              name: 'longText',
              type: 'textarea',
              localized: true,
              label: 'Weiterlesen (optional)',
            },
            { name: 'bio', type: 'textarea', localized: true, label: 'Werdegang kurz' },
            {
              name: 'awards',
              type: 'textarea',
              localized: true,
              label: 'Auszeichnungen & Sammlungen',
            },
            { name: 'cv', type: 'upload', relationTo: 'documents', label: 'CV als PDF (optional)' },
            {
              name: 'portrait',
              type: 'upload',
              relationTo: 'media',
              label: 'Porträtfoto (optional)',
            },
            { name: 'website', type: 'text', label: 'Eigene Website' },
            {
              name: 'socials',
              type: 'array',
              label: 'Socials (wenige Kanäle)',
              maxRows: 4,
              fields: [
                { name: 'platform', type: 'text', required: true, label: 'Plattform' },
                { name: 'url', type: 'text', required: true, label: 'Link' },
              ],
            },
            {
              name: 'press',
              type: 'array',
              label: 'Presse',
              fields: [
                { name: 'title', type: 'text', required: true, label: 'Titel' },
                { name: 'medium', type: 'text', label: 'Medium' },
                { name: 'date', type: 'date', label: 'Datum' },
                { name: 'url', type: 'text', label: 'Link' },
                { name: 'pdf', type: 'upload', relationTo: 'documents', label: 'PDF' },
              ],
            },
          ],
        },
        {
          label: 'Raum',
          fields: [
            {
              name: 'threshold',
              type: 'group',
              label: 'Schwelle',
              fields: [
                { name: 'title', type: 'text', localized: true, label: 'Titel des Raums' },
                {
                  name: 'sentence',
                  type: 'textarea',
                  localized: true,
                  label: 'Ein Satz der Künstler*in',
                },
              ],
            },
            {
              name: 'room',
              type: 'blocks',
              label: 'Folge aus Werken und Texttafeln',
              blocks: [RoomWork, RoomTextPanel],
            },
          ],
        },
        {
          label: 'Redaktion',
          fields: [
            {
              name: 'imageRightsCleared',
              type: 'checkbox',
              label: 'Bildrechte geklärt',
              access: { update: teamOnlyField },
            },
            {
              name: 'firstReleaseAt',
              type: 'date',
              label: 'Erste Freigabe am',
              admin: {
                description:
                  'Erste Veröffentlichung des Raums durch lart.gallery. Danach pflegt die Künstler*in frei.',
              },
              access: { update: teamOnlyField },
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
    },
  ],
}
