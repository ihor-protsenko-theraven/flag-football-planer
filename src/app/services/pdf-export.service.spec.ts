import { TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { PdfExportService } from './pdf-export.service';
import { DEFAULT_PDF_THEME, PDF_THEME_CONFIG } from '../core/config/pdf-theme.config';
import { Training } from '../models/training.model';
import { Drill } from '../models/drill.model';

const pdf = vi.hoisted(() => ({ create: vi.fn(), download: vi.fn() }));
vi.mock('pdfmake/build/pdfmake', () => ({ default: { createPdf: pdf.create } }));

describe('PDF export', () => {
  it('loads real font data, localizes the heading and does not mutate drill order', async () => {
    pdf.create.mockReturnValue({ download: pdf.download });
    TestBed.configureTestingModule({ providers: [
      provideTranslateService(), { provide: PDF_THEME_CONFIG, useValue: DEFAULT_PDF_THEME }
    ] });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('uk', { PDF: { TITLE: 'План тренування' } });
    translate.use('uk');
    const training: Training = {
      id: 'one', name: 'Practice', createdAt: new Date('2026-01-01'), level: 'beginner', totalDuration: 30,
      drills: [{ drillId: 'two', order: 1, duration: 20 }, { drillId: 'one', order: 0, duration: 10 }]
    };
    const drills: Drill[] = ['one', 'two'].map(id => ({
      id, name: id, description: '', duration: 10, category: 'passing', level: 'beginner',
      instructions: [], coachingTips: [], equipment: []
    }));
    await TestBed.inject(PdfExportService).exportTrainingToPDF(training, drills);
    const [document, , , fonts] = pdf.create.mock.calls[0];
    expect(document.content[0].text).toBe('План тренування');
    expect(typeof fonts['Roboto-Regular.ttf']).toBe('string');
    expect(fonts['Roboto-Regular.ttf'].length).toBeGreaterThan(1000);
    expect(training.drills.map(d => d.drillId)).toEqual(['two', 'one']);
    expect(pdf.download).toHaveBeenCalledWith('Practice_Training_Plan.pdf');
  });
});
