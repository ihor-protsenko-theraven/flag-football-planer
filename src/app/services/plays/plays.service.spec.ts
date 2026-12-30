import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { FIRESTORE } from '../../core/config/firestore.config';
import { PlaysService } from './plays.service';

const sdk = vi.hoisted(() => ({
  listen: vi.fn(),
  success: (_snapshot: { docs: unknown[] }) => {},
  failure: (_error: Error) => {}
}));
vi.mock('firebase/firestore', () => ({
  addDoc: vi.fn(), collection: vi.fn(), deleteDoc: vi.fn(), doc: vi.fn(),
  orderBy: vi.fn(), query: vi.fn(), updateDoc: vi.fn(), onSnapshot: sdk.listen
}));

describe('PlaysService loading', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sdk.listen.mockImplementation((_query, next, error) => {
      sdk.success = next;
      sdk.failure = error;
      return vi.fn();
    });
    TestBed.configureTestingModule({ providers: [
      provideTranslateService(), { provide: FIRESTORE, useValue: {} }
    ] });
  });

  it('keeps the plays signal readable after a failed read and recovers on retry', () => {
    const service = TestBed.inject(PlaysService);
    expect(service.state().status).toBe('loading');
    sdk.failure(new Error('permission-denied'));
    expect(service.state().status).toBe('error');
    expect(service.plays()).toEqual([]);

    service.retry();
    sdk.success({ docs: [{ id: 'one', data: () => ({ translations: { en: { name: 'Slant' } } }) }] });
    expect(service.state().status).toBe('ready');
    expect(service.plays().map(play => play.name)).toEqual(['Slant']);
  });
});
