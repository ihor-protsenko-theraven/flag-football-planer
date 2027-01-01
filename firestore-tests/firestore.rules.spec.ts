import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  setLogLevel,
  updateDoc,
  where,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

let env: RulesTestEnvironment;

const plan = (id: string, createdBy: string) => ({
  id,
  name: 'Monday practice',
  description: null,
  level: 'beginner',
  drills: [{ drillId: 'drill_001', duration: 10, order: 0 }],
  totalDuration: 10,
  scheduledDate: null,
  scheduledTime: null,
  createdBy,
  createdAt: '2026-12-01T09:00:00.000Z',
});

const playbook = (id: string, createdBy: string) => ({
  id,
  name: 'Fall',
  description: null,
  level: 'beginner',
  plays: [{ playId: 'p1', group: 'run' }],
  createdBy,
  createdAt: '2026-12-01T09:00:00.000Z',
});

const guest = () => env.unauthenticatedContext().firestore();
const alice = () => env.authenticatedContext('alice').firestore();
const bob = () => env.authenticatedContext('bob').firestore();
const admin = () => env.authenticatedContext('root', { admin: true }).firestore();

beforeAll(async () => {
  setLogLevel('silent'); // expected denials are otherwise logged as errors
  env = await initializeTestEnvironment({
    projectId: 'demo-flag-planer',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'training-plans/a1'), plan('a1', 'alice'));
    await setDoc(doc(db, 'training-plans/b1'), plan('b1', 'bob'));
    await setDoc(doc(db, 'training-plans/old'), plan('old', 'coach_default'));
    await setDoc(doc(db, 'playbooks/a1'), playbook('a1', 'alice'));
    await setDoc(doc(db, 'playbooks/base'), playbook('base', 'coach_pro'));
    await setDoc(doc(db, 'drills/d1'), { level: 'beginner' });
    await setDoc(doc(db, 'plays/p1'), { complexity: 'basic' });
  });
});

afterAll(() => env?.cleanup());

describe('training-plans: own data', () => {
  it('lists only own plans', async () => {
    const own = query(collection(alice(), 'training-plans'), where('createdBy', '==', 'alice'));
    const snapshot = await assertSucceeds(getDocs(own));
    expect(snapshot.docs.map((d) => d.id)).toEqual(['a1']);
  });

  it('reads, creates, edits and deletes own plans', async () => {
    const db = alice();
    await assertSucceeds(getDoc(doc(db, 'training-plans/a1')));
    await assertSucceeds(setDoc(doc(db, 'training-plans/a2'), plan('a2', 'alice')));
    await assertSucceeds(updateDoc(doc(db, 'training-plans/a1'), { name: 'Renamed' }));
    await assertSucceeds(deleteDoc(doc(db, 'training-plans/a1')));
  });

  it('accepts a plan without the optional fields', async () => {
    const { description, scheduledDate, scheduledTime, ...minimal } = plan('a3', 'alice');
    await assertSucceeds(setDoc(doc(alice(), 'training-plans/a3'), minimal));
  });
});

describe("training-plans: other people's data", () => {
  it.each([
    ['another coach', () => bob()],
    ['a guest', () => guest()],
    ['an admin', () => admin()],
  ])('is closed to %s', async (_who, connect) => {
    const ref = doc(connect(), 'training-plans/a1');
    await assertFails(getDoc(ref));
    await assertFails(updateDoc(ref, { name: 'Hacked' }));
    await assertFails(setDoc(ref, plan('a1', 'bob')));
    await assertFails(deleteDoc(ref));
  });

  it('rejects listing everything or filtering by another author', async () => {
    const plans = collection(bob(), 'training-plans');
    await assertFails(getDocs(plans));
    await assertFails(getDocs(query(plans, orderBy('createdAt', 'desc'))));
    await assertFails(getDocs(query(plans, where('createdBy', '==', 'alice'))));
  });

  it('rejects creating a plan as someone else, as coach_default or as a guest', async () => {
    await assertFails(setDoc(doc(bob(), 'training-plans/x'), plan('x', 'alice')));
    await assertFails(setDoc(doc(bob(), 'training-plans/x'), plan('x', 'coach_default')));
    await assertFails(setDoc(doc(guest(), 'training-plans/x'), plan('x', 'bob')));
  });

  it('rejects handing a plan over or rewriting its creation date', async () => {
    const ref = doc(alice(), 'training-plans/a1');
    await assertFails(updateDoc(ref, { createdBy: 'bob' }));
    await assertFails(updateDoc(ref, { createdAt: '2020-01-01T00:00:00.000Z' }));
  });

});

describe('training-plans: starter set', () => {
  const baseAuthors = ['coach_default', 'coach_mid', 'coach_pro', 'coach_school'];

  it('is listed and readable for guests and coaches, without private plans', async () => {
    for (const db of [guest(), alice()]) {
      await assertSucceeds(getDoc(doc(db, 'training-plans/old')));
      const base = query(collection(db, 'training-plans'), where('createdBy', 'in', baseAuthors));
      expect((await assertSucceeds(getDocs(base))).docs.map((d) => d.id)).toEqual(['old']);
      const mixed = query(collection(db, 'training-plans'), where('createdBy', 'in', [...baseAuthors, 'bob']));
      await assertFails(getDocs(mixed));
    }
  });

  it('cannot be changed, claimed, deleted or extended by guests and coaches', async () => {
    for (const db of [guest(), alice()]) {
      const ref = doc(db, 'training-plans/old');
      await assertFails(updateDoc(ref, { name: 'Hacked' }));
      await assertFails(updateDoc(ref, { createdBy: 'alice' }));
      await assertFails(deleteDoc(ref));
      await assertFails(setDoc(doc(db, 'training-plans/x'), plan('x', 'coach_mid')));
    }
    await assertFails(updateDoc(doc(alice(), 'training-plans/a1'), { createdBy: 'coach_default' }));
  });

  it('is managed by admins, who still cannot create plans for other coaches', async () => {
    const ref = doc(admin(), 'training-plans/old');
    await assertSucceeds(updateDoc(ref, { name: 'Better name' }));
    await assertFails(updateDoc(ref, { createdBy: 'root' }));
    await assertSucceeds(deleteDoc(ref));
    await assertSucceeds(setDoc(doc(admin(), 'training-plans/x'), plan('x', 'coach_pro')));
    await assertFails(setDoc(doc(admin(), 'training-plans/y'), plan('y', 'alice')));
  });
});

describe('training-plans: validation', () => {
  it.each([
    ['an empty name', { name: '' }],
    ['no drills', { drills: [] }],
    ['an unknown level', { level: 'pro' }],
    ['zero duration', { totalDuration: 0 }],
    ['an unknown field', { isAdmin: true }],
    ['a mismatched id', { id: 'other' }],
  ])('rejects %s', async (_what, change) => {
    await assertFails(
      setDoc(doc(alice(), 'training-plans/v1'), { ...plan('v1', 'alice'), ...change }),
    );
  });
});

describe('playbooks', () => {
  it('are created, edited and deleted by their author', async () => {
    const db = alice();
    await assertSucceeds(setDoc(doc(db, 'playbooks/a2'), playbook('a2', 'alice')));
    await assertSucceeds(updateDoc(doc(db, 'playbooks/a1'), { name: 'Spring', updatedAt: '2027-01-01T00:00:00.000Z' }));
    const own = query(collection(db, 'playbooks'), where('createdBy', 'in', ['alice']));
    expect((await assertSucceeds(getDocs(own))).docs.map((d) => d.id)).toEqual(['a1', 'a2']);
    await assertSucceeds(deleteDoc(doc(db, 'playbooks/a1')));
  });

  it.each([
    ['another coach', () => bob()],
    ['a guest', () => guest()],
    ['an admin', () => admin()],
  ])('of a coach are closed to %s', async (_who, connect) => {
    const ref = doc(connect(), 'playbooks/a1');
    await assertFails(getDoc(ref));
    await assertFails(updateDoc(ref, { name: 'Hacked' }));
    await assertFails(deleteDoc(ref));
    await assertFails(setDoc(doc(connect(), 'playbooks/x'), playbook('x', 'alice')));
    await assertFails(getDocs(collection(connect(), 'playbooks')));
  });

  it('of the base set are read by everyone and changed only by admins', async () => {
    for (const db of [guest(), alice()]) {
      const base = query(collection(db, 'playbooks'), where('createdBy', 'in', ['coach_default', 'coach_pro']));
      expect((await assertSucceeds(getDocs(base))).docs.map((d) => d.id)).toEqual(['base']);
      await assertFails(updateDoc(doc(db, 'playbooks/base'), { name: 'Hacked' }));
      await assertFails(deleteDoc(doc(db, 'playbooks/base')));
      await assertFails(setDoc(doc(db, 'playbooks/x'), playbook('x', 'coach_pro')));
    }
    await assertSucceeds(updateDoc(doc(admin(), 'playbooks/base'), { name: 'Better name' }));
    await assertFails(updateDoc(doc(admin(), 'playbooks/base'), { createdBy: 'root' }));
  });

  it.each([
    ['an empty name', { name: '' }],
    ['no plays', { plays: [] }],
    ['too many plays', { plays: Array(101).fill({ playId: 'p1', group: 'run' }) }],
    ['an unknown level', { level: 'pro' }],
    ['an unknown field', { isAdmin: true }],
    ['a mismatched id', { id: 'other' }],
  ])('reject %s', async (_what, change) => {
    await assertFails(setDoc(doc(alice(), 'playbooks/v1'), { ...playbook('v1', 'alice'), ...change }));
  });
});

describe.each(['drills/d1', 'plays/p1'])('catalogue %s', (path) => {
  it('is readable by guests', async () => {
    await assertSucceeds(getDoc(doc(guest(), path)));
  });

  it('is writable only with the boolean admin claim', async () => {
    const notAdmins = [
      guest(),
      bob(),
      env.authenticatedContext('eve', { admin: 'true' }).firestore(),
      env.authenticatedContext('eve2', { admin: false }).firestore(),
    ];
    for (const db of notAdmins) {
      await assertFails(updateDoc(doc(db, path), { level: 'advanced' }));
      await assertFails(setDoc(doc(db, `${path}-new`), { level: 'advanced' }));
      await assertFails(deleteDoc(doc(db, path)));
    }
    await assertSucceeds(updateDoc(doc(admin(), path), { level: 'advanced' }));
    await assertSucceeds(setDoc(doc(admin(), `${path}-new`), { level: 'advanced' }));
    await assertSucceeds(deleteDoc(doc(admin(), path)));
  });
});

it('denies collections that have no rule, even to an admin', async () => {
  await assertFails(getDoc(doc(admin(), 'secrets/s1')));
  await assertFails(setDoc(doc(admin(), 'secrets/s1'), { a: 1 }));
});
