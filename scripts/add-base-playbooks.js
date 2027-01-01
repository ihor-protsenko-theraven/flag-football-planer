// Adds the base playbooks that every visitor sees.
// New documents are only created, never overwritten, so edits made in the app are kept.
// A playbook deleted in the app would be created again.
//   node scripts/add-base-playbooks.js          (dry run, changes nothing)
//   node scripts/add-base-playbooks.js --write
const admin = require('./admin-app');
const playbooks = require('./data/base-playbooks.json');

async function main() {
  const [flag] = process.argv.slice(2);
  if (flag && flag !== '--write') {
    throw new Error('Usage: node scripts/add-base-playbooks.js [--write]');
  }

  const db = admin.firestore();
  const [plays, existing] = await Promise.all([
    db.collection('plays').get(), db.collection('playbooks').get(),
  ]);
  const names = new Map(plays.docs.map((doc) => [doc.id, doc.get('translations.uk.name')]));
  const existingIds = new Set(existing.docs.map(({ id }) => id));
  const batch = db.batch();
  const missing = playbooks.filter(({ id }) => !existingIds.has(id));
  console.log(`playbooks: ${playbooks.length - missing.length} already in Firestore, ${missing.length} to add.`);

  for (const playbook of missing) {
    const unknown = playbook.plays.filter(({ playId }) => !names.has(playId));
    if (unknown.length) {
      throw new Error(`${playbook.id} uses plays that do not exist: ${unknown.map(({ playId }) => playId).join(', ')}`);
    }
    console.log(`  + ${playbook.name}`);
    playbook.plays.forEach(({ playId, group }, index) => console.log(`      ${index + 1}. [${group}] ${names.get(playId)}`));
    batch.create(db.collection('playbooks').doc(playbook.id), playbook);
  }

  if (flag && missing.length) await batch.commit();
  console.log(flag ? 'Done.' : 'Dry run. Repeat with --write to apply.');
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
