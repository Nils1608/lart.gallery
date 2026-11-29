import type { Access, CollectionConfig } from 'payload'
import { APIError } from 'payload'

import { adminOnly, isAdmin, isTeam, ownArtistId, teamOnly, teamOnlyField } from '@/access/roles'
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
      ({ data, originalDoc, req }) => {
        if (!data) return data
        if (!data.slug && data.name && !originalDoc?.slug) data.slug = slugify(data.name)
        // Kurzname gesperrt nach der ersten Veröffentlichung, damit geteilte Links und gedruckte
        // QR-Codes (lart.gallery/a/name) dauerhaft funktionieren. Nur der Admin darf ihn noch ändern;
        // der alte Name leitet dann weiter.
        const oldSlug = originalDoc?.slug as string | undefined
        // Sperre und Liste früherer Namen setzt nur dieser Hook, nie die Eingabe
        data.formerSlugs = originalDoc?.formerSlugs ?? []
        data.slugLocked = !!originalDoc?.slugLocked
        if (data.slug !== undefined && oldSlug && data.slug !== oldSlug) {
          if (originalDoc?.slugLocked) {
            if (!isAdmin(req.user))
              throw new APIError('Der Kurzname ist nach der ersten Veröffentlichung gesperrt.', 403)
            const former = (originalDoc.formerSlugs ?? []) as { slug: string }[]
            data.formerSlugs = [...former.filter((f) => f.slug !== data.slug), { slug: oldSlug }]
          }
        }
        if (data._status === 'published' || originalDoc?.slugLocked) data.slugLocked = true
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
              label: 'Kurzname für Adressen (artist-name)',
              admin: {
                description:
                  'Nach der ersten Veröffentlichung gesperrt (geteilte Links, gedruckte QR-Codes). Nur der Admin kann ihn ändern; der alte Name leitet weiter.',
              },
              access: { update: ({ req, doc }) => isAdmin(req.user) || !doc?.slugLocked },
            },
            { name: 'slugLocked', type: 'checkbox', admin: { hidden: true } },
            {
              name: 'formerSlugs',
              type: 'array',
              label: 'Frühere Kurznamen (leiten weiter)',
              admin: { readOnly: true, condition: (d) => !!d?.formerSlugs?.length },
              fields: [{ name: 'slug', type: 'text', required: true, index: true }],
            },
            {
              name: 'logo',
              type: 'upload',
              relationTo: 'media',
              label: 'Logo oder Signet (optional)',
              admin: {
                description:
                  'Erscheint klein im Profil und auf der digitalen Visitenkarte. Am besten PNG mit transparentem Hintergrund, mindestens 400 px breit.',
              },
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
