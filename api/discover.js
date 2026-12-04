// POST /api/discover {cats:[], exclude:[ids or titles], counts:{category:n}}  (GET with ?cats=a,b&exclude=x,y also works)
import {discover} from '../lib/pool.js';
const list=v=>Array.isArray(v)?v.map(String).slice(0,5000):String(v||'').split(',').map(x=>x.trim()).filter(Boolean).slice(0,300);
export default async function handler(req,res){
  const b=req.method==='POST'?(req.body||{}):(req.query||{});
  const d=await discover({cats:list(b.cats),exclude:new Set(list(b.exclude)),counts:b.counts&&typeof b.counts==='object'?b.counts:{}});
  res.setHeader('Cache-Control','no-store');
  d?res.status(200).json(d):res.status(404).json({error:'Nothing new matches those categories'});
}
