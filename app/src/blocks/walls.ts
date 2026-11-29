import type { Block } from 'payload'

/**
 * Wandtypen laut Konzept (alle ab dem Start): Einzelwerk, Gruppe, Detail, Text, Medien.
 * Ein Werk hat eine oder mehrere Wände. Keine feste Obergrenze (Richtwert etwa 6,
 * fallweise im Raum festgelegt).
 */
export const WallSingle: Block = {
  slug: 'einzelwerk',
  labels: { singular: 'Einzelwerk', plural: 'Einzelwerke' },
  fields: [{ name: 'image', type: 'upload', relationTo: 'media', required: true, label: 'Bild' }],
}

export const WallGroup: Block = {
  slug: 'gruppe',
  labels: { singular: 'Gruppe', plural: 'Gruppen' },
  fields: [
    {
      name: 'images',
      type: 'upload',
      relationTo: 'media',
      hasMany: true,
      required: true,
      minRows: 2,
      label: 'Bilder (in Reihenfolge, wachsen horizontal)',
    },
  ],
}

export const WallDetail: Block = {
  slug: 'detail',
  labels: { singular: 'Detail', plural: 'Details' },
  fields: [
    { name: 'image', type: 'upload', relationTo: 'media', required: true, label: 'Detailbild' },
  ],
}

export const WallText: Block = {
  slug: 'text',
  labels: { singular: 'Text', plural: 'Texte' },
  fields: [{ name: 'text', type: 'textarea', required: true, localized: true, label: 'Text' }],
}

export const WallMedia: Block = {
  slug: 'medien',
  labels: { singular: 'Medien', plural: 'Medien' },
  fields: [
    {
      name: 'kind',
      type: 'select',
      required: true,
      label: 'Art',
      options: [
        { value: 'video', label: 'Video' },
        { value: 'audio', label: 'Ton' },
      ],
    },
    // Video und Ton liegen bei Bunny Stream (entschieden). Anbindung kommt in Schritt 2.
    { name: 'bunnyVideoId', type: 'text', label: 'Bunny-Stream-ID' },
    {
      name: 'file',
      type: 'upload',
      relationTo: 'documents',
      label: 'Datei (nur bis Bunny Stream eingerichtet ist)',
      admin: {
        description:
          'Übergangslösung für den Prototyp. Im Betrieb laufen Video und Ton über Bunny Stream.',
      },
    },
    { name: 'durationSeconds', type: 'number', min: 0, label: 'Laufzeit (Sekunden)' },
    { name: 'poster', type: 'upload', relationTo: 'media', label: 'Standbild (optional)' },
    { name: 'hasSubtitles', type: 'checkbox', label: 'Untertitel vorhanden' },
    {
      name: 'withSound',
      type: 'checkbox',
      label: 'Mit Ton (Hinweis auf der Schwelle)',
      defaultValue: true,
    },
  ],
}

export const walls = [WallSingle, WallGroup, WallDetail, WallText, WallMedia]

/** Einträge im Raum: Werk oder Texttafel (Saaltext, Zitat). */
export const RoomWork: Block = {
  slug: 'werk',
  labels: { singular: 'Werk', plural: 'Werke' },
  fields: [
    { name: 'work', type: 'relationship', relationTo: 'works', required: true, label: 'Werk' },
  ],
}

export const RoomTextPanel: Block = {
  slug: 'texttafel',
  labels: { singular: 'Texttafel', plural: 'Texttafeln' },
  fields: [
    {
      name: 'kind',
      type: 'select',
      required: true,
      defaultValue: 'saaltext',
      label: 'Art',
      options: [
        { value: 'saaltext', label: 'Saaltext' },
        { value: 'zitat', label: 'Zitat' },
      ],
    },
    { name: 'text', type: 'textarea', required: true, localized: true, label: 'Text' },
    { name: 'attribution', type: 'text', label: 'Quelle (bei Zitat)' },
  ],
}
