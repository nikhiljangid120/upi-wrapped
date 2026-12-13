export class PdfPasswordError extends Error {
  public readonly needsPassword = true;
  public readonly incorrectPassword: boolean;

  constructor(incorrectPassword = false) {
    super(
      incorrectPassword
        ? 'Incorrect PDF password. Please try again.'
        : 'This PDF is password-protected.'
    );
    this.name = 'PdfPasswordError';
    this.incorrectPassword = incorrectPassword;
  }
}

interface PdfTextItem {
  str: string;
  transform: number[];
  hasEOL?: boolean;
}

export async function extractPdfText(
  buffer: ArrayBuffer,
  password?: string
): Promise<string> {
  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
    password,
  });

  try {
    const pdf = await loadingTask.promise;
    const pagesText: string[] = [];

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const content = await page.getTextContent();
      const items = content.items as PdfTextItem[];

      // Group text items by rounded Y coordinate (3px bucket) to preserve visual rows
      const lineMap = new Map<number, { x: number; text: string }[]>();

      for (const item of items) {
        const text = item.str;
        if (!text || !text.trim()) continue;
        const x = item.transform?.[4] ?? 0;
        const yBucket = Math.round((item.transform?.[5] ?? 0) / 3) * 3;

        let parts = lineMap.get(yBucket);
        if (!parts) {
          parts = [];
          lineMap.set(yBucket, parts);
        }
        parts.push({ x, text });
      }

      // Sort top-to-bottom (higher Y first in PDF space), then left-to-right
      const sortedYs = [...lineMap.keys()].sort((a, b) => b - a);
      const pageLines = sortedYs.map((yKey) => {
        const parts = lineMap.get(yKey)!;
        parts.sort((a, b) => a.x - b.x);
        return parts.map((p) => p.text).join(' ').replace(/\s+/g, ' ').trim();
      });

      pagesText.push(pageLines.join('\n'));
    }

    return pagesText.join('\n');
  } catch (err: unknown) {
    const anyErr = err as { name?: string; code?: number; message?: string };
    if (
      anyErr?.name === 'PasswordException' ||
      /password/i.test(anyErr?.message ?? '')
    ) {
      // pdfjs PasswordResponses: NEED_PASSWORD = 1, INCORRECT_PASSWORD = 2
      const isIncorrect = anyErr?.code === 2 || Boolean(password);
      throw new PdfPasswordError(isIncorrect);
    }
    throw err;
  }
}
