const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const PptxGenJS=require('pptxgenjs'),deck=new PptxGenJS();deck.layout='LAYOUT_WIDE';
 for(let i=1;i<=2;i++){
  const slide=deck.addSlide();slide.background={color:i===1?'F2F6FC':'FFF5E8'};
  slide.addText('강의 자료 '+i,{x:0.6,y:0.5,w:10,h:0.7,fontFace:'Malgun Gothic',fontSize:30,color:'142B46'});
  slide.addShape(deck.ShapeType.rect,{x:0.7,y:1.6,w:2.3,h:1.2,fill:{color:'23A6AD'},line:{color:'23A6AD'}});
  slide.addTable([['구분','내용'],['테스트','한글 · 표 · 페이지']],{x:4,y:1.6,w:7,h:2,fontFace:'Malgun Gothic',fontSize:20,border:{pt:1,color:'9DB0C0'}});
 }
 const pptx=await deck.write({outputType:'nodebuffer',compression:true});
 const Zip=require('jszip'),zip=new Zip();
 zip.file('mimetype','application/hwp+zip');
 zip.file('Contents/content.hpf','<opf:package xmlns:opf="http://www.idpf.org/2007/opf"><opf:manifest><opf:item id="header" href="Contents/header.xml" media-type="application/xml"/><opf:item id="section0" href="Contents/section0.xml" media-type="application/xml"/></opf:manifest><opf:spine><opf:itemref idref="section0"/></opf:spine></opf:package>');
 zip.file('Contents/header.xml','<hh:head xmlns:hh="http://www.hancom.co.kr/hwpml/2011/head" version="1.4" secCnt="1"><hh:refList><hh:fontfaces itemCnt="1"><hh:fontface lang="HANGUL" fontCnt="1"><hh:font id="0" face="Malgun Gothic" type="TTF"/></hh:fontface></hh:fontfaces><hh:charProperties itemCnt="1"><hh:charPr id="0" height="1800" textColor="#000000"><hh:fontRef hangul="0" latin="0" hanja="0" japanese="0" other="0" symbol="0" user="0"/></hh:charPr></hh:charProperties><hh:paraProperties itemCnt="1"><hh:paraPr id="0"><hh:align horizontal="LEFT" vertical="BASELINE"/></hh:paraPr></hh:paraProperties></hh:refList></hh:head>');
 const sec='<hp:secPr textDirection="HORIZONTAL"><hp:pagePr landscape="WIDELY" width="59528" height="84188"><hp:margin left="5669" right="5669" top="5669" bottom="5669" header="0" footer="0" gutter="0"/></hp:pagePr></hp:secPr>';
 zip.file('Contents/section0.xml','<hs:sec xmlns:hs="http://www.hancom.co.kr/hwpml/2011/section" xmlns:hp="http://www.hancom.co.kr/hwpml/2011/paragraph">'+[1,2].map(n=>'<hp:p id="'+n+'" paraPrIDRef="0" pageBreak="'+(n===2?1:0)+'" columnBreak="0"><hp:run charPrIDRef="0">'+(n===1?sec:'')+'<hp:t>한글 강의 자료 '+n+' 페이지입니다.</hp:t></hp:run></hp:p>').join('')+'</hs:sec>');
 const hwpx=await zip.generateAsync({type:'nodebuffer',compression:'DEFLATE'});
 fs.writeFileSync(path.resolve(__dirname,'../desktop/material-fixtures.cjs'),'// Generated test documents; regenerate with scripts/create-material-fixtures.cjs\nmodule.exports='+JSON.stringify({pptx:pptx.toString('base64'),hwpx:Buffer.from(hwpx).toString('base64')})+';\n');
 console.log('Created PPTX/HWPX fixtures.');
})().catch(error=>{console.error(error);process.exitCode=1;});
