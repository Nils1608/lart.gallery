/**
 * Erzeugt die Platzhalter-Bilder der Positionen E–H einmalig nach src/seed/assets
 * (das Rendern mit Filtern dauert, deshalb liegen die Ergebnisse im Repo).
 *   npx tsx src/seed/make-assets.mts
 */
import fs from 'node:fs'
import path from 'node:path'

import { renderDetail } from './art.ts'
import * as S from './styles.ts'

const A = path.resolve(import.meta.dirname, 'assets')
const jobs: [string, () => Promise<void>][] = [
  // E: Malerei und Druck, kräftig
  ['e-tondo.jpg', () => S.renderSvg(path.join(A, 'e-tondo.jpg'), 3000, 3000, S.tondo(3000, 101))],
  [
    'e-hardedge.jpg',
    () => S.renderSvg(path.join(A, 'e-hardedge.jpg'), 4400, 3000, S.hardEdge(4400, 3000, 102)),
  ],
  [
    'e-diptych-1.jpg',
    () => S.renderSvg(path.join(A, 'e-diptych-1.jpg'), 2400, 3200, S.hardEdge(2400, 3200, 103)),
  ],
  [
    'e-diptych-2.jpg',
    () => S.renderSvg(path.join(A, 'e-diptych-2.jpg'), 2400, 3200, S.hardEdge(2400, 3200, 104)),
  ],
  ...[1, 2, 3, 4, 5, 6].map(
    (i) =>
      [
        `e-print-${i}.jpg`,
        () =>
          S.renderSvg(
            path.join(A, `e-print-${i}.jpg`),
            1600,
            2000,
            S.print(1600, 2000, 110 + i * 7),
          ),
      ] as [string, () => Promise<void>],
  ),
  // F: Textil
  [
    'f-textile.jpg',
    () => S.renderSvg(path.join(A, 'f-textile.jpg'), 2600, 3600, S.textile(2600, 3600, 201)),
  ],
  [
    'f-textile-d1.jpg',
    () =>
      renderDetail(path.join(A, 'f-textile.jpg'), path.join(A, 'f-textile-d1.jpg'), {
        x: 0.3,
        y: 0.35,
        s: 0.28,
      }),
  ],
  [
    'f-textile-d2.jpg',
    () =>
      renderDetail(path.join(A, 'f-textile.jpg'), path.join(A, 'f-textile-d2.jpg'), {
        x: 0.7,
        y: 0.75,
        s: 0.22,
      }),
  ],
  // G: digital
  [
    'g-flow.jpg',
    () =>
      S.renderSvg(path.join(A, 'g-flow.jpg'), 3000, 3750, S.flowField(3000, 3750, 301), {
        grain: false,
      }),
  ],
  [
    'g-flow-1.jpg',
    () =>
      S.renderSvg(
        path.join(A, 'g-flow-1.jpg'),
        2400,
        2400,
        S.flowField(2400, 2400, 302, ['#4cc9f0', '#f4efe6']),
        { grain: false },
      ),
  ],
  [
    'g-flow-2.jpg',
    () =>
      S.renderSvg(
        path.join(A, 'g-flow-2.jpg'),
        2400,
        2400,
        S.flowField(2400, 2400, 303, ['#f2b705', '#e63b2e']),
        { grain: false },
      ),
  ],
  [
    'g-flow-3.jpg',
    () =>
      S.renderSvg(
        path.join(A, 'g-flow-3.jpg'),
        2400,
        2400,
        S.flowField(2400, 2400, 304, ['#ef6fa3', '#f4efe6', '#9b5de5']),
        { grain: false },
      ),
  ],
  // H: Zeichnung und Collage
  ['h-ink.jpg', () => S.renderSvg(path.join(A, 'h-ink.jpg'), 2800, 3800, S.ink(2800, 3800, 401))],
  [
    'h-ink-wide.jpg',
    () => S.renderSvg(path.join(A, 'h-ink-wide.jpg'), 3200, 2200, S.ink(3200, 2200, 402)),
  ],
  [
    'h-collage.jpg',
    () => S.renderSvg(path.join(A, 'h-collage.jpg'), 3200, 3200, S.collage(3200, 3200, 403)),
  ],
  [
    'h-collage-d.jpg',
    () =>
      renderDetail(path.join(A, 'h-collage.jpg'), path.join(A, 'h-collage-d.jpg'), {
        x: 0.55,
        y: 0.6,
        s: 0.3,
      }),
  ],
  ...[1, 2, 3, 4].map(
    (i) =>
      [
        `h-sketch-${i}.jpg`,
        () =>
          S.renderSvg(
            path.join(A, `h-sketch-${i}.jpg`),
            1500,
            2000,
            S.ink(1500, 2000, 410 + i * 3),
          ),
      ] as [string, () => Promise<void>],
  ),
  [
    'h-mini.jpg',
    () => S.renderSvg(path.join(A, 'h-mini.jpg'), 1500, 1000, S.collage(1500, 1000, 420)),
  ],
]
for (const [name, job] of jobs) {
  if (fs.existsSync(path.join(A, name))) continue
  const t = Date.now()
  await job()
  console.log(name, `${((Date.now() - t) / 1000).toFixed(0)} s`)
}
console.log('fertig')
