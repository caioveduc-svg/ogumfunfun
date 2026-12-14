/* Ogum Funfun · tabela de referência 14/12/2026.
   A estrutura inclui a primeira firma simples e as contas de vidro.
   Cobrar somente a diferença de material, nunca o pacote inteiro. */
(function(root) {
  'use strict';
  const hourly = 25, divisor = .80;
  // Custo-base, horas, consumo equivalente em gramas e parcela fixa do ateliê por 100 cm.
  // 8 fios: projeção de mais 1/4 da diferença entre as estruturas de 3 e 7 fios.
  const structures = {1:[22,1,15,25],3:[48,1.75,35,50],7:[90,3,70,50],8:[100.5,3.3125,78.75,50]};
  const market = {
    glass:10.99/100, jablonex:19.13/100,
    // R$ por metro de um fio. Embalagens rateadas pelo número estimado de contas.
    crystal:4.75/75*1000/6, porcelain:12/150*1000/6, wood:67.90/500*1000/6,
    seed:17.90/100*1000/10, shell:111.90/120, basicFirm:3.99
  };
  const beadPerMeter = {
    Cristal:market.crystal,Facetada:market.crystal,Porcelana:market.porcelain,
    Madeira:market.wood,Semente:market.seed
  };
  // As demais texturas usam vidro como referência. Cor e nome religioso não geram acréscimo.
  const glassFactor = {Lisa:1,Leitosa:1,Rajada:1,'Pérola':1.14,'Cilíndrica':1,Fosca:1,Estrelada:1.14};
  const sizes = {Fina:[.80,1.10],'Média':[1,1],Grande:[1.35,1]};
  const firmCost = {'A combinar':3.99,Lisa:3.99,'Dominó':3.99,Oval:5.58,Anelada:5.58,
    Listrada:5.58,'Marmorizada':7.99,Facetada:7.99,Murano:7.99};
  const charmCost = {'Abebé':9.90,Leque:10,'Oxé':10.90,Raio:7.90,Sol:7.90,
    Chave:10,Cartas:10,Folha:7.90,Rosa:10,'Âncora':10,Peixe:10,Lua:7.90,
    Estrela:7.90,Tridente:10.90,'Coração':7.90};
  const labor = minutes => hourly*minutes/60;
  const ceil = value => Math.ceil(value-1e-8);
  function quote(s){
    const n=Number(s.threads), b=structures[n], qty=Number(s.quantity);
    const cm=s.length==='unknown'?100:Number(s.length==='custom'?s.customLength:s.length);
    if(!b || s.kind!==(n===1?'guia':'braja') || !Number.isInteger(qty) || qty<1 || qty>10 ||
       !Number.isFinite(cm) || cm<30 || cm>200) return null;
    const [base,hours,grams,fixed]=b;
    const length=cm/100, texture=s.texture||'Lisa',size=sizes[s.beadSize||'Média'];
    const firm=s.firmStyle || (s.firm==='murano'?'Murano':'Lisa'), count=Number(s.firmCount??1);
    const extras=s.extras||[], plain=extras.includes('Preferência sem metal');
    const shell=s.shell || (extras.includes('Búzios')?'Natural':'Sem');
    const pairs=shell==='Sem'?0:Number(s.shellPairs??1);
    const charm=plain?'Sem':s.charm || (extras.includes('Pingente')?'Leque':'Sem');
    if(!size || ![1,3,5,7].includes(count) || ![0,1,2].includes(pairs) ||
       !['confirmar','vidro','jablonex'].includes(s.beads) ||
       extras.some(x=>!['Búzios','Pingente','Preferência sem metal'].includes(x)))return null;
    const [mass,time]=size;
    const glass=grams*market.glass;
    const chosenMaterial=beadPerMeter[texture]!==undefined ? beadPerMeter[texture]*n : glass*glassFactor[texture];
    const premium=s.beads==='jablonex'&&!['Semente','Madeira','Porcelana'].includes(texture)
      ? grams*(market.jablonex-market.glass) : 0;
    const material=Math.max(0,(chosenMaterial+premium)*mass-glass);
    const assembly=n===1?0:s.finish==='soltos'?-10:s.finish==='torcida'?labor(3*n):0;
    const standard=(base+hours*hourly)*length+12+10.26+fixed;
    const assemblyDelta=assembly*length;
    const beads=(material+hours*hourly*(time-1))*length;
    const firms=count*firmCost[firm]-market.basicFirm+labor(3*(count-1));
    // A provisão original de um par inclui terminais e preparo, além das conchas.
    const shells=pairs*(12+labor(20)+(shell==='Rajado'?2*market.shell:0));
    const pendant=charm==='Sem'?0:charmCost[charm]+labor(10);
    const raw=(standard+assemblyDelta+beads+firms+shells+pendant)/divisor;
    if(!Number.isFinite(raw)||raw<=0)return null;
    const unit=ceil(raw);
    return {unit,total:unit*qty,qty,cm};
  }
  const api={quote};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.OgumPricing=api;
})(typeof globalThis==='object'?globalThis:this);
