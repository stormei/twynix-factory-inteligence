// Decode an actual downloaded QR PNG or screenshot crop, rather than reproducing generator logic.
import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import jsQR from 'jsqr';
const [path, expected] = process.argv.slice(2);
if (!path || !expected) throw new Error('Usage: node tools/nameplate/verify-qr.mjs image.png expected-payload');
const png = PNG.sync.read(readFileSync(path));
const result = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
if (result?.data !== expected) throw new Error('QR did not decode to the expected payload.');
console.log('QR decoded to the expected payload.');
