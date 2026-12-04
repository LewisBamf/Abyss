// POST /api/related {id,key,cats:[],exclude:[],counts:{}} -> related live Wikipedia subjects
import {related} from '../lib/pool.js';
const list=v=>Array.isArray(v)?v.map(String).slice(0,5000):[];
export default async function handler(req,res){
  const b=req.body||{};res.setHeader('Cache-Control','no-store');
  res.status(200).json(await related({id:String(b.id||''),key:String(b.key||''),cats:list(b.cats),exclude:new Set(list(b.exclude)),counts:b.counts&&typeof b.counts==='object'?b.counts:{}}));
}
