import { Art } from '@/components/site/Art'
import type { WorkIn } from '@/lib/viewData'

/** Kachel mit dem Bild eines Werks (Seitenverhältnis wird nie verändert). */
export function Tile({
  work,
  sizes = '(min-width:1024px) 30vw, 100vw',
  priority,
}: {
  work: WorkIn | null
  sizes?: string
  priority?: boolean
}) {
  return (
    <span className="tile">
      {work?.img && <Art img={work.img} sizes={sizes} priority={priority} />}
    </span>
  )
}
