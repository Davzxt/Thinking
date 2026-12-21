import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/app',
    name: 'Thinking',
    short_name: 'Thinking',
    description: 'Monte, treine e compare arquiteturas de IA leves.',
    start_url: '/app',
    scope: '/',
    display: 'standalone',
    display_override: ['window-controls-overlay', 'standalone'],
    orientation: 'any',
    background_color: '#FBF8EF',
    theme_color: '#FBF8EF',
    lang: 'pt-BR',
    categories: ['education', 'productivity', 'developer'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Laboratório', url: '/app/lab', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Meus treinos', url: '/app/treinos', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
    ],
  };
}
