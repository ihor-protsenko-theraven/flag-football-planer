import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { DEFAULT_PDF_THEME, PDF_THEME_CONFIG } from '../../core/config/pdf-theme.config';
import { Playbook, PlaybookGroup, toSections } from '../../models/playbook.model';
import { Play } from '../../models/plays.model';
import { PlaybookPdfService, sheetGrid } from './playbook-pdf.service';

const mocks = vi.hoisted(() => ({ create: vi.fn(), download: vi.fn(), loadImage: vi.fn() }));
vi.mock('pdfmake/build/pdfmake', () => ({ default: { createPdf: mocks.create } }));

function setup(groups: [PlaybookGroup, number][]) {
  const plays = groups.flatMap(([group, count]) =>
    Array.from({ length: count }, (_, i) => ({ playId: `${group}-${i}`, group })));
  const catalog = new Map(plays.map(({ playId }) => [playId, {
    id: playId, name: playId, category: 'pass_play', complexity: 'basic', imageUrl: `${playId}.webp`, personnel: '5v5', formation: 'Spread'
  } as Play]));
  const playbook: Playbook = { id: 'x', name: 'Fall: U15', level: 'beginner', plays, createdAt: new Date() };
  return { playbook, catalog, sections: () => toSections(plays, catalog) };
}

describe('PlaybookPdfService', () => {
  let service: PlaybookPdfService;

  beforeEach(() => {
    mocks.download.mockReset();
    mocks.create.mockReset().mockReturnValue({ download: mocks.download });
    mocks.loadImage.mockReset().mockResolvedValue('data:image/jpeg;base64,');
    TestBed.configureTestingModule({ providers: [
      provideTranslateService(), { provide: PDF_THEME_CONFIG, useValue: DEFAULT_PDF_THEME }
    ] });
    service = TestBed.inject(PlaybookPdfService);
    service.loadImage = mocks.loadImage;
  });

  it('puts 16 offensive plays on one sheet and the defence on the next', async () => {
    const { playbook, sections } = setup([['short_pass', 16], ['defense', 6]]);
    await service.export(playbook, sections(), 'sheet');
    const [definition] = mocks.create.mock.calls[0];
    expect(definition.content).toHaveLength(2);
    expect(definition.content[1].pageBreak).toBe('before');
    expect(Object.keys(definition.images)).toHaveLength(22);
    expect(mocks.download).toHaveBeenCalledWith('Fall_U15_Cheat_Sheet.pdf');
  });

  it('leaves out deleted plays and reports missing diagrams', async () => {
    const { playbook, catalog, sections } = setup([['run', 3]]);
    catalog.delete('run-0');
    mocks.loadImage.mockImplementation(async (url: string) => url.startsWith('run-1') ? null : 'data:image/jpeg;base64,');
    const result = await service.export(playbook, sections(), 'full');
    expect(result.withoutDiagram).toEqual(['run-1']);
    expect(Object.keys(mocks.create.mock.calls[0][0].images)).toEqual(['run-2']);
  });

  it('fails when nothing is left to print', async () => {
    const { playbook } = setup([['run', 1]]);
    await expect(service.export(playbook, toSections(playbook.plays, new Map()), 'full')).rejects.toThrow('no plays');
    expect(mocks.create).not.toHaveBeenCalled();
  });
});

describe('sheetGrid', () => {
  it('makes diagrams larger when there are fewer plays', () => {
    const widths = [4, 8, 12, 16].map(count => sheetGrid(count).imageWidth);
    expect(widths).toEqual([...widths].sort((a, b) => b - a));
    expect(widths[3]).toBeGreaterThan(135);
  });
});
