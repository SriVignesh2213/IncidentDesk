const mongoose = require('mongoose');

const noteSchema = new mongoose.Schema({
  text: { type: String, required: true, trim: true, maxlength: 4000 },
  type: { type: String, enum: ['note', 'status'], default: 'note' },
  createdAt: { type: Date, default: Date.now }
});
const incidentSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, required: true, trim: true, maxlength: 2000 },
  service: { type: String, required: true, trim: true, maxlength: 100 },
  severity: { type: String, required: true, enum: ['Low', 'Medium', 'High', 'Critical'] },
  status: { type: String, enum: ['Open', 'Investigating', 'Resolved'], default: 'Open' },
  notes: { type: [noteSchema], default: [] },
  resolutionSummary: { type: String, default: null }
}, { timestamps: true });
module.exports = mongoose.model('Incident', incidentSchema);
