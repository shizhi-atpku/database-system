import {readFileSync,writeFileSync,mkdirSync,cpSync,existsSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {editionRows,editionOps} from '../shared/edition.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
process.chdir(root);
const read=f=>readFileSync(f,'utf8');
const assets={};
for(const [name,type] of Object.entries({'index.html':'text/html; charset=utf-8','app.js':'text/javascript; charset=utf-8','admin.js':'text/javascript; charset=utf-8','style.css':'text/css; charset=utf-8','atlas.jpg':'image/jpeg','mountain.jpg':'image/jpeg','icon.svg':'image/svg+xml'})){
 assets[name==='index.html'?'/':'/'+name]=[type,readFileSync('public/'+name,type==='image/jpeg'?'base64':'utf8')];
}
const shared=read('shared/search.mjs').replaceAll('export ','');
const verify='\n;(function(){\n'+shared+'\nwindow.runReview=review;\n})();';
assets['/admin.js'][1]+=verify;
const service=(read('shared/records.mjs')+'\n'+read('shared/edition.mjs')+'\n'+read('shared/admin.mjs')+'\n'+read('shared/api.mjs')).replace(/^(?:import |export \{).*$/gm,'').replaceAll('export ','');
const worker=read('worker/index.js').replace(/^import .*$/gm,'');
const edition=JSON.parse(read('data/edition.json')),questions=JSON.parse(read('data/questions.json'));
const changes=editionOps(await editionRows(edition,questions),'Cloudflare D1',true);
const studies=JSON.parse(read('data/studies.json'));
const studyChanges=editionOps(await editionRows(edition,[],undefined,studies),'Cloudflare D1',true);
const metadata=edition.map(({id,name,place,aliases,locationChunk,title,category,year})=>({id,name,place,aliases,locationChunk,title,category,year,kind:studies[id-1].kind}));
const seed=read('generated/seed.json');
const out=shared+'\n'+service+'\nconst assets='+JSON.stringify(assets)+';\nconst metadata='+JSON.stringify(metadata)+';\nconst studyChanges='+JSON.stringify(studyChanges)+',changes='+JSON.stringify(changes)+',edition='+JSON.stringify(edition)+',questions='+JSON.stringify(questions)+';\nconst seed='+seed+';\n'+worker;
mkdirSync('dist/server',{recursive:true});
writeFileSync('dist/server/index.js',out);
writeFileSync('dist/server/admin.js',assets['/admin.js'][1]);
if(existsSync('.openai/hosting.json')){mkdirSync('dist/.openai',{recursive:true});cpSync('.openai/hosting.json','dist/.openai/hosting.json')}
cpSync('drizzle','dist/drizzle',{recursive:true});
const browser=read('scripts/browser.js').replace('/*__SCHEMA__*/null',()=>JSON.stringify(read('drizzle/0000_initial.sql')));
const inline=code=>'<script>'+code.replaceAll('</script','<\\/script')+'\n</script>\n';
function page(offline){
 const source=offline?browser.replace('/*__STUDIES__*/null',()=>JSON.stringify(studies)).replace('/*__EDITION__*/null',()=>JSON.stringify([edition,questions])).replace('/*__SEED__*/null',()=>seed).replace('/*__WASM__*/null',()=>JSON.stringify(readFileSync('vendor/sql-wasm.wasm','base64'))):browser;
 const deps=offline?inline(read('vendor/sql-wasm.js')):'<script src="./vendor/sql-wasm.js"></script>';
 const scripts=deps+inline('(function(){\n'+shared+'\n'+service+'\nconst metadata='+JSON.stringify(metadata)+';\n'+source+'\nwindow.runReview=review;\n})();');
 const app=offline?inline(read('public/app.js')):'<script src="./public/app.js" defer></script>';
 return read('public/index.html').replace('<script src="./admin.js" defer></script>','').replace('<script src="./app.js" defer></script>',()=>scripts+app);
}
writeFileSync('index.html',page(false).replace('href="./icon.svg"','href="./public/icon.svg"').replace('href="./style.css"','href="./public/style.css"'));
const single=page(true).replace('<link rel="icon" href="./icon.svg">','')
 .replace('<link rel="stylesheet" href="./style.css">',()=>'<style>'+read('public/style.css').replaceAll('./mountain.jpg','data:image/jpeg;base64,'+assets['/mountain.jpg'][1]).replaceAll('./atlas.jpg','data:image/jpeg;base64,'+assets['/atlas.jpg'][1])+'</style>');
mkdirSync('portable',{recursive:true});
writeFileSync('portable/heritage.html',single);
console.log('已构建网站服务、GitHub Pages 入口和离线页面');
