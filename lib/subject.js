import * as wp from './providers/wikipedia.js';
import {facts} from './providers/wikidata.js';
import {compose} from './compose.js';
export async function getSubject(title,cats){
  const sum=await wp.summary(title);
  if(sum.type==='disambiguation')throw Object.assign(new Error('That title is a disambiguation page'),{status:422});
  const lead=String(sum.extract||'').trim();
  if(/^(this (?:article|page) (?:is|contains) (?:a )?list|the following is a list|this article lists|this page lists)/i.test(lead)||/^(list of|lists of|outline of|index of|timeline of)/i.test(String(sum.title||title)))throw Object.assign(new Error('This is a list or overview page, not a focused discovery'),{status:422});
  if(lead.length<45)throw Object.assign(new Error('This article does not contain enough introductory information'),{status:422});
  const [page,wd]=await Promise.all([wp.page(sum.title),sum.wikibase_item?facts(sum.wikibase_item).catch(()=>null):null]);
  const img=page.file?await wp.imageInfo(page.file).catch(()=>null):null;
  const discovery=compose({sum,page,img,wd,cats});
  // Avoid presenting stub pages as complete discoveries. Let the discovery engine
  // skip shallow articles and choose a better candidate instead.
  const deepStages=discovery.stages.filter(s=>s.name!=='Surface'&&s.cards.some(c=>['text','list','steps','compare','image'].includes(c.t)));
  const bodyChars=deepStages.reduce((n,s)=>n+s.cards.reduce((m,c)=>m+(c.text?.length||0)+(c.items||[]).join(' ').length+(c.rows||[]).flat().join(' ').length,0),0);
  if(deepStages.length<2||bodyChars<420)throw Object.assign(new Error('This article is too short for a proper multi-dive discovery. Trying another topic.'),{status:422});
  return discovery;
}
