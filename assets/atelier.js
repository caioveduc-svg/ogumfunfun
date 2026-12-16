(()=>{
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],cv=$('canvas'),ctx=cv.getContext('2d'),home=!!$('#create'),params=new URLSearchParams(location.search)
const palette={Verde:'#126149',Marfim:'#e8d7b2',Branco:'#fafafa',Preto:'#212023',Vinho:'#8e1e37',Vermelho:'#da3526',Azul:'#244c9d',Celeste:'#86cce3',Amarelo:'#edb629',Rosa:'#de92aa',Roxo:'#6b4289',Marrom:'#834b30',Âmbar:'#b36a1c',Oliva:'#86873a',Lilás:'#aa86b0',Laranja:'#e66926',Marinho:'#10284b',Chumbo:'#535660',Turquesa:'#17abab',Café:'#502917',Coral:'#ee765f',Musgo:'#465438',Bordô:'#64132b',Areia:'#bf9e6a'}
const config=home?{}:JSON.parse($('#config-data').textContent)
const preset=config.models?.find(m=>m.id===params.get('modelo'))
let s={threads:preset?.threads||1,colors:[],length:100,quantity:1,beads:'confirmar',firm:'confirmar',finish:'confirmar',extras:[],entity:config.collections?.find(c=>c.slug===params.get('colecao'))?.name||'',requestId:'OF-'+Date.now().toString(36).toUpperCase()}
let pair=params.get('cores')?.split(',')
if(pair?.length<=4&&pair.every(k=>Object.hasOwn(palette,k)))s.colors=[...new Set(pair)]
let pattern='A combinar',yaw=-.12,pitch=.14,zoom=1,roll=.08,step=0
const {sin,cos,PI}=Math,cache=new Map()
const looks=[
 // As primeiras seis referências são do acervo enviado pelo cliente.
 ['Marfim e celeste','Marfim,Celeste','Natural','Leque','Pérola','Dourado envelhecido',7,'Murano',3],
 ['Preto e branco','Preto,Branco','Rajado','Chave','Facetada','Prateado',7,'Dominó',3],
 ['Rosa e marfim','Branco,Rosa,Marrom','Natural','Oxé','Pérola','Dourado envelhecido',7,'Marmorizada',1],
 ['Vermelho e preto','Vermelho,Preto','Sem','Sem','Facetada','Prateado',7,'Anelada',1],
 ['Cartas','Preto,Branco','Sem','Cartas','Cilíndrica','Dourado',7,'Listrada',5,'soltos'],
 ['Raio','Vermelho,Amarelo','Sem','Raio','Cristal','Dourado',7,'Murano',3,'soltos'],
 ['Azul e nácar','Marinho,Marfim','Natural','Abebé','Leitosa','Dourado',3,'Listrada',3],
 ['Jade e mel','Verde,Âmbar','Sem','Folha','Rajada','Dourado envelhecido',1,'Oval',1],
 ['Vinho e ouro','Vinho,Preto','Sem','Rosa','Porcelana','Dourado',7,'Dominó',5],
 ['Cristal e água','Celeste,Branco','Sem','Peixe','Cristal','Prateado',3,'Murano',3,'soltos'],
 ['Madeira e palha','Marrom,Marfim','Rajado','Sem','Madeira','Cobre',1,'Anelada',3],
 ['Torcido bicolor','Vermelho,Branco','Sem','Sem','Leitosa','Prateado',8,'Dominó',7,'torcida'],
 ['Noite e prata','Marinho,Chumbo','Sem','Lua','Estrelada','Prateado',7,'Marmorizada',3]
]
const textures=['Lisa','Leitosa','Rajada','Pérola','Cristal','Facetada','Cilíndrica','Porcelana','Fosca','Madeira','Semente','Estrelada']
const firms=['A combinar','Lisa','Oval','Murano','Dominó','Anelada','Listrada','Marmorizada','Facetada']
const charms=['Sem','Abebé','Leque','Oxé','Raio','Chave','Cartas','Folha','Rosa','Âncora','Peixe','Lua','Estrela','Tridente','Coração','Sol']
let shell='Sem',charm='Sem',texture='Lisa',metal='Dourado envelhecido',chosen=-1,focus=false
let firmStyle='A combinar',firmCount=1,firmColor='',beadSize='Média',shellPairs=1,metalChosen=false
const metals={'Dourado':'#d6a34b','Dourado envelhecido':'#a58259',Prateado:'#b5b5b3',Cobre:'#bd7154'}
function applyLook(i){
 chosen=i
 const [,colors,b,p,t,m,n,f,count,assembly='trancada']=looks[i]
 s.colors=colors.split(',');shell=b;charm=p;texture=t;metal=m;metalChosen=true
 pattern=n===1?'Blocos':'Por fio';s.threads=n
 s.finish=n===1?'':assembly
 firmStyle=f;firmCount=count;firmColor='';shellPairs=1;beadSize='Média'
 s.firm=f==='Murano'?'murano':'vidro'
 if($('#finish'))$('#finish').value=assembly
}
if(home){s.threads=7;s.colors=[];pattern="Por fio"}
else if(/^\d+$/.test(params.get('estilo'))&&looks[+params.get('estilo')])applyLook(+params.get('estilo'))
else if(params.get('modelo')==='braja-8')s.threads=8

// Shader de software. Um mapa de iluminação por acabamento, amostrado uma vez.
// A luz fica na mesma posição ao girar as contas esféricas.
const normalMaps=new Map()
function beadShader(a,type,color,accent){
 const g=a.getContext('2d'),size=a.width
 let map=normalMaps.get(type)
 if(!map){
  map=new Float32Array(size*size*4);normalMaps.set(type,map)
  const soft=['Leitosa','Fosca','Semente','Madeira'].includes(type),facet=type==='Facetada',tube=type==='Cilíndrica'
  for(let i=0;i<size*size;i++){
   const x=((i%size+.5)/size-.5)*2,y=((Math.floor(i/size)+.5)/size-.5)*2
   let r=Math.hypot(x,y),a=Math.atan2(y,x),u=x,v=y
   if(tube){r=Math.hypot(Math.max(0,Math.abs(x)-.67),Math.max(0,Math.abs(y)-.67))/.32;v=Math.sign(y)*Math.max(0,Math.abs(y)-.72)*3}
   if(facet){
    let dir=Math.round(a*5/PI)*PI/5
    r*=cos(a-dir)/.955
    const q=r<.4?.15:r<.82?.69:.93
    u=cos(dir)*q;v=sin(dir)*q
   }
   const j=i*4;if(r>1)continue
   const w=Math.sqrt(Math.max(0,1-u*u-v*v)),light=Math.max(0,.76*w-.41*u-.5*v)
   let d=.46+.59*light+.13*Math.max(0,v)-.18*r**6
   const spec=Math.max(0,.906*w-.255*u-.335*v)
   let shine=soft?28*spec**9:195*spec**52+45*spec**9+26*(1-w)**3
   const fleck=Math.abs(sin(i*41.569)*641.93)%1
   let mix=0
   if(type==='Pérola'){shine+=78*light**5+26*(1-w);mix=.17+.09*sin(6*v)}
   if(type==='Leitosa'){mix=.2;shine+=102*spec**78}
   if(type==='Porcelana'){d+=.08;shine+=54*spec**18}
   if(type==='Rajada')mix=.5+.48*Math.tanh(4*cos(13*u+1.7*v+sin(v*4)))
   if(type==='Cristal'){shine+=132*Math.max(0,.73*v+.46*u+.5*w)**12+68*(1-w)**2;d+=.08}
   if(type==='Madeira'||type==='Semente'){d+=.12*sin(33*u+3*sin(5*v)+2*y)+fleck*.10;mix=type==='Semente'?.58:.40}
   if(type==='Estrelada')shine+=fleck>.978?164:0
   map[j]=d;map[j+1]=shine;map[j+2]=mix;map[j+3]=Math.min(1,(1-r)*size/2)
  }
 }
 const rgb=c=>[1,3,5].map(k=>parseInt(c.slice(k,k+2),16))
 const base=rgb(color),alt=rgb(type==='Rajada'?accent:type==='Madeira'?'#965123':type==='Semente'?'#cab790':'#fff9ed')
 const img=g.createImageData(size,size),out=img.data
 for(let i=0;i<out.length;i+=4){
  if(!map[i+3])continue
  for(let k=0;k<3;k++)out[i+k]=map[i]*((1-map[i+2])*base[k]+map[i+2]*alt[k])+map[i+1]
  out[i+3]=255*map[i+3]
 }
 g.putImageData(img,0,0)
}

function tile(type,color,accent='#fff0ce'){
 const key=type+color+accent
 if(cache.has(key))return cache.get(key)
 if(cache.size>=96)cache.delete(cache.keys().next().value)
 const a=document.createElement('canvas')
 if(textures.includes(type)){
  a.width=a.height=72;beadShader(a,type,color,accent);cache.set(key,a);return a
 }
 a.width=a.height=192
 const g=a.getContext('2d');g.scale(1.92,1.92)
 function ramp(grad,colors){colors.forEach((c,i)=>grad.addColorStop(i/(colors.length-1),c));return grad}
 const line=(...colors)=>ramp(g.createLinearGradient(0,0,100,8),colors)
 const alloy=color===metals.Prateado?line('#232325',color,'#fff',color,'#555559','#fff',color,'#242426'):line('#302113',color,'#fffced',color,'#644b35','#fff9e3',color,'#362a22')
 function path(d,fill,stroke,width=1){
 const p=new Path2D(d);if(fill){g.fillStyle=fill;g.fill(p)}if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke(p)}
 }
 function oval(x,y,w,h,c){g.beginPath();g.ellipse(x,y,w,h,0,0,7);g.fillStyle=c;g.fill()}
 if(type==='shadow'){
  g.fillStyle=ramp(g.createRadialGradient(50,50,0,50,50,50),['#39200f99','#3a210e6b','#381c1030','#341c0909','#35170900']);g.fillRect(0,0,100,100)
 }else if(type==='ring'){
  path('M50 5a32 45 0 1 0 .1 0',null,alloy,10)
 }else if(type.startsWith('firma:')){
  const style=type.slice(6),ovalShape=['Oval','Murano','Marmorizada'].includes(style)
  g.beginPath()
  if(ovalShape)g.ellipse(50,50,48,49,0,0,PI*2)
  else if(style==='Facetada'){for(const [x,y] of [[22,1],[78,1],[98,24],[98,76],[78,99],[22,99],[2,76],[2,24]])g.lineTo(x,y)}
  else g.roundRect(2,1,96,98,13)
  g.closePath();g.clip();g.fillStyle=color;g.fillRect(0,0,100,100)
  if(style==='Dominó'){
   g.fillStyle=accent;g.fillRect(0,50,100,50)
   for(const [x,y] of [[29,17],[51,26],[73,35],[29,83],[51,74],[73,65]])oval(x,y,8,4,y>50?color:accent)
  }
  if(style==='Anelada'||style==='Listrada')for(let y of (style==='Anelada'?[12,22,72,82]:[0,25,50,75])){
   g.fillStyle=accent;g.fillRect(0,y,100,style==='Anelada'?5:13)
  }
  if(style==='Murano'||style==='Marmorizada')for(let i=-1;i<7;i++){
   let y=i*18
   path('M-4 '+y+'q25 '+(style==='Murano'?-14:22*sin(i*4))+' 55 0t55 -3',null,accent,5)
   path('M-4 '+(y+5)+'q25 -8 56 0t55 -4',null,'#fff9',1.4)
  }
  g.fillStyle=line('#110801bb','#49210b32','#fffc','#fff2','#fff0','#0002','#0008','#ffe8d455');g.fillRect(0,0,100,100)
  if(style==='Facetada')path('M25 2L41 20V78L23 100L3 74V21Z','#ffffff50')
  oval(32,25,5,15,'#ffffffb5')
 }else if(type==='Natural'||type==='Rajado'){
 const dark=type==='Rajado'
 path('M48 2 C76 -2 97 24 96 56 C95 81 78 100 49 98 C21 99 1 79 5 46 Q8 4 48 2Z',line(dark?'#2f140e':'#a36941',dark?'#774327':'#ebc598','#fff5db','#f7d6a4','#562a16','#f8d19d','#ffefcb',dark?'#8e4920':'#e3b585',dark?'#32120a':'#a86b46'))
 path('M47 3 Q67 47 49 97 Q43 71 37 51 Q35 26 47 3','#341608')
 for(let i=0;i<23;i++){
 const y=6+i*4,x=47-10*sin(i*.134),r=48+8*sin(i*.134)
 path('M'+(x-17)+' '+(y-2)+'q9 0 21 2q-6 3 -19 1',line('#a66230','#ffdfb7','#fff6e1','#b97849'),'#93532b66',.45)
 path('M'+(r+17)+' '+(y-2)+'q-9 0 -20 2q6 3 19 1','#f7d5ac','#93532b77',.6)
 }
 oval(21,32,4,10,'#fff9');oval(76,29,5,13,'#fff6')
 }else if(charms.includes(type)&&type!=='Sem'){
 g.lineJoin='round'
 const shape=d=>path(d,alloy,color===metals.Prateado?'#44434a':'#523c27',1.2)
 path('M50 10V'+(type==='Coração'?26:15),null,alloy,5)
 path('M50 1a7 6 0 1 0 .1 0',null,alloy,4)
 if(type==='Raio')shape('M46 13L33 50L48 47L41 72L55 68L63 98L70 55L56 59L65 34L51 39L57 13Z')
 if(type==='Leque'){shape('M47 96L47 65Q22 58 5 32Q50 -4 95 32Q78 58 53 65L53 96Z');for(let i=0;i<11;i++)path('M50 63L'+(10+i*8)+' '+(17+(i-5)**2*.61),null,'#735131',1.2);path('M10 35Q50 4 90 35M15 39Q50 12 85 39',null,'#fff9debb',1.25);for(let i=0;i<9;i++)oval(18+i*8,24+.72*(i-4)**2,1.6,1.65,'#fff3c6')}
 if(type==='Oxé'){shape('M46 13H54V97H46Z');shape('M4 16Q31 23 50 34Q68 23 96 16Q81 38 96 60Q69 56 50 43Q31 56 4 60Q19 38 4 16Z')}
 if(type==='Chave'){path('M50 10a16 14 0 1 0 .1 0',null,alloy,7);shape('M46 37H54V73H76V83H67V78H61V88H54V97H46Z')}
 if(type==='Cartas')for(let i=-1;i<=1;i++){g.save();g.translate(50,85);g.rotate(i*.31);g.translate(-50,-85);shape('M27 15H73V89H27Z');path('M50 34Q24 57 47 56L43 62H57L53 56Q76 57 50 34','#231c18');g.restore()}
 if(type==='Abebé'){
  shape('M46 55H54L58 94Q50 101 42 94Z')
  oval(50,37,39,27,alloy);oval(50,37,31,22,line('#745f42','#fff','#b5b1a8','#fff4dc'))
  for(let i=0;i<20;i++)oval(50+35*cos(i*PI/10),37+24*sin(i*PI/10),2,1.5,'#fff6d8')
 }
 if(type==='Folha'){
  shape('M50 12C90 34 97 62 44 98C44 72 -14 53 50 12Z')
  path('M48 16Q60 61 44 93M51 40L30 34M52 54L22 46M51 69L33 60M52 48L74 30M50 65L77 46M48 79L66 65',null,'#583319',2)
 }
 if(type==='Rosa'){
  for(let i=0;i<12;i++){g.save();g.translate(50,54);g.rotate(i*2.4);g.scale(1-i*.064,1-i*.064);g.translate(-50,-54);shape('M49 72Q-9 41 23 17Q68 -4 76 50Q51 19 49 72');g.restore()}
  oval(50,54,9,8,alloy)
 }
 if(type==='Âncora')shape('M46 12H54V29H72V36H54V79Q72 77 81 65L73 64L95 49L94 74L87 70Q80 86 50 98Q20 86 13 70L6 74L5 49L27 64L19 65Q28 77 46 79V36H28V29H46Z')
 if(type==='Peixe'){
  shape('M49 12Q102 37 56 76L73 96L49 89L26 96L43 76Q0 37 49 12Z')
  oval(41,30,4,3,'#2a1c14');path('M24 40Q50 54 75 40M31 53Q50 67 69 53',null,'#523a22',2)
 }
 if(type==='Lua')shape('M53 12C-11 14 -9 99 59 96Q84 95 95 74C42 84 24 38 53 12Z')
 if(type==='Estrela'||type==='Sol'){
  const n=type==='Sol'?12:5
  let d=''
  for(let i=0;i<2*n;i++){let r=i%2?(n===5?21:30):44;d+=(i?'L':'M')+(50+r*sin(i*PI/n))+' '+(55-r*cos(i*PI/n))}
  shape(d+'Z');if(n===12)oval(50,55,25,25,alloy)
 }
 if(type==='Tridente')shape('M46 14H54V48Q74 48 74 30H68L80 13L92 30H85Q86 55 54 57V97H46V57Q14 55 15 30H8L20 13L32 30H26Q26 48 46 48Z')
 if(type==='Coração')shape('M50 23C80 -15 130 39 50 95C-30 39 20 -15 50 23Z')
 }else if(type==='cap'){
 g.beginPath();g.roundRect(2,1,96,98,15);g.clip()
 g.fillStyle=alloy;g.fillRect(0,0,100,100)
 for(let y=18;y<100;y+=32)for(let i=4;i<100;i+=15){oval(i,y,7,12,'#382618');oval(i-1,y-2,5,7,'#fff9df')}
 }
 cache.set(key,a);return a
}
// A curva é parametrizada pelo comprimento para as duas metades terem a mesma sequência.
const track=[{x:0,y:-.97,z:0,d:0}]
for(let i=1;i<=512;i++){
 const t=PI*i/512,x=.68*sin(t)*(1-.09*cos(t)),y=-.97*cos(t)+.095*((1-cos(t))/2)**9,z=.035*sin(t*2),p=track[i-1]
 track.push({x,y,z,d:p.d+Math.hypot(x-p.x,y-p.y,z-p.z)})
}
const L=track[512].d
function at(d){
 let lo=0,hi=512
 while(hi-lo>1){let m=(lo+hi)>>1;if(track[m].d<d)lo=m;else hi=m}
 const a=track[lo],b=track[hi],f=(d-a.d)/(b.d-a.d)
 return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,z:a.z+(b.z-a.z)*f,dx:(b.x-a.x)/(b.d-a.d),dy:(b.y-a.y)/(b.d-a.d)}
}
let modelKey='',parts=[],shaded=new WeakMap(),softMasks=new WeakMap()
function assemble(){
 const key=JSON.stringify([s.threads,s.colors,s.length,s.finish,s.extras,texture,pattern,beadSize,firmStyle,firmCount,firmColor,metal,shell,shellPairs,charm])
 if(key===modelKey)return
 modelKey=key;parts=[]
 const n=+s.threads,loose=s.finish==='soltos',plain=s.extras.includes('Preferência sem metal'),gold=metals[metal]
 const colors=s.colors.length?s.colors.map(k=>palette[k]):['#e3d3b6'],base=palette[firmColor]||colors.at(-1)
 const other=c=>colors.find(k=>k!==c)||(c==='#fafafa'||c==='#e8d7b2'||c==='#e3d3b6'?'#613826':'#fff3dc')
 const r=Math.min(.029,Math.max(.011,(n===1?.022:n===3?.019:.0165)*({Fina:.78,Média:1,Grande:1.28}[beadSize])*Math.sqrt(100/Math.max(30,Math.min(200,+s.length||100)))))
 const thick=n===1?0:n===3?1.16:1/Math.sin(PI/n)
 const fw=Math.max(.041,Math.min(.071,r*(1.4+thick))),fl=fw*(firmStyle==='Oval'?1.6:1.93)
 const endR=Math.max(.035,fw*.86),fType='firma:'+firmStyle
 function add(x,y,z,w,h,type,col,tx=0,ty=1,kind='part'){
  const pic=tile(type,col,other(col))
  parts.push({x,y,z,w,h,tx,ty,pic,kind})
 }
 add(0,-.97,0,fw,fl,fType,base,1,0)
 const stops=[]
 function stop(u,h,w,type,col){stops.push({d:u*L,h,w,type,col})}
 const positions={1:[],3:[.58],5:[.28,.58],7:[.19,.39,.58]}[firmCount]
 for(const u of positions)stop(u,fl,fw,fType,base)
 if(shell!=='Sem'){
  stop(.765,.104,.068,shell,'#f0d2ad')
  if(shellPairs===2)stop(.905,.095,.061,shell,'#f0d2ad')
 }
 if(!plain&&n>1){
  if(+firmCount===1)stop(.58,.026,fw,'cap',gold)
  if(shell==='Sem')for(const u of [.745,.88])stop(u,.025,fw*.9,'cap',gold)
 }
 stops.sort((a,b)=>a.d-b.d)
 for(const side of [-1,1]){
  let idx=0,start=fl
  for(const stop of [...stops,{d:L,h:endR}]){
   const {d,h,w,type,col}=stop,p=at(d)
   const band=type&&type!=='cap'&&!plain?.015:0
   if(type){
    add(side*p.x,p.y,p.z,w,h,type,col,side*p.dx,p.dy)
    if(band)for(let sign of [-1,1]){
     let q=at(d+sign*(h+band*.7))
     add(side*q.x,q.y,q.z,Math.min(w*.83,fw),band,'cap',gold,side*q.dx,q.dy)
    }
   }
   // Cada fio tem comprimento próprio, sobretudo nas curvas externas do leque.
   const span=d-h-band*1.6-start,front=start>.54*L,rad=r*(front?1.08:1)
   const spacing=rad*(texture==='Cilíndrica'?1.7:1.9)
   const samples=Math.max(12,Math.ceil(span*60)),axis=[]
   for(let k=0;k<=samples;k++)axis.push(at(start+span*k/samples))
   for(let j=0;j<n;j++){
    const strand=[]
    let length=0
    for(let k=0;k<=samples;k++){
     const f=k/samples,q=axis[k],dist=start+span*f
     const fan=sin(PI*f),taper=Math.min(1,Math.min(f,1-f)*span/(fw*1.5)+.22)
     const a=j*2*PI/n+side*dist*16
     let amp=thick*rad*cos(a)*taper,z=thick*rad*sin(a)*taper
     if(loose||front&&n>1&&s.finish!=='torcida'){
      amp=(j-(n-1)/2)*Math.min(rad*2.04,span*.135,.032)*fan
      z=.42*rad*sin(j*2.5)*fan
     }
     const x=side*(q.x+amp*q.dy),y=q.y-amp*q.dx,depth=q.z+z,b=strand[k-1]
     if(k)length+=Math.hypot(x-b.x,y-b.y,depth-b.z)
     strand.push({x,y,z:depth,length})
    }
    const count=Math.max(1,Math.round(length/spacing))
    let k=1
    for(let i=0;i<count;i++){
     const dist=(i+.5)*length/count
     while(k<samples&&strand[k].length<dist)k++
     const a=strand[k-1],b=strand[k],delta=b.length-a.length,f=(dist-a.length)/delta
     const ci=pattern==='Blocos'?Math.floor((idx+i)/8):pattern==='Por fio'?j:idx+i
     add(a.x+(b.x-a.x)*f,a.y+(b.y-a.y)*f,a.z+(b.z-a.z)*f,rad,texture==='Cilíndrica'?length/count*.515:rad,texture,colors[ci%colors.length],(b.x-a.x)/delta,(b.y-a.y)/delta,'bead')
    }
   }
   idx+=Math.round(span/spacing)
   start=d+h+band*1.6
  }
 }
 add(0,1.065,0,endR*1.07,endR*1.07,'Lisa',charm==='Sem'?colors[0]:gold)
 if(charm!=='Sem'&&!plain){
  const joint=1.065+endR
  add(0,joint+.008,0,.023,.033,'ring',gold)
  add(0,joint+.163,0,.116,.143,charm,gold,0,1,'charm')
 }
}
function smallTile(pic,size){
 if(size>32||pic.width<=32)return pic
 let copy=shaded.get(pic)
 if(!copy){copy=document.createElement('canvas');copy.width=copy.height=32;const c=copy.getContext('2d');c.imageSmoothingQuality='high';c.drawImage(pic,0,0,32,32);shaded.set(pic,copy)}
 return copy
}
function draw(){
 assemble()
 const w=cv.clientWidth,h=cv.clientHeight,d=Math.min(devicePixelRatio,2)
 if(!w||!h)return
 if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d)}
 ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h)
 const pendant=charm!=='Sem',offset=focus==='top'?-.87:focus==='bottom'?(pendant?1.095:.96):pendant?.2:.045
 const compact=!home&&matchMedia('(max-width:850px)').matches
 const scale=zoom*(focus?Math.min(w*.97,h*(compact?1.06:1.17)):Math.min(w*.587,h*(compact?(pendant?.306:.35):(pendant?.345:.404))))
 const cy=cos(yaw),sy=sin(yaw),cp=cos(pitch),sp=sin(pitch),cr=cos(roll),sr=sin(roll)
 const centerX=w*.5-(compact&&matchMedia('(min-height:731px)').matches?18:0)
 const frame=[],midY=h*(home?.5:compact?.437:.482)
 for(const b of parts){
  const X=b.x*cy+b.z*sy,Z=b.z*cy-b.x*sy,Y=(b.y-offset)*cp-Z*sp,z=Z*cp+(b.y-offset)*sp
  const k=scale*6/(6-z),x=centerX+k*(X*cr-Y*sr),y=midY+k*(X*sr+Y*cr)
  if(x<-k*b.h||x>w+k*b.h||y<-k*b.h||y>h+k*b.h)continue
  const tx=b.tx*cy,ty=b.ty*cp+b.tx*sy*sp
  let a=0,r=k*b.w,l=k*b.h
  if(b.kind!=='bead'||texture==='Cilíndrica'||texture==='Rajada'){
   a=Math.atan2(ty,tx)-PI/2+roll
   if(b.kind==='charm'){r*=Math.max(.11,Math.abs(cy));l*=Math.max(.12,Math.abs(cp))}
   else l=Math.hypot(l*Math.hypot(tx,ty),r*(b.ty*sp-b.tx*sy*cp))
  }
  frame.push({x,y,z,r,l,a,charm:b.kind==='charm',pic:smallTile(b.pic,2*l*d)})
 }
 frame.sort((a,b)=>a.z-b.z)
 // Sombra de contato com borda suave. A oclusão local já foi calculada no material.
 const shadow=smallTile(tile('shadow','#000000'),24)
 ctx.globalAlpha=.39
 for(const p of frame){
  if(p.charm){
   let mask=softMasks.get(p.pic)
   if(!mask){
    mask=document.createElement('canvas');mask.width=mask.height=120
    const g=mask.getContext('2d')
    g.filter='blur(3px)';g.drawImage(p.pic,10,10,100,100);g.globalCompositeOperation='source-in'
    g.fillStyle='#3f210ec0';g.fillRect(0,0,120,120)
    softMasks.set(p.pic,mask)
   }
   const c=d*cos(p.a),s=d*sin(p.a)
   ctx.setTransform(c,s,-s,c,d*(p.x+4),d*(p.y+6))
   ctx.drawImage(mask,-p.r*1.2,-p.l*1.2,p.r*2.4,p.l*2.4)
   ctx.setTransform(d,0,0,d,0,0)
   continue
  }
  const wx=p.r*2.3,hy=p.l*2.2
  ctx.drawImage(shadow,p.x-wx+Math.min(6,p.r*.55),p.y-hy+Math.min(9,p.r*.84),wx*2,hy*2)
 }
 ctx.globalAlpha=1
 for(const p of frame){
  if(!p.a){ctx.drawImage(p.pic,p.x-p.r,p.y-p.l,2*p.r,2*p.l);continue}
  const c=d*cos(p.a),s=d*sin(p.a)
  ctx.setTransform(c,s,-s,c,d*p.x,d*p.y)
  ctx.drawImage(p.pic,-p.r,-p.l,2*p.r,2*p.l)
  ctx.setTransform(d,0,0,d,0,0)
 }
}
let pending=0
function schedule(){if(!pending)pending=requestAnimationFrame(()=>{pending=0;draw()})}
new ResizeObserver(draw).observe(cv)
const touches=new Map()
const clampZoom=value=>Math.min(2.35,Math.max(.65,value))
function gap(){
 const [a,b]=touches.values()
 return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
}
cv.onpointerdown=e=>{
 if(touches.size>=2||e.button!==0)return
 cv.setPointerCapture(e.pointerId)
 touches.set(e.pointerId,e)
}
cv.onpointermove=e=>{
 const last=touches.get(e.pointerId)
 if(!last)return
 const distance=touches.size===2?gap():0
 touches.set(e.pointerId,e)
 if(touches.size===2){
  if(distance>2)zoom=clampZoom(zoom*gap()/distance)
 }else{
  yaw+=(e.clientX-last.clientX)*.009
  pitch-=(e.clientY-last.clientY)*.009
 }
 schedule()
}
cv.onpointerup=cv.onpointercancel=cv.onlostpointercapture=e=>touches.delete(e.pointerId)
cv.onkeydown=e=>{if(e.key.startsWith('Arrow')){e.preventDefault();yaw+=e.key==='ArrowLeft'?-.14:e.key==='ArrowRight'?.14:0;pitch+=e.key==='ArrowUp'?.14:e.key==='ArrowDown'?-.14:0;draw()}}
all('[data-zoom]').forEach(b=>b.onclick=()=>{let v=+b.dataset.zoom;if(v)zoom=clampZoom(zoom+v*.2);else return camera(false);draw()})
const pressed=(b,on)=>b.setAttribute('aria-pressed',on)
function camera(mode){
 focus=mode;zoom=1;pitch=mode?0:.14;yaw=mode?0:-.12;roll=mode?0:.08
 all('[data-camera]').forEach(el=>pressed(el,el.dataset.camera===mode))
 draw()
}
if(!home){
 $('.view-tools').insertAdjacentHTML('afterbegin','<button class="closeup" data-camera="top">Firma</button><button class="closeup" data-camera="bottom">Frente</button>')
 all('[data-camera]').forEach(el=>el.onclick=()=>camera(focus===el.dataset.camera?false:el.dataset.camera))
}
if(home){
 const cards=all('[data-filter-card]'),more=$('#expand'),query=$('#home-collection-search')
 let expanded=false
 function limit(){
 const visible=cards.filter(c=>!c.hidden)
 const filtered=query.value.trim()||$('[data-filter=all]').getAttribute('aria-pressed')!=='true'
 cards.forEach(c=>c.classList.remove('extra-card'))
 if(!expanded&&!filtered)visible.slice(12).forEach(c=>c.classList.add('extra-card'))
 more.hidden=!!filtered||visible.length<=12
 if(!filtered)$('[data-filter-status]').textContent=expanded?'Todas as '+visible.length+' coleções':'12 de '+visible.length+' coleções'
 more.setAttribute('aria-expanded',expanded)
 more.textContent=expanded?'Mostrar menos':'Ver as '+visible.length+' coleções'
 }
 more.onclick=()=>{expanded=!expanded;limit();if(!expanded)$('#colecoes').scrollIntoView();else cards[12].querySelector('a').focus({preventScroll:true})}
 query.addEventListener('input',limit)
 all('[data-filter]').forEach(b=>b.addEventListener('click',limit))
 limit()
 const models=all('[data-model]')
 function selectModel(active){
 const model=active.dataset.model
 s.threads=Number(model.split('-')[1])
 s.kind=s.threads===1?'guia':'braja'
 pattern=s.threads===1?'Blocos':'Por fio'
 models.forEach(b=>pressed(b,b===active))
 $('#create').href='/configurador/?modelo='+model
 $('#starting').textContent='A partir de R$ '+OgumPricing.quote(s).unit
 focus=false;zoom=1;yaw=-.12;pitch=.14;roll=.08
 draw()
 }
 models.forEach(b=>b.onclick=()=>selectModel(b))
 selectModel(models[2])
 return
}
// Uma jornada por montagem. Abrir a página ou girar a peça não inicia o funil.
let started=false,completed=false
function analytics(detail,target=document){
 target.dispatchEvent(new CustomEvent('of:analytics',{detail,bubbles:true}))
}
function startPiece(){
 if(started)return
 started=true
 analytics('configurator_start')
}
$('.choices').addEventListener('click',event=>{
 if(event.target.closest('#models button,#swatches button,#pattern button,#refList button,#useTones,#looks button,#photos button,#parts button'))startPiece()
},true)
$('#details').addEventListener('change',startPiece)
function button(parent,name,fn){
 let b=document.createElement('button');b.textContent=name;b.onclick=fn;$(parent).append(b);return b
}
for(let n of [1,3,7,8]){
 let b=button('#models',n===1?'Guia · 1 fio':'Brajá · '+n+' fios',()=>{chosen=-1;s.threads=n;update()})
 b.dataset.n=n
 b.insertAdjacentHTML('afterbegin','<svg width="68" height="26" viewBox="0 0 68 26">'+Array.from({length:n},(_,i)=>'<path d="M4 2 Q34 '+(20+i*4)+' 64 2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-dasharray=".6 3" fill="none"/>').join('')+'</svg>')
}
for(let [name,color] of Object.entries(palette)){
 let b=button('#swatches','',()=>{
 chosen=-1;if(s.colors.includes(name)){s.colors=s.colors.filter(c=>c!==name)}
 else if(s.colors.length<4)s.colors.push(name)
 else{$('#hint').textContent='Remova uma cor para escolher outra.';return}
 $('#hint').textContent='Toque numa cor marcada para remover.';update()})
 b.title=name;b.setAttribute('aria-label',name);b.style.background=color
}
for(let name of ['Blocos','Alternadas','Por fio','A combinar'])button('#pattern',name,()=>{chosen=-1;pattern=name;update()})
const details=$('#details')
for(let [id,label,opts] of [
 ['length','Peça estendida (cm)',[30,200]],['quantity','Quantidade',[1,10]],['beads','Miçangas',{confirmar:'A combinar',vidro:'Vidro comum',jablonex:'Jablonex'}],['finish','Montagem',{confirmar:'A combinar',trancada:'Trançada',torcida:'Torcida',soltos:'Fios soltos'}],['delivery','Receber a peça',{confirmar:'A combinar',aberta:'Aberta',fechada:'Fechada'}],['entity','Nome da referência'],['quality','Qualidade ou nome específico'],['customColors','Outras cores'],['name','Nome'],['cep','CEP'],['notes','Observações']]){
 let labelEl=document.createElement('label');labelEl.textContent=label
 let el=document.createElement(id==='notes'?'textarea':opts&&!Array.isArray(opts)?'select':'input')
 if(Array.isArray(opts)){el.type='number';[el.min,el.max]=opts;el.required=true}
 else if(opts)for(let key in opts)el.add(new Option(opts[key],key))
 else{el.placeholder='Opcional';el.maxLength=id==='notes'?300:70}
 el.id=id;el.value=s[id]??(el.options?el.options[0].value:'');el.oninput=()=>{s[id]=el.value;if(['finish','beads'].includes(id))chosen=-1;update(['length','finish'].includes(id))};labelEl.append(el);details.append(labelEl)
}
$('#cep').inputMode='numeric'
$('#cep').autocomplete='postal-code'
$('#name').autocomplete='name'
$('#quality').placeholder='Se quiser especificar'
$('#notes').placeholder='Ex.: posição dos búzios, sequência das contas ou uma medida a confirmar.'
const unknownLength=document.createElement('label')
unknownLength.style.gridColumn='1/-1'
unknownLength.innerHTML='<input type="checkbox"> Deixar a medida para confirmar (estimativa com 100 cm)'
$('#quantity').parentElement.after(unknownLength)
unknownLength.firstChild.onchange=e=>{
 const input=$('#length')
 input.disabled=e.target.checked
 s.length=input.disabled?'unknown':input.value
 update()
}
const top=document.createElement('div')
top.id='options';details.prepend(top)
const gal=document.createElement('div')
gal.id='gallery';$('#panels>div').append(gal)
gal.innerHTML='<h3>Modelos para começar</h3><p class="hint">Escolha uma composição e adapte à orientação da sua casa. A referência escolhida acima é mantida.</p><div id="looks"></div><button class="under" id="moreLooks" aria-expanded="false">Ver os 13 modelos</button><details id="inspirations"><summary>Ver as seis fotos de inspiração</summary><div id="photos"></div></details>'
let expandedLooks=false
function reveal(el){
 el.scrollIntoView({block:'start',behavior:'instant'})
 el.focus({preventScroll:true})
}
$('#browseLooks').onclick=()=>{
 expandedLooks=true
 showLooks()
 reveal($('#looks button'))
}
const resetStyle=button('#gallery','Começar do zero',()=>{
 analytics('configurator_reset')
 started=completed=false
 chosen=-1
 s.threads=preset?.threads||1;s.colors=[];s.beads='confirmar';s.firm='confirmar'
 $('#beads').value=$('#finish').value='confirmar'
 $('#customColors').value=s.customColors=''
 texture='Lisa';firmColor='';firmStyle='A combinar';firmCount=1;beadSize='Média';pattern='A combinar'
 shellPairs=1;charm=shell='Sem';metal='Dourado envelhecido';metalChosen=false
 section='Contas';focus=false;zoom=1;pitch=.14;roll=.08;yaw=-.12
 update()
 reveal($('#models [aria-pressed=true]'))
})
resetStyle.className='under reset-look'
$('#moreLooks').after(resetStyle)
function pickLook(i){
 applyLook(i)
 if($('#noMetal').checked)charm='Sem'
 if(i>=6)expandedLooks=true
 focus=false;zoom=1;pitch=.14;roll=.08;yaw=-.12
 all('[data-camera]').forEach(el=>pressed(el,false))
 update()
 reveal($('#models [aria-pressed=true]'))
}
looks.forEach(([name,,,,,,n],i)=>{
 const b=button('#looks',name,()=>pickLook(i))
 b.insertAdjacentHTML('afterbegin','<img loading="lazy" alt="" src="/assets/estudos/'+i+'.webp">')
 b.insertAdjacentHTML('beforeend','<small>'+(n===1?'Guia · 1 fio':'Brajá · '+n+' fios')+'</small><span class="from-price"></span>')
 if(i<6){
  const photo=button('#photos',name,()=>pickLook(i))
  photo.insertAdjacentHTML('afterbegin','<img loading="lazy" alt="" src="/assets/inspiracoes/'+i+'.webp">')
 }
})
function showLooks(){
 all('#looks button').forEach((b,i)=>{pressed(b,i===chosen);b.hidden=i>=6&&!expandedLooks})
 $('#moreLooks').textContent=expandedLooks?'Ver menos':'Ver os 13 modelos'
 $('#moreLooks').setAttribute('aria-expanded',expandedLooks)
}
expandedLooks=chosen>=6
$('#moreLooks').onclick=()=>{expandedLooks=!expandedLooks;showLooks();if(!expandedLooks)gal.scrollIntoView({block:'center'})}
let section='Contas'
const groups=['Contas','Firmas','Búzios','Pingentes']
top.innerHTML='<div id="groups"></div><div id="parts"></div>'
for(const name of groups){
 const b=button('#groups',name,()=>{
  section=name;syncParts()
  if(name==='Firmas')camera('top')
  else if(name==='Pingentes')camera('bottom')
  else if(focus)camera(false)
 })
 b.dataset.part=name
}
function options(group,id,title,list,get,set,drawIcon){
 const wrap=document.createElement('div')
 wrap.dataset.group=group
 wrap.innerHTML='<h3>'+title+'</h3><div class="pick" id="'+id+'"></div>'
 $('#parts').append(wrap)
 for(let name of list){
  const b=button('#'+id,name,()=>{set(name);chosen=-1;update()})
  b.sync=()=>{
   pressed(b,get()===name)
   if(name==='Sem'||name==='A combinar'||!drawIcon)return
   const [type,col,ratio=1,accent='#fff1d6']=drawIcon(name)
   const key=type+col+accent
   if(b.dataset.pic===key)return
   b.dataset.pic=key
   const pic=tile(type,col,accent)
   let icon=b.querySelector('canvas')
   if(!icon){icon=document.createElement('canvas');icon.width=icon.height=112;icon.setAttribute('aria-hidden','true');b.prepend(icon)}
   const g=icon.getContext('2d');g.clearRect(0,0,112,112)
   g.drawImage(pic,56-51/ratio,5,102/ratio,102)
  }
 }
}
const appearance=name=>palette[name]||'#e3d3b6'
const contrasting=col=>s.colors.map(appearance).find(c=>c!==col)||(['#fafafa','#e8d7b2','#e3d3b6'].includes(col)?'#613826':'#fff3dc')
options('Contas','textures','Tipo de conta',textures,()=>texture,v=>texture=v,v=>[v,appearance(s.colors[0]),1,contrasting(appearance(s.colors[0]))])
options('Contas','sizes','Tamanho da conta',['Fina','Média','Grande'],()=>beadSize,v=>beadSize=v)
options('Firmas','firms','Estilo da firma',firms,()=>firmStyle,v=>{
 firmStyle=v;s.firm=v==='Murano'?'murano':v==='A combinar'?'confirmar':'vidro'
},v=>{const c=appearance(firmColor||s.colors.at(-1));return ['firma:'+v,c,1.72,contrasting(c)]})
options('Firmas','counts','Quantidade de firmas',['1','3','5','7'],()=>String(firmCount),v=>{firmCount=+v;if(focus&&firmCount>1){focus=false;zoom=1}})
options('Búzios','shells','Búzios',['Sem','Natural','Rajado'],()=>shell,v=>shell=v,v=>[v,'#efdebf',1.45])
options('Búzios','pairs','Distribuição',['Um par','Dois pares'],()=>shellPairs===1?'Um par':'Dois pares',v=>shellPairs=v==='Um par'?1:2)
options('Pingentes','charms','Pingente',charms,()=>charm,v=>charm=v,v=>[v,metals[metal],1.23])
options('Metal','tones','Cor do metal',Object.keys(metals),()=>metal,v=>{metal=v;metalChosen=true},v=>['Lisa',metals[v]])
$('#counts').parentElement.insertAdjacentHTML('afterend','<div data-group="Firmas"><label>Cor da firma<select id="firmColor"><option value="">Acompanhar as contas</option></select></label><p class="hint">Uma firma na nuca. As demais ficam em pares nas laterais. Use o botão Firma para aproximar.</p></div>')
for(const name in palette)$('#firmColor').add(new Option(name,name))
$('#firmColor').onchange=e=>{firmColor=e.target.value;chosen=-1;update()}
$('#pairs').parentElement.insertAdjacentHTML('afterend','<p class="hint" data-group="Búzios">Cada par acrescenta um búzio de cada lado, na frente da peça.</p>')
$('#sizes').parentElement.append($('#beads').parentElement)
$('#beads').parentElement.firstChild.textContent='Linha de miçangas'
top.insertAdjacentHTML('beforeend','<label><input type="checkbox" id="noMetal"> Preferência sem metal</label><p class="hint" id="quoteNote"></p><h3>Medidas e montagem</h3>')
$('#noMetal').onchange=()=>{if($('#noMetal').checked){charm='Sem';if(section==='Pingentes')section='Contas';if(focus)camera(false)}chosen=-1;update()}
function syncParts(){
 if(step!==1)return
 const plain=$('#noMetal').checked
 all('[data-part]').forEach(b=>{pressed(b,b.dataset.part===section);b.hidden=plain&&b.dataset.part==='Pingentes'})
 all('[data-group]').forEach(g=>{
  g.hidden=g.dataset.group==='Metal'?plain:g.dataset.group!==section
  if(g.contains($('#pairs'))&&shell==='Sem')g.hidden=true
  if(!g.hidden)g.querySelectorAll('.pick button').forEach(b=>b.sync())
 })
 $('#firmColor').value=firmColor
 $('#beads').parentElement.hidden=['Madeira','Semente','Porcelana'].includes(texture)
}
// A simulação, os cartões e a revisão passam as mesmas opções à tabela de preços.
function selection(){
 return {...s,texture,beadSize,firmStyle,firmCount,shell,shellPairs,charm}
}
function lookQuote(i,plain){
 const [,,shell,charm,texture,,threads,firmStyle,firmCount,finish='trancada']=looks[i]
 return OgumPricing.quote({...s,threads,kind:threads===1?'guia':'braja',finish,quantity:1,
   texture,beadSize:'Média',firmStyle,firmCount,shell,shellPairs:1,charm:plain?'Sem':charm})
}
const brl=value=>'R$ '+value.toLocaleString('pt-BR')
const unitInfo=document.createElement('span')
unitInfo.id='unitInfo'
$('#total').after(unitInfo)
let cardKey
function showPrices(plain){
 const q=OgumPricing.quote(selection())
 const display=q?brl(q.total):'Revisar'
 $('#costLabel').textContent=q?'A partir de':'Confira os dados'
 $('#total').textContent=display
 $('#total').setAttribute('aria-label',q?'A partir de '+display+' sem frete':'Verifique medida e quantidade')
 unitInfo.textContent=q?(q.qty>1?q.qty+' × '+brl(q.unit)+' · sem frete':'Sem frete'):'30 a 200 cm · 1 a 10 peças'
 const key=JSON.stringify([s.length,s.beads,plain])
 if(key!==cardKey){
  cardKey=key
  all('#looks .from-price').forEach((el,i)=>{
   const look=lookQuote(i,plain)
   el.textContent=look?'A partir de '+brl(look.unit):'Confira a medida'
  })
  $('#gallery .hint').textContent='Valores por peça'+(q?' de '+q.cm+' cm':'')+', sem frete. Escolha um modelo para ajustar as cores e os detalhes. A referência escolhida acima é mantida.'
 }
 $('#quoteNote').textContent='O preço inicial considera medida, montagem, contas, firmas, búzios e pingente. O ateliê confirma o valor e o frete antes da produção.'
}
const picker=$('#picker'),search=$('#refSearch'),list=$('#refList')
const clean=v=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
const refInfo={
 exu:'Orixá Exu ou entidade? Em Detalhes, você pode indicar o nome usado na sua casa.',
 'maria-mulambo':'Você pode completar o nome da sua referência em Detalhes, conforme sua casa orientou.',
 pombagira:'Se quiser, informe o nome da Pombagira em Detalhes.',
 'preto-velho':'Se quiser, informe o nome usado na sua casa em Detalhes.',
 oxaguian:'Pode registrar a grafia que sua casa utiliza em Detalhes.'
}
function setReference(ref){
 s.entity=ref?.name||''
 $('#entity').value=s.entity
 picker.close()
 update()
}
const activeRef=()=>config.collections.find(c=>c.name===s.entity)
$('#useTones').onclick=()=>{
 const item=activeRef();if(!item)return
 s.colors=[...item.tones];chosen=-1;update()
}
$('#clearTones').onclick=()=>{s.colors=[];chosen=-1;update()}
function paintReference(){
 const current=activeRef()
 const back=$('#collectionBack')
 back.hidden=!current
 if(current){back.href='/colecoes/'+current.slug+'/';back.textContent='Ver coleção '+current.name}
 
 $('#refTones').hidden=!current||step!==0
 $('#clearTones').hidden=!s.colors.length
 if(current){
 const same=current.tones.join()===s.colors.join()
 $('#toneLabel').textContent=same?'Tons aplicados':'Usar tons da imagem'
 $('#useTones').disabled=same
 $('#useTones').title=current.tones.join(', ')
 $('#dots').replaceChildren(...current.tones.map(c=>{const dot=document.createElement('i');dot.style.background=palette[c];return dot}))
 }
 const photo=$('#refPhoto'),chicote=$('#chicote')
 photo.hidden=!current
 if(current&&photo.getAttribute('src')!==current.photo)photo.src=current.photo
 $('#refCaption').textContent=current?.chicote?'Foto de chicote do acervo':current?'Imagem ilustrativa da coleção':s.entity?'Sua referência':'Orixá ou entidade · opcional'
 $('#refName').textContent=s.entity||'Escolher uma referência'
 $('#change').textContent=s.entity?'Alterar':'Buscar'
 $('#refNote').textContent=refInfo[current?.slug]||'As cores e a montagem seguem a orientação da sua casa.'
 chicote.hidden=!current?.chicote
 if(current?.chicote){
 const request='Olá! Quero consultar o chicote da coleção '+current.name+'. https://ogumfunfun.com.br/colecoes/'+current.slug+'/'
 chicote.href='https://wa.me/'+config.whatsapp+'?text='+encodeURIComponent(withOrigin(request))
 }
}
function findRefs(){
 const term=clean(search.value)
 list.replaceChildren()
 for(const item of config.collections){
 if(!clean(item.name+' '+item.aliases).includes(term))continue
 const b=button('#refList',item.name,()=>setReference(item))
 const img=document.createElement('img');img.alt='';img.loading='lazy';img.src=item.photo;b.prepend(img)
 }
 if(term&&!config.collections.some(c=>c.name===search.value.trim())){
 const custom=search.value.trim()
 button('#refList','Usar “'+custom+'”',()=>setReference({name:custom})).className='custom-ref'
 }
 list.scrollTop=0
}
$('#openRef').onclick=()=>{search.value='';findRefs();picker.showModal();search.focus()}
$('#clearRef').onclick=()=>setReference(null)
$('#exit').onclick=()=>picker.close()
search.oninput=findRefs
search.onkeydown=e=>{if(e.key==='Enter'&&list.firstElementChild)list.firstElementChild.click()}

function withOrigin(text){
 let origin;try{origin=JSON.parse(sessionStorage.getItem('of-origin-v2'))}catch{}
 return OgumAttribution.append(text,origin,location.pathname)
}
function message(help){
 const description=[
  !s.colors.length&&!s.customColors?'Cores a combinar':'',s.colors.length>1?'Distribuição: '+pattern:'',
  s.threads>1&&s.finish==='confirmar'?'Montagem a combinar':'',chosen>=0?'Modelo: '+looks[chosen][0]:'',
  'Conta: '+texture+' ('+beadSize.toLowerCase()+')',
  'Firma: '+firmStyle+' · '+firmCount+(firmCount===1?' unidade':' unidades')+(firmColor?' · '+firmColor:''),
  shell!=='Sem'?'Búzios: '+shell+' · '+shellPairs*2+' unidades':'',charm!=='Sem'?'Pingente: '+charm:'',
  !s.extras.includes('Preferência sem metal')&&(s.threads>1||charm!=='Sem'||shell!=='Sem'||metalChosen)?'Metal: '+metal:'',
  s.notes].filter(Boolean).join('. ')
 const t=OgumWhatsApp.request({...selection(),notes:description},OgumPricing,{help})
 return withOrigin(t)
}
function link(help){return 'https://wa.me/'+config.whatsapp+'?text='+encodeURIComponent(message(help))}
function review(plain){
 const box=$('#review')
 box.replaceChildren()
 function card(title,lines,stage,target){
  const block=document.createElement('section')
  const heading=document.createElement('h4')
  heading.textContent=title
  const edit=document.createElement('button')
  edit.textContent='Editar'
  edit.className='under'
  edit.setAttribute('aria-label','Editar '+title.toLowerCase())
  edit.onclick=()=>{show(stage);if(target)reveal($(target))}
  block.append(heading,edit)
  for(const line of lines.filter(Boolean)){
   const row=document.createElement('p')
   row.textContent=line
   block.append(row)
  }
  box.append(block)
 }
 card('Modelo e cores',[
  (s.threads===1?'Guia de 1 fio':'Brajá de '+s.threads+' fios')+(chosen>=0?' · '+looks[chosen][0]:''),
  s.entity,[...s.colors,s.customColors].filter(Boolean).join(', ')||'Cores a combinar',
  s.colors.length>1&&pattern],0)
 card('Materiais e montagem',[
  'Contas: '+texture+' · '+beadSize+(!$('#beads').parentElement.hidden?' · '+$('#beads').selectedOptions[0].text:''),
  'Firmas: '+firmCount+' · '+firmStyle+(firmColor?' · '+firmColor:''),
  shell==='Sem'?'Sem búzios':shellPairs*2+' búzios · '+shell,
  charm==='Sem'?'Sem pingente':'Pingente: '+charm,
  plain?'Preferência sem metal':(metalChosen||charm!=='Sem'||s.threads>1||shell!=='Sem')&&metal,
  s.threads>1&&'Montagem: '+$('#finish').selectedOptions[0].text,
  'Entrega da peça: '+$('#delivery').selectedOptions[0].text,
  s.quality],1)
 card('Medida e pedido',[
  s.length==='unknown'?'Medida a confirmar · cálculo com 100 cm':s.length+' cm com a peça estendida',
  Number(s.quantity)===1?'1 peça':s.quantity+' peças iguais',s.name,s.cep&&'CEP '+s.cep,s.notes],1,'#length:enabled, #quantity')
}
function update(repaint=true){
 paintReference()
 const plain=$('#noMetal').checked
 s.extras=[...(shell==='Sem'?[]:['Búzios']),...(charm==='Sem'?[]:['Pingente']),...(plain?['Preferência sem metal']:[])]
 if(['Madeira','Semente','Porcelana'].includes(texture)){$('#beads').value=s.beads='confirmar'}
 all('[data-camera]').forEach(el=>pressed(el,el.dataset.camera===focus))
 syncParts();showLooks()
 s.kind=s.threads===1?'guia':'braja'
 if(s.threads===1){s.finish='';if(pattern==='Por fio')pattern='A combinar'}else s.finish=$('#finish').value
 $('#finish').parentElement.hidden=s.threads===1
 all('#models button').forEach(b=>pressed(b,+b.dataset.n===s.threads))
 all('#swatches button').forEach(b=>pressed(b,s.colors.includes(b.title)))
 all('#pattern button').forEach(b=>{b.hidden=b.textContent==='Por fio'&&(s.threads===1||s.colors.length>s.threads);if(b.hidden&&pattern==='Por fio')pattern='Blocos'})
 all('#pattern button').forEach(b=>pressed(b,b.textContent===pattern))
 $('#names').textContent=s.colors.join(' · ')||'A combinar'
 $('#hint').textContent=s.colors.length===4?'Quatro cores selecionadas. Remova uma para trocar.':s.colors.length?'Toque numa cor marcada para remover.':'Escolha até quatro cores ou deixe para combinar depois.'
 $('#pattern').hidden=$('#distribution').hidden=s.colors.length<2
 $('.display small').textContent=s.colors.length?'SIMULAÇÃO 3D':'3D · SEM COR DEFINIDA'
 showPrices(plain)
 $('#help').href=link(true)
 $('#summary').textContent=message(false).split('Ref. OF-')[0].replaceAll('*','')
 if(step===2)review(plain)
 if(repaint)draw()
}
function show(i){
 if(i===2){
 const invalid=all('#details input').find(el=>!el.validity.valid)
 if(invalid){show(1);reveal(invalid);invalid.reportValidity();return}
 }
 if(i!==1&&focus){focus=false;zoom=1;pitch=.14;yaw=-.12;roll=.08}
 if(i>0)startPiece()
 if(i===2&&!completed){
  completed=true
  analytics('configurator_complete')
 }
 step=i;all('#panels>div').forEach((p,j)=>p.hidden=j!==i)
 all('.steps button').forEach((b,j)=>{b.classList.toggle('active',j===i);if(j===i)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')})
 $('#next').textContent=['Escolher detalhes','Revisar peça','Abrir WhatsApp'][i]
 $('#previous').hidden=i===0
 $('#previous').textContent=i===1?'Voltar ao modelo':'Voltar aos detalhes'
 $('#refBox').hidden=i!==0
 update();reveal(i===0?$('#openRef'):$('.steps .active'))
}
all('.steps button').forEach((b,i)=>b.onclick=()=>show(i))
$('#previous').onclick=()=>show(step-1)
$('#next').onclick=()=>{if(step<2)return show(step+1)
 window.dataLayer=window.dataLayer||[]
 window.dataLayer.push({event:'whatsapp_click'})
 analytics('whatsapp_click',$('#next'))
 window.open(link(false),'_blank','noopener,noreferrer')
}
$('.steps button').classList.add('active');$('.steps button').setAttribute('aria-current','step')
update()
})()
