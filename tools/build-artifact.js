// Builds dist/artifact.html: index.html with core.js and the data file inlined (claude.ai artifact copy).
// Usage: node tools/build-artifact.js
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const t0 = Date.now();
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const core = fs.readFileSync(path.join(root, 'core.js'), 'utf8');
const data = fs.readFileSync(path.join(root, 'data/gear-data.json'), 'utf8');
const heroes = fs.readFileSync(path.join(root, 'data/heroes.json'), 'utf8');
console.log(`read index.html ${html.length} B, core.js ${core.length} B, gear-data.json ${data.length} B`);
const tag = (html.match(/<script src="core\.js\?v=[^"]*"><\/script>/) || [])[0];
if (!tag) throw new Error('core.js script tag not found');
html = html.replace(tag, () => `<script>window.KSGEAR_DATA = ${data.trim()};\nwindow.KSGEAR_HEROES = ${heroes.trim()};</script>\n<script>\n${core}\n</script>`);
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/artifact.html'), html);
console.log(`wrote dist/artifact.html ${html.length} B in ${Date.now() - t0} ms`);
