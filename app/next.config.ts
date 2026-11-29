import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(__filename)

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  devIndicators: false,
  // Schriften für die Visitenkarte mit ins Server-Paket (standalone) nehmen
  outputFileTracingIncludes: { '/a/[slug]/card.png': ['./src/og/fonts/**'], '/[locale]/artists/[slug]': ['./src/og/fonts/**'] },
  // Startadresse: gemerkte Sprache (Cookie aus dem Sprachwechsel), sonst Englisch.
  // Keine Erkennung über Browser oder Standort (Konzept: ohne automatische Umleitung).
  async redirects() {
    return [
      { source: '/', has: [{ type: 'cookie', key: 'lart-lang', value: 'de' }], destination: '/de', permanent: false },
      { source: '/', destination: '/en', permanent: false },
    ]
  },
  images: {
    localPatterns: [
      {
        pathname: '/api/media/file/**',
      },
    ],
  },
  webpack: (webpackConfig) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }

    return webpackConfig
  },
  turbopack: {
    root: path.resolve(dirname),
  },
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
