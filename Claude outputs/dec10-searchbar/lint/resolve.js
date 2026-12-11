const fs=require('fs'),path=require('path');
const exts=['','.js','.jsx','.ts','.tsx','.json','.png','.svg','.jpg','/index.js','/index.ts','/index.tsx','.ios.js','.android.js'];
let bad=0;
(function walk(d){for(const f of fs.readdirSync(d)){const p=path.join(d,f);if(f==='node_modules'||f.includes('_to_delete'))continue;const st=fs.statSync(p);if(st.isDirectory())walk(p);else if(/\.(js|jsx|ts|tsx)$/.test(f)){const s=fs.readFileSync(p,'utf8');const re=/(?:from\s+|require\(\s*|import\(\s*)["'](\.{1,2}\/[^"']+|@\/[^"']+)["']/g;let m;while((m=re.exec(s))){let spec=m[1];let base=spec.startsWith('@/')?path.join('src',spec.slice(2)):path.resolve(path.dirname(p),spec);if(!exts.some(e=>fs.existsSync(base+e))){bad++;console.log(p+': '+spec);}}}}})('src');
for(const f of ['App.js','index.js'])if(fs.existsSync(f)){}
console.log('unresolved:',bad);
