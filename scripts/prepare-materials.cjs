const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),out=path.join(root,'public/vendor/materials');fs.mkdirSync(out,{recursive:true});
const pptx=path.join(root,'node_modules/@aiden0z/pptx-renderer'),hwpx=path.join(root,'node_modules/@rhwp/core');
fs.copyFileSync(path.join(pptx,'dist/aiden0z-pptx-renderer.browser.es.js'),path.join(out,'pptx.mjs'));
for(const file of ['rhwp.js','rhwp_bg.wasm'])fs.copyFileSync(path.join(hwpx,file),path.join(out,file));
for(const [name,folder]of [['zrender',path.join(root,'node_modules/zrender')],['pptx',pptx],['rhwp',hwpx],['jszip',path.join(root,'node_modules/jszip')],['echarts',path.join(root,'node_modules/echarts')],['mtx',path.join(root,'node_modules/mtx-decompressor')]]){
 const license=['LICENSE','LICENSE.txt','LICENSE.md','LICENSE.markdown'].find(f=>fs.existsSync(path.join(folder,f)));
 if(license)fs.copyFileSync(path.join(folder,license),path.join(out,name+'-LICENSE.txt'));
}
fs.cpSync(path.join(hwpx,'notices'),path.join(out,'rhwp-notices'),{recursive:true});
console.log('Direct PPTX/HWPX viewer assets prepared.');
