// Brings the base playbooks that every visitor sees in line with data/base-playbooks.json.
// A playbook edited in the app (it has updatedAt) is skipped, so those edits are kept.
// A playbook deleted in the app would be created again.
//   node scripts/apply-base-playbooks.js          (dry run, changes nothing)
//   node scripts/apply-base-playbooks.js --write
const { writeFileSync } = require('fs');
const { isDeepStrictEqual } = require('util');
const admin = require('./admin-app');
const playbooks = require('./data/base-playbooks.json');

async function main() {
  const [flag] = process.argv.slice(2);
  if (flag && flag !== '--write') {
    throw new Error('Usage: node scripts/apply-base-playbooks.js [--write]');
  }

  const db = admin.firestore();
  // Everything is read and written in one transaction, so nothing can change in between.
  await db.runTransaction(async (transaction) => {
    const plays = new Map((await transaction.get(db.collection('plays'))).docs.map((doc) => [doc.id, doc]));
    const existing = await transaction.getAll(...playbooks.map(({ id }) => db.collection('playbooks').doc(id)));
    const backup = {};
    const writes = [];

    playbooks.forEach((playbook, index) => {
      const doc = existing[index];
      if (isDeepStrictEqual(doc.data(), playbook)) {
        console.log(`  = ${playbook.name}: up to date`);
        return;
      }
      if (doc.get('updatedAt')) {
        console.log(`SKIPPED ${playbook.id} (${doc.get('name')}): edited in the app`);
        return;
      }
      console.log(`  ${doc.exists ? '~' : '+'} ${playbook.name}`);
      playbook.plays.forEach(({ playId, group }, position) => {
        const play = plays.get(playId);
        if (!play) throw new Error(`${playbook.id} uses a play that does not exist: ${playId}`);
        // The catalogue also holds 4v4 plays, and the base playbooks are for 5v5.
        if (play.get('personnel') !== '5v5') throw new Error(`${playbook.id} uses a play that is not 5v5: ${playId}`);
        console.log(`      ${position + 1}. [${group}] ${play.get('translations.uk.name')}`);
      });
      if (doc.exists) backup[doc.ref.path] = doc.data();
      writes.push(() => transaction.set(doc.ref, playbook));
    });

    if (!flag) return;
    if (Object.keys(backup).length) {
      // The old records go to a local file before the commit, so the change can be undone.
      const file = `base-playbooks-${new Date().toISOString().replace(/[:.]/g, '-')}.backup.json`;
      writeFileSync(file, JSON.stringify(backup, null, 2));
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
