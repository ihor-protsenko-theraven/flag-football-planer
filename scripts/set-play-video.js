// Replaces the video link of one play. Prints the old link first.
//   node scripts/set-play-video.js <playId> <url>          (dry run, changes nothing)
//   node scripts/set-play-video.js <playId> <url> --write
const admin = require('./admin-app');

async function main() {
  const [playId, videoUrl, flag] = process.argv.slice(2);
  if (!playId || !videoUrl?.startsWith('https://') || (flag && flag !== '--write')) {
    throw new Error('Usage: node scripts/set-play-video.js <playId> <url> [--write]');
  }

  const ref = admin.firestore().collection('plays').doc(playId);
  const snapshot = await ref.get();
  if (!snapshot.exists) throw new Error(`Play ${playId} not found.`);

  const { translations, videoUrl: oldUrl } = snapshot.data();
  console.log(`${translations?.en?.name}: ${oldUrl || '(no video)'} -> ${videoUrl}`);
  if (!flag) {
    console.log('Dry run. Repeat with --write to change it.');
    return;
  }

  await ref.update({ videoUrl, updatedAt: new Date().toISOString() });
  console.log('Changed.');
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
