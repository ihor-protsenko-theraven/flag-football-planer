import { PlaybookPlay, toSections } from './playbook.model';
import { Play } from './plays.model';

describe('toSections', () => {
  it('numbers plays through the groups, in the order of the groups', () => {
    const plays: PlaybookPlay[] = [
      { playId: 'pass-1', group: 'short_pass' }, { playId: 'run-1', group: 'run' }, { playId: 'pass-2', group: 'short_pass' }
    ];
    const sections = toSections(plays, new Map()).filter(section => section.plays.length);
    expect(sections.map(section => [section.group, section.plays.map(play => [play.playId, play.number])])).toEqual([
      ['run', [['run-1', 1]]], ['short_pass', [['pass-1', 2], ['pass-2', 3]]]
    ]);
  });

  it('keeps the number of a play that is no longer in the catalog', () => {
    const catalog = new Map([['b', { id: 'b' } as Play]]);
    const [run] = toSections([{ playId: 'a', group: 'run' }, { playId: 'b', group: 'run' }], catalog);
    expect(run.plays.map(({ number, play }) => [number, play?.id])).toEqual([[1, undefined], [2, 'b']]);
  });
});
