const ts=require('typescript'),fs=require('fs');
const j=require(process.cwd()+'/.orfaos/knip-exports.json');
const out=[];
for(const it of j.issues){
  const unused=new Set([...it.exports,...it.nsExports].map(e=>e.name));
  const unusedT=new Set([...it.types,...it.nsTypes].map(e=>e.name));
  if(!unused.size) continue;
  const src=fs.readFileSync(it.file,'utf8');
  const sf=ts.createSourceFile(it.file,src,ts.ScriptTarget.Latest,true);
  const names=[];let reexportAll=false;
  sf.statements.forEach(s=>{
    const mods=ts.canHaveModifiers(s)?ts.getModifiers(s)||[]:[];
    const isExp=mods.some(m=>m.kind===ts.SyntaxKind.ExportKeyword);
    const isDef=mods.some(m=>m.kind===ts.SyntaxKind.DefaultKeyword);
    if(ts.isExportAssignment(s)){names.push('default');return}
    if(ts.isExportDeclaration(s)){ if(s.isTypeOnly) return; if(!s.exportClause){reexportAll=true;return} if(ts.isNamedExports(s.exportClause)) s.exportClause.elements.forEach(e=>{ if(!e.isTypeOnly) names.push(e.name.text)}); return;}
    if(!isExp) return;
    if(ts.isInterfaceDeclaration(s)||ts.isTypeAliasDeclaration(s)) return;
    if(isDef){names.push('default');return}
    if(ts.isVariableStatement(s)) s.declarationList.declarations.forEach(d=>{ if(ts.isIdentifier(d.name)) names.push(d.name.text)});
    else if(s.name) names.push(s.name.text);
  });
  if(!names.length||reexportAll) continue;
  const used=names.filter(n=>!unused.has(n));
  if(used.length===0) out.push(it.file+'\t'+names.length);
}
fs.writeFileSync('.orfaos/allunused.txt',out.join('\n')+'\n');
console.log(out.length);
