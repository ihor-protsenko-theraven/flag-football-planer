// Gives the old "coach_default" training plans to a real account.
// Without --apply it only reports what would change.
//   node scripts/assign-legacy-trainings.js coach@example.com
//   node scripts/assign-legacy-trainings.js coach@example.com --apply
const fs = require('fs');
const admin = require('./admin-app');

const LEGACY_AUTHOR = 'coach_default';
const BATCH_SIZE = 400;

async function main() {
  const [email, flag] = process.argv.slice(2);
  if (!email || (flag && flag !== '--apply')) {
    throw new Error('Usage: node scripts/assign-legacy-trainings.js <email> [--apply]');
  }

  const { uid } = await admin.auth().getUserByEmail(email);
  const db = admin.firestore();
  const all = await db.collection('training-plans').get();
  // Plans without an author are as unreachable under the rules as coach_default ones.
  const legacy = all.docs.filter((doc) => (doc.get('createdBy') ?? LEGACY_AUTHOR) === LEGACY_AUTHOR);

  console.log(`Legacy plans: ${legacy.length} of ${all.size}`);
  legacy.forEach((doc) => console.log(`  ${doc.id}  ${doc.get('createdAt')}  ${doc.get('name')}`));
  if (!legacy.length) return;
  if (!flag) {
    console.log(`Dry run. Add --apply to assign them to ${email}.`);
    return;
  }

  const backup = `legacy-trainings-${Date.now()}.backup.json`;
  fs.writeFileSync(
    backup,
    JSON.stringify(legacy.map((doc) => ({ docId: doc.id, data: doc.data() })), null, 2),
    { flag: 'wx' },
  );
  console.log(`Backup: ${backup}`);

  for (let i = 0; i < legacy.length; i += BATCH_SIZE) {
    const batch = db.batch();
    // id is filled in because the rules require it to match on later edits.
    legacy
      .slice(i, i + BATCH_SIZE)
      .forEach((doc) => batch.update(doc.ref, { createdBy: uid, id: doc.id }));
    await batch.commit();
  }
  console.log(`Assigned ${legacy.length} plans to ${email}.`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
