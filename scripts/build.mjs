import {readFileSync,writeFileSync,mkdirSync,cpSync,existsSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
process.chdir(root);
const read=f=>readFileSync(f,'utf8');
const assets={};
for(const [name,type] of Object.entries({'index.html':'text/html; charset=utf-8','app.js':'text/javascript; charset=utf-8','style.css':'text/css; charset=utf-8','atlas.jpg':'image/jpeg','mountain.jpg':'image/jpeg','icon.svg':'image/svg+xml'})){
 assets[name==='index.html'?'/':'/'+name]=[type,readFileSync('public/'+name,type==='image/jpeg'?'base64':'utf8')];
}
const shared=read('shared/search.mjs').replaceAll('export ','');
const service=read('shared/api.mjs').replace(/^import .*$/gm,'').replaceAll('export ','');
const worker=read('worker/index.js').replace(/^import .*$/gm,'');
const metadata=JSON.parse(read('data/catalog.json'));
const seed=read('generated/seed.json');
const out=shared+'\n'+service+'\nconst assets='+JSON.stringify(assets)+';\nconst metadata='+JSON.stringify(metadata)+';\nconst seed='+seed+';\n'+worker;
mkdirSync('dist/server',{recursive:true});
writeFileSync('dist/server/index.js',out);
if(existsSync('.openai/hosting.json')){mkdirSync('dist/.openai',{recursive:true});cpSync('.openai/hosting.json','dist/.openai/hosting.json')}
cpSync('drizzle','dist/drizzle',{recursive:true});
const file=JSON.parse(read('generated/demo.json'));
const fallback=read('scripts/browser.js').replace('/*__DEMO__*/null',()=>JSON.stringify(file)).replace('/*__SCHEMA__*/null',()=>JSON.stringify(read('drizzle/0000_initial.sql'))).replace('/*__SEED__*/null',()=>seed);
const inline='(function(){\n'+shared+'\n'+service+'\n'+fallback+'\n})();';
const html=read('public/index.html').replace('<script src="./app.js" defer></script>',()=>'<script>'+inline.replaceAll('</script','<\\/script')+'</script>\n<script src="./app.js" defer></script>');
const page=html.replace('href="./icon.svg"','href="./public/icon.svg"').replace('href="./style.css"','href="./public/style.css"').replace('src="./app.js"','src="./public/app.js"');
writeFileSync('index.html',page);
const single=html.replace('<link rel="icon" href="./icon.svg">','')
 .replace('<link rel="stylesheet" href="./style.css">',()=>'<style>'+read('public/style.css').replaceAll('./mountain.jpg','data:image/jpeg;base64,'+assets['/mountain.jpg'][1]).replaceAll('./atlas.jpg','data:image/jpeg;base64,'+assets['/atlas.jpg'][1])+'</style>')
 .replace('<script src="./app.js" defer></script>',()=>'<script>'+read('public/app.js')+'</script>');
mkdirSync('portable',{recursive:true});
writeFileSync('portable/heritage.html',single);
console.log('已构建网站服务、GitHub Pages 入口和离线页面');
