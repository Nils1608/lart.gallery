import type { Access, CollectionConfig } from 'payload'

import {
  adminOnly,
  isTeam,
  ownArtistId,
  ownedByArtistWrite,
  teamOrArtist,
  teamOnlyField,
} from '@/access/roles'
import { forceOwnArtist } from '@/lib/hooks'

/**
 * Dateien wie CV, Presse-PDF und Bewerbungsunterlagen.
 * Öffentlich nur, was ausdrücklich als öffentlich markiert ist (z. B. CV im Profil).
 * Bewerbungsunterlagen bleiben privat.
 */
const readDocuments: Access = ({ req }) => {
  if (isTeam(req.user)) return true
  const own = ownArtistId(req.user)
  const pub = { public: { equals: true } }
  return own !== undefined ? { or: [pub, { artist: { equals: own } }] } : pub
}

export const Documents: CollectionConfig = {
  slug: 'documents',
  labels: { singular: 'Datei', plural: 'Dateien' },
  admin: {
    group: 'Medien',
    useAsTitle: 'filename',
    defaultColumns: ['filename', 'artist', 'public'],
  },
  access: {
    read: readDocuments,
    create: teamOrArtist,
    update: ownedByArtistWrite('artist'),
    delete: adminOnly,
  },
  upload: {
    mimeTypes: [
      'application/pdf',
      'image/jpeg',
      'image/png',
      'video/mp4',
      'audio/mp4',
      'audio/x-m4a',
      'audio/mpeg',
    ],
  },
  hooks: { beforeChange: [forceOwnArtist('artist')] },
  fields: [
    { name: 'artist', type: 'relationship', relationTo: 'artists', label: 'Künstler*in' },
    { name: 'title', type: 'text', label: 'Titel' },
    { name: 'public', type: 'checkbox', label: 'Öffentlich', defaultValue: false },
    {
      name: 'note',
      type: 'text',
      label: 'Interne Notiz',
      access: { read: teamOnlyField, update: teamOnlyField },
    },
  ],
}
