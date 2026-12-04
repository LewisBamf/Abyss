// ABYSS discovers from Wikipedia's live article catalogue instead of a tiny hand-picked seed list.
import {offlineSeeds, getJSON} from './http.js';
import {getSubject} from './subject.js';

const TOPICS = [
  ['Animals', /animal|animals|fish|mammal|bird|reptile|amphibian|insect|arachnid|species|fauna|zoolog|marine life|mollusc|crustacean|dinosaur|extinct/i],
  ['Nature & life', /plant|fung|tree|flower|botan|ecolog|habitat|forest|organism|life form|bacteria|virus|microorganism/i],
  ['Science', /science|scientist|research|experiment|scientific|theor|discovery/i],
  ['Space', /astronom|space|planet|star |stars|galax|cosm|solar system|moon|comet|asteroid|nebula|universe/i],
  ['Physics', /physic|quantum|particle|energy|atom|nuclear|relativity|electromagnet/i],
  ['Chemistry', /chem|molecule|element|compound|reaction|chemical/i],
  ['Mathematics', /mathemat|number theor|geometry|algebra|statistic|probability|calculus/i],
  ['Earth & geography', /geograph|mountain|river|ocean|sea |continent|island|desert|volcano|earthquake|climate|geology|country|city|lake|cave/i],
  ['Technology', /technology|technolog|computer|software|internet|digital|artificial intelligence|robot|invention/i],
  ['Engineering', /engineering|engineer|machine|mechanical|electrical|bridge|construction|architecture|vehicle|aircraft/i],
  ['History', /histor|century|ancient|medieval|war |battle|empire|dynasty|civilization|kingdom|revolution/i],
  ['Archaeology', /archaeolog|artifact|excavation|ruin|ancient site|prehistoric/i],
  ['People', /people|person|biograph|born |deaths|politician|writer|actor|artist|athlete|inventor|explorer/i],
  ['Culture & society', /culture|societ|tradition|religion|mytholog|language|folklore|custom|festival/i],
  ['Arts & design', /art |arts|painting|sculpture|design|artist|photograph|architecture|fashion/i],
  ['Literature', /literature|novel|poem|poetry|book|author|fiction|playwright|myth/i],
  ['Music', /music|musician|song|album|composer|instrument|band|opera/i],
  ['Film & television', /film|movie|television|tv series|cinema|actor|director|animation/i],
  ['Philosophy', /philosoph|ethic|logic|metaphysic|epistemolog/i],
  ['Medicine', /medicine|medical|disease|health|anatom|physiolog|surgery|drug|patholog/i],
  ['Sport', /sport|football|soccer|cricket|rugby|tennis|olympic|athlet|competition/i],
  ['Food', /food|cuisine|cook|dish|ingredient|beverage|fruit|vegetable|recipe/i],
  ['Economics & business', /econom|business|company|industry|trade|finance|bank|market/i]
];
const ALL = TOPICS.map(([name])=>name);
const classify = (cats=[], title='') => {
  const text=(title+' '+cats.join(' ')).replace(/^Category:/,'');
  return TOPICS.filter(([,re])=>re.test(text)).map(([name])=>name);
};
const offline=()=>offlineSeeds().map(p=>({...p,cats:classify(p.cats||[],p.title)}));
export const pool=()=>process.env.ABYSS_OFFLINE?offline():[];
export function categories(){
  return ALL.map(name=>({name,count:'Explore'}));
}
async function randomArticles(limit=50){
  const q=new URLSearchParams({action:'query',format:'json',formatversion:'2',generator:'random',grnnamespace:'0',grnlimit:String(limit),prop:'categories',cllimit:'30',clshow:'!hidden'});
  const j=await getJSON('https://en.wikipedia.org/w/api.php?'+q.toString(),5*60e3);
  return normalisePages(j.query?.pages||[]);
}

// Random sampling is useful for the unfiltered "surprise me" experience, but it is
// unreliable for a specific category. Search Wikipedia directly for those requests.
const SEARCH_TERMS={
  'Animals':['marine species','mammal species','bird species','reptile species','insect biology','animal adaptations','deep sea animals','animal behaviour','prehistoric animals'],
  'Nature & life':['plant ecology','fungal species','rainforest ecology','biodiversity','ecosystems','microorganisms','botany discoveries'],
  'Science':['scientific discoveries','scientific experiments','natural phenomena','scientific theories','research discoveries'],
  'Space':['exoplanets','nebulae','space missions','astronomical objects','stars and galaxies','solar system bodies','cosmology'],
  'Physics':['quantum physics','particle physics','thermodynamics','electromagnetism','optics','relativity','materials physics'],
  'Chemistry':['chemical elements','chemical reactions','molecules','materials chemistry','organic chemistry','unusual compounds'],
  'Mathematics':['number theory','geometry theorems','mathematical paradoxes','mathematical constants','probability theory','algebraic structures','mathematical proofs'],
  'Earth & geography':['volcanoes','mountain ranges','ocean trenches','geological formations','islands','rivers','extreme climates','natural landmarks'],
  'Technology':['computing inventions','computer science concepts','robotics','internet technology','artificial intelligence','digital systems'],
  'Engineering':['civil engineering structures','mechanical inventions','electrical engineering systems','aerospace engineering','engineering materials','industrial design'],
  'History':['ancient civilizations','historical events','medieval history','forgotten empires','historical inventions','archaeological history'],
  'Archaeology':['archaeological discoveries','ancient settlements','buried cities','prehistoric artefacts','ancient monuments'],
  'People':['explorers biographies','scientist biographies','inventors','historical figures','artists biographies'],
  'Culture & society':['cultural traditions','anthropology','languages','folklore','social customs','ancient religions'],
  'Arts & design':['art movements','paintings','sculptures','design movements','architecture styles','photographic techniques'],
  'Literature':['classic novels','poetry forms','literary movements','authors','fictional works'],
  'Music':['musical instruments','music genres','composers','music theory','unusual instruments'],
  'Film & television':['film movements','animated films','cinematography','television history','film directors'],
  'Philosophy':['philosophical thought experiments','ethics','logic paradoxes','metaphysics','epistemology','philosophers'],
  'Medicine':['human anatomy','medical discoveries','diseases','physiology','medical procedures','medical history'],
  'Sport':['sporting records','sports techniques','historic competitions','unusual sports','athletes'],
  'Food':['world cuisines','food science','unusual ingredients','fermentation','historic dishes'],
  'Economics & business':['economic theories','business inventions','financial systems','trade history','industrial companies']
};
const GENERIC_TITLES=/^(engineering|mathematics|math|science|history|philosophy|technology|medicine|geography|physics|chemistry|biology|economics|business)$/i;

function normalisePages(pages){
  return pages.map(p=>({title:p.title,cats:classify((p.categories||[]).map(c=>c.title),p.title)}))
    .filter(p=>p.title&&!GENERIC_TITLES.test(p.title)&&! /^(List of|Lists of|Index of|Outline of|Timeline of|Deaths in|Births in|Glossary of|Category:|Portal:|Template:)/i.test(p.title));
}
async function searchCategory(category,limit=20,offset=0){
  const variants=SEARCH_TERMS[category]||[];if(!variants.length)return [];
  const phrase=variants[Math.floor(Math.random()*variants.length)];
  const q=new URLSearchParams({action:'query',format:'json',formatversion:'2',generator:'search',gsrsearch:phrase,gsrnamespace:'0',gsrlimit:String(limit),gsroffset:String(offset),prop:'categories',cllimit:'40',clshow:'!hidden'});
  const j=await getJSON('https://en.wikipedia.org/w/api.php?'+q.toString(),0);
  return normalisePages(j.query?.pages||[]).map(p=>({...p,cats:[...new Set([...p.cats,category])]}));
}

const weight=(p,counts)=>1/(1+.09*Math.max(0,...p.cats.map(c=>+counts[c]||0)));
function pickWeighted(list,counts){let total=0;const cumulative=list.map(p=>(total+=weight(p,counts)));const r=Math.random()*total;return list[cumulative.findIndex(x=>x>=r)];}
const norm=s=>String(s||'').trim().replace(/_/g,' ').toLocaleLowerCase();
const allowed=(p,want,exclude)=>{
  const blocked=new Set([...exclude].map(norm));
  return (!want.size||p.cats.some(x=>want.has(x)))&&!blocked.has(norm(p.title))&&!blocked.has(norm(p.qid));
};
export async function discover({cats=[],exclude=new Set(),counts={}}){
  const want=new Set(cats);
  if(process.env.ABYSS_OFFLINE){let candidates=pool().filter(p=>allowed(p,want,exclude));for(let i=0;i<Math.min(4,candidates.length);i++){const p=pickWeighted(candidates,counts);try{return await getSubject(p.title,p.cats)}catch{candidates=candidates.filter(x=>x!==p)}}return null;}

  // Category filters use targeted Wikipedia search, not a tiny random sample.
  // A broad unfiltered discovery still uses random articles for genuine surprise.
  const selected=want.size?[...want]:[];
  for(let batch=0;batch<3;batch++){
    let candidates=[];
    if(selected.length){
      // Query one randomly chosen enabled category per discovery. Searching every
      // enabled category concurrently caused dozens of upstream requests and long stalls.
      const category=selected[Math.floor(Math.random()*selected.length)];
      candidates=await searchCategory(category,20,batch*20).catch(()=>[]);
    }else candidates=await randomArticles(40);
    const unique=new Map();
    for(const p of candidates){const k=norm(p.title);if(k&&!unique.has(k))unique.set(k,p);}
    candidates=[...unique.values()].filter(p=>allowed(p,want,exclude));
    for(let i=candidates.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[candidates[i],candidates[j]]=[candidates[j],candidates[i]];}
    // Test only a small random shortlist. A failed/stubby article should not make
    // the visitor wait while we serially fetch dozens of full Wikipedia pages.
    for(let attempt=0;attempt<5&&candidates.length;attempt++){
      const p=pickWeighted(candidates,counts);
      try{return await getSubject(p.title,p.cats)}
      catch{candidates.splice(candidates.indexOf(p),1)}
    }
    // For a category search, try another fresh search batch. For unfiltered mode,
    // request another random batch. Never silently return a topic from another category.
  }
  return null;
}
export async function related({id,key,cats=[],exclude=new Set(),counts={},n=3}){
  const ex=new Set([...exclude,id,key]),mine=new Set(cats);let candidates=[];
  if(process.env.ABYSS_OFFLINE)candidates=pool();
  else {for(let i=0;i<2&&candidates.length<30;i++)candidates.push(...await randomArticles(40));}
  candidates=candidates.filter(p=>allowed(p,new Set(),ex));
  const near=candidates.filter(p=>p.cats.some(c=>mine.has(c))),far=candidates.filter(p=>!p.cats.some(c=>mine.has(c))),out=[];
  const take=list=>{const remaining=list.filter(p=>!out.some(o=>o.title===p.title));if(remaining.length){const p=pickWeighted(remaining,counts);out.push({title:p.title,cats:p.cats,tag:p.cats[0]||'Explore'});}};
  take(near);take(near);take(far);
  while(out.length<n&&candidates.length){const p=pickWeighted(candidates.filter(x=>!out.some(o=>o.title===x.title)),counts);if(!p)break;out.push({title:p.title,cats:p.cats,tag:p.cats[0]||'Explore'});}
  return out;
}
