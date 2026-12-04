import {getJSON} from '../http.js';
const W='https://www.wikidata.org/w/api.php';
const ent=(ids,props)=>getJSON(`${W}?action=wbgetentities&format=json&languages=en&props=${props}&ids=${ids.join('|')}`);
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
// [property, label shown on the card, value kind]
const PROPS=[['P141','Conservation status','item'],['P2043','Length','qty'],['P2067','Mass','qty'],['P2044','Elevation','qty'],
  ['P2046','Area','qty'],['P1082','Population','qty'],['P17','Country','item'],['P571','Created','time'],['P575','Discovered','time'],['P61','Discovered by','item'],['P138','Named after','item']];
const first=(c,p)=>c[p]?.find(s=>s.mainsnak?.datavalue)?.mainsnak.datavalue.value;
const qid=u=>(String(u).match(/Q\d+$/)||[])[0];
function fmt(kind,v,L){
  if(kind==='item')return L[v.id];
  if(kind==='qty'){const u=qid(v.unit);return Number(v.amount).toLocaleString('en',{maximumFractionDigits:2})+(u&&L[u]?' '+L[u]:'')}
  const m=v.time.match(/^([+-])(\d+)-(\d\d)-(\d\d)/);if(!m)return '';
  const yr=m[1]==='-'?`${+m[2]} BCE`:`${+m[2]}`;
  return v.precision>=11?`${+m[4]} ${MONTHS[+m[3]-1]} ${yr}`:v.precision===10?`${MONTHS[+m[3]-1]} ${yr}`:yr;
}
export async function facts(id){
  const c=(await ent([id],'claims')).entities?.[id]?.claims||{},raw=[],ids=new Set();
  for(const [p,label,kind] of PROPS){const v=first(c,p);if(v==null)continue;raw.push({label,kind,v});
    if(kind==='item')ids.add(v.id);if(kind==='qty'&&qid(v.unit))ids.add(qid(v.unit))}
  const L={};
  if(ids.size){const r=await ent([...ids],'labels');for(const [k,x] of Object.entries(r.entities||{}))L[k]=x.labels?.en?.value||''}
  return {type:c.P225?'taxon':c.P625?'place':'concept',
    facts:raw.map(({label,kind,v})=>({label,value:fmt(kind,v,L)})).filter(f=>f.value)};
}
