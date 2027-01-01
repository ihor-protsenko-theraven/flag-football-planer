import { TestBed } from '@angular/core/testing';
import { BehaviorSubject, firstValueFrom, of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { PlaybookInput } from '../../models/playbook.model';
import { PlaybookDbService } from './playbook-db.service';
import { PlaybookService } from './playbook.service';

describe('PlaybookService', () => {
  const save = vi.fn();
  const input: PlaybookInput = {
    name: '  Fall  ', level: 'beginner',
    plays: [{ playId: 'p', group: 'red_zone', notes: '  ' }, { playId: 'r', group: 'run', notes: ' early ' }]
  };
  let service: PlaybookService;

  beforeEach(() => {
    save.mockReset().mockResolvedValue(undefined);
    TestBed.configureTestingModule({ providers: [
      { provide: PlaybookDbService, useValue: { createPlanId: () => 'generated', saveNewPlan: save, getPlansByAuthors: () => of([]) } },
      { provide: AuthService, useValue: { user$: new BehaviorSubject({ uid: 'ann' }), isAdmin: async () => false } }
    ] });
    service = TestBed.inject(PlaybookService);
  });

  it('saves plays in the order of their numbers, without empty notes', async () => {
    await firstValueFrom(service.create(input, { id: 'x', createdAt: '2027-01-01T00:00:00.000Z' }));
    expect(save).toHaveBeenCalledWith({
      name: 'Fall', description: null, level: 'beginner',
      plays: [{ playId: 'r', group: 'run', notes: 'early' }, { playId: 'p', group: 'red_zone' }],
      createdBy: 'ann', createdAt: '2027-01-01T00:00:00.000Z'
    }, 'x');
  });

  it.each([
    ['without a name', { name: ' ' }],
    ['without plays', { plays: [] }],
    ['with more plays than the rules accept', { plays: Array.from({ length: 101 }, (_, i) => ({ playId: `p${i}`, group: 'run' as const })) }]
  ])('does not send a playbook %s', async (_what, change) => {
    await expect(firstValueFrom(service.create({ ...input, ...change }))).rejects.toThrow('Invalid playbook');
    expect(save).not.toHaveBeenCalled();
  });
});
