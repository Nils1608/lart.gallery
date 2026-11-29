import type { GlobalConfig } from 'payload'

import { anyone, teamOnly } from '@/access/roles'

/** Startseiten-Kacheln. Jede Kachel erscheint nur, wenn es Inhalt gibt. */
export const Home: GlobalConfig = {
  slug: 'home',
  label: 'Startseite',
  admin: { group: 'Seite' },
  versions: { drafts: true, max: 30 },
  access: { read: anyone, update: teamOnly },
  fields: [
    {
      name: 'spotlight',
      type: 'relationship',
      relationTo: 'artists',
      label: 'Spotlight (große Wand, wenn keine Ausstellung läuft oder bald eröffnet)',
    },
    {
      name: 'focus',
      type: 'relationship',
      relationTo: 'artists',
      hasMany: true,
      label: 'Künstlerinnen im Fokus (eine oder mehrere)',
    },
    {
      name: 'newArtists',
      type: 'relationship',
      relationTo: 'artists',
      hasMany: true,
      label: 'Neue Künstler*innen',
    },
    {
      name: 'about',
      type: 'textarea',
      localized: true,
      label: 'About L’ART (zwei bis drei sachliche Sätze)',
    },
    { name: 'buildingNote', type: 'textarea', localized: true, label: 'Satz zum Aufbau' },
  ],
}
