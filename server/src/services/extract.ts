import { extractText, getDocumentProxy } from 'unpdf';
import { AppError } from '../errors.js';
import type { DocType } from '../models/Document.js';

const invalid = (message: string) => new AppError(422, 'UNREADABLE_FILE', message);

export async function extractContent(buffer: Buffer, type: DocType) {
  let text: string;
  let pageCount: number | undefined;

  if (type === 'pdf') {
    // The extension is only a claim, so check the file signature too.
    if (!buffer.subarray(0, 1024).includes('%PDF-')) throw invalid('This file is not a valid PDF');
    try {
      const pdf = await getDocumentProxy(new Uint8Array(buffer));
      const result = await extractText(pdf, { mergePages: false });
      pageCount = result.totalPages;
      text = result.text.join('\n\n');
    } catch {
      throw invalid('This PDF could not be read. It may be corrupted or password protected.');
    }
  } else {
    if (buffer.includes(0)) throw invalid('This looks like a binary file, not a text document');
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    } catch {
      throw invalid('Text files must be UTF-8 encoded');
    }
  }

  text = text.replace(/\r\n?/g, '\n').replace(/\u0000/g, '').trim();
  if (!text) {
    throw invalid(
      type === 'pdf' ? 'No text found in this PDF. Scanned documents are not supported.' : 'The file is empty',
    );
  }
  return { text, pageCount };
}
