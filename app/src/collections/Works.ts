import {
  createOwnWork,
  restoreOwnWorkVersion,
  updateOwnWalls,
  updateOwnWork,
  uploadOwnMediaWall,
} from './artistArea'
import type { CollectionConfig, FieldAccess } from 'payload'

import {
  adminOnly,
  isTeam,
  ownArtistId,
  ownedByArtist,
  ownedByArtistWrite,
  teamOrArtist,
} from '@/access/roles'
import { walls } from '@/blocks/walls'
import { forceOwnArtist } from '@/lib/hooks'
import { slugify } from '@/lib/slug'

/** Preise nur für Angemeldete (Konzept „Preis im Blatt"). */
const priceRead: FieldAccess = ({ req }) => !!req.user

export const Works: CollectionConfig = {
  slug: 'works',
  labels: { singular: 'Werk', plural: 'Werke' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'artist', 'year', 'availability', 'hidden', '_status'],
    group: 'Künstler*innen',
  },
  versions: { drafts: true, maxPerDoc: 50 },
  endpoints: [
    createOwnWork,
    updateOwnWork,
    restoreOwnWorkVersion,
    updateOwnWalls,
    uploadOwnMediaWall,
  ],
  access: {
    read: ownedByArtist('artist', {
      publicWhere: {
        and: [{ _status: { equals: 'published' } }, { hidden: { not_equals: true } }],
      },
    }),
    create: teamOrArtist,
    update: ownedByArtistWrite('artist'),
    // Verbergen statt löschen. Endgültig löscht nur das Team (Admin) auf Anfrage.
    delete: adminOnly,
  },
  hooks: {
    beforeChange: [
      forceOwnArtist('artist'),
      ({ data }) => {
        if (data && !data.slug && data.title)
          data.slug = slugify(`${data.title}-${data.year ?? ''}`)
        return data
      },
    ],
    afterRead: [
      // Verkaufte Werke zeigen keinen Preis mehr, nur „verkauft".
      ({ doc, req }) => {
        const own = ownArtistId(req.user)
        const ownsIt =
          own !== undefined &&
          (typeof doc.artist === 'object' ? doc.artist?.id : doc.artist) === own
        if (doc.availability === 'verkauft' && !isTeam(req.user) && !ownsIt) delete doc.price
        return doc
      },
    ],
  },
  fields: [
    {
      name: 'artist',
      type: 'relationship',
      relationTo: 'artists',
      required: true,
      label: 'Künstler*in',
      index: true,
    },
    {
      type: 'collapsible',
      label: 'Werkschild',
      fields: [
        { name: 'title', type: 'text', required: true, label: 'Titel' },
        { name: 'year', type: 'number', label: 'Jahr' },
        { name: 'material', type: 'text', localized: true, label: 'Material' },
        { name: 'dimensions', type: 'text', label: 'Maße' },
        { name: 'duration', type: 'text', label: 'Laufzeit (bei Video und Ton)' },
        { name: 'edition', type: 'text', label: 'Edition (z. B. „Edition 5 + 2 AP")' },
      ],
    },
    {
      name: 'slug',
      type: 'text',
      index: true,
      label: 'Adresse (z. B. work-title-2026)',
      admin: { description: 'Stabil halten, damit geteilte Links nicht ins Leere laufen.' },
    },
    {
      name: 'availability',
      type: 'select',
      required: true,
      defaultValue: 'verfuegbar',
      label: 'Verfügbarkeit',
      options: [
        { value: 'verfuegbar', label: 'verfügbar' },
        { value: 'verkauft', label: 'verkauft' },
        { value: 'unverkaeuflich', label: 'unverkäuflich' },
      ],
    },
    { name: 'priceOnRequest', type: 'checkbox', label: 'Preis auf Anfrage', defaultValue: false },
    {
      name: 'price',
      type: 'number',
      min: 0,
      label: 'Preis (EUR)',
      access: { read: priceRead },
      admin: { condition: (d) => !d?.priceOnRequest },
    },
    {
      name: 'text',
      type: 'textarea',
      localized: true,
      label: 'Text der Künstler*in (ein, zwei Sätze)',
    },
    {
      name: 'altText',
      type: 'textarea',
      localized: true,
      required: true,
      label: 'Bildbeschreibung (Pflicht)',
    },
    { name: 'series', type: 'relationship', relationTo: 'series', label: 'Werkreihe' },
    { name: 'tags', type: 'relationship', relationTo: 'tags', hasMany: true, label: 'Schlagworte' },
    {
      name: 'hidden',
      type: 'checkbox',
      label: 'Verborgen',
      defaultValue: false,
      admin: {
        description:
          'Verborgene Werke sind öffentlich nicht sichtbar. Links und Anfragen bleiben erhalten.',
      },
    },
    {
      name: 'walls',
      type: 'blocks',
      label: 'Wände',
      required: true,
      minRows: 1,
      blocks: walls,
    },
    {
      name: 'installation',
      type: 'checkbox',
      label: 'Installation (mehrere Wände, „Installation k/m")',
    },
    {
      name: 'curatorNotes',
      type: 'textarea',
      localized: true,
      label: 'Für Kurator*innen',
      admin: { condition: (d) => !!d?.installation },
    },
  ],
}
