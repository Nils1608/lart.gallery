import type { GlobalConfig } from 'payload'

import { adminOnly } from '@/access/roles'

/**
 * Einstellungen (nur Admin). Der SMTP-Zugang selbst (Server, Passwort) steht bewusst
 * in den Umgebungsvariablen des Servers, nicht in der Datenbank (siehe docs/betrieb.md).
 */
export const Settings: GlobalConfig = {
  slug: 'settings',
  label: 'Einstellungen',
  admin: { group: 'Nutzer*innen und Einstellungen' },
  access: { read: adminOnly, update: adminOnly },
  fields: [
    {
      name: 'mail',
      type: 'group',
      label: 'E-Mail',
      fields: [
        { name: 'fromName', type: 'text', label: 'Absendername', defaultValue: "L'ART" },
        { name: 'fromAddress', type: 'email', label: 'Absenderadresse' },
        { name: 'teamAddress', type: 'email', label: 'Adresse fürs Team (Tagesmail, Sofort-Mail)' },
      ],
    },
    {
      name: 'limits',
      type: 'group',
      label: 'Limits und Spam-Schutz',
      fields: [
        {
          name: 'linksPerEmailPerHour',
          type: 'number',
          min: 1,
          defaultValue: 5,
          label: 'Anmeldelinks pro Adresse und Stunde',
        },
        {
          name: 'linksPerNetworkPerHour',
          type: 'number',
          min: 1,
          defaultValue: 20,
          label: 'Anmeldelinks pro Netzwerk und Stunde',
        },
        {
          name: 'minFormSeconds',
          type: 'number',
          min: 0,
          defaultValue: 3,
          label: 'Mindest-Ausfüllzeit (Sekunden)',
        },
        {
          name: 'linkValidMinutes',
          type: 'number',
          min: 1,
          max: 60,
          defaultValue: 15,
          label: 'Gültigkeit des Anmeldelinks (Minuten)',
        },
      ],
    },
    {
      name: 'room',
      type: 'group',
      label: 'Raum',
      fields: [
        {
          name: 'minWallScale',
          type: 'number',
          min: 0.1,
          max: 1,
          defaultValue: 0.33,
          label: 'Mindestgröße eines Werks (Anteil des verfügbaren Platzes)',
          admin: {
            description:
              'Startwert 0,33 (ein Drittel). Darunter wird die Wand größer und verschiebbar.',
          },
        },
      ],
    },
  ],
}
