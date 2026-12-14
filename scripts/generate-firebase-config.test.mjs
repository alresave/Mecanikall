import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, copyFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';

test('genera una configuración de Firebase ejecutable', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'mecanikall-firebase-'));
  try {
    await mkdir(join(dir, 'scripts'));
    await copyFile(new URL('./generate-firebase-config.mjs', import.meta.url), join(dir, 'scripts', 'generate-firebase-config.mjs'));
    const names = ['API_KEY', 'AUTH_DOMAIN', 'PROJECT_ID', 'STORAGE_BUCKET', 'MESSAGING_SENDER_ID', 'APP_ID', 'VAPID_KEY'];
    const env = { ...process.env, ...Object.fromEntries(names.map((name) => [`FIREBASE_${name}`, `test-${name}`])) };
    execFileSync(process.execPath, [join(dir, 'scripts', 'generate-firebase-config.mjs')], { env });
    const self = {};
    runInNewContext(await readFile(join(dir, 'firebase-config.js'), 'utf8'), { self });
    assert.equal(self.FIREBASE_CONFIG.apiKey, 'test-API_KEY');
    assert.equal(self.FIREBASE_CONFIG.vapidKey, 'test-VAPID_KEY');
    assert.equal(Object.keys(self.FIREBASE_CONFIG).length, names.length);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
