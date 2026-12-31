import { TestBed } from '@angular/core/testing';
import { BehaviorSubject, Subject } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { DraftContent, toDraftContent, TrainingBuilderService } from './training-builder.service';
import { Training } from '../../models/training.model';
import { Drill } from '../../models/drill.model';

const saved: DraftContent = {
  name: 'Practice', description: '', level: 'advanced', scheduledDate: '2026-09-29', scheduledTime: '18:00',
  drills: [{ drillId: 'one', duration: 10, order: 0, notes: 'slow' }]
};
const first = { id: 'doc-1', createdAt: '2026-01-01T00:00:00.000Z' };
const second = { id: 'doc-2', createdAt: '2026-02-01T00:00:00.000Z' };
const catalogDrill = { id: 'two', duration: 15, name: 'Two' } as Drill;

let user$: Subject<{ uid: string } | null>;

function start(): TrainingBuilderService {
  TestBed.configureTestingModule({ providers: [{ provide: AuthService, useValue: { user$ } }] });
  return TestBed.inject(TrainingBuilderService);
}

/** A new injector stands for a page refresh: only localStorage survives. */
function refresh(): TrainingBuilderService {
  TestBed.tick();
  TestBed.resetTestingModule();
  return start();
}

describe('TrainingBuilderService', () => {
  let service: TrainingBuilderService;

  beforeEach(() => {
    localStorage.clear();
    user$ = new BehaviorSubject<{ uid: string } | null>({ uid: 'ann' });
    service = start();
  });

  it('keeps duplicate drills as separate instances when reordering and editing duration', () => {
    service.setTrainingDrills([
      { instanceId: 'first', drillId: 'same-drill', duration: 10, order: 0 },
      { instanceId: 'second', drillId: 'same-drill', duration: 20, order: 1 }
    ]);
    service.reorderDrills(0, 1);
    service.updateDrillDuration(0, 15);
    expect(service.trainingDrills().map(d => [d.instanceId, d.order, d.duration])).toEqual([
      ['second', 0, 15], ['first', 1, 10]
    ]);
    expect(service.totalDuration()).toBe(25);
  });

  it('ignores invalid durations and reorder indices', () => {
    service.setTrainingDrills([{ instanceId: 'first', drillId: 'drill', duration: 10, order: 0 }]);
    service.updateDrillDuration(0, NaN);
    service.updateDrillDuration(0, -1);
    service.reorderDrills(-1, 0);
    service.reorderDrills(0, 2);
    expect(service.totalDuration()).toBe(10);
    expect(service.trainingDrills()).toHaveLength(1);
  });

  describe('draft', () => {
    it('restores every field and the save identity after a refresh', () => {
      service.name.set('Draft');
      service.description.set('Goals');
      service.level.set('advanced');
      service.scheduledDate.set('2026-10-01');
      service.scheduledTime.set('19:30');
      service.addDrill(catalogDrill);
      service.updateDrillNotes(0, 'fast');
      service.ensureIdentity(() => first);

      const restored = refresh();
      expect(restored.draftStatus()).toBe('restored');
      expect([restored.name(), restored.description(), restored.level(), restored.scheduledDate(), restored.scheduledTime()])
        .toEqual(['Draft', 'Goals', 'advanced', '2026-10-01', '19:30']);
      expect(restored.trainingDrills()[0]).toMatchObject({ drillId: 'two', duration: 15, notes: 'fast' });
      expect(restored.ensureIdentity(() => second)).toEqual(first);
    });

    it('forgets a discarded draft and its save identity', () => {
      service.name.set('Draft');
      service.ensureIdentity(() => first);
      service.discard();
      const next = refresh();
      expect(next.name()).toBe('');
      expect(next.draftStatus()).toBe('clean');
      expect(next.ensureIdentity(() => second)).toEqual(second);
    });

    it.each(['{broken', '{"base":"x","content":{"name":"No drills"}}'])('ignores a damaged draft: %s', value => {
      localStorage.setItem('ffp-draft:ann:new', value);
      expect(refresh().name()).toBe('');
    });

    it('keeps working when the browser blocks storage', () => {
      const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
      service.name.set('Draft');
      expect(() => TestBed.tick()).not.toThrow();
      spy.mockRestore();
    });
  });

  describe('drafts of saved trainings', () => {
    it('keeps an edit apart from the draft of a new training', () => {
      service.name.set('New one');
      service.open('edit:a', saved);
      service.name.set('Changed');
      service.close('edit:a');
      expect(service.name()).toBe('New one');
      service.open('edit:a', saved);
      expect(service.name()).toBe('Changed');
      expect(service.draftStatus()).toBe('restored');
    });

    it('stores nothing when a training is opened without changes', () => {
      service.open('edit:a', saved);
      TestBed.tick();
      expect(service.isDirty()).toBe(false);
      expect(localStorage.getItem('ffp-draft:ann:edit:a')).toBeNull();
    });

    it('reports that the saved training has changed since the draft was started', () => {
      service.open('edit:a', saved);
      service.name.set('Mine');
      const next = refresh();
      next.open('edit:a', { ...saved, name: 'Theirs' });
      expect(next.name()).toBe('Mine');
      expect(next.draftStatus()).toBe('stale');
    });

    it('drops a saved draft even after leaving its page', () => {
      service.open('edit:a', saved);
      service.name.set('Changed');
      const snapshot = service.snapshot();
      service.close('edit:a');
      expect(service.markSaved('edit:a', snapshot)).toBe(true);
      expect(localStorage.getItem('ffp-draft:ann:edit:a')).toBeNull();
    });

    it('keeps changes made after the save has started', () => {
      service.open('edit:a', saved);
      service.name.set('Changed');
      const snapshot = service.snapshot();
      service.name.set('Changed again');
      expect(service.markSaved('edit:a', snapshot)).toBe(false);

      const next = refresh();
      next.open('edit:a', { ...saved, name: 'Changed' });
      expect(next.name()).toBe('Changed again');
      expect(next.draftStatus()).toBe('restored');
    });
  });

  describe('accounts', () => {
    it('hides a draft from the next account and gives it back to its owner', () => {
      service.name.set('Plan of Ann');
      service.addDrill(catalogDrill);
      user$.next(null);
      expect(service.name()).toBe('');
      user$.next({ uid: 'bob' });
      expect(service.name()).toBe('');
      expect(service.trainingDrills()).toEqual([]);
      service.name.set('Plan of Bob');
      user$.next({ uid: 'ann' });
      expect(service.name()).toBe('Plan of Ann');
      expect(service.trainingDrills()).toHaveLength(1);
    });

    it('closes an edit on sign-out and keeps its draft', () => {
      service.open('edit:a', saved);
      service.name.set('Changed');
      user$.next(null);
      expect(service.slot()).toBe('new');
      expect(service.name()).toBe('');
      user$.next({ uid: 'ann' });
      service.open('edit:a', saved);
      expect(service.name()).toBe('Changed');
    });

    it('adds the drills picked by a guest to the draft of the account, once', () => {
      service.name.set('Plan of Ann');
      service.addDrill(catalogDrill);
      user$.next(null);
      service.addDrill({ ...catalogDrill, id: 'three' });
      user$.next({ uid: 'ann' });
      expect(service.name()).toBe('Plan of Ann');
      expect(service.trainingDrills().map(d => [d.drillId, d.order])).toEqual([['two', 0], ['three', 1]]);
      user$.next(null);
      expect(service.trainingDrills()).toEqual([]);
    });

    it('keeps drills added before the session is restored', () => {
      service.name.set('Plan of Ann');
      service.addDrill(catalogDrill);
      TestBed.tick();
      user$ = new Subject();
      const next = refresh();
      next.addDrill({ ...catalogDrill, id: 'three' });
      TestBed.tick();
      user$.next({ uid: 'ann' });
      expect(next.name()).toBe('Plan of Ann');
      expect(next.trainingDrills().map(d => d.drillId)).toEqual(['two', 'three']);
    });

    it('does not reload the draft when the token of the same user is renewed', () => {
      service.addDrill(catalogDrill);
      const instance = service.trainingDrills()[0].instanceId;
      user$.next({ uid: 'ann' });
      expect(service.trainingDrills()[0].instanceId).toBe(instance);
    });

    it('removes drafts that belong to no account', () => {
      localStorage.setItem('ffp-training-draft:new', '{}');
      refresh();
      expect(localStorage.getItem('ffp-training-draft:new')).toBeNull();
    });
  });

  it('converts a saved training to form values in drill order', () => {
    const training = {
      id: 'a', name: 'Practice', description: null, level: 'beginner', createdAt: new Date(), totalDuration: 30,
      scheduledDate: new Date('2026-09-29T00:00:00.000Z'), scheduledTime: null,
      drills: [{ drillId: 'b', duration: 20, order: 1 }, { drillId: 'a', duration: 10, order: 0 }]
    } as Training;
    expect(toDraftContent(training)).toMatchObject({
      description: '', scheduledDate: '2026-09-29', scheduledTime: '',
      drills: [{ drillId: 'a' }, { drillId: 'b' }]
    });
  });
});
