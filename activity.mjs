// Run with Node 22. Keep the last good snapshot if GitHub changes its markup.
import {writeFileSync} from 'node:fs'
async function read(url) {
  const res = await fetch(url)
  if (!res.ok) throw Error(url+' '+res.status)
  return res.text()
}
const html = await read('https://github.com/users/myaccounton/contributions')
const counts = new Map([...html.matchAll(/<tool-tip[^>]*for="([^"]+)"[^>]*>(No|[\d,]+) contributions? on/g)].map(([,id,n])=>[id,n==='No'?0:Number(n.replaceAll(',',''))]))
const days = [...html.matchAll(/data-date="([\d-]+)" id="([^"]+)" data-level="(\d)"/g)].map(([,date,id,level])=>({date,n:counts.get(id),level})).sort((a,b)=>a.date.localeCompare(b.date))
if(days.length<365||days.some(d=>!Number.isInteger(d.n))) throw Error('Incomplete calendar '+days.length+' '+counts.size)
let streak=0,best=0,total=0
for(const {n} of days){total+=n; streak=n?streak+1:0; best=Math.max(best,streak)}
const repos=JSON.parse(await read('https://api.github.com/users/myaccounton/repos?per_page=100')).filter(r=>!r.fork)
const bytes={}
for(const repo of repos){
  const langs=JSON.parse(await read(repo.languages_url))
  for(const [name,b] of Object.entries(langs)) bytes[name]=(bytes[name]||0)+b
}
const sum=Object.values(bytes).reduce((a,b)=>a+b,0)
const top=Object.entries(bytes).sort((a,b)=>b[1]-a[1]).slice(0,3)
const weeks=[]
let cells=''
days.forEach(({date,n,level},i)=>{
  const w=Math.floor((i+new Date(days[0].date).getUTCDay())/7)
  weeks[w]=(weeks[w]||0)+n
  cells+='<rect x="'+(31+w*17)+'" y="'+(284+new Date(date).getUTCDay()*17)+'" width="14" height="14" rx="3" fill="'+['#202e49','#284b95','#546df4','#46adc9','#6cfff1'][level]+'"/>\n'
})
const line=weeks.map((v,i)=>(32+i*896/(weeks.length-1)).toFixed(1)+','+(249-v*80/Math.max(1,...weeks)).toFixed(1)).join(' ')
const svg=(h,body,c='#54efff',d='#8362ff')=>`<svg xmlns="http://www.w3.org/2000/svg" width="960" height="${h}" viewBox="0 0 960 ${h}">
<defs>
<linearGradient id="ink"><stop stop-color="${c}"/><stop offset="1" stop-color="${d}"/></linearGradient>
<radialGradient id="sky" cx="82%" cy="44%" r="70%"><stop stop-color="#212955"/><stop offset="1" stop-color="#080e20"/></radialGradient>
<pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="#99bcff" opacity=".11"/></pattern>
</defs>
<style>text{font-family:Arial,sans-serif;fill:#f4f7ff} .mono{font-family:monospace;fill:${c}} .float{animation:fly 7s ease-in-out infinite alternate} .pulse{animation:pulse 2s ease-in-out infinite alternate}@keyframes fly{to{transform:translateY(-14px)}}@keyframes pulse{to{opacity:.35}}@media(prefers-reduced-motion:reduce){*{animation:none!important}}</style>
<rect width="960" height="${h}" rx="22" fill="url(#sky)"/><rect width="960" height="${h}" rx="22" fill="url(#grid)"/>
${body}
</svg>`
const art=svg(488,`
<style>@keyframes draw{from{stroke-dashoffset:1}}</style>
<text x="32" y="40" class="mono" font-size="21">GITHUB  /  ${days[0].date} — ${days.at(-1).date}</text>
${[[total,'Contributions'],[days.filter(d=>d.n).length,'Active days'],[best,'Best streak (days)']].map(([v,l],i)=>`<text x="${32+i*310}" y="98" font-size="44" font-weight="bold">${v}</text><text x="${32+i*310}" y="131" font-size="23">${l}</text>`).join('')}
<polyline points="${line}" pathLength="1" stroke-dasharray="1" style="animation:draw 2s ease-out" fill="none" stroke="url(#ink)" stroke-width="4"/>
${cells}
<text x="32" y="449" font-size="23" class="mono">${top.map(([name,b])=>name+' '+(b*100/sum).toFixed(1)+'%').join('   /   ')}</text>`)
writeFileSync('art/activity.svg',art)
console.log(total,best,top,days.at(-1))
