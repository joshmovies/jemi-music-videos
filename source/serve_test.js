/* serves the app with the pretend backend at /api; /peek shows its emails, sheet and pushes */
const http = require('http'), fs = require('fs'), path = require('path'), g = require('./fake_google.js')(), R = path.join(__dirname, '..');
if (process.env.AI) { g.props.GEMINI = 'k'; g.ai = (u, o) => { const p = JSON.parse(o.payload).contents[0].parts, au = p[1]; return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ candidates: [{ content: { parts: [{ text: au ? JSON.stringify({ heard: 'What is a semitone?', answer: 'A semitone is the very next key on the piano.' }) : 'A semitone is **one key** to the very next key — black or white.' }] } }] }) }; }; }
const T = {'.wasm': 'application/wasm', '.mjs': 'text/javascript', '.ttf': 'font/ttf', '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.mp4': 'video/mp4' };
http.createServer((q, s) => {
  const u = q.url.split('?')[0];
  if (u === '/api') { let b = ''; q.on('data', d => b += d); q.on('end', () => { s.setHeader('access-control-allow-origin', '*'); s.end(JSON.stringify(g.post(b))); }); return; }
  if (u === '/peek') return s.end(JSON.stringify({ mail: g.mail, singers: g.sheet('Singers'), tabs: Object.fromEntries(Object.values(g.books)[0].s.map(x => [x.n, x.d])), phones: g.sheet('Phones'), signins: g.sheet('Sign-ins').length, pushes: g.pushes.length, errors: g.errors }));
  fs.readFile(path.join(R, u === '/' ? 'index.html' : u), (e, d) => { if (e) { s.statusCode = 404; return s.end(); } s.setHeader('content-type', T[path.extname(u) || '.html'] || 'text/plain'); s.end(/guide\.js$/.test(u) && !process.env.GUIDE ? String(d).replace('ON = true', 'ON = false') : /mylist\.js$/.test(u) && !process.env.CHOOSE ? String(d).replace('ASK = true', 'ASK = false') : d); });
}).listen(+process.argv[2] || 8140);
