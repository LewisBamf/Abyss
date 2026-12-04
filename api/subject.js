// GET /api/subject?title=Octopus  -> one discovery.   GET /api/subject?random=1 -> random from the pool.
import {getSubject} from '../lib/subject.js';
import {pool} from '../lib/pool.js';
export default async function handler(req,res){
  const q=req.query||{},L=pool();
  let tries=q.title?1:3,last;
  while(tries--){
    const s=q.title?{title:String(q.title).slice(0,200),cats:q.cats?String(q.cats).split(',').slice(0,6):undefined}:L[Math.floor(Math.random()*L.length)];
    try{
      const d=await getSubject(s.title,s.cats);
      res.setHeader('Cache-Control',q.title?'public, s-maxage=86400, stale-while-revalidate=604800':'no-store');
      return res.status(200).json(d);
    }catch(e){last=e}
  }
  res.status(last?.status||502).json({error:last?.message||'Failed'});
}
