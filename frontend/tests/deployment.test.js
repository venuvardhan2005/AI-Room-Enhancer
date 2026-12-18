import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { resolveApiBase } from '../src/apiBase.js';

const vercelConfig = JSON.parse(
  await readFile(new URL('../vercel.json', import.meta.url), 'utf8'),
);

test('production API requests use the same-origin Vercel proxy', () => {
  assert.equal(
    resolveApiBase(false, 'http://localhost:8000'),
    '',
    'production must not use a configured local or cross-origin API base',
  );
  assert.deepEqual(vercelConfig.rewrites[0], {
    source: '/api/:path*',
    destination: 'https://ai-room-enhancer-backend.onrender.com/api/:path*',
  });
  assert.equal(
    vercelConfig.rewrites[0].destination.replace(':path*', 'media/rooms/original.jpg'),
    'https://ai-room-enhancer-backend.onrender.com/api/media/rooms/original.jpg',
  );
});

test('Vercel rewrite serves the SPA entry for page routes', () => {
  assert.deepEqual(vercelConfig.rewrites[1], {
    source: '/((?!api/).*)',
    destination: '/index.html',
  });
});

test('development API override is preserved and trimmed', () => {
  assert.equal(resolveApiBase(true, undefined), '');
  assert.equal(resolveApiBase(true, 'http://localhost:8000/'), 'http://localhost:8000');
});
