import http from 'node:http';
import { readFile } from 'node:fs/promises';
const files = {
  '/': ['index.html', 'text/html'],
  '/style.css': ['style.css', 'text/css'],
  '/app.js': ['app.js', 'text/javascript'],
  '/model.mjs': ['model.mjs', 'text/javascript'],
  '/ui.js': ['ui.js', 'text/javascript'],
  '/monitor-views.js': ['monitor-views.js', 'text/javascript'],
  '/work-views.js': ['work-views.js', 'text/javascript'],
  '/actions.js': ['actions.js', 'text/javascript'],
  '/drafts.mjs': ['drafts.mjs', 'text/javascript'],
  '/dialogs.js': ['dialogs.js', 'text/javascript'],
  '/navigation.js': ['navigation.js', 'text/javascript'],
  '/charts.js': ['charts.js', 'text/javascript'],
  '/editor-views.js': ['editor-views.js', 'text/javascript'],
  '/report-data.mjs': ['report-data.mjs', 'text/javascript'],
  '/report-views.js': ['report-views.js', 'text/javascript'],
  '/echarts.min.js': ['../../node_modules/echarts/dist/echarts.min.js', 'text/javascript'],
  '/inter.woff2': ['../operations-workspace/assets/inter.woff2', 'font/woff2'],
};
for (const name of [
  'foundation.css',
  'workspaces.css',
  'editors.css',
  'overlays.css',
  'responsive.css',
  'coherent-workspace.css',
])
  files['/' + name] = [name, 'text/css'];
const server = http.createServer(async (req, res) => {
  const file = files[new URL(req.url, 'http://localhost').pathname];
  if (!file) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  try {
    res.writeHead(200, { 'Content-Type': file[1], 'Cache-Control': 'no-store' });
    res.end(await readFile(new URL(file[0], import.meta.url)));
  } catch {
    res.writeHead(500);
    res.end('Preview unavailable');
  }
});
server.listen(4307, '127.0.0.1', () =>
  process.stdout.write('Navigation study: http://127.0.0.1:4307/\n'),
);
