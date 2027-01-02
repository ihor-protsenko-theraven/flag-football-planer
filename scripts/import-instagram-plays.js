// Adds the plays and drills taken from Instagram, and the plays from our own playbooks, to Firestore.
// Documents that already exist are skipped, so edits made in the admin panel are kept.
//   node scripts/import-instagram-plays.js          (dry run, changes nothing)
//   node scripts/import-instagram-plays.js --write
const admin = require('./admin-app');

const collections = {
  plays: [...require('./data/instagram-plays.json'), ...require('./data/playbook-plays.json')],
  drills: require('./data/instagram-drills.json'),
};

async function main() {
  const [flag] = process.argv.slice(2);
  if (flag && flag !== '--write') {
    throw new Error('Usage: node scripts/import-instagram-plays.js [--write]');
  }

  const db = admin.firestore();
  const batch = db.batch();
  let count = 0;

  for (const [name, items] of Object.entries(collections)) {
    const refs = items.map((item) => db.collection(name).doc(item.id));
    const snapshots = await db.getAll(...refs);
    const missing = items.filter((_, index) => !snapshots[index].exists);
    count += missing.length;

    console.log(`${name}: ${items.length - missing.length} already in Firestore, ${missing.length} to add.`);
    for (const item of missing) {
      console.log(`  ${item.id}: ${item.translations.en.name}`);
      // create() fails instead of overwriting if the document appeared in the meantime.
      batch.create(db.collection(name).doc(item.id), item);
    }
  }

  if (!count) return;
  if (!flag) {
    console.log('Dry run. Repeat with --write to add them.');
    return;
  }

  await batch.commit();
  console.log(`Added ${count} documents.`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
