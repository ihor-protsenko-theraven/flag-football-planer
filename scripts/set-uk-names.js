// Applies the Ukrainian play and drill names from scripts/data/uk-names.json.
// Only translations.uk.name changes; records that already have the name are skipped.
//   node scripts/set-uk-names.js          (dry run, changes nothing)
//   node scripts/set-uk-names.js --write
const admin = require('./admin-app');
const names = require('./data/uk-names.json');

async function main() {
  const [flag] = process.argv.slice(2);
  if (flag && flag !== '--write') {
    throw new Error('Usage: node scripts/set-uk-names.js [--write]');
  }

  const db = admin.firestore();
  const batch = db.batch();
  const updatedAt = new Date().toISOString();
  let changes = 0;

  for (const [collection, byId] of Object.entries(names)) {
    const refs = Object.keys(byId).map((id) => db.collection(collection).doc(id));
    for (const snapshot of await db.getAll(...refs)) {
      if (!snapshot.exists) {
        console.log(`${collection}/${snapshot.id}: not found, skipped`);
        continue;
      }
      const oldName = snapshot.data().translations?.uk?.name;
      const newName = byId[snapshot.id];
      if (oldName === newName) continue;
      console.log(`${collection}/${snapshot.id}: ${oldName} -> ${newName}`);
      batch.update(snapshot.ref, { 'translations.uk.name': newName, updatedAt });
      changes += 1;
    }
  }

  if (!flag) {
    console.log(`Dry run: ${changes} names to change. Repeat with --write to change them.`);
    return;
  }
  if (changes) await batch.commit();
  console.log(`Changed ${changes} names.`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
