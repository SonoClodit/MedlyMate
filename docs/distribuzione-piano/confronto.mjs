import { readFileSync } from 'node:fs';
import { nuovoPiano } from './prototipo.mjs';
const R=new URL('../../',import.meta.url).href;
const { costruisciStato } = await import(R+'src/core/stato.js');
const { costruisciPiano } = await import(R+'src/core/piano.js');
const { weekdayOf, eachDay, addDays, daysBetween } = await import(R+'src/core/dates.js');
const { ripassoPrevistoMin } = await import(R+'src/core/ripasso.js');
const piani=JSON.parse(readFileSync(new URL('../../src/data/piani.json',import.meta.url))), oggi='2026-12-28';
const giorniFino=(f,lib)=>new Map(eachDay(oggi,addDays(f,-1)).map(d=>[d,lib(d)]));
const buco=(bl,id,data)=>{const g=[oggi,...new Set(bl.filter(b=>b.id===id).map(b=>b.d)),data].sort();let m=0;for(let i=1;i<g.length;i++)m=Math.max(m,daysBetween(g[i-1],g[i])-1);return m;};
function misura(bl,E){const st=bl.filter(b=>b.t==='studio');return{piccole:st.filter(b=>b.m<90).length,quote:st.length,buco:Math.max(...E.map(e=>buco(bl,e.id,e.data)))};}
const h=m=>(m/60).toFixed(1).replace('.0','');
function caso(nome,app,ore,diff={}){
  const s0=costruisciStato({oggi,piani,corso:'medicina',anno:2,appelli:{},liberi:()=>0}), appelli={};
  for(const[k,d]of Object.entries(app)){const id=s0.esami.find(e=>e.id.includes(k)).id;appelli[id]={appelli:[d],scelto:d};}
  const lib=d=>ore[(weekdayOf(d)+6)%7]*60;
  const s=costruisciStato({oggi,piani,corso:'medicina',anno:2,appelli,liberi:lib});
  const nm=id=>Object.keys(app).find(k=>id.includes(k)).slice(0,10);
  const E=s.conData.map(e=>{const x=diff[nm(e.id)]??'normale';return{id:e.id,data:e.data,cfu:e.cfu,cfuPratici:e.cfuPratici??0,diff:x,residuo:Math.round(e.fabbisognoMin*(x==='pesante'?1.2:1))};});
  const fine=E.map(e=>e.data).sort().at(-1);
  const V=s.piano.blocchi.filter(b=>b.tipo!=='richiamo').map(b=>({id:b.esameId,d:b.data,m:b.minuti,t:b.tipo}));
  const n=nuovoPiano({esami:E,oggi,giorni:giorniFino(fine,lib)});
  console.log('\n=== '+nome,'| capacità',h([...giorniFino(fine,lib).values()].reduce((a,b)=>a+b,0)),'h');
  for(const[et,bl,ri]of[['PRIMA',V,s.piano.rischi.map(r=>[r.esameId,r.mancantiMin])],['DOPO',n.out,n.rischi]]){
    console.log(et,JSON.stringify(misura(bl,E)),'mancano',ri.map(r=>nm(r[0])+' '+h(r[1])+'h').join(', ')||'-','| ripasso',E.map(e=>nm(e.id)+' '+h(bl.filter(b=>b.id===e.id&&b.t==='ripasso').reduce((t,b)=>t+b.m,0))+'h').join(', '));
    for(let w=oggi;w<fine;w=addDays(w,7)){const x=bl.filter(b=>b.d>=w&&b.d<addDays(w,7));console.log('  sett',w,E.map(e=>nm(e.id)+' '+h(x.filter(b=>b.id===e.id&&b.t!=='ripasso').reduce((t,b)=>t+b.m,0))+'+r'+h(x.filter(b=>b.id===e.id&&b.t==='ripasso').reduce((t,b)=>t+b.m,0))).join(' | '));}
    if(et==='DOPO')for(const d of eachDay(oggi,addDays(oggi,6)))console.log('    ',d,bl.filter(b=>b.d===d).map(b=>nm(b.id)+' '+b.m).join(' + '));
  }
}
const c5=[5,5,5,5,5,5,5];
caso('A largo',{IMMUNO:'2027-02-01',MICRO:'2027-02-22'},c5);
caso('B tempo scarso',{IMMUNO:'2027-01-20',MICRO:'2027-01-29'},c5);
caso('C tre esami, 6h/4h',{IMMUNO:'2027-02-10','Patologia generale':'2027-03-20',MICRO:'2027-03-01'},[6,6,6,6,6,4,4]);
caso('C2 patologia pesante, immuno leggera',{IMMUNO:'2027-02-10','Patologia generale':'2027-03-20',MICRO:'2027-03-01'},[6,6,6,6,6,4,4],{'Patologia ':'pesante',IMMUNO:'leggero'});
caso('D giornate corte 2,5h',{IMMUNO:'2027-02-22',MICRO:'2027-05-10'},[2.5,2.5,2.5,2.5,2.5,2.5,2.5]);
// proprietà su casi casuali
let sd=7;const rnd=()=>(sd=(sd*1103515245+12345)%2147483648)/2147483648,ri=(a,b)=>a+Math.floor(rnd()*(b-a+1));
let N=600,err=0,agg={vp:0,vq:0,np:0,nq:0,vb:0,nb:0,ripV:0,ripN:0,casi:0,pegg:0,maxPegg:0,rv:0,rn:0};
for(let k=0;k<N;k++){
  const E=Array.from({length:ri(1,5)},(_,i)=>{const cfu=ri(1,12);return{id:'e'+i,data:addDays(oggi,ri(3,120)),cfu,cfuPratici:0,residuo:Math.round(cfu*1290*rnd())};});
  const c=new Map(eachDay(oggi,addDays(oggi,130)).map(d=>[d,ri(0,12)*30]));const fine=E.map(e=>e.data).sort().at(-1);
  const G=giorniFino(fine,d=>c.get(d)),n=nuovoPiano({esami:E.map(e=>({...e})),oggi,giorni:G});
  const v=costruisciPiano({esami:E.map(e=>({...e,fabbisognoMin:e.residuo})),oggi,liberi:d=>c.get(d)??0});
  const V=v.blocchi.filter(b=>b.tipo!=='richiamo').map(b=>({id:b.esameId,d:b.data,m:b.minuti,t:b.tipo}));
  for(const[d,x]of G)if(n.out.filter(b=>b.d===d).reduce((t,b)=>t+b.m,0)>x)err++;
  for(const e of E){const f=n.out.filter(b=>b.id===e.id&&b.t==='studio').reduce((t,b)=>t+b.m,0),m=n.rischi.find(r=>r[0]===e.id)?.[1]??0;if(f+m!==e.residuo)err++;if(n.out.some(b=>b.id===e.id&&(b.d>=e.data||b.m<=0)))err++;
    const min=Math.max(60,Math.round(ripassoPrevistoMin(cfu(e),0)/2));const rr=B=>B.filter(b=>b.id===e.id&&b.t==='ripasso').reduce((t,b)=>t+b.m,0);agg.casi++;if(rr(V)>=min)agg.ripV++;if(rr(n.out)>=min)agg.ripN++;}
  const a=misura(V,E),b=misura(n.out,E);agg.vp+=a.piccole;agg.vq+=a.quote;agg.np+=b.piccole;agg.nq+=b.quote;
  // il nuovo non deve perdere più ore del vecchio, oltre al ripasso riservato
  const mv=v.rischi.reduce((t,r)=>t+r.mancantiMin,0),mn=n.rischi.reduce((t,r)=>t+r[1],0),rip=E.reduce((t,e)=>t+Math.max(60,e.cfu*30),0);
  if(mv)agg.rv++;if(mn)agg.rn++;if(mn>mv+rip){agg.pegg++;agg.maxPegg=Math.max(agg.maxPegg,mn-mv-rip);}
}
function cfu(e){return e.cfu;}
console.log('\n600 casi casuali: errori',err,JSON.stringify(agg));
