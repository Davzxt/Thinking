// Gera os ícones PNG do PWA e a imagem de compartilhamento a partir da logo.
import sharp from 'sharp';
import fs from 'node:fs';

const mark = (fg, dot) =>
  `<path d="M45.41 103.88A44 44 0 0 1 45.41 24.12M82.59 24.12A44 44 0 0 1 82.59 103.88" stroke="${fg}" stroke-width="16" stroke-linecap="round" fill="none"/><circle cx="64" cy="64" r="13" fill="${dot}"/>`;
const icon = (pad, rounded) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" ${rounded ? 'rx="28"' : ''} fill="#0047AB"/><g transform="translate(${pad} ${pad}) scale(${(128 - 2 * pad) / 128})">${mark('#FBF8EF', '#8FA9E8')}</g></svg>`;

fs.mkdirSync('public/icons', { recursive: true });
await sharp(Buffer.from(icon(20, true))).resize(192, 192).png().toFile('public/icons/icon-192.png');
await sharp(Buffer.from(icon(20, true))).resize(512, 512).png().toFile('public/icons/icon-512.png');
await sharp(Buffer.from(icon(30, false))).resize(512, 512).png().toFile('public/icons/icon-maskable-512.png');
await sharp(Buffer.from(icon(22, false))).resize(180, 180).png().toFile('public/icons/apple-touch-icon.png');

const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<rect width="1200" height="630" fill="#FBF8EF"/>
<g transform="translate(90 90) scale(.9)">${mark('#14161F', '#0047AB')}</g>
<text x="90" y="330" font-family="Georgia, serif" font-size="78" fill="#14161F">Invente a arquitetura</text>
<text x="90" y="420" font-family="Georgia, serif" font-size="78" fill="#14161F">que vai superar as IAs de hoje.</text>
<text x="90" y="520" font-family="Helvetica, Arial, sans-serif" font-size="30" fill="#4E5160">thinking · laboratório aberto de arquiteturas de IA</text>
<rect x="0" y="600" width="1200" height="30" fill="#0047AB"/></svg>`;
await sharp(Buffer.from(og)).png().toFile('public/og.png');
console.log('Ícones gerados.');
