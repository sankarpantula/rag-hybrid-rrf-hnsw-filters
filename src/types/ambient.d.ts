
// src/types/ambient.d.ts

// Minimal declarations for libraries without @types packages.

declare module 'pdf-parse' {
  // The default export is a function that accepts a Buffer/Uint8Array
  // and returns a Promise with an object containing `text` and other fields.
  interface PdfParseResult {
    text: string;
    numpages?: number;
    numrender?: number;
    info?: Record<string, unknown>;
    metadata?: unknown;
    version?: string;
  }

  const pdfParse: (data: Buffer | Uint8Array) => Promise<PdfParseResult>;
  export default pdfParse;
}

// If you ever hit similar issues, add declare module 'some-lib' { ... } here.