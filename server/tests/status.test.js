const { test } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/app');
const Incident = require('../src/models/Incident');

test('status cycle records history and validates transitions', async () => {
  const id = '507f1f77bcf86cd799439011';
  const state = { _id: id, status: 'Open', resolutionSummary: null, notes: [] };
  Incident.findOne = filter => ({ select: () => ({ lean: async () => state.status === filter.status ? { resolutionSummary: state.resolutionSummary } : null }) });
  Incident.findOneAndUpdate = async (filter, update) => {
    if (state.status !== filter.status || ('resolutionSummary' in filter && state.resolutionSummary !== filter.resolutionSummary)) return null;
    Object.assign(state, update.$set); state.notes.push(update.$push.notes); return { ...state };
  };
  Incident.exists = async () => true;
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}/api/incidents/${id}/status`;
  async function change(body) {
    const response = await fetch(base, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return { status: response.status, body: await response.json() };
  }
  try {
    assert.equal((await change({ status: 'Resolved', resolutionSummary: 'fixed' })).status, 400);
    assert.equal((await change({ status: 'Investigating' })).status, 200);
    assert.equal((await change({ status: 'Resolved' })).status, 400);
    assert.equal((await change({ status: 'Resolved', resolutionSummary: 'First fix' })).status, 200);
    assert.equal((await change({ status: 'Open', reopenReason: '   ' })).status, 400);
    const reopened = await change({ status: 'Open', reopenReason: 'Issue returned' });
    assert.equal(reopened.status, 200);
    assert.equal(reopened.body.resolutionSummary, null);
    assert.equal(reopened.body.notes.at(-1).type, 'status');
    assert.match(reopened.body.notes.at(-1).text, /Previous resolution: First fix/);
    assert.match(reopened.body.notes.at(-1).text, /Reopening reason: Issue returned/);
    assert.equal((await change({ status: 'Investigating' })).status, 200);
    const again = await change({ status: 'Resolved', resolutionSummary: 'Second fix' });
    assert.equal(again.status, 200);
    assert.equal(again.body.resolutionSummary, 'Second fix');
    assert.equal(again.body.notes.length, 5);
    assert.match(again.body.notes[1].text, /Resolution: First fix/);
  } finally { await new Promise(resolve => server.close(resolve)); }
});

test('reopening does not update when resolved lookup misses', async () => {
  let updateAttempted = false;
  Incident.findOne = () => ({ select: () => ({ lean: async () => null }) });
  Incident.exists = async () => true;
  Incident.findOneAndUpdate = async () => { updateAttempted = true; return null; };
  const server = app.listen(0);
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/incidents/507f1f77bcf86cd799439011/status`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Open', reopenReason: 'Issue returned' })
    });
    assert.equal(response.status, 400);
    assert.equal(updateAttempted, false);
  } finally { await new Promise(resolve => server.close(resolve)); }
});
