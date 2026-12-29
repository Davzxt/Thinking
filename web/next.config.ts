import type { NextConfig } from 'next';

// Imagens e áudios gerados vêm do armazenamento a VPS por links temporários.
const media = ' ' + new URL(process.env.GATEWAY_URL || 'http://127.0.0.1:8787').origin;

const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'" + (process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''),
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://avatars.githubusercontent.com" + media,
  "font-src 'self'",
  "connect-src 'self'" + media,
  "media-src 'self' blob:" + media,
  "worker-src 'self'",
  "manifest-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self' https://github.com",
  ...(process.env.NODE_ENV === 'production' ? ['upgrade-insecure-requests'] : []),
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // a Vercel precisa levar o schema.sql junto, porque as tabelas dos Cérebros se criam sozinhas
  outputFileTracingIncludes: { '/api/cerebros/**': ['./db/schema.sql'] },
  reactStrictMode: true,
  // Os Cérebros são uma página estática: abrem rápido e funcionam mesmo com a VPS fora do ar.
  async rewrites() {
    return {
      beforeFiles: [{ source: '/', destination: '/cerebros/index.html' }],
      afterFiles: [{ source: '/cerebros', destination: '/cerebros/index.html' }],
      fallback: [],
    };
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      { source: '/cerebros/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' }] },
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' }, { key: 'Service-Worker-Allowed', value: '/' }] },
    ];
  },
};

export default nextConfig;
