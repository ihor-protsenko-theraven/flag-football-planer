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

  it('filters plays by format together with the other filters', () => {
    const service = TestBed.inject(PlaysService);
    const play = (id: string, personnel: string, category: string) => ({
      id, data: () => ({ personnel, category, translations: { en: { name: id } } })
    });
    sdk.success({ docs: [
      play('five-pass', '5v5', 'pass_play'), play('four-pass', '4v4', 'pass_play'), play('four-run', '4v4', 'run_play')
    ] });
    const ids = (...args: Parameters<PlaysService['filterAndSearchPlays']>) =>
      service.filterAndSearchPlays(...args).map(found => found.id);

    expect(ids('', 'all', 'all', '4v4')).toEqual(['four-pass', 'four-run']);
    expect(ids('', 'pass_play', 'all', '4v4')).toEqual(['four-pass']);
    expect(ids('', 'all', 'all', 'all')).toHaveLength(3);
  });
});
