import { inject, Injectable } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import type { Content, ContentTable, TDocumentDefinitions } from 'pdfmake/interfaces';
import { PDF_THEME_CONFIG } from '../../core/config/pdf-theme.config';
import { toJpegDataUrl } from '../../core/utils/image-data';
import { resolveImageUrl } from '../../core/utils/image-url';
import { downloadPdf } from '../../core/utils/pdf-make';
import { NumberedPlay, Playbook, PlaybookSection } from '../../models/playbook.model';
import { Play } from '../../models/plays.model';

/** `full` explains every play, `sheet` fits the diagrams on one page for the sideline. */
export type PlaybookPdfKind = 'full' | 'sheet';

export interface PlaybookPdfResult {
  /** Names of the plays whose diagram could not be put into the file. */
  withoutDiagram: string[];
}

type SheetCell = NumberedPlay & { play: Play; color: string };

export interface SheetGrid {
  orientation: 'portrait' | 'landscape';
  columns: number;
  imageWidth: number;
}

/** More diagrams than this on one page are too small to read from the sideline. */
export const PLAYS_PER_SHEET = 16;

const A4 = { short: 595, long: 842 };
const SHEET_MARGIN = 16;
const SHEET_HEADER = 36;
const CELL_GAP = 6;
const CAPTION_HEIGHT = 22;
const RATIO = 4 / 3;

/** The page orientation and the number of columns that give the largest diagrams. */
export function sheetGrid(count: number): SheetGrid {
  let best: SheetGrid = { orientation: 'portrait', columns: 1, imageWidth: 0 };
  for (const orientation of ['portrait', 'landscape'] as const) {
    const [pageWidth, pageHeight] = orientation === 'portrait' ? [A4.short, A4.long] : [A4.long, A4.short];
    for (let columns = 1; columns <= 5; columns++) {
      const rows = Math.ceil(count / columns);
      const byWidth = (pageWidth - 2 * SHEET_MARGIN) / columns - CELL_GAP;
      const byHeight = ((pageHeight - 2 * SHEET_MARGIN - SHEET_HEADER) / rows - CAPTION_HEIGHT - CELL_GAP) * RATIO;
      // Fewer plays than four would otherwise fill the page with one huge picture
      const imageWidth = Math.floor(Math.min(byWidth, byHeight, 260));
      if (imageWidth > best.imageWidth) best = { orientation, columns, imageWidth };
    }
  }
  return best;
}

@Injectable({
  providedIn: 'root'
})
export class PlaybookPdfService {
  private readonly translate = inject(TranslateService);
  private readonly theme = inject(PDF_THEME_CONFIG);
  /** A field, so that tests can do without a real browser canvas. */
  loadImage = toJpegDataUrl;

  /** Plays that are no longer in the catalog are left out; the others keep their numbers. */
  async export(playbook: Playbook, sections: PlaybookSection[], kind: PlaybookPdfKind): Promise<PlaybookPdfResult> {
    const cells = sections.flatMap(section => section.plays.flatMap(item =>
      item.play ? [{ ...item, play: item.play, color: section.color }] : []));
    if (!cells.length) throw new Error('The playbook has no plays to export');

    const images: Record<string, string> = {};
    const withoutDiagram: string[] = [];
    const [width, height] = kind === 'full' ? [800, 600] : [640, 480];
    await Promise.all(cells.map(async ({ play }) => {
      const data = play.imageUrl ? await this.loadImage(resolveImageUrl(play.imageUrl, ''), width, height) : null;
      if (data) images[play.id] = data;
      else withoutDiagram.push(play.name);
    }));

    const definition = kind === 'full'
      ? this.fullDocument(playbook, sections, images)
      : this.sheetDocument(playbook, sections, cells, images);
    await downloadPdf(
      { ...definition, images, info: { title: playbook.name }, defaultStyle: { font: this.theme.defaultFont } },
      `${playbook.name.trim().replace(/[\s\\/:*?"<>|]+/g, '_')}_${kind === 'full' ? 'Playbook' : 'Cheat_Sheet'}.pdf`
    );
    return { withoutDiagram };
  }

  private fullDocument(playbook: Playbook, sections: PlaybookSection[], images: Record<string, string>): TDocumentDefinitions {
    const count = sections.reduce((sum, section) => sum + section.plays.filter(({ play }) => play).length, 0);
    const content: Content[] = [
      { text: playbook.name, fontSize: 22, bold: true, color: this.theme.headerColor },
      {
        text: `${this.text('DRILL.LEVELS.' + playbook.level.toUpperCase())}  |  ${this.text('PLAYBOOKS.PLAYS')}: ${count}`,
        fontSize: 10, color: this.theme.metaColor, margin: [0, 4, 0, 0]
      },
      ...(playbook.description
        ? [{ text: playbook.description, fontSize: 11, color: this.theme.descriptionColor, margin: [0, 8, 0, 0] } as Content]
        : []),
    ];
    for (const section of sections) {
      const plays = section.plays.filter((item): item is NumberedPlay & { play: Play } => !!item.play);
      plays.forEach((item, index) => {
        const heading: Content[] = index ? [] : [{
          text: this.text(section.translationKey).toUpperCase(),
          fontSize: 13, bold: true, color: section.color, margin: [0, 6, 0, 8]
        }];
        // The heading travels with its first play, so it never stays alone at the foot of a page
        content.push({
          stack: [...heading, this.playEntry(item, section.color, images)],
          unbreakable: true,
          margin: [0, 12, 0, 0]
        });
      });
    }
    return {
      pageSize: 'A4',
      pageMargins: [36, 36, 36, 42],
      content,
      footer: (page, pages) => ({
        columns: [
          { text: playbook.name, color: this.theme.metaColor },
          { text: `${page} / ${pages}`, alignment: 'right', color: this.theme.metaColor, width: 60 }
        ],
        fontSize: 8,
        margin: [36, 14, 36, 0]
      })
    };
  }

  private playEntry({ number, play, notes }: NumberedPlay & { play: Play }, color: string, images: Record<string, string>): Content {
    const meta = [this.text('COMBINATIONS.COMPLEXITY.' + play.complexity.toUpperCase()), play.formation].filter(Boolean);
    return {
      columns: [
        { width: 220, stack: [this.diagram(play, 220, images)] },
        {
          width: '*',
          stack: [
            { text: [{ text: `${number}  `, color }, play.name], fontSize: 14, bold: true },
            { text: meta.join('  |  '), fontSize: 9, color: this.theme.metaColor, margin: [0, 2, 0, 5] },
            ...(play.description ? [{ text: play.description, fontSize: 10, color: this.theme.descriptionColor } as Content] : []),
            ...(play.keyPoints?.length
              ? [{ ul: play.keyPoints, fontSize: 10, margin: [0, 5, 0, 0], markerColor: color } as Content]
              : []),
            ...(notes
              ? [{ text: `${this.text('PDF.NOTES')}: ${notes}`, fontSize: 10, bold: true, color, margin: [0, 6, 0, 0] } as Content]
              : [])
          ]
        }
      ],
      columnGap: 14
    };
  }

  /** Defence goes on a page of its own: it is called by another coach or at another moment. */
  private sheetDocument(
    playbook: Playbook, sections: PlaybookSection[], cells: SheetCell[], images: Record<string, string>
  ): TDocumentDefinitions {
    const offence = cells.filter(({ group }) => group !== 'defense');
    const defence = cells.filter(({ group }) => group === 'defense');
    const pages = [...this.chunk(offence), ...this.chunk(defence)];
    return {
      pageSize: 'A4',
      pageOrientation: sheetGrid(pages[0].length).orientation,
      pageMargins: SHEET_MARGIN,
      content: pages.map((page, index) => this.sheetPage(playbook, sections, page, index, images))
    };
  }

  private sheetPage(
    playbook: Playbook, sections: PlaybookSection[], cells: SheetCell[], index: number, images: Record<string, string>
  ): Content {
    const { orientation, columns, imageWidth } = sheetGrid(cells.length);
    const used = sections.filter(({ group }) => cells.some(cell => cell.group === group));
    const rows: Content[][] = [];
    for (let start = 0; start < cells.length; start += columns) {
      const row: Content[] = cells.slice(start, start + columns).map(cell => this.sheetCell(cell, imageWidth, images));
      while (row.length < columns) row.push({ text: '' });
      rows.push(row);
    }
    const table: ContentTable = {
      table: { widths: Array(columns).fill(imageWidth), body: rows, dontBreakRows: true },
      layout: {
        hLineWidth: () => 0, vLineWidth: () => 0,
        paddingLeft: () => 0, paddingRight: () => CELL_GAP, paddingTop: () => 0, paddingBottom: () => CELL_GAP
      }
    };
    return {
      stack: [
        { text: this.cut(playbook.name, 80), fontSize: 13, bold: true },
        {
          text: used.flatMap(({ translationKey, color }) => [{ text: this.text(translationKey), color }, '    ']),
          fontSize: 9, bold: true, margin: [0, 2, 0, 5]
        },
        { columns: [{ width: '*', text: '' }, { width: 'auto', ...table }, { width: '*', text: '' }] }
      ],
      ...(index ? { pageBreak: 'before' as const, pageOrientation: orientation } : {})
    };
  }

  private sheetCell({ number, play, color }: SheetCell, width: number, images: Record<string, string>): Content {
    return {
      stack: [
        {
          table: {
            widths: [20, width - 20 - 7],
            heights: [CAPTION_HEIGHT - 2],
            body: [[
              { text: String(number), bold: true, fontSize: 12, color: '#ffffff', fillColor: color, alignment: 'center', margin: [0, 3, 0, 0] },
              { text: this.shorten(play.name, width), bold: true, fontSize: 7.5, margin: [4, 1, 0, 0] }
            ]]
          },
          layout: {
            hLineWidth: () => 0, vLineWidth: () => 0,
            paddingLeft: () => 0, paddingRight: () => 0, paddingTop: () => 0, paddingBottom: () => 2
          }
        },
        this.diagram(play, width, images)
      ]
    };
  }

  /** The caption has room for two lines; a third one would push the last row to another page. */
  private shorten(name: string, width: number): string {
    const limit = Math.floor((width - 31) / 4.6) * 2 - 6;
    return this.cut(name, limit);
  }

  private cut(text: string, limit: number): string {
    return text.length > limit ? `${text.slice(0, limit).trimEnd()}…` : text;
  }

  private diagram(play: Play, width: number, images: Record<string, string>): Content {
    if (images[play.id]) return { image: play.id, width };
    return {
      table: {
        widths: [width - 1],
        heights: [width / RATIO - 1],
        body: [[{
          text: this.text('PLAYBOOKS.NO_DIAGRAM'),
          fontSize: 9, color: this.theme.metaColor, alignment: 'center', margin: [6, width / RATIO / 2 - 12, 6, 0]
        }]]
      },
      layout: {
        hLineWidth: () => 0.5, vLineWidth: () => 0.5, hLineColor: () => '#cbd5e1', vLineColor: () => '#cbd5e1',
        paddingLeft: () => 0, paddingRight: () => 0, paddingTop: () => 0, paddingBottom: () => 0
      }
    };
  }

  private chunk(cells: SheetCell[]): SheetCell[][] {
    const pages: SheetCell[][] = [];
    for (let start = 0; start < cells.length; start += PLAYS_PER_SHEET) {
      pages.push(cells.slice(start, start + PLAYS_PER_SHEET));
    }
    return pages;
  }

  private text(key: string): string {
    return this.translate.instant(key);
  }
}
