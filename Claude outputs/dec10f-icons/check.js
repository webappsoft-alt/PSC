const fs=require('fs');const parser=require('@babel/parser');const traverse=require('@babel/traverse').default;
const files=fs.readFileSync('Claude outputs/dec10f-icons/changed.txt','utf8').trim().split(/\s+/);
let bad=0;
for(const f of files){const src=fs.readFileSync(f,'utf8');let ast;
 try{ast=parser.parse(src,{sourceType:'module',plugins:['jsx','typescript','decorators-legacy']});}catch(e){console.log('SYNTAX',f,e.message);bad++;continue;}
 const imported=new Map(), declared=new Set(), used=new Set(), jsx=new Set();
 traverse(ast,{ImportDeclaration(p){for(const s of p.node.specifiers)imported.set(s.local.name,p.node.source.value);},
  VariableDeclarator(p){if(p.node.id.type==='Identifier'&&p.parentPath.parentPath.isProgram())declared.add(p.node.id.name);},
  FunctionDeclaration(p){if(p.parentPath.isProgram()&&p.node.id)declared.add(p.node.id.name);},
  Identifier(p){if(p.parentPath.isImportSpecifier()||p.parentPath.isImportDefaultSpecifier()||p.parentPath.isImportNamespaceSpecifier())return; if(p.parentPath.isMemberExpression({property:p.node})&&!p.parentPath.node.computed)return; if(p.parentPath.isObjectProperty({key:p.node})&&!p.parentPath.node.computed&&!p.parentPath.node.shorthand)return; used.add(p.node.name);},
  JSXIdentifier(p){const n=p.node.name; if(p.parentPath.isJSXOpeningElement()||p.parentPath.isJSXClosingElement()){if(/^[A-Z]/.test(n))jsx.add(n);} else if(p.parentPath.isJSXMemberExpression()&&p.parentPath.node.object===p.node){jsx.add(n);} }});
 const unused=[...imported.keys()].filter(n=>!used.has(n)&&!jsx.has(n));
 const undef=[...jsx].filter(n=>!imported.has(n)&&!declared.has(n)&&!used.has(n));
 if(unused.length||undef.length){bad++;console.log(f,'\n  unused imports:',unused.join(', ')||'-','\n  undefined JSX:',undef.join(', ')||'-');}
}
console.log('checked',files.length,'files, issues in',bad);
