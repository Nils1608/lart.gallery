import React from 'react'

/** Ersatz für next/link in der Demo-Datei: Navigation über #-Adressen. */
export default function Link({
  href,
  children,
  prefetch: _p,
  ...rest
}: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; prefetch?: boolean }) {
  void _p
  return (
    <a href={href.startsWith('/') ? `#${href}` : href} {...rest}>
      {children}
    </a>
  )
}
