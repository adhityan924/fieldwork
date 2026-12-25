const $=id=>document.getElementById(id)
const n=(v,digits=0)=>v.toLocaleString('en-US',{minimumFractionDigits:digits,maximumFractionDigits:digits})
const signed=v=>(v>0?'+':'')+n(v,1)
const pct=v=>n(v*100,1)+'%'
const date=(s,long=false)=>new Date(s+'T12:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric',...(long?{year:'numeric',weekday:'short'}:{})})
const loss=k=>k.toUpperCase()
const table=(head,rows)=>`<div class="scroll"><table><thead><tr>${head.map(v=>`<th>${v}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`
const row=(values,chosen=false)=>`<tr class="${chosen?'selected':''}">${values.map(v=>`<td>${v}</td>`).join('')}</tr>`
const metric=(label,number,detail)=>`<div class="stat"><span>${label}</span><strong>${number}</strong><span>${detail}</span></div>`
let report, days, model, cursor, tab='models'
const prediction=r=>r.predictions[model]
const error=r=>prediction(r)-r.actual
const side=v=>v>0?'over':'under'
function modal(title,content){
  stop()
  $('dialogTitle').textContent=title
  $('sheetContent').innerHTML=content
  $('sheet').showModal()
}
$('close').onclick=()=>$('sheet').close()
$('source').onclick=()=>modal('Capital Bikeshare · 731 days',`
  <p>Observed daily rental totals from Jan 1, 2011 through Dec 31, 2012. Each forecast estimates systemwide activity, without estimating station capacity.</p>
  <h3>Available when forecasting</h3>
  <p>Known calendar, holiday, weekday and completed daily counts through the issue date. The seven-day reference repeats the previous week’s count for that weekday.</p>
  <h3>Excluded from the fit</h3>
  <p>Same-day casual and registered counts add up to the target. Weather is observed after the forecast. It is used only to inspect historical misses.</p>
  <p>Fanaee-T, H. (2013). <a href="https://doi.org/10.24432/C5W894" target="_blank" rel="noreferrer">Bike Sharing</a> · UCI Machine Learning Repository · CC BY 4.0. The daily file is unchanged.</p>
  ${report?`<small>SHA-256 · ${report.digest}</small>`:''}`)
$('export').onclick=()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}))
  const a=document.createElement('a')
  a.href=url;a.download=`Fieldwork-${report.lead}d-${report.objective}.json`;a.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}
$('ledger').onclick=()=>{
  modal(report.names[model]+' · Test forecasts',table(['Date','Issued','Actual','Estimate','Error'],
    days.map((r,i)=>row([`<button data-index="${i}">${date(r.date)}</button>`,date(r.issued),n(r.actual),n(prediction(r),1),signed(error(r))],i===cursor))))
  $('sheetContent').onclick=e=>{
    const button=e.target.closest('button')
    if(button){$('sheet').close();selectDay(+button.dataset.index)}
  }
}

let terrain=true,timer,readCursor
const ranks=()=>Object.keys(report.names).sort((a,b)=>report.validation[a][report.objective]-report.validation[b][report.objective])
const colors=['#9bafff','#84bfff','#5ac9f8','#62dfd3','#b1fede','#ffbd79']
const point=(x,y)=>x.toFixed(2)+','+y.toFixed(2)

function landscape(width,height){
  const compact=width<520, left=compact?46:107, right=width-(compact?33:55)
  const shift=compact?2:7, step=(height-110)/5, maxHeight=step*1.75
  const x=(i,j=5)=>left+shift*(5-j)+(right-left-shift*5)*i/89
  const base=j=>height-26-(5-j)*step
  const keys=[...ranks().reverse(),'actual']
  const value=(j,i)=>j===5?days[i].actual:days[i].predictions[keys[j]]
  const peak=Math.max(...days.flatMap(r=>[r.actual,...Object.values(r.predictions)]))
  const y=(j,i)=>base(j)-value(j,i)*maxHeight/peak
  const label=(j)=>j===5?'Observed':report.names[keys[j]]
  const short={weekly:'Week',calendar:'Cal.',lag:'Lag',trees:'XGB',blend:'Blend',actual:'Actual'}
  const ribbon=(j)=>{
    const c=colors[j], selected=keys[j]===model
    const line=days.map((_,i)=>point(x(i,j),y(j,i))).join(' ')
    const grid=days.map((_,i)=>'M'+point(x(i,j),y(j,i))+'V'+base(j)).join('')
    const levels=Array.from({length:7},(_,k)=>'M'+days.map((_,i)=>point(x(i,j),base(j)-(base(j)-y(j,i))*(k+1)/8)).join(' ')).join('')
    return `<linearGradient id="fill${j}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${c}" stop-opacity=".77"/><stop offset=".65" stop-color="${c}" stop-opacity=".13"/><stop offset="1" stop-color="${c}" stop-opacity=".02"/></linearGradient>
      <path d="M${x(0,j)} ${base(j)}H${x(89,j)}" stroke="#8daccc" opacity=".18"/>
      <polygon points="${line} ${point(x(89,j),base(j))} ${point(x(0,j),base(j))}" fill="#071324" opacity=".94"/>
      <polygon points="${line} ${point(x(89,j),base(j))} ${point(x(0,j),base(j))}" fill="url(#fill${j})"/>
      <g fill="none" stroke="${c}" stroke-linejoin="round">
      <path d="${grid}" opacity=".32" stroke-width=".65"/>
      <path d="${levels}" stroke-width=".7" opacity=".32"/>
      <polyline points="${line}" stroke-width="5" opacity=".12"/>
      <polyline points="${line}" stroke-width="${selected||j===5?1.9:1.15}"/></g>
      <text fill="${c}" x="${left-10}" y="${base(j)-step*.72}" text-anchor="end" font-weight="${selected?700:480}">${compact?short[keys[j]]:label(j)}</text>
      <text x="${width-1}" y="${base(j)-step*.72}" text-anchor="end" fill="${c}" class="figure" id="value${j}"></text>`
  }
  $('plot').innerHTML=`<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Five forecasts and observations on separate baselines. Values show rentals on the selected day.">
    ${[0,15,30,45,60,75,89].map(i=>`<path d="M${point(x(i,0),19)}L${point(x(i),base(5))}" stroke="#8daccc" stroke-dasharray="2 4" opacity=".35"/>`).join('')}
    ${keys.map((_,j)=>ribbon(j)).join('')}
    ${(compact?[0,45,89]:[0,15,30,45,60,75,89]).map(i=>`<text x="${x(i)}" y="${height-5}" text-anchor="middle">${date(days[i].date)}</text>`).join('')}
    <g id="focus"></g></svg>`
  $('plot').onpointermove=e=>scrub(e,left,right,shift,step)
  $('plot').onclick=e=>scrub(e,left,right,shift,step)
  readCursor=()=>{
    const marker=Math.max(37,Math.min(width-37,x(cursor,0)))
    $('focus').innerHTML=keys.map((_,j)=>{
      $('value'+j).textContent=n(value(j,cursor))
      const px=x(cursor,j), py=y(j,cursor)
      return `<path d="M${point(px,py)}V${base(j)}" stroke="#fff" opacity=".72"/>
      <circle cx="${px}" cy="${py}" r="7" fill="${colors[j]}" opacity=".23"/><circle cx="${px}" cy="${py}" r="3.3" fill="#fff" stroke="#071222"/>`
    }).join('')+`<path d="M${point(x(cursor,0),20)}L${point(x(cursor),base(5))}" stroke="white" opacity=".72" stroke-dasharray="2 3"/>
      <rect x="${marker-33}" width="66" height="20" rx="4" fill="#e4f9ff"/><text x="${marker}" y="14" text-anchor="middle" class="active">${date(days[cursor].date)}</text>`
  }
  readCursor()
}

function scrub(e,left,right,shift=0,step=1){
  if(e.type==='click')stop()
  if(e.type==='pointermove'&&(timer||e.pointerType!=='mouse'))return
  const rect=$('plot').getBoundingClientRect()
  const offset=shift*Math.min(5,Math.max(0,(rect.bottom-e.clientY-49)/step))
  const i=Math.round((e.clientX-rect.left-left-offset)/(right-left-5*shift)*89)
  if(i>=0&&i<=89&&i!==cursor)selectDay(i)
}

function matrix(){
  const limit=Math.max(1,...days.flatMap(r=>Object.values(r.predictions).map(v=>Math.abs(v-r.actual))))
  $('strips').innerHTML=ranks().map(key=>{
    const cells=days.map((r,i)=>{
      const gap=r.predictions[key]-r.actual
      return `<i data-i="${i}" title="${date(r.date)} · ${signed(gap)}" style="background:${gap<0?'#58caff':'#ff955c'};opacity:${.07+.93*Math.sqrt(Math.abs(gap)/limit)}"></i>`
    }).join('')
    return `<button data-key="${key}" aria-label="Preview ${report.names[key]}"><span>${report.names[key]}</span><span class="tiles">${cells}</span><b></b></button>`
  }).join('')
}
$('strips').onpointermove=e=>{
  if(!timer&&e.pointerType==='mouse'&&e.target.dataset.i!==undefined&&cursor!==+e.target.dataset.i)selectDay(+e.target.dataset.i)
}
$('strips').onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  stop()
  if(e.target.dataset.i!==undefined)cursor=+e.target.dataset.i
  showModel(b.dataset.key)
  if(tab==='models')switchTab(tab)
}
function stop(){
  clearInterval(timer)
  timer=null
  $('play').title='Play forecast replay'
  $('play').setAttribute('aria-label',$('play').title)
  $('play').querySelector('path').setAttribute('d','M6 3v14l11-7Z')
}
$('play').onclick=()=>{
  if(timer)return stop()
  if(cursor===89)selectDay(0)
  $('play').title='Pause forecast replay'
  $('play').setAttribute('aria-label',$('play').title)
  $('play').querySelector('path').setAttribute('d','M4 3h4v14H4ZM12 3h4v14h-4Z')
  timer=setInterval(()=>{if(cursor<89)selectDay(cursor+1);if(cursor===89)stop()},500)
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
for(const id of ['layers','daily'])$(id).onclick=()=>{
  if(terrain===(id==='layers'))return
  terrain=id==='layers'
  chart()
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
    $('plot').animate({opacity:[.45,1],translate:[terrain?'0 9px':'0 -9px','0 0']},{duration:290,easing:'ease-out'})
}

let lens='window'
function timeWindow(){
  const start=Math.max(0,Math.min(cursor-7,days.length-15))
  const sample=days.slice(start,start+15), center=cursor-start
  const peak=Math.max(1,...days.flatMap(r=>[r.actual,...Object.values(r.predictions),r.predictions[report.winner]+report.radius]))
  const x=i=>21+i*28.4, y=v=>151-139*Math.max(0,v)/peak
  const line=fn=>sample.map((r,i)=>point(x(i),y(fn(r))))
  const actual=line(r=>r.actual), planned=line(prediction)
  const band=model===report.winner?line(r=>prediction(r)+report.radius).concat(line(r=>prediction(r)-report.radius).reverse()):[]
  const title=sample[center]
  const label=i=>date(sample[i].date)
  return `<div class="keys"><span>Actual</span><span>${report.names[model]}</span>${band.length?'<span>Band</span>':''}</div>
    <svg class="telescope" data-start="${start}" viewBox="0 0 440 182" role="img" aria-label="15 days of observed rentals and forecasts, ${label(0)} to ${label(14)}">
      <defs><linearGradient id="dusk" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#ffbc78" stop-opacity=".42"/><stop offset="1" stop-color="#ff8342" stop-opacity=".02"/></linearGradient></defs>
      ${[0,1,2,3,4].map(i=>`<path d="M21 ${151-i*34}H419" stroke="#c1e1ff27" stroke-dasharray="2 3"/>`).join('')}
      <g class="exposure">
      ${band.length?`<polygon points="${band.join(' ')}" fill="#6aefdc" opacity=".13"/>`:''}
      <polygon points="21,151 ${actual.join(' ')} 419,151" fill="url(#dusk)"/>
      <polyline points="${planned.join(' ')}" fill="none" stroke="#92f7eb" stroke-width="2" stroke-dasharray="6 5"/>
      <polyline points="${actual.join(' ')}" fill="none" stroke="#ffbc78" stroke-width="2.3" stroke-linejoin="round"/>
      </g>
      <path d="M${x(center)} 4V157" stroke="#ffffff65"/>
      <path d="M${x(center)} ${y(title.actual)}V${y(prediction(title))}" stroke="#fff" stroke-width="2" stroke-dasharray="2 3"/>
      <circle cx="${x(center)}" cy="${y(prediction(title))}" r="5" fill="#92f7eb" stroke="#14202c" stroke-width="2"/>
      <g class="exposure">${sample.map((r,i)=>`<circle cx="${x(i)}" cy="${y(r.actual)}" r="${i===center?6:3}" fill="#ffbc78" stroke="#23232d" stroke-width="1.8"/>`).join('')}
      </g>
      ${[0,7,14].map(i=>`<text x="${i===0?2:i===14?438:x(i)}" y="176" text-anchor="${i===0?'start':i===14?'end':'middle'}">${label(i)}</text>`).join('')}
      ${sample.map((r,i)=>`<rect x="${x(i)-14}" y="0" height="160" width="28" data-scan="${start+i}" fill="transparent"><title>${label(i)} · ${n(r.actual)} actual · ${n(prediction(r))} forecast</title></rect>`).join('')}
    </svg>`
}
function explain(r){
  if(lens==='fitted'){
    const terms=Object.entries(r.ridgeTerms), max=Math.max(1,...terms.map(([,v])=>Math.abs(v)))
    return `<div class="terms">${terms.map(([label,v])=>`<div><span>${label}</span><i><b style="left:${50+Math.min(0,v)*50/max}%;width:${50*Math.abs(v)/max}%;background:${v<0?'#ffb377':'#89efde'}"></b></i><strong>${signed(v)}</strong></div>`).join('')}</div>
      <p>Demand ridge · ${n(r.predictions.lag,1)} rides. Terms add to the raw estimate, floored at zero. They describe the fit, not causes.</p>`
  }
  if(lens==='candidates'){
    const max=Math.max(1,r.actual,...Object.values(r.predictions))
    return `<div class="choices">${ranks().map(k=>`<button data-pick="${k}" aria-pressed="${k===model}"><span>${report.names[k]}</span><i><b style="width:${r.predictions[k]*100/max}%"></b><em style="left:${r.actual*100/max}%"></em></i><strong>${n(r.predictions[k])}</strong></button>`).join('')}</div>
      <p>Orange marks the ${n(r.actual)} observed rides. Pick a model to preview its estimates. Validation locked ${report.names[report.winner]}.</p>`
  }
  const errs=Object.values(r.predictions).map(v=>v-r.actual)
  const hi=errs.filter(v=>v>0).length,lo=errs.filter(v=>v<0).length
  const message=hi===5?'All five models overshot.':lo===5?'All five models fell short.':hi+' over, '+lo+' under.'
  const gap=Math.abs(prediction(r)-r.actual)
  return timeWindow()+`<p><b>${message}</b> ${model===report.winner?(gap>report.radius?n(gap-report.radius)+' rides outside the band.':'Inside the validation band.'):'Model preview.'}</p>`
}
function investigate(r){
  const rank=1+days.filter(d=>Math.abs(error(d))>Math.abs(error(r))).length
  const weekly=r.predictions.weekly
  $('ordinal').textContent='Miss rank '+String(rank).padStart(2,'0')+' / 90'
  $('issue').textContent='Issued '+date(r.issued)
  $('when').textContent=date(r.date,true)
  $('actual').innerHTML=`<strong>${n(r.actual)}</strong> <em>rides</em>`
  $('variance').innerHTML=`<span>${report.names[model]} forecast <b>${n(prediction(r))}</b></span>
    <span>${weekly?pct(Math.abs(r.actual-weekly)/weekly)+' '+(r.actual>weekly?'above':r.actual<weekly?'below':'change from')+' last week':'Last week · 0'}</span>`
  $('riders').innerHTML=`<b>${n(r.registered)}</b> registered · <b>${n(r.casual)}</b> casual<br>Observed · ${r.weather}`
  const restore=$('evidence').contains(document.activeElement)
  $('evidence').innerHTML=explain(r)
  if(restore)$('evidence').querySelector('[aria-pressed=true]')?.focus({preventScroll:true})
  $('backDay').disabled=!cursor
  $('nextDay').disabled=cursor===days.length-1
  const max=Math.max(1,...days.map(d=>Math.abs(error(d))))
  $('film').innerHTML=days.map((d,j)=>`<i data-scan="${j}" class="${j===cursor?'at':side(error(d))}" style="--h:${Math.abs(error(d))/max*100}%" title="${date(d.date)} · ${signed(error(d))}"></i>`).join('')
}
for(const key of ['window','fitted','candidates'])$(key).onclick=()=>{
  lens=key
  for(const id of ['window','fitted','candidates'])$(id).setAttribute('aria-pressed',id===key)
  investigate(days[cursor])
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)$('evidence').animate({opacity:[.2,1],transform:['translateY(8px)','none']},{duration:320,easing:'ease-out'})
}
function advance(i){
  stop()
  if(i===cursor)return
  const start=$('evidence').querySelector('.telescope')?.dataset.start
  selectDay(i)
  if(start===undefined||matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const strip=$('evidence').querySelector('.telescope')
  const shift=Math.max(-3,Math.min(3,strip.dataset.start-start))
  for(const layer of strip.querySelectorAll('.exposure')){
    layer.animate({transform:[`translateX(${shift*28.4}px)`,'none'],opacity:[.55,1]},
      {duration:315,easing:'cubic-bezier(.2,.7,.2,1)'})
  }
}
for(const [button,dir] of [['backDay',-1],['nextDay',1]])$(button).onclick=()=>{
  advance(Math.max(0,Math.min(days.length-1,cursor+dir)))
}
$('film').onclick=$('evidence').onclick=e=>{
  const pick=e.target.closest('[data-pick]')
  if(pick){
    showModel(pick.dataset.pick)
    if(tab==='models')switchTab(tab)
  }else if(e.target.dataset.scan!==undefined){
    advance(+e.target.dataset.scan)
  }
}

let weather
function skyline(condition){
  if(weather===condition)return
  weather=condition
  const c=$('sky').getContext('2d')
  c.setTransform(2.5,0,0,2.5,0,0)
  let seed=324
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
  const disk=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,7);c.fill()}
  const wet=condition.includes('rain'), mist=condition.includes('Mist')
  const gradient=c.createLinearGradient(0,0,0,360)
  const sky=wet?['#0a1529','#304278','#b97170']:mist?['#0b152a','#374f6e','#b3a1a3']:['#0b172d','#2566a0','#f49c6d']
  ;[...sky,'#ffcb8f','#586894','#12223a','#0e1929'].forEach((v,i)=>gradient.addColorStop([0,.32,.53,.63,.67,.88,1][i],v))
  box(0,0,900,360,gradient)
  const light=c.createRadialGradient(392,184,8,392,184,190)
  light.addColorStop(0,'#ffcd78');light.addColorStop(1,'#ff926300')
  box(0,0,900,360,light)
  disk(392,184,27,'#fff5cb')
  for(let i=0;i<250;i++)disk(rand()*900,rand()*122,rand()*1.3,'#d6f2ff91')
  for(let i=0;i<95;i++)box(rand()*1000-100,rand()*170,15+rand()*180,rand()*4,'#d2a49812')
  for(let i=0;i<300;i++){
    const x=rand()*900,h=rand()*38+12
    box(x,230-h,rand()*32,h,'#48415a')
  }
  const ink='#101a30'
  for(let i=0;i<460;i++){
    const x=rand()*900,h=12+rand()*(16+25*Math.cos(x/72)**2)
    disk(x,232-h*.44,h*.6,ink)
  }
  box(0,224,900,11,ink)
  c.fillStyle=ink
  c.fill(new Path2D('M278 224L281 118L287 103L293 118L296 224Z M448 226V193H457V186H468V164Q471 141 489 138V123H493V138Q513 141 515 164V186H526V193H544V226Z'))
  box(432,199,123,31,ink)
  box(462,164,58,4,'#35435a')
  for(let i=0;i<9;i++)box(472+5*i,170,2,13,'#e5bba5')
  for(let i=0;i<23;i++)box(439+5*i,203,2,13,'#efa978')
  for(let x=0;x<900;x+=63){
    c.fillStyle='#182236'
    c.fill(new Path2D('M'+x+' 257v-21h64v21h-6q-26-31-52 0Z'))
    box(x,229,1,7,'#222537')
    disk(x,228,1.2,'#fff4bb')
  }
  for(let i=0;i<120;i++){
    const x=rand()*900
    disk(x,226+rand()*5,rand()*2.4,'#ffdfaf')
    for(let k=0;k<15;k++)box(x+rand()*7-4,235+rand()**2*88,rand()*6,1+rand()*2,'#ffce8436')
  }
  for(let i=0;i<750;i++)box(392+(rand()-.5)*rand()*240,235+rand()*103,rand()*14,1.8,'#ffcf8527')
  for(let i=0;i<450;i++)box(rand()*900,235+rand()*121,rand()*40,1.7,'#12223c6c')
  if(wet)for(let i=0;i<500;i++)box(rand()*900,rand()*325,.4,rand()*16,'#dfeaff30')
}


function chart(){
  $('layers').setAttribute('aria-pressed',terrain)
  $('daily').setAttribute('aria-pressed',!terrain)
  $('legend').hidden=terrain
  $('scale').textContent=terrain?'Daily rentals   /   Same scale, separate baselines':'Daily rentals'

  const box=$('plot'), width=box.clientWidth, height=box.clientHeight
  if(!width)return
  if(terrain)return landscape(width,height)
  const left=39,right=width-9,base=height-105,zero=height-57
  const band=model===report.winner?report.radius:0
  const top=Math.ceil(Math.max(...days.map(r=>Math.max(r.actual,...Object.values(r.predictions),r.predictions[report.winner]+report.radius)))/2000)*2000
  const maxErr=Math.max(1,...days.flatMap(r=>Object.values(r.predictions).map(v=>Math.abs(v-r.actual))))
  const x=i=>left+(right-left)*i/(days.length-1)
  const y=v=>base-(base-20)*Math.max(0,v)/top
  const points=(fn,delta=0)=>days.map((r,i)=>x(i)+','+y(fn(r)+delta))
  const path=(fn,stroke)=>`<polyline points="${points(fn).join(' ')}" fill="none" stroke="${stroke}" stroke-width="2.1" stroke-linejoin="round"/>`
  const ticks=width>600?6:width>365?4:3
  const barWidth=Math.max(1,(right-left)/days.length*.74)
  const r=days[cursor], px=x(cursor), marker=Math.min(right-32,Math.max(left+32,px))
  const axis=Array.from({length:5},(_,i)=>i*top/4).map(v=>`
    <line x1="${left}" x2="${right}" y1="${y(v)}" y2="${y(v)}" stroke="#304053" stroke-dasharray="3 3"/>
    <text text-anchor="end" x="${left-7}" y="${y(v)+4}">${v?v/1000+'k':'0'}</text>`).join('')
  const bars=days.map((r,i)=>{
    const h=error(r)*31/maxErr
    return `<rect x="${x(i)-barWidth/2}" width="${barWidth}" y="${zero-Math.max(h,0)}" height="${Math.abs(h)}" fill="${h<0?'#58caff':'#ff955c'}" opacity="${i===cursor?1:.72}"/>`
  }).join('')
  box.innerHTML=`<svg role="img" aria-label="Daily rentals above signed forecast errors. Use the slider to inspect a day." viewBox="0 0 ${width} ${height}">
    ${axis}
    ${band?`<polygon fill="#193b50" opacity=".82" points="${points(prediction,band).concat(points(prediction,-band).reverse()).join(' ')}"/>`:''}
    ${path(prediction,'#6bf2d3')}${path(r=>r.actual,'#ffbd79')}
    <line x1="${left}" y1="${zero}" x2="${right}" y2="${zero}" stroke="#9ba8c1"/>
    <text x="${left-7}" y="${zero-10}" text-anchor="end">Over</text>
    <text x="${left-7}" y="${zero+16}" text-anchor="end">Under</text>
    ${bars}
    <line x1="${px}" x2="${px}" y1="16" y2="${zero+34}" stroke="#6e85b8" stroke-dasharray="3 2"/>
    <circle cx="${px}" cy="${y(prediction(r))}" r="4.5" stroke="white" stroke-width="2" fill="#6bf2d3"/>
    <circle cx="${px}" cy="${y(r.actual)}" r="4.5" stroke="white" stroke-width="2" fill="#ffbd79"/>
    <rect x="${marker-31}" y="0" rx="4" width="62" height="20" fill="#ebfbff"/>
    <text x="${marker}" y="14" text-anchor="middle" class="active">${date(r.date)}</text>
    ${Array.from({length:ticks},(_,j)=>{
      const i=Math.round(j*(days.length-1)/(ticks-1))
      return `<text x="${x(i)}" y="${height-3}" text-anchor="${!j?'start':j===ticks-1?'end':'middle'}">${date(days[i].date)}</text>`
    }).join('')}
  </svg>`
  box.onpointermove=box.onclick=e=>scrub(e,left,right)
}

function selectDay(i){
  cursor=i
  $('counter').textContent=String(i+1).padStart(2,'0')+' / 90'
  const r=days[i], gap=error(r), p=prediction(r)
  const maxMiss=Math.max(1,...days.map(day=>Math.abs(error(day))))
  $('cursor').value=i
  $('cursor').setAttribute('aria-valuetext',date(r.date,true)+' · '+n(r.actual)+' rentals')
  skyline(r.weather)
  investigate(r)
  for(const b of $('strips').children){
    const k=b.dataset.key
    b.setAttribute('aria-pressed',model===k)
    b.querySelector('b').textContent=signed(r.predictions[k]-r.actual)
    b.querySelector('.current')?.classList.remove('current')
    b.querySelector('.tiles').children[i].classList.add('current')
  }
  $('day').innerHTML=`<div class="kicker">${model===report.winner?'Selected model':'Model preview'}</div><h2>${date(r.date,true)}</h2>
    <small>Issued ${date(r.issued)} · ${r.weekend?'Weekend':'Weekday'}</small>
    <div class="row"><span>Actual rentals</span><b>${n(r.actual)}</b></div>
    <div class="row"><span>${report.names[model]}</span><b>${n(p)}</b></div>
    <div class="row diff"><span>${gap===0?'Exact estimate':gap>0?'Overestimate':'Underestimate'}</span><b class="${side(gap)}">${signed(gap)}</b></div>
    <div class="miss-scale ${side(gap)}" aria-hidden="true"><i style="left:${50+50*gap/maxMiss}%"></i></div>
    <div class="bounds"><span>−${n(maxMiss)}</span><span>0</span><span>+${n(maxMiss)}</span></div>
    <p>${model===report.winner?`Error band · ${n(Math.max(0,p-report.radius))} to ${n(p+report.radius)}<br>`:''}
      Observed · ${r.weather}</p>`
  if(terrain)readCursor?.()
  else chart()
}
function showModel(key){
  stop()
  model=key
  $('forecastLabel').textContent=report.names[key]
  $('band').hidden=key!==report.winner
  chart()
  selectDay(cursor)
}
$('worst').onclick=()=>{stop();selectDay(days.reduce((i,r,j)=>Math.abs(error(r))>Math.abs(error(days[i]))?j:i,0))}
$('cursor').oninput=e=>{stop();selectDay(+e.target.value)}
new ResizeObserver(()=>{if(days)chart()}).observe($('plot'))

function models(){
  const {names,objective:k,scores,validation,recipe,winner}=report
  const [a,b,w]=recipe
  const order=ranks()
  const max=validation[order.at(-1)][k]
  return `<p>Ranked by validation ${loss(k)} over 112 days. Lower is better. Select a model to preview its forecasts without changing the locked choice.</p>`+
    table(['Model','Validation '+loss(k),'Test MAE','Test RMSE','Test bias','Under days'],order.map(m=>{
      const s=scores[m], v=validation[m][k]
      return row([`<button data-model="${m}" aria-pressed="${m===model}">${names[m]}</button>${m===winner?'<span class="winner">Selected</span>':''}`,
        `<span class="meter"><i style="width:${pct(v/max)}"></i></span>${n(v,1)}`,n(s.mae,1),n(s.rmse,1),signed(s.bias),s.under+' / 90'],m===model)
    }))+`<p>The search blend uses ${pct(w)} ${names[a]} and ${pct(1-w)} ${names[b]}. The first two folds chose its weights. MAE averages the absolute error. RMSE gives greater weight to large misses. Bias is the mean estimate minus actual rentals.</p>`
}
function diagnostics(){
  const {winner,names,interval,objective:k,radius,slices}=report
  return `<p>${names[winner]} · Locked model only. ${winner==='weekly'?'Validation retained the weekly reference.':`The paired 95% interval for ${loss(k)} improvement is ${signed(interval[0])} to ${signed(interval[1])} rentals. ${interval[0]<=0&&interval[1]>=0?'This spans zero.':''}`}
    Descriptive estimate from 1,000 paired resamples of 14-day blocks.</p>`+
    table(['Test group','Days','MAE','RMSE','Bias','Under days'],slices.map(s=>row([s.label,s.n,n(s.mae,1),n(s.rmse,1),signed(s.bias),s.under])))+
    `<p>Two breakdowns of the same 90 days. Weather is observed after forecasting. Small groups are unstable. The shaded band uses a fixed radius of ${n(radius,1)} rentals from the 90th percentile of absolute validation errors, clipped at zero. It does not guarantee future coverage.</p>`
}
function method(){
  const {steps,folds,objective:k,winner}=report
  return `<div class="notes">${steps.map((s,i)=>`<article><h3>0${i+1} · ${s.name}</h3><p>${s.detail}</p><small>${n(s.ms,2)} ms</small></article>`).join('')}</div>`+
    table(['Stage','Training rows','Labels through','First target','Last target',report.names[winner]+' '+loss(k)],folds.map(f=>row([f.stage,f.trainingRows,f.trainedThrough,f.first,f.last,f.scores[winner]?n(f.scores[winner][k],1):'Not yet built'])))+
    `<p>XGBoost ${report.version} · Local CPU. Each row refits from the expanding historical prefix. The search and validation phases end before the next phase’s first issue date.</p>`
}
function switchTab(key){
  const views={models,errors:diagnostics,method}
  tab=key
  for(const id in views)$(id).setAttribute('aria-pressed',id===key)
  $('detail').innerHTML=views[key]()
}
$('detail').onclick=e=>{
  const button=e.target.closest('button[data-model]')
  if(button){
    showModel(button.dataset.model)
    $('detail').querySelectorAll('button[data-model]').forEach(b=>{
      b.setAttribute('aria-pressed',b===button)
      b.closest('tr').classList.toggle('selected',b===button)
    })
    $('plot').scrollIntoView({block:'center'})
  }
}
for(const key of ['models','errors','method'])$(key).onclick=()=>switchTab(key)
function show(r){
  report=r
  days=r.ledger.filter(d=>d.stage==='Test')
  cursor=r.worst
  const {winner,objective:k,names,scores,gain,coverage}=r
  $('result').hidden=false
  $('export').setAttribute('aria-description',report.lead+' day lead · '+report.objective.toUpperCase()+' · JSON')
  $('export').disabled=false
  $('runtime').textContent=`6 steps · ${n(r.ms,1)} ms · Local CPU`
  $('stamp').textContent=`${date(days[0].date)} – ${date(days.at(-1).date)}, 2012`
  $('headline').innerHTML=metric('Locked model',names[winner],r.lead+'-day lead · '+loss(k))+
    metric('Test '+loss(k),n(scores[winner][k],1),'Rentals per day')+
    metric('Error vs last week',winner==='weekly'?'Same model':pct(Math.abs(gain)/scores.weekly[k])+(gain>0?' lower':' higher'),n(scores.weekly[k],1)+' reference')+
    metric('Band coverage',pct(coverage),n(coverage*days.length)+' of 90 test days')
  matrix()
  showModel(winner)
  switchTab(tab)
}
function pending(){
  $('status').textContent=report&&(+$('lead').value!==report.lead||$('objective').value!==report.objective)?'Settings changed. Run the study to update results.':''
}
$('lead').onchange=$('objective').onchange=pending
async function run(){
  if($('run').disabled)return
  stop()
  $('error').hidden=true
  $('status').textContent='Training models on this computer…'
  const controls=[$('run'),$('objective'),$('lead')]
  controls.forEach(el=>el.disabled=true)
  try{
    const res=await fetch('/api/experiment',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({lead:+$('lead').value,objective:$('objective').value})})
    const result=await res.json()
    if(!res.ok)throw Error(result.error)
    show(result)
  }catch(e){
    $('error').textContent=e.message+(report?' Showing previous results.':' Check the local server and retry.')
    $('error').hidden=false
  }finally{
    controls.forEach(el=>el.disabled=false)
    pending()
  }
}
document.querySelector('form').onsubmit=e=>{e.preventDefault();run()}
run()
