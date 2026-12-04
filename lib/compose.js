/* Convert Wikipedia/Wikidata material into compact, structured discovery cards. */
import {sections} from './providers/wikipedia.js';
const E={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>E[c]);
const flat=s=>String(s||'').replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim();
const sentences=t=>String(t||'').split(/(?<=[.!?])\s+(?=[A-Z0-9"“(])/);
const SKIP=/^(see also|references|external links|further reading|notes|bibliography|citations|sources|gallery|footnotes|works cited|general references|navigation|external resources)$/i;
const BAD=/^(list of|lists of|index of|outline of|timeline of|deaths in|births in|glossary of|category:|portal:|template:)/i;
const safeUrl=u=>{try{const x=new URL(u);return x.protocol==='https:'?x.href:'#'}catch{return '#'}};
function take(t,n=3,max=340){let o='';for(const s of sentences(t)){if(o&&(o+' '+s).length>max)break;o+=(o?' ':'')+s;if(!--n)break}return o}
const defaultCats=t=>t==='taxon'?['Animals']:t==='place'?['Earth & geography']:['Knowledge'];
const usefulText=s=>String(s||'').replace(/\s+/g,' ').trim().length>65;
function convertBlock(b){
  if(b.type==='text'&&String(b.text||'').trim().length>34)return {t:'text',text:esc(take(b.text,4,620))};
  if((b.type==='list'||b.type==='steps')&&b.items?.length>=2)return {t:b.type,items:b.items.slice(0,8).map(esc)};
  if(b.type==='table'&&b.rows?.length){const rows=b.rows.filter(r=>r.length>=2).slice(0,7);if(rows.length>=2)return {t:'compare',cols:(b.headers?.length?b.headers:rows[0]).map(esc),rows:(b.headers?.length?rows:rows.slice(1)).map(r=>r.map(esc))};}
  return null;
}
export function compose({sum,page,img,wd,cats}){
  const type=wd?.type||'concept',stats=[];
  if(sum.description&&sum.description.length>12)stats.push([esc(sum.description),'In short']);
  for(const f of wd?.facts||[]){const v=flat(f.value),label=flat(f.label);if(stats.length<4&&v.length>2&&label.length>2&&!/^(rank|instance of|subclass of)$/i.test(label))stats.push([esc(v),esc(label)]);}
  const surface=[];
  const imageUrl=/^\/offline\//.test(page.thumb||'')?page.thumb:safeUrl(page.thumb||sum.thumbnail?.source||'');
  if(imageUrl!=='#'){const credit=[flat(img?.artist),flat(img?.licence)].filter(Boolean).join(' · ')||'Image via Wikimedia Commons';surface.push({t:'image',src:esc(imageUrl),alt:esc(sum.title),credit:esc(credit)});}
  else surface.push({t:'imageUnavailable',text:'No suitable image could be found for this topic yet.'});
  const summary=take(sum.extract||'',3,520);if(summary)surface.push({t:'summary',text:esc(summary)});
  if(stats.length>=2)surface.push({t:'stats',items:stats.slice(0,4)});

  // Prefer the rendered article structure so lists and data tables are not lost by plaintext extracts.
  let parsed=Array.isArray(page.blocks)?page.blocks:[];
  if(!parsed.length)parsed=sections(page.text).map(s=>({title:s.title,blocks:s.paras.map(text=>({type:'text',text}))}));
  const usable=parsed.filter(s=>!SKIP.test(s.title)&&!BAD.test(s.title||'')).map(s=>({...s,blocks:(s.blocks||[]).map(convertBlock).filter(Boolean)})).filter(s=>s.blocks.length);
  // Keep the article's actual information order, while limiting each dive to a few useful cards.
  let pick=usable.filter(s=>s.title&&s.blocks.length>0);
  if(pick.length>12)pick=pick.slice(0,12);
  if(!pick.length){const lead=parsed.find(s=>!s.title);const cards=(lead?.blocks||[]).map(convertBlock).filter(Boolean);if(cards.length)pick=[{title:'More to know',blocks:cards.slice(1,4)}].filter(s=>s.blocks.length);}
  if(!pick.length)pick=[{title:'In brief',blocks:[{t:'text',text:esc(take(sum.extract||sum.description||sum.title,3,420))}]}];

  const stages=[{name:'Surface',cards:surface}];
  pick.forEach((s,i)=>{
    const cards=s.blocks.slice(0,3);
    const figure=page.media?.find(m=>/graph|chart|map|diagram|distribution|structure|cycle|timeline|anatom|illustrat|scheme/i.test(`${m.alt} ${m.caption}`))||page.media?.[0];
    if(figure&&i===0)cards.unshift({t:'image',src:esc(safeUrl(figure.src)),alt:esc(figure.alt||figure.caption||s.title),credit:esc(figure.caption||'Illustration from Wikipedia')});
    stages.push({name:i===pick.length-1?'Ocean floor':i===0?'Descent':'Abyss',title:esc(s.title||'Further details'),cards});
  });
  const src=[{name:'Wikipedia',url:safeUrl(sum.content_urls?.desktop?.page),licence:'CC BY-SA 4.0'}];
  if(sum.wikibase_item)src.push({name:'Wikidata',url:`https://www.wikidata.org/wiki/${encodeURIComponent(sum.wikibase_item)}`,licence:'CC0'});
  if(page.file)src.push({name:'Image file',url:`https://commons.wikimedia.org/wiki/File:${encodeURIComponent(page.file)}`,licence:flat(img?.licence)||'see file page'});
  stages.at(-1).cards.push({t:'sources',items:src.map(x=>({name:esc(x.name),url:x.url,licence:esc(x.licence)}))},{t:'end'});
  return {id:sum.wikibase_item||`wp:${sum.pageid}`,key:sum.title,title:esc(sum.title),cats:(cats?.length?cats:defaultCats(type)).map(esc),type,stages};
}
