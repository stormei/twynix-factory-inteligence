import http from 'node:http';
import { readFile } from 'node:fs/promises';
const routes = {
  '/': ['./index.html', 'text/html'],
  '/style.css': ['./style.css', 'text/css'],
  '/app.js': ['./app.js', 'text/javascript'],
  '/vendor/echarts.min.js': ['../../node_modules/echarts/dist/echarts.min.js', 'text/javascript'],
  '/font/inter.woff2': ['../operations-workspace/assets/inter.woff2', 'font/woff2'],
};
const server = http.createServer(async (req, res) => {
  const item = routes[new URL(req.url, 'http://localhost').pathname];
  if (!item) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  try {
    const bytes = await readFile(new URL(item[0], import.meta.url));
    res.writeHead(200, { 'Content-Type': item[1], 'Cache-Control': 'no-store' });
    res.end(bytes);
  } catch {
    res.writeHead(500);
    res.end('Preview asset unavailable');
  }
});
server.listen(4306, '127.0.0.1', () =>
  process.stdout.write('Trends mockup: http://127.0.0.1:4306/\n'),
);
