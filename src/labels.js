import * as T from 'three'
// Printed in cylindrical UV coordinates; oriented toward the dry side of the basin.
export function packaging(i){
 const el=document.createElement('canvas');el.width=1536;el.height=768
 const g=el.getContext('2d')
 const sage=i===1||i===4
 g.fillStyle=sage?'#2a423b':'#f1e9d8';g.fillRect(0,0,1536,768)
 const ink=sage?'#f7efdc':'#262e25'
 g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle'
 function line(str,x,y,size,serif=false,spacing=0){
  g.font=(serif?'400 ':'500 ')+size+'px '+(serif?'Georgia,serif':'Helvetica,Arial')
  g.letterSpacing=spacing+'px';g.fillText(str,x,y)
 }
 line('S E N N A',768,136,68,true,4)
 line('B O T A N I C A L S',768,212,19,false,3)
 g.fillRect(586,270,364,2)
 line(['Hand Wash','Body Milk','Bath Salts','Hair Wash','Conditioner'][i],768,357,64,true)
 line(['CEDAR  /  LIME','NEROLI  /  OAT','VETIVER  /  SEA','CYPRESS  /  MINT','SAGE  /  RICE'][i],768,442,27,false,1)
 line('Nº  0'+[1,2,3,4,5][i],768,549,33,true,1)
 line(['300 mL   10.1 FL OZ','250 mL   8.5 FL OZ','180 g   6.35 OZ','400 mL   13.5 FL OZ','400 mL   13.5 FL OZ'][i],768,681,27,false,1)
 for(let x of [198,1338]){
  line('S E N N A',x,190,33,true)
  line('G A R D E N    S E R I E S',x,250,15)
  for(let k=0;k<4;k++)line(['BOTANICAL COLLECTION','FILLED IN SMALL BATCHES','POOL HOUSE EDITION','LOT   16  04'][k],x,343+48*k,18,false,1)
  g.fillRect(x-118,567,236,2)
 }
 const t=new T.CanvasTexture(el);t.anisotropy=8;t.colorSpace=T.SRGBColorSpace;return t
}
