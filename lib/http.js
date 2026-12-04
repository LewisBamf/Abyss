// One place for all outgoing requests: descriptive User-Agent (Wikimedia requires one), retries, small in-memory cache.
// Offline mode (npm run dev:offline) answers every request from data/offline/*.json, which holds raw API-shaped responses.
import {readdirSync,readFileSync} from 'node:fs';
const UA=`ABYSS/0.1 (${process.env.ABYSS_CONTACT||'set ABYSS_CONTACT to your email or site'}) node/${process.versions.node}`;
const cache=new Map();
const DIR=new URL('../data/offline/',import.meta.url);
let FX;const fixtures=()=>FX||=readdirSync(DIR).filter(f=>f.endsWith('.json')).map(f=>JSON.parse(readFileSync(new URL(f,DIR),'utf8')));
export const offlineSeeds=()=>fixtures().map(s=>({title:s.title,cats:s.cats,qid:s.qid}));
function offline(url){
  const u=new URL(url),q=u.searchParams,S=fixtures();let r;
  if(u.pathname.includes('/page/summary/')){const t=decodeURIComponent(u.pathname.split('/page/summary/')[1]).replace(/_/g,' ');r=S.find(s=>s.title===t)?.summary}
  else if(u.host.startsWith('commons'))r=S.find(s=>'File:'+s.page.query.pages[0].pageimage===q.get('titles'))?.commons;
  else if(u.host==='en.wikipedia.org')r=S.find(s=>s.title===q.get('titles'))?.page;
  else if(u.host.includes('wikidata')){const ids=(q.get('ids')||'').split('|');
    if(q.get('props')==='claims')r=S.find(s=>s.qid===ids[0])?.claims;
    else{const e={};for(const s of S)for(const id of ids)if(s.labels.entities[id])e[id]=s.labels.entities[id];r={entities:e}}}
  if(!r)throw Object.assign(new Error('No offline data for that request'),{status:404});
  return r;
}
export async function getJSON(url,ttl=3600e3){
  if(process.env.ABYSS_OFFLINE)return offline(url);
  const hit=cache.get(url);
  if(hit&&hit.t>Date.now())return hit.v;
  for(let i=0;i<3;i++){
    const r=await fetch(url,{headers:{'User-Agent':UA,'Accept':'application/json'}});
    if(r.status===429||r.status>=500){await new Promise(s=>setTimeout(s,500*2**i));continue}
    if(!r.ok)throw Object.assign(new Error(`${r.status} from ${new URL(url).host}`),{status:r.status});
    const v=await r.json();cache.set(url,{v,t:Date.now()+ttl});return v;
  }
  throw Object.assign(new Error('Upstream busy, try again'),{status:503});
}
