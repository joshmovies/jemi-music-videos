/* serves the app with the pretend backend at /api; /peek shows its emails, sheet and pushes */
const http = require('http'), fs = require('fs'), path = require('path'), g = require('./fake_google.js')(), R = path.join(__dirname, '..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.mp4': 'video/mp4' };
http.createServer((q, s) => {
  const u = q.url.split('?')[0];
  if (u === '/api') { let b = ''; q.on('data', d => b += d); q.on('end', () => { s.setHeader('access-control-allow-origin', '*'); s.end(JSON.stringify(g.post(b))); }); return; }
  if (u === '/peek') return s.end(JSON.stringify({ mail: g.mail, singers: g.sheet('Singers'), phones: g.sheet('Phones'), signins: g.sheet('Sign-ins').length, pushes: g.pushes.length, errors: g.errors }));
  fs.readFile(path.join(R, u === '/' ? 'index.html' : u), (e, d) => { if (e) { s.statusCode = 404; return s.end(); } s.setHeader('content-type', T[path.extname(u) || '.html'] || 'text/plain'); s.end(d); });
}).listen(+process.argv[2] || 8140);
