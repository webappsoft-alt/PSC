const fs=require('fs'),path=require('path');
const exts=['','.js','.jsx','.ts','.tsx','/index.js','/index.ts','/index.tsx','.ios.js'];
const resolve=(from,spec)=>{let base;if(spec.startsWith('@/'))base=path.resolve('src',spec.slice(2));else if(spec.startsWith('.'))base=path.resolve(path.dirname(from),spec);else return null;for(const e of exts){const p=base+e;if(fs.existsSync(p)&&fs.statSync(p).isFile())return p;}return null;};
const seen=new Set();const q=[path.resolve('index.js')];
while(q.length){const f=q.pop();if(seen.has(f))continue;seen.add(f);if(!/\.(js|jsx|ts|tsx)$/.test(f))continue;const s=fs.readFileSync(f,'utf8');const re=/(?:import\s[^'"]*?from\s*|import\s*|require\(\s*|import\(\s*)["']([^"']+)["']/g;let m;while((m=re.exec(s))){const r=resolve(f,m[1]);if(r&&!seen.has(r))q.push(r);}}
const out=[...seen].filter(f=>f.includes('/src/')).map(f=>path.relative(process.cwd(),f)).sort();
fs.writeFileSync(process.argv[2]||'/dev/stdout',out.join('\n')+'\n');
console.error('reachable src files:',out.length);
