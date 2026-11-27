import { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'orbit - Life OS',
    short_name: 'orbit',
    description: 'Your time, aligned. A local-first task and calendar manager.',
    start_url: '/',
    display: 'standalone', // Bikin tampilannya fullscreen kayak app native
    background_color: '#0B0D12',
    theme_color: '#0B0D12',
    icons: [
      {
        src: '/icon-192x192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icon-512x512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}