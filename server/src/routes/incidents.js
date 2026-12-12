const express = require('express');
const mongoose = require('mongoose');
const Incident = require('../models/Incident');
const router = express.Router();
const statuses = ['Open', 'Investigating', 'Resolved'];
const severities = ['Low', 'Medium', 'High', 'Critical'];
const text = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max;
const fail = (res, message) => res.status(400).json({ error: message });
const asyncRoute = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.post('/', asyncRoute(async (req, res) => {
  const { title, description, severity, service } = req.body || {};
  if (!text(title, 120) || !text(description, 2000) || !text(service, 100) || !severities.includes(severity)) return fail(res, 'Provide a title (1–120), description (1–2000), service (1–100), and valid severity.');
  const incident = await Incident.create({ title: title.trim(), description: description.trim(), service: service.trim(), severity });
  res.status(201).json(incident);
}));

router.get('/', asyncRoute(async (req, res) => {
  const { status, severity, service } = req.query;
  if ((status !== undefined && !statuses.includes(status)) || (severity !== undefined && !severities.includes(severity)) || (service !== undefined && !text(service, 100))) return fail(res, 'Invalid incident filter.');
  const filter = {};
  if (status !== undefined) filter.status = status;
  if (severity !== undefined) filter.severity = severity;
  if (service !== undefined) filter.service = service.trim();
  res.json(await Incident.find(filter).sort({ createdAt: -1 }));
}));

router.use('/:id', (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 'Invalid incident ID.');
  next();
});

router.get('/:id', asyncRoute(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) return res.status(404).json({ error: 'Incident not found.' });
  res.json(incident);
}));

router.patch('/:id', asyncRoute(async (req, res) => {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) return fail(res, 'Provide incident fields to update.');
  const allowed = ['title', 'description', 'service', 'severity'];
  const keys = Object.keys(body).filter(key => key !== 'expectedUpdatedAt');
  if (Object.keys(body).some(key => key !== 'expectedUpdatedAt' && !allowed.includes(key))) return fail(res, 'Only incident details can be updated.');
  if (typeof body.expectedUpdatedAt !== 'string' || !Number.isFinite(Date.parse(body.expectedUpdatedAt))) return fail(res, 'A valid expectedUpdatedAt is required.');
  if (!keys.length || keys.some(key => !allowed.includes(key))) return fail(res, 'Only title, description, service, and severity can be updated.');
  const limits = { title: 120, description: 2000, service: 100 };
  for (const key of keys) {
    if (key === 'severity' ? !severities.includes(body[key]) : !text(body[key], limits[key])) return fail(res, `Invalid ${key}.`);
  }
  const changes = Object.fromEntries(keys.map(key => [key, body[key].trim()]));
  const incident = await Incident.findOneAndUpdate({ _id: req.params.id, updatedAt: new Date(body.expectedUpdatedAt) }, changes, { new: true, runValidators: true });
  if (!incident) {
    if (!await Incident.exists({ _id: req.params.id })) return res.status(404).json({ error: 'Incident not found.' });
    return res.status(409).json({ error: 'This incident changed since you opened it. Cancel editing, refresh details, and try again.' });
  }
  res.json(incident);
}));

router.post('/:id/notes', asyncRoute(async (req, res) => {
  if (!text(req.body?.text, 1000)) return fail(res, 'Note must be 1–1000 characters.');
  const incident = await Incident.findByIdAndUpdate(req.params.id, { $push: { notes: { text: req.body.text.trim() } } }, { new: true, runValidators: true });
  if (!incident) return res.status(404).json({ error: 'Incident not found.' });
  res.status(201).json(incident);
}));

router.patch('/:id/status', asyncRoute(async (req, res) => {
  const { status, resolutionSummary, reopenReason } = req.body || {};
  if (!statuses.includes(status)) return fail(res, 'Invalid target status.');
  if (status === 'Resolved' ? !text(resolutionSummary, 2000) : resolutionSummary !== undefined) return fail(res, 'A resolution summary is required only when resolving an incident.');
  if (status === 'Open' ? !text(reopenReason, 1000) : reopenReason !== undefined) return fail(res, 'A reopening reason is required only when reopening an incident.');
  const previous = { Open: 'Resolved', Investigating: 'Open', Resolved: 'Investigating' }[status];
  const filter = { _id: req.params.id, status: previous };
  let event = `Status changed from ${previous} to ${status}.`;
  const fields = { status };
  if (status === 'Resolved') {
    fields.resolutionSummary = resolutionSummary.trim();
    event += `\nResolution: ${fields.resolutionSummary}`;
  }
  if (status === 'Open') {
    const existing = await Incident.findOne(filter).select('resolutionSummary').lean();
    if (!existing) {
      if (!await Incident.exists({ _id: req.params.id })) return res.status(404).json({ error: 'Incident not found.' });
      return fail(res, 'Invalid status transition.');
    }
    filter.resolutionSummary = existing.resolutionSummary ?? null;
    if (existing.resolutionSummary) event += `\nPrevious resolution: ${existing.resolutionSummary}`;
    event += `\nReopening reason: ${reopenReason.trim()}`;
    fields.resolutionSummary = null;
  }
  const incident = await Incident.findOneAndUpdate(filter, { $set: fields, $push: { notes: { type: 'status', text: event } } }, { new: true, runValidators: true });
  if (!incident) {
    if (!await Incident.exists({ _id: req.params.id })) return res.status(404).json({ error: 'Incident not found.' });
    return fail(res, 'Invalid status transition.');
  }
  res.json(incident);
}));

module.exports = router;
