import { TestBed } from '@angular/core/testing';
import { BehaviorSubject, firstValueFrom, of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { TrainingDbService } from './training-db.service';
import { TrainingService } from './training.service';
import { Training } from '../../models/training.model';

describe('TrainingService', () => {
  const save = vi.fn().mockResolvedValue(undefined);
  const plansByAuthor = vi.fn((uid: string) => of([{ id: `plan-of-${uid}`, createdAt: '2026-12-01T09:00:00.000Z' }]));
  let user$: BehaviorSubject<{ uid: string } | null>;
  const input: Omit<Training, 'id' | 'createdAt'> = {
    name: '  Practice  ', level: 'beginner', totalDuration: 10,
    scheduledDate: undefined, scheduledTime: undefined,
    drills: [{ drillId: 'drill-1', order: 0, duration: 10, notes: undefined }]
  };
  beforeEach(() => {
    save.mockClear();
    plansByAuthor.mockClear();
    user$ = new BehaviorSubject<{ uid: string } | null>({ uid: 'alice' });
    TestBed.configureTestingModule({ providers: [
      { provide: TrainingDbService, useValue: { getPlansByAuthor: plansByAuthor, saveNewPlan: save } },
      { provide: AuthService, useValue: { user$ } }
    ] });
  });
  it('omits absent fields, including optional drill notes, from a Firestore write', async () => {
    await firstValueFrom(TestBed.inject(TrainingService).createTraining(input));
    const payload = save.mock.calls[0][0];
    expect(payload.name).toBe('Practice');
    expect(payload).not.toHaveProperty('scheduledDate');
    expect(payload).not.toHaveProperty('scheduledTime');
    expect(payload.drills[0]).not.toHaveProperty('notes');
  });
  it('signs the training with the current user and ignores a passed author', async () => {
    await firstValueFrom(TestBed.inject(TrainingService).createTraining({ ...input, createdBy: 'bob' } as typeof input));
    expect(save.mock.calls[0][0].createdBy).toBe('alice');
  });

  it('refuses to save for a guest', async () => {
    user$.next(null);
    await expect(firstValueFrom(TestBed.inject(TrainingService).createTraining(input))).rejects.toThrow('Not signed in');
    expect(save).not.toHaveBeenCalled();
  });

  it('loads only the current user\'s trainings and switches with the account', () => {
    const seen: string[][] = [];
    TestBed.inject(TrainingService).getTrainings().subscribe(list => seen.push(list.map(t => t.id)));
    user$.next({ uid: 'alice' });  // token refresh, not a new account
    user$.next(null);
    user$.next({ uid: 'bob' });
    expect(seen).toEqual([['plan-of-alice'], [], ['plan-of-bob']]);
    expect(plansByAuthor.mock.calls.map(([uid]) => uid)).toEqual(['alice', 'bob']);
  });

  it('does not write until subscribed', () => {
    TestBed.inject(TrainingService).createTraining(input);
    expect(save).not.toHaveBeenCalled();
  });

  it('rejects invalid durations without sending a write', async () => {
    await expect(firstValueFrom(TestBed.inject(TrainingService).createTraining({
      ...input, drills: [{ drillId: 'one', duration: Infinity, order: 0 }]
    }))).rejects.toThrow('Invalid training');
    expect(save).not.toHaveBeenCalled();
  });

  it('recalculates the total and serializes the scheduled date', async () => {
    await firstValueFrom(TestBed.inject(TrainingService).createTraining({
      ...input, totalDuration: 999, scheduledDate: new Date('2026-09-29T00:00:00Z')
    }));
    expect(save.mock.calls[0][0]).toMatchObject({
      totalDuration: 10, scheduledDate: '2026-09-29T00:00:00.000Z'
    });
  });
});
