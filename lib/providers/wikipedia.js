import {getJSON} from '../http.js';
const ACT='https://en.wikipedia.org/w/api.php',COM='https://commons.wikimedia.org/w/api.php';
export const summary=t=>getJSON(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(t.replace(/ /g,'_'))}?redirect=true`);
const decode=s=>String(s||'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(+n)).replace(/&#x([\da-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16)));
const textOf=s=>decode(String(s||'').replace(/<sup\b[^>]*class="[^"]*reference[^\"]*"[\s\S]*?<\/sup>/gi,'').replace(/<[^>]+>/g,' ').replace(/\[[0-9]+\]/g,' ').replace(/\s+/g,' ').trim());
function sectionBlocks(html){
  if(!html)return [];
  html=html.replace(/<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>/gi,'').replace(/<sup\b[^>]*class="[^"]*reference[^\"]*"[\s\S]*?<\/sup>/gi,'').replace(/<span\b[^>]*class="[^"]*mw-editsection[^\"]*"[\s\S]*?<\/span>/gi,'').replace(/<div\b[^>]*class="[^"]*(?:navbox|vertical-navbox|metadata|sistersitebox|toc|shortdescription)[^"]*"[\s\S]*?<\/div>/gi,'');
  const chunks=[];let last=0,title='';const re=/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi;let m;
  while((m=re.exec(html))){chunks.push({title,html:html.slice(last,m.index)});title=textOf(m[1]);last=re.lastIndex;}chunks.push({title,html:html.slice(last)});
  return chunks.map(s=>{
    const blocks=[];
    for(const p of s.html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)){const v=textOf(p[1]);if(v.length>55)blocks.push({type:'text',text:v});}
    for(const l of s.html.matchAll(/<(ul|ol)\b[^>]*>([\s\S]*?)<\/\1>/gi)){
      const items=[...l[2].matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map(x=>textOf(x[1])).filter(x=>x.length>8&&x.length<240).slice(0,10);
      if(items.length>=3)blocks.push({type:l[1]==='ol'?'steps':'list',items});
    }
    for(const t of s.html.matchAll(/<table\b([^>]*)>([\s\S]*?)<\/table>/gi)){
      if(/navbox|infobox|metadata|sidebar|ambox|vertical-navbox/i.test(t[1]))continue;
      const rows=[...t[2].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(r=>[...r[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(c=>textOf(c[1])).filter(Boolean)).filter(r=>r.length>=2).slice(0,9);
      if(rows.length>=2){const headers=rows[0].length>1?rows[0]:[];blocks.push({type:'table',headers,rows:headers.length?rows.slice(1):rows});}
    }
    return {title,blocks};
  }).filter(s=>s.title||s.blocks.length);
}
function figures(html){
  const out=[];
  for(const m of String(html||'').matchAll(/<figure\b[^>]*>([\s\S]*?)<\/figure>/gi)){
    const body=m[1],im=body.match(/<img\b([^>]*)>/i);if(!im)continue;
    const attr=n=>im[1].match(new RegExp("(?:^|\\s)"+n+"=[\"']([^\"']+)", "i"))?.[1]||'';
    let src=attr('src')||attr('data-src');if(src.startsWith('//'))src='https:'+src;if(!/^https:\/\//i.test(src))continue;
    const alt=decode(attr('alt')),caption=textOf((body.match(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/i)||[])[1]||'');
    if(/graph|chart|map|diagram|distribution|structure|cycle|timeline|cross.section/i.test(`${alt} ${caption}`))out.push({src,alt,caption});
    if(out.length>=3)break;
  }
  return out;
}
export async function page(title){
  const q=new URLSearchParams({action:'query',format:'json',formatversion:'2',redirects:'1',prop:'extracts|pageimages',explaintext:'1',piprop:'name|thumbnail',pithumbsize:'1000',titles:title});
  const j=await getJSON(`${ACT}?${q}`);const p=j.query?.pages?.[0]||{};let file=p.pageimage||null,thumb=p.thumbnail?.source||null,html='',blocks=[],media=[];
  try{
    const parsed=await getJSON(`${ACT}?${new URLSearchParams({action:'parse',format:'json',formatversion:'2',page:p.title||title,prop:'text'})}`);
    html=typeof parsed.parse?.text==='string'?parsed.parse.text:'';blocks=sectionBlocks(html);media=figures(html);
  }catch{}
  if(!thumb){try{const c=await getJSON(`${COM}?action=query&format=json&formatversion=2&generator=search&gsrsearch=${encodeURIComponent(title)}&gsrnamespace=6&gsrlimit=5&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=1000`);const candidate=(c.query?.pages||[]).find(x=>x.imageinfo?.[0]?.thumburl||x.imageinfo?.[0]?.url);if(candidate){const ii=candidate.imageinfo[0];file=candidate.title.replace(/^File:/,'');thumb=ii.thumburl||ii.url;}}catch{}}
  return {text:p.extract||'',file,thumb,title:p.title||title,blocks,media};
}
export async function imageInfo(file){
  if(!file)return {artist:'',licence:''};
  const j=await getJSON(`${COM}?action=query&format=json&formatversion=2&prop=imageinfo&iiprop=extmetadata&titles=${encodeURIComponent('File:'+file)}`);
  const m=j.query?.pages?.[0]?.imageinfo?.[0]?.extmetadata||{};return {artist:m.Artist?.value||'',licence:m.LicenseShortName?.value||''};
}
/** Plain-text fallback: [{title,paras}]. */
export function sections(text){const out=[];let cur={title:'',lines:[]};for(const l of String(text||'').split('\n')){const m=l.match(/^(={2,6})\s*(.+?)\s*\1\s*$/);if(m&&m[1].length===2){out.push(cur);cur={title:m[2],lines:[]}}else if(!m)cur.lines.push(l)}out.push(cur);return out.map(s=>({title:s.title,paras:s.lines.map(x=>x.trim()).filter(x=>x.length>60)}));}
