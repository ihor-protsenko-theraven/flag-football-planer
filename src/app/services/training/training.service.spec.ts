import { TestBed } from '@angular/core/testing';
import { BehaviorSubject, firstValueFrom, of, TimeoutError } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { TrainingDbService } from './training-db.service';
import { SAVE_TIMEOUT_MS, TrainingService } from './training.service';
import { TrainingInput } from '../../models/training.model';

describe('TrainingService', () => {
  const save = vi.fn();
  const update = vi.fn();
  const getPlan = vi.fn();
  const plansByAuthor = vi.fn((authors: readonly string[]) => of([
    { id: `plan-of-${authors[0]}`, createdBy: authors[0], createdAt: '2026-12-01T09:00:00.000Z' }
  ]));
  const isAdmin = vi.fn();
  let user$: BehaviorSubject<{ uid: string } | null>;
  let service: TrainingService;
  const input: TrainingInput = {
    name: '  Practice  ', level: 'beginner', totalDuration: 10,
    drills: [{ drillId: 'drill-1', order: 0, duration: 10, notes: undefined }]
  };

  beforeEach(() => {
    save.mockReset().mockResolvedValue(undefined);
    update.mockReset().mockResolvedValue(undefined);
    getPlan.mockReset();
    plansByAuthor.mockClear();
    isAdmin.mockReset().mockResolvedValue(false);
    user$ = new BehaviorSubject<{ uid: string } | null>({ uid: 'alice' });
    TestBed.configureTestingModule({ providers: [
      { provide: TrainingDbService, useValue: {
        getPlansByAuthors: plansByAuthor, createPlanId: () => 'generated', saveNewPlan: save, updatePlan: update, getPlan
      } },
      { provide: AuthService, useValue: { user$, isAdmin } }
    ] });
    service = TestBed.inject(TrainingService);
  });

  it('sends no undefined values, which Firestore rejects', async () => {
    await firstValueFrom(service.createTraining(input));
    const payload = save.mock.calls[0][0];
    expect(payload).toMatchObject({ name: 'Practice', scheduledDate: null, scheduledTime: null, description: null });
    expect(payload.drills[0]).not.toHaveProperty('notes');
    expect(Object.values(payload)).not.toContain(undefined);
  });

  it('signs the training with the current user and ignores a passed author', async () => {
    await firstValueFrom(service.createTraining({ ...input, createdBy: 'bob' }));
    expect(save.mock.calls[0][0].createdBy).toBe('alice');
  });

  it('refuses to save for a guest', async () => {
    user$.next(null);
    await expect(firstValueFrom(service.createTraining(input))).rejects.toThrow('Not signed in');
    expect(save).not.toHaveBeenCalled();
  });

  it('loads only the current user\'s trainings and switches with the account', () => {
    const seen: string[][] = [];
    service.getTrainings().subscribe(list => seen.push(list.map(t => t.id)));
    user$.next({ uid: 'alice' });  // token refresh, not a new account
    user$.next(null);
    user$.next({ uid: 'bob' });
    expect(seen).toEqual([['plan-of-alice'], [], ['plan-of-bob']]);
    expect(plansByAuthor.mock.calls.map(([authors]) => authors)).toEqual([['alice'], ['bob']]);
  });

  it('shows the starter set to guests and finds its trainings by id', async () => {
    user$.next(null);
    const [base] = await firstValueFrom(service.baseTrainings$);
    expect(base.id).toBe('plan-of-coach_default');
    expect((await firstValueFrom(service.getTrainingById(base.id)))?.id).toBe(base.id);
    expect(await firstValueFrom(service.getTrainingById('nope'))).toBeUndefined();
  });

  it('lets coaches manage their own trainings and only admins manage the starter set', async () => {
    const [own] = await firstValueFrom(service.getTrainings());
    const [base] = await firstValueFrom(service.baseTrainings$);
    const check = async () => [
      await firstValueFrom(service.checkCanManage(own)), await firstValueFrom(service.checkCanManage(base))
    ];
    expect(await check()).toEqual([true, false]);
    expect([service.canManage(own), service.canManage(base)]).toEqual([true, false]);
    isAdmin.mockResolvedValue(true);
    user$.next({ uid: 'root' });
    expect(await check()).toEqual([false, true]);
    expect([service.canManage(own), service.canManage(base)]).toEqual([false, true]);
  });

  it('does not write until subscribed', () => {
    service.createTraining(input);
    service.updateTraining('a', input);
    expect(save).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it('rejects invalid durations without sending a write', async () => {
    const invalid = { ...input, drills: [{ drillId: 'one', duration: Infinity, order: 0 }] };
    await expect(firstValueFrom(service.createTraining(invalid))).rejects.toThrow('Invalid training');
    await expect(firstValueFrom(service.updateTraining('a', invalid))).rejects.toThrow('Invalid training');
    expect(save).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it('recalculates the total and serializes the scheduled date', async () => {
    await firstValueFrom(service.createTraining({
      ...input, totalDuration: 999, scheduledDate: new Date('2026-09-29T00:00:00Z')
    }));
    expect(save.mock.calls[0][0]).toMatchObject({ totalDuration: 10, scheduledDate: '2026-09-29T00:00:00.000Z' });
  });

  it('writes a new training under the given id and creation date', async () => {
    await firstValueFrom(service.createTraining(input, { id: 'draft-id', createdAt: '2026-01-01T00:00:00.000Z' }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ createdAt: '2026-01-01T00:00:00.000Z' }), 'draft-id');
  });

  it('updates a training without touching its author and creation date', async () => {
    await firstValueFrom(service.updateTraining('a', input));
    const [id, changes] = update.mock.calls[0];
    expect(id).toBe('a');
    expect(changes).toMatchObject({ name: 'Practice', scheduledDate: null, updatedAt: expect.any(String) });
    expect(changes).not.toHaveProperty('createdAt');
    expect(changes).not.toHaveProperty('createdBy');
  });

  it('passes a rejected write on', async () => {
    update.mockRejectedValue(new Error('permission-denied'));
    await expect(firstValueFrom(service.updateTraining('a', input))).rejects.toThrow('permission-denied');
  });

  it('fails when the server does not confirm the write in time', () => {
    vi.useFakeTimers();
    try {
      save.mockReturnValue(new Promise(() => {}));
      const error = vi.fn();
      service.createTraining(input).subscribe({ error });
      vi.advanceTimersByTime(SAVE_TIMEOUT_MS - 1);
      expect(error).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(error.mock.calls[0][0]).toBeInstanceOf(TimeoutError);
    } finally {
      vi.useRealTimers();
    }
  });

  it('loads one training with real dates, or undefined when it is missing', async () => {
    getPlan.mockResolvedValueOnce({ id: 'a', createdAt: '2026-01-01T00:00:00Z', scheduledDate: '2026-02-01T00:00:00Z' });
    expect((await firstValueFrom(service.loadTraining('a')))?.scheduledDate).toEqual(new Date('2026-02-01T00:00:00Z'));
    getPlan.mockResolvedValueOnce(undefined);
    expect(await firstValueFrom(service.loadTraining('b'))).toBeUndefined();
  });
});
