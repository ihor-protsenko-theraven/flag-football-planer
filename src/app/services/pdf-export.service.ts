import { TranslateService } from '@ngx-translate/core';
import { inject, Injectable } from '@angular/core';


import { TDocumentDefinitions, Content, StyleDictionary } from 'pdfmake/interfaces';

import { Training } from '../models/training.model';
import { Drill } from '../models/drill.model';
import { PDF_THEME_CONFIG } from '../core/config/pdf-theme.config';


@Injectable({
    providedIn: 'root'
})
export class PdfExportService {
    private readonly translate = inject(TranslateService);
    private readonly config = inject(PDF_THEME_CONFIG);

    async exportTrainingToPDF(training: Training, drills: Drill[]): Promise<void> {
        const [{ default: pdfMake }, { default: fonts }] = await Promise.all([
            import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts')
        ]);

        // pdfmake 0.2 exports a filename-to-base64 map; its published types use an older shape.
        const vfs: Record<string, string> = {};
        for (const [name, content] of Object.entries(fonts)) {
            if (typeof content === 'string') vfs[name] = content;
        }
        if (!Object.keys(vfs).length) throw new Error('PDF fonts could not be loaded');

        const drillMap = new Map(drills.map(d => [d.id, d]));

        const documentDefinition: TDocumentDefinitions = {
            pageSize: 'A4',
            pageMargins: this.config.margins.page,
            content: [
                // Header
                {
                    text: this.translate.instant('PDF.TITLE'),
                    style: 'header',
                    alignment: 'center',
                    margin: this.config.margins.header
                },
                {
                    canvas: [
                        {
                            type: 'line',
                            x1: 0, y1: 0,
                            x2: 515, y2: 0,
                            lineWidth: 2,
                            lineColor: this.config.accentColor
                        }
                    ],
                    margin: [0, 0, 0, 20]
                },

                // Training Info
                {
                    columns: [
                        {
                            width: '*',
                            stack: [
                                { text: this.translate.instant('PDF.SESSION'), style: 'label' },
                                { text: training.name, style: 'value' }
                            ]
                        },
                        {
                            width: '*',
                            stack: [
                                { text: this.translate.instant('PDF.DATE'), style: 'label' },
                                { text: this.formatDate(training.scheduledDate ?? training.createdAt), style: 'value' }
                            ]
                        },
                        {
                            width: '*',
                            stack: [
                                { text: this.translate.instant('PDF.DURATION'), style: 'label' },
                                { text: `${training.totalDuration} ${this.translate.instant('PDF.MINUTES')}`, style: 'value', color: this.config.accentColor, bold: true }
                            ]
                        }
                    ],
                    margin: this.config.margins.trainingInfo
                },

                // Drills Section
                {
                    text: this.translate.instant('PDF.DRILLS'),
                    style: 'sectionHeader',
                    margin: this.config.margins.sectionTitle
                },

                // Drills Table
                ...this.generateDrillsContent(training, drillMap)
            ],
            styles: this.getStyles(),
            defaultStyle: {
                font: this.config.defaultFont
            }
        };

        pdfMake.createPdf(documentDefinition, undefined, undefined, vfs).download(`${training.name.replace(/\s+/g, '_')}_Training_Plan.pdf`);
    }

    private getStyles(): StyleDictionary {
        return {
            header: {
                fontSize: this.config.fontSize.title,
                bold: true,
                color: this.config.headerColor
            },
            sectionHeader: {
                fontSize: this.config.fontSize.sectionHeader,
                bold: true,
                color: this.config.sectionHeaderColor,
                decoration: 'underline'
            },
            label: {
                fontSize: this.config.fontSize.label,
                color: this.config.labelColor,
                margin: [0, 0, 0, 4]
            },
            value: {
                fontSize: this.config.fontSize.value,
                bold: true
            },
            drillNumber: {
                fontSize: this.config.fontSize.drillNumber,
                bold: true,
                color: this.config.accentColor
            },
            drillName: {
                fontSize: this.config.fontSize.drillName,
                bold: true,
                color: '#1f2937'
            },
            drillMeta: {
                fontSize: this.config.fontSize.drillMeta,
                color: this.config.metaColor,
                margin: [0, 4, 0, 0]
            },
            drillDescription: {
                fontSize: this.config.fontSize.drillDescription,
                color: this.config.descriptionColor,
                margin: [0, 8, 0, 0]
            },
            drillNotes: {
                fontSize: this.config.fontSize.drillNotes,
                italics: true,
                color: this.config.notesColor,
                margin: [0, 6, 0, 0]
            },
            duration: {
                fontSize: this.config.fontSize.duration,
                bold: true,
                color: this.config.accentColor
            }
        };
    }

    private generateDrillsContent(training: Training, drillMap: Map<string, Drill>): Content[] {
        const content: Content[] = [];

        [...training.drills]
            .sort((a, b) => a.order - b.order)
            .forEach((trainingDrill, index) => {
                const drill = drillMap.get(trainingDrill.drillId);

                if (!drill) return;

                // Drill container
                content.push({
                    stack: [
                        // Drill header
                        {
                            columns: [
                                {
                                    width: 40,
                                    text: `${index + 1}.`,
                                    style: 'drillNumber'
                                },
                                {
                                    width: '*',
                                    stack: [
                                        { text: drill.name, style: 'drillName' },
                                        {
                                            text: [
                                                { text: this.translate.instant('PDF.CATEGORY') + ': ', bold: true },
                                                { text: this.translate.instant('DRILL.CATEGORIES.' + drill.category.toUpperCase()) },
                                                { text: ' | ' + this.translate.instant('PDF.LEVEL') + ': ', bold: true },
                                                { text: this.translate.instant('DRILL.LEVELS.' + drill.level.toUpperCase()) }
                                            ],
                                            style: 'drillMeta'
                                        }
                                    ]
                                },
                                {
                                    width: 80,
                                    text: `${trainingDrill.duration} ${this.translate.instant('PDF.MINUTES')}`,
                                    style: 'duration',
                                    alignment: 'right'
                                }
                            ]
                        },

                        // Description
                        {
                            text: drill.description,
                            style: 'drillDescription'
                        },

                        // Notes (if any)
                        ...(trainingDrill.notes ? [{
                            text: `${this.translate.instant('PDF.NOTES')}: ${trainingDrill.notes}`,
                            style: 'drillNotes'
                        }] : [])
                    ],
                    margin: this.config.margins.drillItem
                });

                // Separator line (except for last drill)
                if (index < training.drills.length - 1) {
                    content.push({
                        canvas: [
                            {
                                type: 'line',
                                x1: 0, y1: 0,
                                x2: 515, y2: 0,
                                lineWidth: 0.5,
                                lineColor: this.config.borderColor,
                                dash: { length: 3 }
                            }
                        ],
                        margin: this.config.margins.separator
                    });
                }
            });

        return content;
    }

    private formatDate(date: Date): string {
        return new Intl.DateTimeFormat(this.translate.currentLang === 'uk' ? 'uk-UA' : 'en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        }).format(new Date(date));
    }

}
