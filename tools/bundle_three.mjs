// node tools/bundle_three.mjs <unpacked three package>
// Folds the ES modules the game needs into one classic script (lib/three.js),
// so index.html works from a double-click, where browsers refuse to load modules.
import fs from 'fs';
import path from 'path';
const pkg = process.argv[2], out = path.join(import.meta.dirname, '..', 'lib', 'three.js');
const files = ['build/three.core.js', 'build/three.module.js', 'examples/jsm/utils/BufferGeometryUtils.js', 'examples/jsm/utils/SkeletonUtils.js', 'examples/jsm/loaders/GLTFLoader.js'];
const names = s => s.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '').split(',').map(x => x.trim()).filter(Boolean).map(x => x.split(/\s+as\s+/));
let js = '/* three.js 0.188.0, MIT license, https://threejs.org */\nconst THREE = {};\n';
for (const f of files) {
  let s = fs.readFileSync(path.join(pkg, f), 'utf8');
  s = s.replace(/^export\s*\{([^}]*)\}\s*from\s*['"][^'"]+['"];?/gm, '');
  s = s.replace(/^import\s*\{([^}]*)\}\s*from\s*['"][^'"]+['"];?/gm, (_, n) => `const { ${names(n).map(([a, b]) => b ? `${a}: ${b}` : a).join(', ')} } = THREE;`);
  s = s.replace(/^export\s*\{([^}]*)\};?/gm, (_, n) => `Object.assign(THREE, { ${names(n).map(([a, b]) => b ? `${b}: ${a}` : a).join(', ')} });`);
  if (/^(import|export)\s/m.test(s)) throw new Error('module syntax left in ' + f + ': ' + s.match(/^(import|export)\s.*$/m)[0]);
  js += `(() => {\n${s}\n})();\n`;
}
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, js);
console.log('lib/three.js', (js.length / 1e6).toFixed(2), 'MB');
