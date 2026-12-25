/* eslint-disable @typescript-eslint/no-require-imports */
// Isolate the garment from a grid-slice photo and place it on a clean studio canvas.
const sharp=require("sharp");
const HOUSE=[238,234,228]; // studio backdrop
async function panel(file,out,opt){
  // For pale garments: keep the photo's own backdrop, trim gutters, crop 4:5 around the garment, blend edges.
  const img=sharp(file).removeAlpha();const {data,info}=await img.clone().raw().toBuffer({resolveWithObject:true});
  const W=info.width,H=info.height;const wh=(x,y)=>{const i=(y*W+x)*3;return data[i]>=246&&data[i+1]>=246&&data[i+2]>=246};
  let y0=0,y1=H-1,x0=0,x1=W-1;
  const rowW=(y)=>{let n=0;for(let x=0;x<W;x++)if(wh(x,y))n++;return n/W};const colW=(x)=>{let n=0;for(let y=y0;y<=y1;y++)if(wh(x,y))n++;return n/(y1-y0+1)};
  while(y0<H*0.3&&rowW(y0)>0.3)y0++;while(y1>H*0.7&&rowW(y1)>0.3)y1--;y0+=2;y1-=2;
  while(x0<W*0.3&&colW(x0)>0.3)x0++;while(x1>W*0.7&&colW(x1)>0.3)x1--;x0+=2;x1-=2;
  const ph=y1-y0+1,cw=Math.min(x1-x0+1,Math.round(ph*0.8));
  const cx=opt.cx??Math.round((x0+x1)/2);const left=Math.max(x0,Math.min(x1-cw+1,cx-Math.round(cw/2)));
  const CW=opt.width??880,CH=Math.round(CW*1.25);
  const crop=await sharp(file).removeAlpha().extract({left,top:y0,width:cw,height:ph}).toBuffer();
  // map the crop's corner backdrop onto the house colour
  const corner=await sharp(crop).extract({left:0,top:0,width:6,height:6}).stats();
  const gain=HOUSE.map((h,k)=>h/corner.channels[k].mean);
  const s=Math.min(CW/cw,CH/ph)*(opt.scale??0.98);const tw=Math.round(cw*s),th=Math.round(ph*s);
  const f=Math.round(Math.min(tw,th)*0.08);
  const maskSvg=`<svg width="${tw}" height="${th}"><defs><filter id="b"><feGaussianBlur stdDeviation="${f/2}"/></filter></defs><rect x="${f}" y="${f}" width="${tw-2*f}" height="${th-2*f}" fill="#fff" filter="url(#b)"/></svg>`;
  const body=await sharp(crop).linear(gain,[0,0,0]).resize(tw,th,{kernel:"lanczos3"}).sharpen({sigma:0.9,m1:0.6,m2:1.6}).ensureAlpha().composite([{input:Buffer.from(maskSvg),blend:"dest-in"}]).png().toBuffer();
  await sharp({create:{width:CW,height:CH,channels:3,background:{r:HOUSE[0],g:HOUSE[1],b:HOUSE[2]}}}).composite([{input:body,left:Math.round((CW-tw)/2),top:Math.round((CH-th)/2)}]).jpeg({quality:88,mozjpeg:true}).toFile(out);
  return {mode:"panel"};
}
async function cutout(file,out,opt={}){
  if(opt.mode==="panel")return panel(file,out,opt);
  const {data,info}=await sharp(file).removeAlpha().raw().toBuffer({resolveWithObject:true});
  const W=info.width,H=info.height;
  const d3=(i,c)=>Math.abs(data[i]-c[0])+Math.abs(data[i+1]-c[1])+Math.abs(data[i+2]-c[2]);
  const BAND=opt.band??30;const isWhite=(i)=>{if(!(data[i]>=247&&data[i+1]>=247&&data[i+2]>=247))return false;const p=i/3,x=p%W,y=(p/W)|0;return x<BAND||y<BAND||x>=W-BAND||y>=H-BAND;};
  // backdrop colour: the most common light pixel colour (quantised)
  const hist=new Map();
  for(let i=0;i<data.length;i+=3){const k=(data[i]>>2)<<12|(data[i+1]>>2)<<6|(data[i+2]>>2);if(data[i]>200&&!isWhite(i))hist.set(k,(hist.get(k)||0)+1);}
  let best=0,bk=0;for(const [k,v] of hist)if(v>best){best=v;bk=k;}
  const bg=[((bk>>12)&63)*4+2,((bk>>6)&63)*4+2,(bk&63)*4+2];
  // flood the backdrop from every border pixel; allow gentle gradients
  const T=opt.T??34, step=opt.step??7;
  const seen=new Uint8Array(W*H);const q=[];
  const okSeed=(i)=>isWhite(i)||d3(i,bg)<T;
  for(let x=0;x<W;x++)for(const y of [0,H-1]){const p=y*W+x;if(okSeed(p*3)){seen[p]=1;q.push(p);}}
  for(let y=0;y<H;y++)for(const x of [0,W-1]){const p=y*W+x;if(!seen[p]&&okSeed(p*3)){seen[p]=1;q.push(p);}}
  while(q.length){const p=q.pop();const x=p%W,y=(p/W)|0;const i=p*3;
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=W||ny>=H)continue;const n=ny*W+nx;if(seen[n])continue;const j=n*3;
      const near=Math.abs(data[j]-data[i])+Math.abs(data[j+1]-data[i+1])+Math.abs(data[j+2]-data[i+2]);
      if(isWhite(j)||d3(j,bg)<T||(near<step&&d3(j,bg)<T*1.8)){seen[n]=1;q.push(n);}}}
  // grid rules: rows or columns that are almost entirely 'product' are frame lines, not garment
  for(let y=0;y<H;y++){let n=0;for(let x=0;x<W;x++)if(!seen[y*W+x])n++;if(n>W*0.9&&(y<H*0.12||y>H*0.88))for(let x=0;x<W;x++)seen[y*W+x]=1;}
  for(let x=0;x<W;x++){let n=0;for(let y=0;y<H;y++)if(!seen[y*W+x])n++;if(n>H*0.9&&(x<W*0.12||x>W*0.88))for(let y=0;y<H;y++)seen[y*W+x]=1;}
  // components of the remaining (product) pixels; keep the biggest
  const lab=new Int32Array(W*H);let nl=0;const sizes=[0];
  for(let p=0;p<W*H;p++){if(seen[p]||lab[p])continue;nl++;let c=0;const st=[p];lab[p]=nl;
    while(st.length){const r=st.pop();c++;const x=r%W,y=(r/W)|0;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=W||ny>=H)continue;const n=ny*W+nx;if(!seen[n]&&!lab[n]){lab[n]=nl;st.push(n);}}}
    sizes.push(c);}
  let keep=1;for(let k=1;k<=nl;k++)if(sizes[k]>sizes[keep])keep=k;
  // keep other big components that sit inside the main bbox (e.g. two shoes, gaps between legs)
  let bx0=W,by0=H,bx1=0,by1=0;
  for(let p=0;p<W*H;p++)if(lab[p]===keep){const x=p%W,y=(p/W)|0;bx0=Math.min(bx0,x);bx1=Math.max(bx1,x);by0=Math.min(by0,y);by1=Math.max(by1,y);}
  const mask=new Uint8Array(W*H);
  const keepSet=new Set([keep]);
  // second pass: components whose bbox centre is inside main bbox and size > 2% of main
  const cb={};for(let p=0;p<W*H;p++){const l=lab[p];if(!l||l===keep)continue;const x=p%W,y=(p/W)|0;const b=cb[l]||(cb[l]=[W,H,0,0]);b[0]=Math.min(b[0],x);b[1]=Math.min(b[1],y);b[2]=Math.max(b[2],x);b[3]=Math.max(b[3],y);}
  for(const l in cb){const b=cb[l];const cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2;if(sizes[l]>sizes[keep]*0.01&&cx>bx0&&cx<bx1&&cy>by0&&cy<by1)keepSet.add(+l);}
  for(let p=0;p<W*H;p++)if(keepSet.has(lab[p]))mask[p]=255;
  // fill holes: anything not reachable from outside through non-mask pixels
  const out2=new Uint8Array(W*H);const st=[];
  for(let x=0;x<W;x++)for(const y of [0,H-1]){const p=y*W+x;if(!mask[p]){out2[p]=1;st.push(p);}}
  for(let y=0;y<H;y++)for(const x of [0,W-1]){const p=y*W+x;if(!mask[p]&&!out2[p]){out2[p]=1;st.push(p);}}
  while(st.length){const p=st.pop();const x=p%W,y=(p/W)|0;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=W||ny>=H)continue;const n=ny*W+nx;if(!mask[n]&&!out2[n]){out2[n]=1;st.push(n);}}}
  bx0=W;by0=H;bx1=0;by1=0;
  for(let p=0;p<W*H;p++){if(!out2[p])mask[p]=255;if(mask[p]){const x=p%W,y=(p/W)|0;bx0=Math.min(bx0,x);bx1=Math.max(bx1,x);by0=Math.min(by0,y);by1=Math.max(by1,y);}}
  // which sides are cut by the frame (product runs into the edge)
  const edgeRun=(side)=>{let n=0;if(side==="b"){for(let x=0;x<W;x++)if(mask[(by1)*W+x])n++;return by1>=H-3?n:0}
    if(side==="t"){for(let x=0;x<W;x++)if(mask[by0*W+x])n++;return by0<=2?n:0}
    if(side==="l"){for(let y=0;y<H;y++)if(mask[y*W+bx0])n++;return bx0<=2?n:0}
    for(let y=0;y<H;y++)if(mask[y*W+bx1])n++;return bx1>=W-3?n:0};
  const cut={t:edgeRun("t")>4,b:edgeRun("b")>4,l:edgeRun("l")>4,r:edgeRun("r")>4};
  // colour-correct so the source backdrop maps onto the house backdrop
  const gain=HOUSE.map((h,k)=>h/bg[k]);
  const cw=bx1-bx0+1,ch=by1-by0+1;
  const rgba=Buffer.alloc(cw*ch*4);
  for(let y=0;y<ch;y++)for(let x=0;x<cw;x++){const p=(y+by0)*W+(x+bx0),i=p*3,o=(y*cw+x)*4;
    for(let k=0;k<3;k++)rgba[o+k]=Math.min(255,Math.round(data[i+k]*gain[k]));rgba[o+3]=mask[p];}
  // feather the mask slightly
  const alpha=await sharp(Buffer.from(mask.filter((_,p)=>{const x=p%W,y=(p/W)|0;return x>=bx0&&x<=bx1&&y>=by0&&y<=by1})),{raw:{width:cw,height:ch,channels:1}}).blur(0.6).extractChannel(0).raw().toBuffer();
  for(let p=0;p<cw*ch;p++)rgba[p*4+3]=alpha[p];
  // layout on a 4:5 canvas
  const CW=opt.width??880,CH=Math.round(CW*1.25);
  const fillH=opt.fillH??0.82, fillW=opt.fillW??0.78;
  if(opt.anchor==='bottom')cut.b=true;
  let s=Math.min((CH*(cut.b||cut.t?0.9:fillH))/ch,(CW*fillW)/cw);
  if(!opt.centre&&(cut.l||cut.r))s=Math.min((CH*0.9)/ch,CW/cw);
  if(opt.centre)s=Math.min((CH*fillH)/ch,(CW*fillW)/cw);
  const tw=Math.round(cw*s),th=Math.round(ch*s);
  let left=Math.round((CW-tw)/2),top=Math.round((CH-th)/2+(opt.drop??0)*CH);
  if(opt.anchor==='bottom'){cut.b=true;}
  if(!opt.centre){ if(cut.b){top=CH-th;} else if(cut.t){top=0;}
  if(cut.l&&!cut.r)left=0; if(cut.r&&!cut.l)left=CW-tw; }
  const big=await sharp(rgba,{raw:{width:cw,height:ch,channels:4}})
    .resize(tw,th,{kernel:"lanczos3"}).sharpen({sigma:0.9,m1:0.6,m2:1.6}).png().toBuffer();
  const layers=[];
  if(opt.shadow){ // soft contact shadow under shoes
    const sw=Math.round(tw*0.9),sh=Math.round(th*0.14);
    const svg=`<svg width="${sw}" height="${sh}"><defs><radialGradient id="g"><stop offset="0" stop-color="#000" stop-opacity="0.22"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs><ellipse cx="${sw/2}" cy="${sh/2}" rx="${sw/2}" ry="${sh/2}" fill="url(#g)"/></svg>`;
    layers.push({input:Buffer.from(svg),left:left+Math.round((tw-sw)/2),top:Math.min(CH-sh,top+th-Math.round(sh*0.55))});
  }
  layers.push({input:big,left,top});
  await sharp({create:{width:CW,height:CH,channels:3,background:{r:HOUSE[0],g:HOUSE[1],b:HOUSE[2]}}})
    .composite(layers).jpeg({quality:88,mozjpeg:true}).toFile(out);
  return {bg,cut,box:[bx0,by0,bx1,by1],W,H};
}
module.exports=cutout;
if(require.main===module){(async()=>{const [o,...fs]=process.argv.slice(2);for(const f of fs){const r=await cutout(f,o+"/"+f.split("/").pop().replace(".png",".jpg"),{shadow:/footwear/.test(f)});console.log(f.split("/").pop(),JSON.stringify(r.cut),JSON.stringify(r.box));}})();}
