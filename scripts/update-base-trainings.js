// Replaces the drill lists of the base trainings with the ones in scripts/data/base-trainings.json.
// Run scripts/apply-ifaf-fixes.js --write first: the "before" lists describe the state after it.
// A training whose drills no longer match its "before" list was edited by someone and is left alone.
//   node scripts/update-base-trainings.js          (dry run, changes nothing)
//   node scripts/update-base-trainings.js --write
const { isDeepStrictEqual } = require('util');
const admin = require('./admin-app');
const trainings = require('./data/base-trainings.json');

async function main() {
  const [flag] = process.argv.slice(2);
  if (flag && flag !== '--write') {
    throw new Error('Usage: node scripts/update-base-trainings.js [--write]');
  }

  const db = admin.firestore();
  const updatedAt = new Date().toISOString();
  const totals = { changed: 0, upToDate: 0, skipped: 0 };

  // Everything is read and written in one transaction, so nothing can change in between.
  await db.runTransaction(async (transaction) => {
    const catalogue = await transaction.get(db.collection('drills'));
    const names = new Map(catalogue.docs.map((doc) => [doc.id, doc.get('translations.uk.name')]));
    const backup = {};
    const writes = [];

    for (const { id, name, before, after } of trainings) {
      const ref = db.collection('training-plans').doc(id);
      const doc = await transaction.get(ref);
      const skip = (reason) => {
        totals.skipped += 1;
        console.log(`SKIPPED ${id} (${name}): ${reason}`);
      };
      if (!doc.exists) {
        skip('not found');
        continue;
      }
      const current = doc.get('drills');
      if (isDeepStrictEqual(current, after)) {
        totals.upToDate += 1;
        continue;
      }
      if (!isDeepStrictEqual(current, before)) {
        skip('its drills differ from the "before" list');
        continue;
      }
      const missing = after.filter(({ drillId }) => !names.has(drillId));
      if (missing.length) {
        skip(`not in the catalogue: ${missing.map(({ drillId }) => drillId).join(', ')}`);
        continue;
      }

      const totalDuration = after.reduce((sum, { duration }) => sum + duration, 0);
      console.log(`change  ${id} (${name}): ${doc.get('totalDuration')} -> ${totalDuration} min`);
      for (const { drillId, duration } of after) {
        const added = before.some((drill) => drill.drillId === drillId) ? ' ' : '+';
        console.log(`        ${added} ${names.get(drillId)}, ${duration} min`);
      }
      backup[ref.path] = doc.data();
      writes.push(() => transaction.update(ref, { drills: after, totalDuration, updatedAt }));
      totals.changed += 1;
    }

    if (!flag || !writes.length) return;
    // The old records go to a local file before the commit, so the change can be undone.
    const file = `base-trainings-${updatedAt.replace(/[:.]/g, '-')}.backup.json`;
    require('fs').writeFileSync(file, JSON.stringify(backup, null, 2));
    console.log(`Old records saved to ${file}`);
    writes.forEach((write) => write());
  }, { maxAttempts: 1 });

  console.log(`${flag ? 'Done' : 'Dry run'}: ${JSON.stringify(totals)}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
