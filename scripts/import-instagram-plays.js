// Adds the plays from scripts/data/instagram-plays.json to Firestore.
// Plays that already exist are skipped, so edits made in the admin panel are kept.
//   node scripts/import-instagram-plays.js          (dry run, changes nothing)
//   node scripts/import-instagram-plays.js --write
const admin = require('./admin-app');
const plays = require('./data/instagram-plays.json');

async function main() {
  const [flag] = process.argv.slice(2);
  if (flag && flag !== '--write') {
    throw new Error('Usage: node scripts/import-instagram-plays.js [--write]');
  }

  const db = admin.firestore();
  const refs = plays.map((play) => db.collection('plays').doc(play.id));
  const snapshots = await db.getAll(...refs);
  const missing = plays.filter((_, index) => !snapshots[index].exists);

  console.log(`${plays.length - missing.length} already in Firestore, ${missing.length} to add.`);
  missing.forEach((play) => console.log(`  ${play.id}: ${play.translations.en.name}`));
  if (!missing.length) return;
  if (!flag) {
    console.log('Dry run. Repeat with --write to add them.');
    return;
  }

  const batch = db.batch();
  // create() fails instead of overwriting if a play appeared in the meantime.
  missing.forEach((play) => batch.create(db.collection('plays').doc(play.id), play));
  await batch.commit();
  console.log(`Added ${missing.length} plays.`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
