// Applies one reviewed set of catalogue corrections: corrects fields, swaps drills in the
// base trainings and deletes records, as listed in scripts/data/<set>-fixes.json and
// scripts/data/<set>-cleanup.json. Sets: "ifaf" (IFAF 5v5 rules, the default),
// "duplicates" (repeated plays and drills) and "images" (bundled diagrams instead of links).
// A text that no longer matches its "before" value was edited by someone and is left alone.
// A drill that any other training still uses is not deleted.
//   node scripts/apply-ifaf-fixes.js [duplicates|images]          (dry run, changes nothing)
//   node scripts/apply-ifaf-fixes.js [duplicates|images] --write
const { isDeepStrictEqual } = require('util');
const admin = require('./admin-app');

const SETS = ['ifaf', 'duplicates', 'images'];

async function main() {
  const args = process.argv.slice(2);
  const set = SETS.includes(args[0]) ? args.shift() : 'ifaf';
  const [flag] = args;
  if (args.length > 1 || (flag && flag !== '--write')) {
    throw new Error(`Usage: node scripts/apply-ifaf-fixes.js [${SETS.join('|')}] [--write]`);
  }
  const fixes = require(`./data/${set}-fixes.json`);
  const cleanup = require(`./data/${set}-cleanup.json`);

  const db = admin.firestore();
  const updatedAt = new Date().toISOString();
  const backup = {};
  const totals = { texts: 0, trainings: 0, deleted: 0, skipped: 0 };
  const skip = (message) => {
    totals.skipped += 1;
    console.log(`SKIPPED ${message}`);
  };

  // Everything is read and written in one transaction, so nothing can change in between.
  await db.runTransaction(async (transaction) => {
    const catalogue = {};
    for (const name of ['plays', 'drills']) {
      const snapshot = await transaction.get(db.collection(name));
      catalogue[name] = new Map(snapshot.docs.map((doc) => [doc.id, doc]));
    }
    const plans = (await transaction.get(db.collection('training-plans'))).docs;
    // A dry run only prints: a write queued here would be committed with the transaction.
    const writes = [];
    const plan = (doc, message, write) => {
      console.log(message);
      backup[doc.ref.path] = doc.data();
      writes.push(write);
    };

    const updates = new Map();
    for (const { collection, id, field, before, after } of fixes) {
      const doc = catalogue[collection].get(id);
      const current = doc?.get(field);
      if (isDeepStrictEqual(current, after)) continue;
      if (!isDeepStrictEqual(current, before)) {
        skip(`${collection}/${id} ${field}: missing or edited since the review`);
        continue;
      }
      updates.set(doc, { ...updates.get(doc), [field]: after });
      totals.texts += 1;
    }

    const drillsAfter = new Map(plans.map((doc) => [doc.id, doc.data().drills ?? []]));
    const changedPlans = new Set();
    for (const { id, drillId, set } of cleanup.trainings) {
      const drills = drillsAfter.get(id);
      if (!drills) {
        skip(`training-plans/${id}: not found`);
        continue;
      }
      const next = drills.map((drill) => (drill.drillId === drillId ? { ...drill, ...set } : drill));
      if (isDeepStrictEqual(next, drills)) continue;
      drillsAfter.set(id, next);
      changedPlans.add(id);
    }

    const used = new Map();
    for (const drills of drillsAfter.values()) {
      for (const id of new Set(drills.map((drill) => drill.drillId))) {
        used.set(id, (used.get(id) ?? 0) + 1);
      }
    }
    const removals = [];
    for (const [collection, ids] of Object.entries(cleanup.delete)) {
      for (const id of ids) {
        const doc = catalogue[collection].get(id);
        if (!doc) continue;
        if (collection === 'drills' && used.has(id)) {
          skip(`drills/${id}: still used in ${used.get(id)} training(s), not deleted`);
          continue;
        }
        removals.push(doc);
      }
    }

    for (const [doc, fields] of updates) {
      plan(doc, `fix     ${doc.ref.path}: ${Object.keys(fields).join(', ')}`, () =>
        transaction.update(doc.ref, { ...fields, updatedAt }));
    }
    for (const doc of plans.filter(({ id }) => changedPlans.has(id))) {
      plan(doc, `drills  ${doc.ref.path}`, () =>
        transaction.update(doc.ref, { drills: drillsAfter.get(doc.id), updatedAt }));
    }
    for (const doc of removals) {
      plan(doc, `delete  ${doc.ref.path}: ${doc.get('translations.en.name')}`, () =>
        transaction.delete(doc.ref));
    }
    totals.trainings = changedPlans.size;
    totals.deleted = removals.length;

    if (!flag || !writes.length) return;
    // The old records go to a local file before the commit, so the change can be undone.
    const file = `${set}-${updatedAt.replace(/[:.]/g, '-')}.backup.json`;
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
