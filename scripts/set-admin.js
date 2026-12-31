// Grants or removes the admin claim. Existing claims are kept.
//   node scripts/set-admin.js coach@example.com
//   node scripts/set-admin.js coach@example.com --remove
const admin = require('./admin-app');

async function main() {
  const [email, flag] = process.argv.slice(2);
  if (!email || (flag && flag !== '--remove')) {
    throw new Error('Usage: node scripts/set-admin.js <email> [--remove]');
  }

  const user = await admin.auth().getUserByEmail(email);
  const { admin: _previous, ...claims } = user.customClaims ?? {};
  if (!flag) claims.admin = true;
  await admin.auth().setCustomUserClaims(user.uid, claims);

  console.log(`${email}: admin ${flag ? 'removed' : 'granted'}. Sign out and in again to apply it.`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
