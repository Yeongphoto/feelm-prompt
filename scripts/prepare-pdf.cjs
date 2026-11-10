const fs=require('node:fs'),path=require('node:path');
const source=path.dirname(require.resolve('pdfjs-dist/package.json'));
const target=path.resolve(__dirname,'../public/vendor/pdfjs');
fs.mkdirSync(target,{recursive:true});
for(const name of ['pdf','pdf.worker'])fs.copyFileSync(path.join(source,'build',name+'.min.mjs'),path.join(target,name+'.mjs'));
for(const name of ['cmaps','standard_fonts','wasm'])fs.cpSync(path.join(source,name),path.join(target,name),{recursive:true});
fs.copyFileSync(path.join(source,'LICENSE'),path.join(target,'LICENSE'));
console.log('Local PDF viewer assets prepared.');
require('./prepare-materials.cjs');
