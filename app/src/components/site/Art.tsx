import type { Img } from '@/lib/media'

/** Werkbild: nie beschnitten, nie verzerrt. AVIF zuerst, WebP als Rückfall. */
export function Art({
  img,
  sizes = '100vw',
  className,
  priority,
}: {
  img: Img
  sizes?: string
  className?: string
  priority?: boolean
}) {
  return (
    <picture className={className}>
      {img.avif && <source type="image/avif" srcSet={img.avif} sizes={sizes} />}
      <source type="image/webp" srcSet={img.webp} sizes={sizes} />
      <img
        src={img.src}
        alt={img.alt}
        width={img.width}
        height={img.height}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        style={{ aspectRatio: `${img.width} / ${img.height}` }}
      />
    </picture>
  )
}
