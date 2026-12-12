require('dotenv').config();
const mongoose = require('mongoose');
const app = require('./app');

async function start() {
  const uri = process.env.MONGODB_URI;
  const port = process.env.PORT || 3000;
  if (!uri) {
    console.error('MONGODB_URI is required.');
    process.exitCode = 1;
    return;
  }
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    app.listen(port, () => console.log(`IncidentDesk API listening on port ${port}`));
  } catch (_err) {
    console.error('Could not connect to MongoDB. Check your configuration and database availability.');
    process.exitCode = 1;
  }
}

start();
