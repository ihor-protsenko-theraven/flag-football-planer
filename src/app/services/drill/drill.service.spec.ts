import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { FIRESTORE } from '../../core/config/firestore.config';
import { DrillAudience, suitsAudience } from '../../models/drill.model';
import { DrillService } from './drill.service';

const sdk = vi.hoisted(() => ({
  listen: vi.fn(), stop: vi.fn(),
  success: (_snapshot: { docs: unknown[] }) => {},
  failure: (_error: Error) => {}
}));
vi.mock('firebase/firestore', () => ({
  collection: vi.fn(), orderBy: vi.fn(), query: vi.fn(), doc: vi.fn(),
  onSnapshot: sdk.listen
}));

describe('DrillService loading', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sdk.listen.mockImplementation((_query, next, error) => {
      sdk.success = next;
      sdk.failure = error;
      return sdk.stop;
    });
    TestBed.configureTestingModule({ providers: [
      provideTranslateService(), { provide: FIRESTORE, useValue: {} }
    ] });
  });

  it('shares a single listener and releases it when its owner is destroyed', () => {
    const service = TestBed.inject(DrillService);
    const first = service.getDrills().subscribe();
    const second = service.getDrills().subscribe();
    expect(sdk.listen).toHaveBeenCalledTimes(1);
    sdk.success({ docs: [] });
    expect(service.state().status).toBe('ready');
    first.unsubscribe(); second.unsubscribe();
    TestBed.resetTestingModule();
    expect(sdk.stop).toHaveBeenCalledOnce();
  });

  it('shows a failed read and recovers after retry', () => {
    const service = TestBed.inject(DrillService);
    expect(service.state().status).toBe('loading');
    sdk.failure(new Error('permission-denied'));
    expect(service.state()).toEqual({ status: 'error', data: [] });
    expect(sdk.stop).toHaveBeenCalledOnce();
    service.retry();
    expect(service.state().status).toBe('loading');
    sdk.success({ docs: [] });
    expect(service.state().status).toBe('ready');
    expect(sdk.listen).toHaveBeenCalledTimes(2);
  });
});

describe('suitsAudience', () => {
  const drill = { ages: ['10-12'], groupSizes: ['class'], places: [] } as DrillAudience;

  it('checks every chosen value', () => {
    expect(suitsAudience(drill, {})).toBe(true);
    expect(suitsAudience(drill, { age: '10-12', groupSize: 'class' })).toBe(true);
    expect(suitsAudience(drill, { age: '10-12', groupSize: 'small' })).toBe(false);
    expect(suitsAudience(drill, { age: '16+' })).toBe(false);
  });
  it('treats an empty or missing list as no limit', () => {
    expect(suitsAudience(drill, { place: 'gym' })).toBe(true);
    expect(suitsAudience({}, { age: '6-9', groupSize: 'team', place: 'field' })).toBe(true);
  });
});
