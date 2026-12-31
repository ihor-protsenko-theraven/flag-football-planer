const admin = require('firebase-admin');

// Emulator: FIRESTORE_EMULATOR_HOST / FIREBASE_AUTH_EMULATOR_HOST are set, no key needed.
// Live project: put serviceAccountKey.json in the repository root (it is git-ignored).
const emulated = process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST;

admin.initializeApp(
  emulated
    ? { projectId: process.env.GCLOUD_PROJECT || 'demo-flag-planer' }
    : { credential: admin.credential.cert(require('../serviceAccountKey.json')) },
);

module.exports = admin;
