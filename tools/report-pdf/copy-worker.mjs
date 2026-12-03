// Keep the browser's PDF preview worker paired with the locked PDF.js version.
import {copyFileSync} from 'node:fs';
copyFileSync(new URL('../../node_modules/pdfjs-dist/build/pdf.worker.min.mjs',import.meta.url),new URL('../../public/pdf.worker.min.mjs',import.meta.url));
copyFileSync(new URL('../../node_modules/pdfjs-dist/LICENSE',import.meta.url),new URL('../../public/pdfjs-LICENSE.txt',import.meta.url));
