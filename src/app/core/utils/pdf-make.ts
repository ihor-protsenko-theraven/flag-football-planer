import type { TDocumentDefinitions } from 'pdfmake/interfaces';

/** Loads PDFMake and its fonts only when a document is exported, then downloads the document. */
export async function downloadPdf(definition: TDocumentDefinitions, fileName: string): Promise<void> {
  const [{ default: pdfMake }, { default: fonts }] = await Promise.all([
    import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts')
  ]);

  // pdfmake 0.2 exports a filename-to-base64 map; its published types use an older shape.
  const vfs: Record<string, string> = {};
  for (const [name, content] of Object.entries(fonts)) {
    if (typeof content === 'string') vfs[name] = content;
  }
  if (!Object.keys(vfs).length) throw new Error('PDF fonts could not be loaded');

  pdfMake.createPdf(definition, undefined, undefined, vfs).download(fileName);
}
