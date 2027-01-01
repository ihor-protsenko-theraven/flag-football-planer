import { TestBed } from '@angular/core/testing';
import { BehaviorSubject } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { PlaybookBuilderService, toPlaybookDraft } from './playbook-builder.service';
import { Playbook } from '../../models/playbook.model';

let user$: BehaviorSubject<{ uid: string } | null>;

/** A new injector stands for a page refresh: only localStorage survives. */
function start(): PlaybookBuilderService {
  TestBed.tick();
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [{ provide: AuthService, useValue: { user$ } }] });
  return TestBed.inject(PlaybookBuilderService);
}

const ids = (service: PlaybookBuilderService) => service.plays().map(play => `${play.group}:${play.playId}`);

describe('PlaybookBuilderService', () => {
  let service: PlaybookBuilderService;

  beforeEach(() => {
    localStorage.clear();
    user$ = new BehaviorSubject<{ uid: string } | null>({ uid: 'ann' });
    service = start();
  });

  it('puts a play into the group of its category or into the chosen one, and only once', () => {
    expect(service.addPlay({ id: 'p', category: 'pass_play' })).toBe('added');
    expect(service.addPlay({ id: 'r', category: 'run_play' })).toBe('added');
    expect(service.addPlay({ id: 'd', category: 'pass_play' }, 'deep_pass')).toBe('added');
    expect(service.addPlay({ id: 'p', category: 'pass_play' }, 'red_zone')).toBe('duplicate');
    expect(ids(service)).toEqual(['run:r', 'short_pass:p', 'deep_pass:d']);
  });

  it('stops at the number of plays that the security rules accept', () => {
    for (let i = 0; i < 100; i++) service.addPlay({ id: `p${i}`, category: 'pass_play' });
    expect(service.addPlay({ id: 'extra', category: 'pass_play' })).toBe('full');
    expect(service.plays()).toHaveLength(100);
  });

  it('moves plays inside a group and between groups', () => {
    ['a', 'b', 'c'].forEach(id => service.addPlay({ id, category: 'pass_play' }));
    service.updateNotes('c', 'vs man');
    service.movePlay('c', 'short_pass', 0);
    expect(ids(service)).toEqual(['short_pass:c', 'short_pass:a', 'short_pass:b']);
    service.movePlay('a', 'red_zone');
    service.movePlay('c', 'red_zone', 0);
    expect(ids(service)).toEqual(['short_pass:b', 'red_zone:c', 'red_zone:a']);
    expect(service.plays()[1].notes).toBe('vs man');
    service.movePlay('missing', 'run');
    expect(service.plays()).toHaveLength(3);
  });

  it('restores the draft after a refresh and keeps it apart from other accounts', () => {
    service.name.set('Fall');
    service.addPlay({ id: 'a', category: 'run_play' });
    service = start();
    expect([service.name(), ids(service), service.draftStatus()]).toEqual(['Fall', ['run:a'], 'restored']);
    user$.next({ uid: 'bob' });
    expect([service.name(), ids(service)]).toEqual(['', []]);
  });

  it('adds what a guest picked to the draft of the account, without repeats', () => {
    service.addPlay({ id: 'a', category: 'run_play' });
    user$.next(null);
    service.addPlay({ id: 'a', category: 'run_play' });
    service.addPlay({ id: 'b', category: 'run_play' });
    user$.next({ uid: 'ann' });
    expect(ids(service)).toEqual(['run:a', 'run:b']);
  });

  it('ignores a damaged draft', () => {
    localStorage.setItem('ffp-playbook-draft:ann:new', JSON.stringify({
      base: 'x', content: { name: 'n', description: '', level: 'beginner', plays: [{ playId: 'a', group: 'nope' }] }
    }));
    expect(ids(start())).toEqual([]);
  });

  it('opens a saved playbook without marking it as changed', () => {
    const playbook = {
      id: 'x', name: 'Saved', description: null, level: 'advanced', createdAt: new Date(),
      plays: [{ playId: 'a', group: 'run' }]
    } as Playbook;
    service.open('edit:x', toPlaybookDraft(playbook));
    expect([service.name(), service.isDirty()]).toEqual(['Saved', false]);
    service.removePlay('a');
    expect(service.isDirty()).toBe(true);
  });
});
