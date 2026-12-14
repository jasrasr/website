const fs=require('node:fs');
const crypto=require('node:crypto');
const path=require('node:path');
const root=path.resolve(__dirname,'..');

function publishImages(svg){
 const {Resvg}=require('@resvg/resvg-js');
 const png=new Resvg(svg,{font:{defaultFontFamily:'Arial'}}).render().asPng();
 const digest=crypto.createHash('sha256').update(svg).update(png).digest('hex');
 fs.writeFileSync(path.join(root,'latest.svg'),svg,'utf8');
 fs.writeFileSync(path.join(root,'latest.png'),png);
 fs.writeFileSync(path.join(root,'data/latest-images.sha256'),digest+'\n');
}

module.exports=publishImages;
if(require.main===module)publishImages(fs.readFileSync(path.join(root,'latest.svg'),'utf8'));
