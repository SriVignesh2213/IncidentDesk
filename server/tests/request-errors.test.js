const { test } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/app');
const Incident = require('../src/models/Incident');

test('rejects malformed and oversized JSON with appropriate status codes', async () => {
  const server = app.listen(0);
  const url = `http://127.0.0.1:${server.address().port}/api/incidents`;
  try {
    const malformed = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' });
    assert.equal(malformed.status, 400);
    const oversized = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: 'x'.repeat(110000) }) });
    assert.equal(oversized.status, 413);
  } finally { await new Promise(resolve => server.close(resolve)); }
});

test('incident edits require an unchanged version', async () => {
  const original = '2026-12-12T10:00:00.000Z';
  let current = original;
  Incident.findOneAndUpdate = async (filter, changes) => {
    if (filter.updatedAt.toISOString() !== current) return null;
    current = '2026-12-12T10:01:00.000Z';
    return { ...changes, updatedAt: current };
  };
  Incident.exists = async () => true;
  const server = app.listen(0);
  const url = `http://127.0.0.1:${server.address().port}/api/incidents/507f1f77bcf86cd799439011`;
  async function edit(body) { return fetch(url, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
  try {
    assert.equal((await edit({ title: 'New title' })).status, 400);
    assert.equal((await edit({ title: 'New title', expectedUpdatedAt: original })).status, 200);
    assert.equal((await edit({ severity: 'High', expectedUpdatedAt: original })).status, 409);
  } finally { await new Promise(resolve => server.close(resolve)); }
});
