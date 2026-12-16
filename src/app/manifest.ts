import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Pails — Unified Cloud Storage',
    short_name: 'Unified Drive',
    description:
      'Combine multiple Google Drives into one unified cloud bucket, share entire folders cleanly, and access shared media from your mobile device.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f5efe6',
    theme_color: '#ea580c',
    icons: [
      {
        src: '/favicon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
  }
}
