import { test } from 'node:test';
import assert from 'node:assert/strict';
import { connect, createApp } from '../server/app.js';

test('sharing grants access and saved formatting persists', async () => {
  const server = createApp(await connect()).listen(0);
  const call = (user, path, method = 'GET', body) => fetch(`http://localhost:${server.address().port}/api${path}`,
    { method, headers: { 'x-user': user, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  try {
    const doc = await (await call('asha', '/import', 'POST', { filename: 'plan.md', text: '# Plan\n- one' })).json();
    const path = `/docs/${doc.id}`;
    assert.equal((await call('ben', path)).status, 403);
    assert.equal((await call('ben', path + '/share', 'POST', { username: 'chitra' })).status, 403);
    await call('asha', path + '/share', 'POST', { username: 'ben' });
    const seen = await (await call('ben', path)).json();
    assert.deepEqual(seen.content.content.map(n => n.type), ['heading', 'bulletList']);
  } finally { server.close(); }
});
