// Adds the drills, defence plays and base trainings for PE teachers, new and experienced coaches,
// fills in who each old drill suits, and links the old plays to drills.
// New documents are only created, never overwritten. In old documents only empty fields are filled,
// so edits made in the admin panel are kept.
// The corrections from the audit of the base trainings apply only to records that still look
// as they did during the audit; null removes a field.
//   node scripts/apply-coach-sets.js          (dry run, changes nothing)
//   node scripts/apply-coach-sets.js --write
const { isDeepStrictEqual } = require('util');
const admin = require('./admin-app');

const created = {
  drills: require('./data/coach-drills.json'),
  plays: require('./data/coach-plays.json'),
  'training-plans': require('./data/coach-trainings.json'),
};
const audience = require('./data/drill-audience.json');
const playDrills = require('./data/play-drills.json');
const auditFixes = require('./data/audit-fixes.json');

async function main() {
  const [flag] = process.argv.slice(2);
  if (flag && flag !== '--write') {
    throw new Error('Usage: node scripts/apply-coach-sets.js [--write]');
  }

  const db = admin.firestore();
  const updatedAt = new Date().toISOString();

  // Everything is read and written in one transaction, so nothing can change in between.
  await db.runTransaction(async (transaction) => {
    const docs = {};
    for (const name of Object.keys(created)) {
      const snapshot = await transaction.get(db.collection(name));
      docs[name] = new Map(snapshot.docs.map((doc) => [doc.id, doc]));
    }

    const backup = {};
    const writes = [];
    // One update per document: a drill can get both an audience and a correction.
    const updates = new Map();
    const update = (doc, changes) => {
      backup[doc.ref.path] = doc.data();
      updates.set(doc.ref.path, { ref: doc.ref, changes: { ...updates.get(doc.ref.path)?.changes, ...changes } });
    };

    // A training or a play must not point at a drill that is neither in Firestore nor added here.
    const drillIds = new Set([...docs.drills.keys(), ...created.drills.map(({ id }) => id)]);
    const requireDrills = (owner, ids) => {
      const missing = ids.filter((id) => !drillIds.has(id));
      if (missing.length) throw new Error(`${owner} uses drills that do not exist: ${missing.join(', ')}`);
    };

    for (const [name, items] of Object.entries(created)) {
      const missing = items.filter(({ id }) => !docs[name].has(id));
      console.log(`${name}: ${items.length - missing.length} already in Firestore, ${missing.length} to add.`);
      for (const item of missing) {
        requireDrills(item.id, item.relatedDrillIds ?? item.drills?.map(({ drillId }) => drillId) ?? []);
        console.log(`  + ${item.id}: ${item.name ?? item.translations.uk.name}`);
        writes.push(() => transaction.create(db.collection(name).doc(item.id), item));
      }
    }

    let filled = 0;
    for (const { id, level, levelBefore, ...fields } of audience) {
      const doc = docs.drills.get(id);
      if (!doc) {
        console.log(`SKIPPED drill ${id}: not found`);
        continue;
      }
      const changes = Object.fromEntries(Object.entries(fields).filter(([field]) => doc.get(field) === undefined));
      if (level && doc.get('level') === levelBefore) {
        changes.level = level;
        console.log(`  level of ${id} (${doc.get('translations.uk.name')}): ${levelBefore} -> ${level}`);
      }
      if (!Object.keys(changes).length) continue;
      update(doc, changes);
      filled += 1;
    }
    console.log(`Old drills to fill in: ${filled}.`);

    let linked = 0;
    for (const { id, name, relatedDrillIds } of playDrills) {
      const doc = docs.plays.get(id);
      if (!doc) {
        console.log(`SKIPPED play ${id} (${name}): not found`);
        continue;
      }
      if (doc.get('relatedDrillIds')?.length) continue;
      requireDrills(id, relatedDrillIds);
      update(doc, { relatedDrillIds });
      linked += 1;
    }
    console.log(`Old plays to link to drills: ${linked}.`);

    for (const { path, name, before, after } of auditFixes) {
      const [collection, id] = path.split('/');
      const doc = docs[collection].get(id);
      const matches = (fields) =>
        doc && Object.entries(fields).every(([field, value]) => isDeepStrictEqual(doc.get(field) ?? null, value));
      if (matches(after)) continue;
      if (!matches(before)) {
        console.log(`SKIPPED correction of ${path} (${name}): ${doc ? 'changed since the audit' : 'not found'}`);
        continue;
      }
      requireDrills(path, after.drills?.map(({ drillId }) => drillId) ?? []);
      console.log(`  correct ${path} (${name}): ${Object.keys(after).join(', ')}`);
      update(doc, Object.fromEntries(Object.entries(after)
        .map(([field, value]) => [field, value ?? admin.firestore.FieldValue.delete()])));
    }
    for (const { ref, changes } of updates.values()) {
      writes.push(() => transaction.update(ref, { ...changes, updatedAt }));
    }

    if (!flag || !writes.length) return;
    if (Object.keys(backup).length) {
      // The old records go to a local file before the commit, so the change can be undone.
      const file = `coach-sets-${updatedAt.replace(/[:.]/g, '-')}.backup.json`;
      require('fs').writeFileSync(file, JSON.stringify(backup, null, 2));
      console.log(`Old records saved to ${file}`);
    }
    writes.forEach((write) => write());
  }, { maxAttempts: 1 });

  console.log(flag ? 'Done.' : 'Dry run. Repeat with --write to apply.');
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
