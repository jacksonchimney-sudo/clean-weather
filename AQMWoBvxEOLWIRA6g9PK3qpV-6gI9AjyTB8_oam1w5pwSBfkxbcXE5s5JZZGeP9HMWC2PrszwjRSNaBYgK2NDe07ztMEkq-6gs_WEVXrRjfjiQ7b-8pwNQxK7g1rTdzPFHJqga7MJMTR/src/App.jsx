import { useCallback, useEffect, useRef, useState } from 'react'

const DEFAULT_PLACE = { placeName: 'Winsted, CT', latitude: 41.9218, longitude: -73.064 }
const LABELS = {0:'Clear',1:'Mainly clear',2:'Partly cloudy',3:'Overcast',45:'Fog',48:'Icy fog',51:'Light drizzle',53:'Drizzle',55:'Heavy drizzle',56:'Freezing drizzle',57:'Freezing drizzle',61:'Light rain',63:'Rain',65:'Heavy rain',66:'Freezing rain',67:'Freezing rain',71:'Light snow',73:'Snow',75:'Heavy snow',77:'Snow grains',80:'Light showers',81:'Showers',82:'Heavy showers',85:'Snow showers',86:'Snow showers',95:'Thunderstorm',96:'Thunderstorm with hail',99:'Thunderstorm with hail'}
const labelFor = (code) => LABELS[code] ?? '—'
function kindFor(code){ if(code===0)return'clear'; if(code===1)return'mainly-clear'; if(code===2)return'partly'; if(code===3)return'overcast'; if(code===45||code===48)return'fog'; if([51,53,55,56,57].includes(code))return'drizzle'; if([71,73,75,77,85,86].includes(code))return'snow'; if([95,96,99].includes(code))return'thunder'; return'rain' }
function skyFor(code,isDay){
  if(!isDay) return 'linear-gradient(180deg,#0b1026 0%,#16213f 45%,#24365e 100%)'
  switch(kindFor(code)){
    case 'clear': case 'mainly-clear': return 'linear-gradient(180deg,#1d6fb8 0%,#3d94d6 45%,#8ec9ec 100%)'
    case 'partly': return 'linear-gradient(180deg,#2b74ad 0%,#5b9cc9 50%,#a8cfe8 100%)'
    case 'snow': return 'linear-gradient(180deg,#4a6b8a 0%,#7d9db8 55%,#b9cfdf 100%)'
    case 'thunder': return 'linear-gradient(180deg,#232a3d 0%,#3c465e 55%,#5d6a84 100%)'
    case 'rain': case 'drizzle': return 'linear-gradient(180deg,#33475e 0%,#546b82 55%,#8299ad 100%)'
    default: return 'linear-gradient(180deg,#46586b 0%,#6b8095 55%,#9db0c0 100%)'
  }
}
const DIRS=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW']
const dirFor=(deg)=>DIRS[Math.round((((deg%360)+360)%360)/22.5)%16]
function uvInfo(v){ if(v==null)return{label:'—',color:'var(--muted)'}; if(v<3)return{label:'Low',color:'#4ade80'}; if(v<6)return{label:'Moderate',color:'#facc15'}; if(v<8)return{label:'High',color:'#fb923c'}; if(v<11)return{label:'Very high',color:'#f87171'}; return{label:'Extreme',color:'#c084fc'} }
function aqiInfo(v){ if(v==null)return{label:'—',color:'var(--muted)'}; if(v<=50)return{label:'Good',color:'#4ade80'}; if(v<=100)return{label:'Moderate',color:'#facc15'}; if(v<=150)return{label:'Unhealthy for some',color:'#fb923c'}; if(v<=200)return{label:'Unhealthy',color:'#f87171'}; if(v<=300)return{label:'Very unhealthy',color:'#c084fc'}; return{label:'Hazardous',color:'#fb7185'} }
function hourLabel(iso){ const h=Number(iso.slice(11,13)); return `${h%12===0?12:h%12} ${h>=12?'PM':'AM'}` }
function timeLabel(iso){ if(!iso)return'—'; const h=Number(iso.slice(11,13)); return `${h%12===0?12:h%12}:${iso.slice(14,16)} ${h>=12?'PM':'AM'}` }
const minutesOf=(iso)=>Number(iso.slice(11,13))*60+Number(iso.slice(14,16))
function dayLabel(date){ const [y,m,d]=date.split('-').map(Number); return new Date(y,m-1,d).toLocaleDateString(undefined,{weekday:'short'}) }
function dateLabel(date){ const [y,m,d]=date.split('-').map(Number); return new Date(y,m-1,d).toLocaleDateString(undefined,{month:'short',day:'numeric'}) }
function fullDayLabel(date){ const [y,m,d]=date.split('-').map(Number); return new Date(y,m-1,d).toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'}) }
function warningsFor(day){
  const w=[]
  if([95,96,99].includes(day.weatherCode))w.push('Thunderstorms')
  if([75,86].includes(day.weatherCode))w.push('Heavy snow')
  if([65,82].includes(day.weatherCode))w.push('Heavy rain')
  if((day.lowF??99)<=32&&(day.precipProbMax??0)>=40&&day.precipKind==='rain')w.push('Freezing precipitation')
  if((day.windGustMph??0)>=40||(day.windMaxMph??0)>=30)w.push('High wind')
  if((day.highF??0)>=95)w.push('Extreme heat')
  if((day.lowF??99)<=0)w.push('Bitter cold')
  return w
}
function alertsForDay(alerts,date){
  return (alerts??[]).filter((a)=>{
    const start=(a.onset||'').slice(0,10), end=(a.ends||'').slice(0,10)
    if(!start)return false
    return date>=start&&(!end||date<=end)
  })
}
function alertShortLabel(event='Weather alert'){
  const e=String(event).trim()
  const labels=[
    [/severe thunderstorm/i,'Severe storm'],[/tornado/i,'Tornado'],[/flash flood/i,'Flash flood'],
    [/winter storm/i,'Winter storm'],[/winter weather/i,'Winter advisory'],[/ice storm/i,'Ice storm'],
    [/freezing rain/i,'Freezing rain'],[/high wind/i,'High wind'],[/wind chill/i,'Wind chill'],
    [/excessive heat/i,'Extreme heat'],[/heat/i,'Heat advisory'],[/dense fog/i,'Dense fog'],
    [/flood/i,'Flood alert'],[/wind/i,'Wind advisory'],[/freeze/i,'Freeze'],[/frost/i,'Frost'],
    [/snow/i,'Snow alert'],[/thunderstorm/i,'Storm alert']
  ]
  const found=labels.find(([pattern])=>pattern.test(e))
  return found?found[1]:e.replace(/\s+(Advisory|Warning|Watch|Statement)$/i,'')
}
function alertsForHour(alerts,time){
  const hourKey=time.slice(0,13)
  return (alerts??[]).filter((a)=>{
    const start=(a.onset||'').slice(0,16)
    if(!start)return false
    const end=(a.ends||'').slice(0,16)||`${start.slice(0,10)}T23:59`
    return start.slice(0,13)<=hourKey&&end>`${hourKey}:00`
  })
}
function hourWarnings(hour,alerts){
  const warnings=[]
  const severityRank={Extreme:0,Severe:1,Moderate:2,Minor:3,Unknown:4}
  alertsForHour(alerts,hour.time)
    .slice()
    .sort((a,b)=>(severityRank[a.severity]??4)-(severityRank[b.severity]??4))
    .forEach((a)=>{
      const event=a.event||'Weather alert'
      const danger=/warning/i.test(event)||['Extreme','Severe'].includes(a.severity)
      warnings.push({label:alertShortLabel(event),title:event,detail:a.ends?`Official alert until ${dateLabel(a.ends.slice(0,10))} at ${timeLabel(a.ends.slice(0,16))}`:'Official National Weather Service alert',level:danger?'danger':'advisory',priority:0})
    })
  const add=(label,level='advisory',detail='')=>warnings.push({label,title:label,detail,level,priority:1})
  const code=hour.weatherCode
  if([96,99].includes(code))add('Hail storm','danger','Thunderstorm with hail forecast this hour.')
  else if(code===95)add('Thunderstorm','danger','Thunderstorms forecast this hour.')
  if([66,67].includes(code))add('Freezing rain','danger','Ice can form on roads and surfaces.')
  else if([56,57].includes(code))add('Freezing drizzle','advisory','Light ice can form on roads and surfaces.')
  if([75,86].includes(code))add('Heavy snow','advisory','Heavy snow forecast this hour.')
  if([65,82].includes(code)||(hour.precipIn??0)>=0.25)add('Heavy rain',(hour.precipIn??0)>=0.5?'danger':'advisory',(hour.precipIn??0)>=0.25?`${hour.precipIn.toFixed(2)}″ expected this hour.`:'Heavy rain forecast this hour.')
  if([45,48].includes(code))add('Low visibility','advisory','Fog may reduce visibility.')
  if((hour.windGustMph??0)>=50||(hour.windMph??0)>=40)add('Damaging wind','danger',`Wind ${Math.round(hour.windMph??0)} mph, gusts up to ${Math.round(hour.windGustMph??0)} mph.`)
  else if((hour.windGustMph??0)>=40||(hour.windMph??0)>=30)add('High wind','advisory',`Wind ${Math.round(hour.windMph??0)} mph, gusts up to ${Math.round(hour.windGustMph??0)} mph.`)
  const feels=hour.feelsLikeF??hour.tempF
  if(feels!=null&&feels>=105)add('Extreme heat','danger',`Feels like ${Math.round(feels)}°.`)
  else if(feels!=null&&feels>=95)add('Heat advisory','advisory',`Feels like ${Math.round(feels)}°.`)
  if(feels!=null&&feels<=-15)add('Dangerous cold','danger',`Feels like ${Math.round(feels)}°.`)
  else if(feels!=null&&feels<=0)add('Bitter cold','advisory',`Feels like ${Math.round(feels)}°.`)
  if((hour.uv??0)>=11)add('Extreme UV','danger',`UV index ${Math.round(hour.uv)}.`)
  else if((hour.uv??0)>=8)add('High UV','advisory',`UV index ${Math.round(hour.uv)}.`)
  const levelRank={danger:0,advisory:1}
  const seen=new Set()
  return warnings
    .sort((a,b)=>levelRank[a.level]-levelRank[b.level]||a.priority-b.priority)
    .filter((w)=>{
      const key=w.label.toLowerCase()
      if(seen.has(key))return false
      seen.add(key)
      return true
    })
}
function HourWarning({warnings,expanded,onToggle}){
  return (
    <div className="hour-warning-slot">
      {warnings.length>0 && (
        <>
          <button type="button" className={`hour-warning${warnings[0].level==='danger'?' is-danger':''}`} onClick={onToggle} aria-expanded={expanded} aria-label={`${expanded?'Hide':'Show'} warning details: ${warnings.map((w)=>w.title).join(', ')}`}>
            ⚠ {warnings[0].label}{warnings.length>1?` +${warnings.length-1}`:''} <span aria-hidden="true">{expanded?'▴':'▾'}</span>
          </button>
          {expanded && (
            <div className={`hour-warning-details${warnings[0].level==='danger'?' is-danger':''}`}>
              {warnings.map((w,i)=>(
                <div key={`${w.title}-${i}`} className="hour-warning-detail">
                  <strong>{w.title}</strong>
                  {w.detail && <span>{w.detail}</span>}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
function comfortFor(feels){ if(feels<20)return'Very cold'; if(feels<40)return'Cold'; if(feels<55)return'Cool'; if(feels<70)return'Comfortable'; if(feels<85)return'Warm'; return'Hot' }
function smoothPath(pts){
  if(pts.length<2)return''
  let d=`M ${pts[0].x} ${pts[0].y}`
  for(let i=0;i<pts.length-1;i++){ const p0=pts[Math.max(0,i-1)],p1=pts[i],p2=pts[i+1],p3=pts[Math.min(pts.length-1,i+2)]
    d+=` C ${p1.x+(p2.x-p0.x)/6} ${p1.y+(p2.y-p0.y)/6}, ${p2.x-(p3.x-p1.x)/6} ${p2.y-(p3.y-p1.y)/6}, ${p2.x} ${p2.y}` }
  return d
}
function moonInfo(iso){
  const [date,time='12:00']=iso.split('T'); const [y,m,d]=date.split('-').map(Number); const [hh,mm]=time.split(':').map(Number)
  const days=(Date.UTC(y,(m||1)-1,d||1,hh||0,mm||0)-Date.UTC(2000,0,6,18,14))/86400000
  const phase=((days%29.53058867)+29.53058867)%29.53058867/29.53058867
  const illumination=(1-Math.cos(2*Math.PI*phase))/2
  const name=['New Moon','Waxing Crescent','First Quarter','Waxing Gibbous','Full Moon','Waning Gibbous','Last Quarter','Waning Crescent'][Math.floor(((phase+0.0625)%1)*8)]
  return { phase, illumination, name }
}

const CLOUD='M -52 20 C -61 20 -66 11 -60 3 C -56 -3 -49 -5 -44 -3 C -43 -13 -35 -21 -25 -20 C -21 -29 -9 -34 1 -29 C 7 -37 21 -37 28 -28 C 39 -29 49 -21 48 -11 C 57 -9 63 -1 59 8 C 56 16 49 19 42 19 C 34 24 24 20 15 23 C 5 26 -5 21 -14 23 C -24 25 -33 20 -42 23 C -46 24 -49 22 -52 20 Z'
function Sun({cx,cy,r,rays}){
  return (<g>
    {rays && <g className="wx-rays" style={{transformOrigin:`${cx}px ${cy}px`}}>
      {Array.from({length:8},(_,i)=>{ const a=i*Math.PI/4; return <line key={i} x1={cx+(r+7)*Math.cos(a)} y1={cy+(r+7)*Math.sin(a)} x2={cx+(r+16)*Math.cos(a)} y2={cy+(r+16)*Math.sin(a)} stroke="#ffd166" strokeWidth="5" strokeLinecap="round"/> })}
    </g>}
    <circle className="wx-sun-core" style={{transformOrigin:`${cx}px ${cy}px`}} cx={cx} cy={cy} r={r} fill="#ffd166"/>
    <circle cx={cx} cy={cy} r={r*0.72} fill="#ffe29a"/>
  </g>)
}
function Moon({cx,cy,scale=1}){
  return (<g transform={`translate(${cx} ${cy}) scale(${scale}) translate(${-cx} ${-cy})`}>
    <circle cx={cx-26} cy={cy-24} r="2.6" fill="#e2e8f0" className="wx-star"/>
    <circle cx={cx+30} cy={cy-30} r="2" fill="#e2e8f0" className="wx-star" style={{animationDelay:'0.9s'}}/>
    <circle cx={cx+36} cy={cy+6} r="2.4" fill="#e2e8f0" className="wx-star" style={{animationDelay:'1.7s'}}/>
    <path d={`M ${cx+18} ${cy-26} A 30 30 0 1 0 ${cx+18} ${cy+26} A 24 24 0 1 1 ${cx+18} ${cy-26} Z`} fill="#f1f5f9"/>
  </g>)
}
function Cloud({cx,cy,scale=1,dark=false,className='wx-cloud'}){
  return (<g className={className}>
    <path d={CLOUD} transform={`translate(${cx} ${cy+3}) scale(${scale})`} fill={dark?'#5d6f82':'#b9c9d8'} opacity="0.8"/>
    <path d={CLOUD} transform={`translate(${cx} ${cy}) scale(${scale})`} fill={dark?'#aebdd0':'#f8fafc'}/>
  </g>)
}
function WeatherIcon({code,isDay,size=120}){
  const kind=kindFor(code)
  const dark=['rain','drizzle','snow','thunder'].includes(kind)
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label={labelFor(code)} className="wx-icon" style={{filter:'drop-shadow(0 10px 22px rgba(2,20,40,0.28))'}}>
      {kind==='clear' && (isDay ? <Sun cx={60} cy={56} r={24} rays/> : <Moon cx={60} cy={56}/>)}
      {kind==='mainly-clear' && <>{isDay ? <Sun cx={46} cy={46} r={20} rays/> : <Moon cx={44} cy={44} scale={0.9}/>}<Cloud cx={72} cy={86} scale={0.62}/></>}
      {kind==='partly' && <>{isDay ? <Sun cx={34} cy={32} r={14} rays/> : <Moon cx={34} cy={32} scale={0.62}/>}<Cloud cx={64} cy={76} scale={0.78}/></>}
      {kind==='overcast' && <Cloud cx={60} cy={62} scale={0.9} dark/>}
      {kind==='fog' && <><Cloud cx={60} cy={44} scale={0.88} dark className="wx-cloud-soft"/>{[84,95,106].map((y,i)=><line key={y} className="wx-fog-line" style={{animationDelay:`${i*0.7}s`}} x1={30+i*6} y1={y} x2={90-i*6} y2={y} stroke="#e2e8f0" strokeWidth="5" strokeLinecap="round"/>)}</>}
      {(kind==='drizzle'||kind==='rain') && <><Cloud cx={60} cy={42} scale={0.88} dark className="wx-cloud-soft"/>{[36,52,68,84].map((x,i)=><line key={x} className="wx-drop" style={{animationDelay:`${i*0.28}s`}} x1={x} y1={76} x2={x-4} y2={90} stroke="#7dd3fc" strokeWidth="5" strokeLinecap="round"/>)}</>}
      {kind==='snow' && <><Cloud cx={60} cy={42} scale={0.88} dark className="wx-cloud-soft"/>{[36,54,72,86].map((x,i)=><circle key={x} className="wx-flake" style={{animationDelay:`${i*0.55}s`}} cx={x} cy={84} r="4" fill="#ffffff"/>)}</>}
      {kind==='thunder' && <><Cloud cx={60} cy={42} scale={0.88} dark className="wx-cloud-soft"/><polygon className="wx-bolt" points="62,68 45,94 58,94 50,112 76,84 61,84 72,68" fill="#facc15" stroke="#eab308" strokeWidth="1.5" strokeLinejoin="round"/></>}
    </svg>
  )
}
function Logo(){
  return (
    <svg width="42" height="42" viewBox="0 0 48 48" role="img" aria-label="Clean Current Weather logo" className="wx-icon" style={{filter:'drop-shadow(0 4px 10px rgba(2,20,40,0.3))'}}>
      <g className="wx-rays" style={{transformOrigin:'17px 16px'}}>
        {Array.from({length:8},(_,i)=>{ const a=i*Math.PI/4; return <line key={i} x1={17+11*Math.cos(a)} y1={16+11*Math.sin(a)} x2={17+15*Math.cos(a)} y2={16+15*Math.sin(a)} stroke="#ffd166" strokeWidth="2.6" strokeLinecap="round"/> })}
      </g>
      <circle cx="17" cy="16" r="8.5" fill="#ffd166"/><circle cx="17" cy="16" r="6" fill="#ffe29a"/>
      <path d={CLOUD} transform="translate(27 35.5) scale(0.31 0.3)" fill="#b9c9d8" opacity="0.8"/>
      <path d={CLOUD} transform="translate(27 33.5) scale(0.31 0.3)" fill="#f8fafc"/>
    </svg>
  )
}
function MoonPhase({iso,size=64}){
  const {phase,illumination,name}=moonInfo(iso)
  const rx=Math.max(0.01,Math.abs(Math.cos(2*Math.PI*phase))*42)
  const waxing=phase<0.5
  const outer=waxing?1:0
  const inner=waxing?(phase<0.25?0:1):(phase<0.75?0:1)
  const d=`M 50 8 A 42 42 0 0 ${outer} 50 92 A ${rx} 42 0 0 ${inner} 50 8 Z`
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={`${name} moon, ${Math.round(illumination*100)} percent illuminated`} className="wx-glow wx-icon">
      <circle cx="50" cy="50" r="42" fill="#2e3d52" stroke="rgba(255,255,255,0.25)" strokeWidth="1.5"/>
      <path d={d} fill="#f1f5f9"/>
    </svg>
  )
}
function Gauge({value,max,color,display,label,scale}){
  const frac=value==null?0:Math.min(1,Math.max(0,value/max))
  const angle=Math.PI*(1-frac)
  const nx=60+38*Math.cos(angle), ny=62-38*Math.sin(angle)
  return (
    <div className="gauge">
      <svg viewBox="0 0 120 78" className="gauge-svg" role="img" aria-label={`${display} ${label}`}>
        <path d="M 12 62 A 48 48 0 0 1 108 62" fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="11" strokeLinecap="round"/>
        <path d="M 12 62 A 48 48 0 0 1 108 62" fill="none" stroke={color} strokeWidth="11" strokeLinecap="round" strokeDasharray={`${Math.max(0.001,frac)*151} 151`}/>
        <line x1="60" y1="62" x2={nx} y2={ny} stroke="#fff" strokeWidth="2.5" strokeLinecap="round"/>
        <circle cx="60" cy="62" r="4.5" fill="#fff"/>
        <text x="10" y="76" fontSize="8.5" fill="var(--faint)">{scale[0]}</text>
        <text x="60" y="10" textAnchor="middle" fontSize="8.5" fill="var(--faint)">{scale[1]}</text>
        <text x="110" y="76" textAnchor="end" fontSize="8.5" fill="var(--faint)">{scale[2]}</text>
      </svg>
      <p className="gauge-value">{display}<span style={{color}}>{label}</span></p>
    </div>
  )
}
function Section({title,delay=0,bare=false,children}){
  return (
    <section className="wx-rise section" style={{animationDelay:`${delay}s`}}>
      <h2>{title}</h2>
      <div className={bare?'section-bare':'panel'}>{children}</div>
    </section>
  )
}
function worldPx(lat,lng,zoom){
  const scale=256*2**zoom
  const x=((lng+180)/360)*scale
  const latRad=Math.max(-85.0511,Math.min(85.0511,lat))*Math.PI/180
  const y=(1-Math.log(Math.tan(latRad)+1/Math.cos(latRad))/Math.PI)/2*scale
  return {x,y}
}
function tilesFor(left,top,width,height,tileSize,count){
  const tiles=[]
  const x0=Math.floor(left/tileSize), x1=Math.floor((left+width-1)/tileSize)
  const y0=Math.floor(top/tileSize), y1=Math.floor((top+height-1)/tileSize)
  for(let ty=y0;ty<=y1;ty++){
    if(ty<0||ty>=count)continue
    for(let tx=x0;tx<=x1;tx++){
      tiles.push({key:`${tx}-${ty}`,x:tx*tileSize,y:ty*tileSize,tx:((tx%count)+count)%count,ty})
    }
  }
  return tiles
}
function Radar({place}){
  const [frames,setFrames]=useState([])
  const [host,setHost]=useState('')
  const [index,setIndex]=useState(0)
  const [playing,setPlaying]=useState(true)
  const [readyKey,setReadyKey]=useState('')
  const baseZoom=8, radarZoom=7, viewW=1280, viewH=800
  const center=worldPx(place.latitude,place.longitude,baseZoom)
  const left=center.x-viewW/2, top=center.y-viewH/2
  const baseTiles=tilesFor(left,top,viewW,viewH,256,2**baseZoom)
  const radarTiles=tilesFor(left,top,viewW,viewH,512,2**radarZoom)
  const placeKey=`${place.latitude},${place.longitude}`
  const frame=frames[index]
  const radarUrl=(f,t,hostValue=host)=>`${hostValue}${f.path}/256/${radarZoom}/${t.tx}/${t.ty}/2/1_1.png`
  const preloadFrame=(f,hostValue=host)=>Promise.all(radarTiles.map((t)=>new Promise((resolve)=>{
    const img=new Image()
    img.onload=()=>resolve()
    img.onerror=()=>resolve()
    img.src=radarUrl(f,t,hostValue)
  })))
  useEffect(()=>{
    let cancelled=false
    fetch('https://api.rainviewer.com/public/weather-maps.json')
      .then((r)=>r.json())
      .then(async(data)=>{
        if(cancelled)return
        const all=[...(data.radar?.past||[]),...(data.radar?.nowcast||[])]
        const hostValue=data.host||'https://tilecache.rainviewer.com'
        const start=Math.max(0,(data.radar?.past?.length||1)-1)
        if(all[start])await preloadFrame(all[start],hostValue)
        if(cancelled)return
        setHost(hostValue)
        setFrames(all)
        setIndex(start)
        setReadyKey(placeKey)
      })
      .catch(()=>{})
    return ()=>{cancelled=true}
  },[placeKey])
  useEffect(()=>{
    if(!playing||frames.length<2||!host||readyKey!==placeKey)return
    let cancelled=false
    let timer
    const next=(index+1)%frames.length
    const started=Date.now()
    preloadFrame(frames[next]).then(()=>{
      if(cancelled)return
      timer=setTimeout(()=>{if(!cancelled)setIndex(next)},Math.max(0,750-(Date.now()-started)))
    })
    return ()=>{cancelled=true;clearTimeout(timer)}
  },[playing,frames,host,index,readyKey,placeKey])
  const radarReady=readyKey===placeKey
  return (
    <section className="wx-rise section" style={{animationDelay:'0.06s'}}>
      <h2>Live Radar</h2>
      <div className="panel radar-panel">
        <div className="radar-map">
          <svg className="radar-svg" viewBox={`${left} ${top} ${viewW} ${viewH}`} preserveAspectRatio="xMidYMid slice" role="img" aria-label={`Weather radar centered on ${place.placeName}`}>
            <g className="radar-base-layer">
              {baseTiles.map((t)=>(
                <image key={`base-${t.key}`} href={`https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/${baseZoom}/${t.ty}/${t.tx}`} x={t.x} y={t.y} width="256" height="256" preserveAspectRatio="none"/>
              ))}
            </g>
            {frame && (
              <g key={frame.path} className={`radar-precip-layer${radarReady?' is-ready':''}`}>
                {radarTiles.map((t)=>(
                  <image key={`radar-${t.key}`} href={radarUrl(frame,t)} x={t.x} y={t.y} width="512" height="512" preserveAspectRatio="none"/>
                ))}
              </g>
            )}
            <g className="radar-boundary-layer">
              {baseTiles.map((t)=>(
                <image key={`boundaries-${t.key}`} href={`https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/${baseZoom}/${t.ty}/${t.tx}`} x={t.x} y={t.y} width="256" height="256" preserveAspectRatio="none"/>
              ))}
            </g>
          </svg>
          <span className="radar-place">{place.placeName}</span>
          <span className="radar-dot" aria-hidden="true"/>
          <span className="radar-attribution">Esri, HERE, Garmin, © OpenStreetMap contributors</span>
          <div className="radar-controls">
            <button type="button" onClick={()=>setPlaying((p)=>!p)}>{playing?'Pause':'Play'}</button>
            <span>{frame&&radarReady?new Date(frame.time*1000).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}):'Loading radar…'}</span>
          </div>
        </div>
      </div>
    </section>
  )
}
function ComfortIcon({name}){
  const common={width:50,height:50,viewBox:'0 0 24 24',fill:'none',strokeWidth:1.6,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true}
  if(name==='droplet')return <svg {...common} className="wx-bob" stroke="#7dd3fc"><path d="M12 3c3.5 4.2 6 7.6 6 10.5a6 6 0 1 1-12 0C6 10.6 8.5 7.2 12 3Z"/></svg>
  if(name==='thermo')return <svg {...common} className="wx-thermo" stroke="#fdba74"><path d="M10 4a2 2 0 0 1 4 0v9.3a4.5 4.5 0 1 1-4 0Z"/><circle cx="12" cy="17.5" r="1.8" fill="#fdba74"/></svg>
  if(name==='umbrella')return <svg {...common} className="wx-sway" stroke="#bae6fd"><path d="M12 3a8 8 0 0 1 8 8H4a8 8 0 0 1 8-8Z"/><path d="M12 11v7a2.5 2.5 0 0 0 5 0"/></svg>
  if(name==='sunrise')return <svg {...common} className="wx-bob" stroke="#ffd166"><path d="M6 18a6 6 0 0 1 12 0"/><path d="M12 6V3M4.9 8.9 3 7M19.1 8.9 21 7M3 21h18M3 18h2M19 18h2"/></svg>
  if(name==='sun')return <svg {...common} className="wx-spin-slow" stroke="#fde047"><circle cx="12" cy="12" r="4"/>{Array.from({length:8},(_,i)=>{const a=i*Math.PI/4;return <line key={i} x1={12+6.5*Math.cos(a)} y1={12+6.5*Math.sin(a)} x2={12+9*Math.cos(a)} y2={12+9*Math.sin(a)}/>})}</svg>
  if(name==='gauge')return <svg {...common} className="wx-thermo" stroke="#5eead4"><path d="M4 15a8 8 0 1 1 16 0"/><path d="M12 15l4-5"/><circle cx="12" cy="15" r="1.4" fill="#5eead4"/></svg>
  return null
}
function WindCompass({deg}){
  return (
    <svg width="50" height="50" viewBox="0 0 40 40" role="img" aria-label={`Wind from ${dirFor(deg)}, ${Math.round(deg)} degrees`} className="wx-icon">
      <circle cx="20" cy="20" r="18.5" fill="rgba(255,255,255,0.08)" stroke="var(--line)" strokeWidth="1.2"/>
      <text x="20" y="9.5" textAnchor="middle" fontSize="7" fontWeight="700" fill="var(--ink)">N</text>
      <text x="34" y="22.5" textAnchor="middle" fontSize="6" fill="var(--faint)">E</text>
      <text x="20" y="36.5" textAnchor="middle" fontSize="6" fill="var(--faint)">S</text>
      <text x="6" y="22.5" textAnchor="middle" fontSize="6" fill="var(--faint)">W</text>
      <g style={{transform:`rotate(${deg}deg)`,transformOrigin:'20px 20px',transition:'transform 0.8s ease'}}>
        <polygon points="20,7 23.5,20 20,17.5 16.5,20" fill="var(--accent)"/>
        <polygon points="20,33 22.5,21 20,22.5 17.5,21" fill="rgba(255,255,255,0.45)"/>
      </g>
    </svg>
  )
}


function DayDetail({day,index,placeName,hours,alerts,nowTime,prevDay,nextDay,onBack,onSelect}){
  const [expandedWarning,setExpandedWarning]=useState(null)
  const warnings=warningsFor(day)
  const dayAlerts=alertsForDay(alerts,day.date)
  const hoursHaveWarnings=hours.some((h)=>hourWarnings(h,alerts).length>0)
  const peak=hours.reduce((best,h)=>(h.precipProb??0)>(best?.precipProb??-1)?h:best,hours[0])
  const daylightMins=day.sunrise&&day.sunset?minutesOf(day.sunset)-minutesOf(day.sunrise):null
  const moon=moonInfo(`${day.date}T12:00`)
  const uvMeta=uvInfo(day.uvMax)
  const summary=`${labelFor(day.weatherCode)} with a high of ${Math.round(day.highF)}° and a low of ${Math.round(day.lowF)}°.${peak&&(peak.precipProb??0)>=30?` Precipitation is most likely around ${hourLabel(peak.time)} at ${Math.round(peak.precipProb)}%.`:' Staying mostly dry.'}`
  const tiles=[
    {title:'Precipitation',big:day.precipProbMax!=null?`${Math.round(day.precipProbMax)}%`:'—',sub:day.precipAmountIn!=null&&day.precipAmountIn>0?`${day.precipAmountIn.toFixed(2)}″ of ${day.precipKind}`:'No accumulation expected'},
    {title:'Wind',big:day.windMaxMph!=null?`Up to ${Math.round(day.windMaxMph)} mph`:'—',sub:day.windGustMph!=null?`Gusts up to ${Math.round(day.windGustMph)} mph`:'—'},
    {title:'Humidity',big:day.humidity!=null?`${Math.round(day.humidity)}%`:'—',sub:'Daily average'},
    {title:'UV Index',big:day.uvMax!=null?`${Math.round(day.uvMax)} ${uvMeta.label}`:'—',sub:'Daily maximum'},
    {title:'Sunrise',big:timeLabel(day.sunrise),sub:dateLabel(day.date)},
    {title:'Sunset',big:timeLabel(day.sunset),sub:dateLabel(day.date)},
    {title:'Daylight',big:daylightMins!=null?`${Math.floor(daylightMins/60)}h ${daylightMins%60}m`:'—',sub:'Sunrise to sunset'},
    {title:'Moon',big:moon.name,sub:`${Math.round(moon.illumination*100)}% lit`}
  ]
  return (
    <main className="wx-rise day-detail">
      <button type="button" className="back-btn" onClick={onBack}>‹ Back to forecast</button>
      <section className="hero day-detail-hero">
        <p className="day-detail-place">◎ {placeName}</p>
        <h1>{index===0?'Today':fullDayLabel(day.date).split(',')[0]}</h1>
        <p className="day-detail-date">{fullDayLabel(day.date)}</p>
        <div className="hero-main">
          <WeatherIcon code={day.weatherCode} isDay size={150}/>
          <div className="day-detail-temps"><strong>{Math.round(day.highF)}°</strong><span> / {Math.round(day.lowF)}°</span></div>
        </div>
        <p className="hero-condition">{labelFor(day.weatherCode)}</p>
        <p className="day-detail-summary">{summary}</p>
        {dayAlerts.map((a,i)=>(
          <div key={i} className="alert-box">
            <strong>⚠ {a.event||'Weather alert'}</strong>
            {a.headline && <p>{a.headline}</p>}
            {a.ends && <p className="alert-until">Until {dateLabel(a.ends.slice(0,10))} at {timeLabel(a.ends.slice(0,16))}</p>}
          </div>
        ))}
        {warnings.length>0 && (
          <div className="warning-row">
            {warnings.map((w)=><span key={w} className="daily-warning">⚠ {w}</span>)}
          </div>
        )}
      </section>

      <section className="wx-rise section" style={{animationDelay:'0.08s'}}>
        <div className="section-head">
          <h2>Hour by Hour</h2>
          <span className="section-note">{dayLabel(day.date)} {dateLabel(day.date)}{hoursHaveWarnings?' · ⚠ tap for details':''}</span>
        </div>
        <div className="panel hourly-panel">
          <div className="hourly-scroll">
            <div className="hourly-row">
              {hours.map((h)=>{
                const isNow=nowTime&&h.time.slice(0,13)===nowTime.slice(0,13)
                const warnings=hourWarnings(h,alerts)
                return (
                  <div key={h.time} className={`hour-card${isNow?' hour-now':''}${warnings.length?' has-warning':''}${warnings[0]?.level==='danger'?' warning-danger':''}`}>
                    <span className="hour-time">{isNow?'Now':hourLabel(h.time)}</span>
                    <WeatherIcon code={h.weatherCode} isDay={h.isDay} size={64}/>
                    <span className="hour-condition">{labelFor(h.weatherCode)}</span>
                    <span className="hour-temp">{Math.round(h.tempF)}°</span>
                    <span className="hour-feels">Feels {Math.round(h.feelsLikeF)}°</span>
                    <div className="hour-precip-block">
                      <span className="hour-precip">💧 {Math.round(h.precipProb??0)}%</span>
                      <span className="hour-precip-track" aria-hidden="true">
                        <span className="hour-precip-fill" style={{width:`${Math.round(h.precipProb??0)}%`}}/>
                      </span>
                      <span className="hour-precip-note">{h.windMph!=null?`≋ ${Math.round(h.windMph)} mph`:' '}</span>
                    </div>
                    {hoursHaveWarnings && <HourWarning warnings={warnings} expanded={expandedWarning===h.time} onToggle={()=>setExpandedWarning(expandedWarning===h.time?null:h.time)}/>}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      <Section title="Day Details" delay={0.16}>
        <div className="detail-grid">
          {tiles.map((tile)=>(
            <div key={tile.title} className="detail-tile">
              <p className="detail-label">{tile.title}</p>
              <p className="detail-big">{tile.big}</p>
              <p className="detail-sub">{tile.sub}</p>
            </div>
          ))}
        </div>
      </Section>

      <div className="day-nav">
        {prevDay?<button type="button" onClick={()=>onSelect(prevDay.date)}>‹ {dayLabel(prevDay.date)} {dateLabel(prevDay.date)}</button>:<span/>}
        {nextDay?<button type="button" onClick={()=>onSelect(nextDay.date)}>{dayLabel(nextDay.date)} {dateLabel(nextDay.date)} ›</button>:<span/>}
      </div>
    </main>
  )
}

async function fetchWeather(place){
  const params=new URLSearchParams({
    latitude:String(place.latitude), longitude:String(place.longitude),
    current:'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m',
    hourly:'temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,is_day,uv_index,relative_humidity_2m,wind_speed_10m,wind_gusts_10m',
    daily:'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max,precipitation_sum,snowfall_sum,wind_speed_10m_max,wind_gusts_10m_max',
    temperature_unit:'fahrenheit', wind_speed_unit:'mph', precipitation_unit:'inch', timezone:'auto', forecast_days:'7'
  })
  const [wxRes,airRes,alertRes]=await Promise.all([
    fetch(`https://api.open-meteo.com/v1/forecast?${params}`),
    fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${place.latitude}&longitude=${place.longitude}&current=us_aqi&timezone=auto`).catch(()=>null),
    fetch(`https://api.weather.gov/alerts/active?point=${place.latitude},${place.longitude}`,{headers:{Accept:'application/geo+json'}}).catch(()=>null)
  ])
  if(!wxRes.ok) throw new Error('The weather didn’t load. Tap Retry to try again.')
  const wx=await wxRes.json()
  const air=airRes&&airRes.ok?await airRes.json().catch(()=>null):null
  const alertJson=alertRes&&alertRes.ok?await alertRes.json().catch(()=>null):null
  const alerts=(alertJson?.features??[]).map((f)=>f.properties).filter(Boolean)
    .map((p)=>({event:p.event,headline:p.headline,severity:p.severity,onset:p.onset||p.effective,ends:p.ends||p.expires}))
    .filter((a)=>a.event||a.headline)
  const c=wx.current
  const hourKey=c.time.slice(0,13)
  let start=wx.hourly.time.findIndex((t)=>t.slice(0,13)===hourKey)
  if(start<0)start=0
  const hourly=wx.hourly.time.slice(start,start+24).map((time,i)=>({
    time, tempF:wx.hourly.temperature_2m[start+i],
    feelsLikeF:wx.hourly.apparent_temperature?.[start+i]??wx.hourly.temperature_2m[start+i],
    precipProb:wx.hourly.precipitation_probability?.[start+i]??0, precipIn:wx.hourly.precipitation?.[start+i]??0,
    weatherCode:wx.hourly.weather_code[start+i], isDay:wx.hourly.is_day[start+i]===1,
    uv:wx.hourly.uv_index?.[start+i]??null,
    windMph:wx.hourly.wind_speed_10m?.[start+i]??null, windGustMph:wx.hourly.wind_gusts_10m?.[start+i]??null
  }))
  const dayHours={}
  wx.hourly.time.forEach((time,i)=>{
    const date=time.slice(0,10)
    ;(dayHours[date]=dayHours[date]||[]).push({
      time, tempF:wx.hourly.temperature_2m[i], feelsLikeF:wx.hourly.apparent_temperature?.[i]??wx.hourly.temperature_2m[i],
      precipProb:wx.hourly.precipitation_probability?.[i]??0, precipIn:wx.hourly.precipitation?.[i]??0,
      weatherCode:wx.hourly.weather_code[i], isDay:wx.hourly.is_day[i]===1,
      humidity:wx.hourly.relative_humidity_2m?.[i]??null, uv:wx.hourly.uv_index?.[i]??null,
      windMph:wx.hourly.wind_speed_10m?.[i]??null, windGustMph:wx.hourly.wind_gusts_10m?.[i]??null
    })
  })
  const humidityByDate={}
  wx.hourly.time.forEach((time,i)=>{ const date=time.slice(0,10); const v=wx.hourly.relative_humidity_2m?.[i]; if(v!=null){ (humidityByDate[date]=humidityByDate[date]||[]).push(v) } })
  const daily=wx.daily.time.map((date,i)=>({
    date, weatherCode:wx.daily.weather_code[i], highF:wx.daily.temperature_2m_max[i], lowF:wx.daily.temperature_2m_min[i],
    sunrise:wx.daily.sunrise[i], sunset:wx.daily.sunset[i], uvMax:wx.daily.uv_index_max?.[i],
    precipProbMax:wx.daily.precipitation_probability_max?.[i], precipAmountIn:wx.daily.precipitation_sum?.[i],
    precipKind:(wx.daily.snowfall_sum?.[i]??0)>0.1?'snow':'rain',
    windMaxMph:wx.daily.wind_speed_10m_max?.[i], windGustMph:wx.daily.wind_gusts_10m_max?.[i],
    humidity:humidityByDate[date]?humidityByDate[date].reduce((a,b)=>a+b,0)/humidityByDate[date].length:null
  }))
  return {
    placeName:place.placeName, latitude:place.latitude, longitude:place.longitude, timezone:wx.timezone,
    current:{ time:c.time, tempF:c.temperature_2m, feelsLikeF:c.apparent_temperature, humidity:c.relative_humidity_2m,
      isDay:c.is_day===1, precipitationIn:c.precipitation??0, weatherCode:c.weather_code, pressureHpa:c.pressure_msl,
      windMph:c.wind_speed_10m, windDirectionDeg:c.wind_direction_10m, windGustMph:c.wind_gusts_10m },
    hourly, daily, dayHours, alerts,
    uvNow:wx.hourly.uv_index?.[start]??null, uvMaxToday:daily[0]?.uvMax??null,
    aqi:air?.current?.us_aqi??null
  }
}

export default function App(){
  const [place,setPlace]=useState(DEFAULT_PLACE)
  const [data,setData]=useState(null)
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState(null)
  const [query,setQuery]=useState('')
  const [results,setResults]=useState(null)
  const [searching,setSearching]=useState(false)
  const [searchError,setSearchError]=useState(null)
  const [selectedDate,setSelectedDate]=useState(null)
  const [expandedHourWarning,setExpandedHourWarning]=useState(null)
  const requestId=useRef(0)

  const load=useCallback(async(nextPlace)=>{
    const id=++requestId.current
    setLoading(true); setError(null)
    try{
      const next=await fetchWeather(nextPlace)
      if(requestId.current!==id)return
      setData(next)
    }catch(e){
      if(requestId.current!==id)return
      setError(e.message||'The weather didn’t load. Tap Retry to try again.')
    }finally{
      if(requestId.current===id)setLoading(false)
    }
  },[])
  useEffect(()=>{ load(DEFAULT_PLACE) },[load])

  async function search(){
    const q=query.trim()
    if(q.length<2){ setSearchError('Type at least two letters of a city name.'); setResults(null); return }
    setSearching(true); setSearchError(null)
    try{
      const res=await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=en&format=json`)
      const json=await res.json()
      const found=(json.results||[]).map((r)=>({id:r.id,name:r.name,region:r.admin1,country:r.country,latitude:r.latitude,longitude:r.longitude}))
      setResults(found)
      if(found.length===0)setSearchError(`No places found for “${q}”.`)
    }catch{
      setResults(null); setSearchError('Place search failed. Try again.')
    }finally{ setSearching(false) }
  }
  function choose(result){
    const next={placeName:result.region?`${result.name}, ${result.region}`:result.name,latitude:result.latitude,longitude:result.longitude}
    setPlace(next); setResults(null); setQuery(''); setSelectedDate(null); load(next)
  }

  function openDay(date){ setSelectedDate(date); window.scrollTo(0,0) }
  function closeDay(){ setSelectedDate(null); window.scrollTo(0,0) }

  const current=data?.current
  const sky=current?skyFor(current.weatherCode,current.isDay):skyFor(0,true)
  const round=(v)=>Math.round(v)
  const uv=data?.uvNow??data?.uvMaxToday??null
  const uvMeta=uvInfo(uv), aqiMeta=aqiInfo(data?.aqi??null)
  const hourly=data?.hourly??[]
  const temps=hourly.map((h)=>h.tempF)
  const minTemp=temps.length?Math.min(...temps):0, maxTemp=temps.length?Math.max(...temps):1
  const maxPrecip=Math.max(...hourly.map((h)=>h.precipProb??0),0)
  const hourlyHasWarnings=hourly.some((h)=>hourWarnings(h,data?.alerts).length>0)
  const peakPrecip=hourly.reduce((best,h)=>(h.precipProb??0)>(best?.precipProb??-1)?h:best,hourly[0])
  const daily=data?.daily??[]
  const selectedIndex=daily.findIndex((d)=>d.date===selectedDate)
  const selectedDay=selectedIndex>=0?daily[selectedIndex]:null
  const dailyRange=daily.flatMap((d)=>[d.highF,d.lowF]).filter((v)=>v!=null)
  const rangeMin=Math.min(...dailyRange,0)-4, rangeMax=Math.max(...dailyRange,1)+4
  const dx=(i)=>44+i/Math.max(1,daily.length-1)*512
  const dy=(v)=>158-(v-rangeMin)/Math.max(1,rangeMax-rangeMin)*118
  const highPts=daily.map((d,i)=>d.highF!=null?{x:dx(i),y:dy(d.highF),d}:null).filter(Boolean)
  const lowPts=daily.map((d,i)=>d.lowF!=null?{x:dx(i),y:dy(d.lowF),d}:null).filter(Boolean)
  const sunrise=daily[0]?.sunrise??'', sunset=daily[0]?.sunset??''
  const daylight=sunrise&&sunset?minutesOf(sunset)-minutesOf(sunrise):null
  const sunFrac=sunrise&&sunset&&daylight>0&&current?Math.min(1,Math.max(0,(minutesOf(current.time)-minutesOf(sunrise))/daylight)):0
  const sunAngle=Math.PI*(1-sunFrac)
  const sunX=160+128*Math.cos(sunAngle), sunY=158-128*Math.sin(sunAngle)
  const moon=current?moonInfo(current.time):null
  const glance=current?`${labelFor(current.weatherCode)} and ${round(current.tempF)}° now${peakPrecip&&(peakPrecip.precipProb??0)>=30?`, precipitation likely around ${hourLabel(peakPrecip.time)}`:', staying mostly dry'}${daily[1]?.highF!=null?`, ${dayLabel(daily[1].date)} up to ${round(daily[1].highF)}°`:''}.`:''

  return (
    <div className="page" style={{background:sky}}>
      <div className="container">
        <header className="header">
          <div className="brand"><Logo/><span>Clean Current Weather</span></div>
          <div className="search-wrap">
            <div className="search-box">
              <span className="search-icon" aria-hidden="true">⌕</span>
              <input value={query} onChange={(e)=>setQuery(e.target.value)} onKeyDown={(e)=>{if(e.key==='Enter')search()}} placeholder="Search a city" aria-label="Search a city"/>
              {query && <button type="button" aria-label="Clear search" className="clear-btn" onClick={()=>{setQuery('');setResults(null);setSearchError(null)}}>×</button>}
              <button type="button" className="go-btn" onClick={search} disabled={searching}>{searching?'…':'Go'}</button>
            </div>
            {(results!==null||searchError) && (
              <div className="search-results">
                {searchError && <p className="search-error">{searchError}</p>}
                {results?.map((r)=>(
                  <button key={r.id} type="button" onClick={()=>choose(r)}>
                    <span className="pin" aria-hidden="true">◎</span>
                    <span>{r.name}{r.region?<span className="muted">, {r.region}</span>:null}{r.country?<span className="faint"> · {r.country}</span>:null}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </header>

        {loading && !data && (
          <div className="loading" aria-live="polite">
            <p><span className="spinner" aria-hidden="true"/>Loading weather for {place.placeName}…</p>
            <div className="wx-skeleton skeleton-hero"/><div className="wx-skeleton skeleton-panel"/>
          </div>
        )}
        {error && !data && (
          <div className="error-card">
            <h1>{place.placeName}</h1><p>{error}</p>
            <button type="button" onClick={()=>load(place)}>↻ Retry</button>
          </div>
        )}

        {data && current && !selectedDay && (
          <main>
            <section className="wx-rise hero">
              <div className="hero-place">
                <span aria-hidden="true">◎</span>
                <h1>{data.placeName}</h1>
                <span className="hero-time">· {timeLabel(current.time)} local</span>
                <button type="button" onClick={()=>load(place)} disabled={loading} aria-label="Refresh weather" className="refresh-btn">
                  <span className={loading?'spin':''}>↻</span>
                </button>
              </div>
              <div className="hero-main">
                <WeatherIcon code={current.weatherCode} isDay={current.isDay} size={150}/>
                <div className="hero-temp"><span>{round(current.tempF)}</span><span className="hero-unit">°F</span></div>
              </div>
              <p className="hero-condition">{labelFor(current.weatherCode)}</p>
              <p className="hero-feels">Feels like {round(current.feelsLikeF)}°{daily[0]?.highF!=null&&daily[0]?.lowF!=null?` · ${dayLabel(daily[0].date)} H ${round(daily[0].highF)}° / L ${round(daily[0].lowF)}°`:''}</p>
              {(data.alerts??[]).slice(0,2).map((a,i)=>(
                <div key={i} className="alert-box">
                  <strong>⚠ {a.event||'Weather alert'}</strong>
                  {a.headline && <p>{a.headline}</p>}
                </div>
              ))}
            </section>

            <Section title="At a Glance" delay={0.04} bare>
              <p className="glance">{glance}</p>
            </Section>

            <Radar place={place}/>

            <section className="wx-rise section" style={{animationDelay:'0.08s'}}>
              <div className="section-head">
                <h2>Hourly</h2>
                <span className="section-note">{round(minTemp)}°–{round(maxTemp)}° · {maxPrecip>0?`precipitation peaks at ${round(maxPrecip)}%`:'dry'}{hourlyHasWarnings?' · ⚠ tap for details':''}</span>
              </div>
              <div className="panel hourly-panel">
                <div className="hourly-scroll">
                  <div className="hourly-row">
                    {hourly.map((h,i)=>{
                      const precip=Math.round(h.precipProb??0)
                      const peak=precip>0&&precip===Math.round(maxPrecip)
                      const warnings=hourWarnings(h,data.alerts)
                      return (
                        <div key={h.time} className={`hour-card${i===0?' hour-now':''}${warnings.length?' has-warning':''}${warnings[0]?.level==='danger'?' warning-danger':''}`}>
                          <span className="hour-time">{hourLabel(h.time)}</span>
                          <WeatherIcon code={h.weatherCode} isDay={h.isDay} size={64}/>
                          <span className="hour-condition">{labelFor(h.weatherCode)}</span>
                          <span className="hour-temp">{round(h.tempF)}°</span>
                          <div className="hour-precip-block">
                            <span className="hour-precip">💧 {precip}%</span>
                            <span className="hour-precip-track" aria-hidden="true">
                              <span className="hour-precip-fill" style={{width:`${precip}%`}}/>
                            </span>
                            <span className={`hour-precip-note${peak?' is-peak':''}`}>{peak?'Peak':precip===0?'Dry':' '}</span>
                          </div>
                          {hourlyHasWarnings && <HourWarning warnings={warnings} expanded={expandedHourWarning===h.time} onToggle={()=>setExpandedHourWarning(expandedHourWarning===h.time?null:h.time)}/>}
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            </section>

            <Section title="Daily Highs and Lows" delay={0.2}>
              <div className="legend">
                <span><span className="legend-line high-line"/>High</span>
                <span><span className="legend-line low-line"/>Low</span>
                <span><span className="legend-dot"/>Now, {round(current.tempF)}°</span>
              </div>
              <svg viewBox="0 0 600 205" className="chart chart-narrow daily-chart" role="img" aria-label="Daily highs and lows">
                <path d={smoothPath(highPts)} fill="none" stroke="#fb923c" strokeWidth="1.75" strokeLinecap="round"/>
                <path d={smoothPath(lowPts)} fill="none" stroke="#7dd3fc" strokeWidth="1.75" strokeLinecap="round"/>
                {highPts.map((p)=>(<g key={`h${p.d.date}`}><circle cx={p.x} cy={p.y} r="3.5" fill="#fb923c" stroke="#fff" strokeWidth="1.5"/><text x={p.x} y={p.y-11} textAnchor="middle" fontSize="13" fontWeight="700" fill="#fdba74">{round(p.d.highF)}°</text></g>))}
                {lowPts.map((p)=>(<g key={`l${p.d.date}`}><circle cx={p.x} cy={p.y} r="3.5" fill="#7dd3fc" stroke="#fff" strokeWidth="1.5"/><text x={p.x} y={p.y+23} textAnchor="middle" fontSize="13" fontWeight="700" fill="#bae6fd">{round(p.d.lowF)}°</text></g>))}
                <circle cx={dx(0)} cy={dy(current.tempF)} r="5" fill="#fff" stroke="#475569" strokeWidth="2"/>
                <text x={dx(0)} y={dy(current.tempF)-12} textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#fff">{round(current.tempF)}°</text>
                {daily.map((d,i)=><text key={d.date} x={dx(i)} y="198" textAnchor="middle" fontSize="13" fill="var(--muted)">{dayLabel(d.date)}</text>)}
                {daily.map((d,i)=><rect key={`hit${d.date}`} x={dx(i)-42} y="0" width="84" height="205" fill="transparent" style={{cursor:'pointer'}} onClick={()=>openDay(d.date)}><title>{`${dayLabel(d.date)} ${dateLabel(d.date)} details`}</title></rect>)}
              </svg>
            </Section>

            <section className="wx-rise section" style={{animationDelay:'0.24s'}}>
              <div className="section-head">
                <h2>Daily</h2>
                <span className="section-note">Swipe sideways · tap a day</span>
              </div>
              <div className="daily-scroll">
                <div className="daily-tiles">
                  {daily.map((d,i)=>{
                    const prob=d.precipProbMax==null?null:Math.round(d.precipProbMax)
                    const precipText=prob==null?null:prob===0?'Dry':`${prob}%${d.precipAmountIn!=null?` · ${d.precipAmountIn.toFixed(2)}″ ${d.precipKind}`:''}`
                    const windText=d.windGustMph!=null&&d.windGustMph>=35?`Gusts ${Math.round(d.windGustMph)} mph`:d.windMaxMph!=null?`Up to ${Math.round(d.windMaxMph)} mph`:null
                    const warnings=warningsFor(d)
                    const dayAlerts=alertsForDay(data.alerts,d.date)
                    const alertChips=[...dayAlerts.map((a)=>a.event||'Weather alert'),...warnings]
                    return (
                      <button key={d.date} type="button" className={`daily-tile${i===0?' daily-tile-today':''}`} onClick={()=>openDay(d.date)} aria-label={`${i===0?'Today':dayLabel(d.date)} ${dateLabel(d.date)} details`}>
                        <span className="daily-tile-day">{i===0?'Today':dayLabel(d.date)}</span>
                        <span className="daily-tile-date">{i===0?`${dayLabel(d.date)} ${dateLabel(d.date)}`:dateLabel(d.date)}</span>
                        <WeatherIcon code={d.weatherCode} isDay size={68}/>
                        <span className="daily-tile-condition">{labelFor(d.weatherCode)}</span>
                        <span className="daily-tile-temps">{d.lowF!=null&&d.highF!=null?<><strong>{round(d.highF)}°</strong><span> / {round(d.lowF)}°</span></>:<span>now {round(current.tempF)}°</span>}</span>
                        <span className="daily-tile-meta">
                          {precipText && <span>☂ {precipText}</span>}
                          {windText && <span>≋ {windText}</span>}
                          {d.humidity!=null && <span>💧 {Math.round(d.humidity)}% humidity</span>}
                        </span>
                        {alertChips.length>0 && (
                          <span className="daily-tile-warnings">
                            {alertChips.slice(0,2).map((w,j)=><span key={`${w}-${j}`} className="daily-warning">⚠ {w}</span>)}
                            {alertChips.length>2 && <span className="daily-warning">⚠ +{alertChips.length-2} more</span>}
                          </span>
                        )}
                        <span className="daily-tile-details">Details ›</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </section>

            <Section title="Sunrise and Sunset" delay={0.28}>
              {sunrise&&sunset&&daylight>0 && (
                <div className="sun-row">
                  <div className="sun-arc">
                    <svg viewBox="0 0 320 196" className="chart" role="img" aria-label={`Sun position: ${Math.round(sunFrac*100)} percent of the way from sunrise ${timeLabel(sunrise)} to sunset ${timeLabel(sunset)}`}>
                      <defs>
                        <linearGradient id="sunArcFill" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="#f59e0b"/><stop offset="55%" stopColor="#ffd166"/><stop offset="100%" stopColor="#fb923c"/>
                        </linearGradient>
                      </defs>
                      <path d="M 32 158 A 128 128 0 0 1 288 158" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="14" strokeLinecap="round"/>
                      <path d="M 32 158 A 128 128 0 0 1 288 158" fill="none" stroke="url(#sunArcFill)" strokeWidth="14" strokeLinecap="round" strokeDasharray={`${Math.max(0.001,sunFrac)*Math.PI*128} ${Math.PI*128}`}/>
                      <line x1="14" y1="158" x2="306" y2="158" stroke="var(--line)" strokeWidth="2" strokeLinecap="round" strokeDasharray="1 6"/>
                      <circle cx="32" cy="158" r="3.5" fill="#fff" opacity="0.8"/>
                      <circle cx="288" cy="158" r="3.5" fill="#fff" opacity="0.8"/>
                      <g transform={`translate(${sunX} ${sunY})`}>
                        <g className="wx-bob">
                          <circle r="13" fill={(sunFrac<=0||sunFrac>=1)?'#cbd5e1':'#ffd166'} opacity={(sunFrac<=0||sunFrac>=1)?0.55:1} stroke="#fff" strokeWidth="2" style={(sunFrac<=0||sunFrac>=1)?undefined:{filter:'drop-shadow(0 0 10px rgba(255,209,102,0.9))'}}/>
                          <circle r="7.5" fill={(sunFrac<=0||sunFrac>=1)?'#e2e8f0':'#ffe29a'} opacity={(sunFrac<=0||sunFrac>=1)?0.55:1}/>
                        </g>
                      </g>
                      <text x="32" y="174" textAnchor="middle" fontSize="10" fontWeight="600" fill="var(--muted)">Sunrise</text>
                      <text x="32" y="188" textAnchor="middle" fontSize="11.5" fill="var(--ink)">{timeLabel(sunrise)}</text>
                      <text x="288" y="174" textAnchor="middle" fontSize="10" fontWeight="600" fill="var(--muted)">Sunset</text>
                      <text x="288" y="188" textAnchor="middle" fontSize="11.5" fill="var(--ink)">{timeLabel(sunset)}</text>
                    </svg>
                  </div>
                  <div className="moon-col">
                    <MoonPhase iso={current.time} size={64}/>
                    <span className="moon-name">{moon?.name}</span>
                    <span className="moon-lit">{Math.round((moon?.illumination??0)*100)}% lit</span>
                  </div>
                </div>
              )}
            </Section>

            <Section title="UV and Air Quality" delay={0.36}>
              <div className="gauge-grid">
                <div>
                  <p className="gauge-title">☀ UV index</p>
                  <Gauge value={uv} max={11} color={uvMeta.color} display={uv!=null?String(Math.round(uv)):'—'} label={uvMeta.label} scale={['0','5','11+']}/>
                </div>
                <div>
                  <p className="gauge-title">≋ Air quality (US AQI)</p>
                  <Gauge value={data.aqi} max={300} color={aqiMeta.color} display={data.aqi!=null?String(Math.round(data.aqi)):'—'} label={aqiMeta.label} scale={['0','150','300']}/>
                </div>
              </div>
            </Section>

            <section className="wx-rise section" style={{animationDelay:'0.4s'}}>
              <h2>Current Comfort</h2>
              <div className="panel comfort-panel">
                <div className="comfort-grid">
                  {[
                    {title:'Humidity',icon:<ComfortIcon name="droplet"/>,big:`${Math.round(current.humidity)}%`,sub:comfortFor(current.feelsLikeF)},
                    {title:'Feels Like',icon:<ComfortIcon name="thermo"/>,big:`${round(current.feelsLikeF)}°`,sub:`Actual ${round(current.tempF)}°`},
                    {title:'Precipitation',icon:<ComfortIcon name="umbrella"/>,big:`${Math.round(daily[0]?.precipProbMax??0)}%`,sub:`${current.precipitationIn.toFixed(2)}″ this hour`},
                    {title:'Condition',icon:<WeatherIcon code={current.weatherCode} isDay={current.isDay} size={54}/>,big:labelFor(current.weatherCode),sub:timeLabel(current.time)},
                    {title:'Daylight',icon:<ComfortIcon name="sunrise"/>,big:daylight!=null?`${Math.floor(daylight/60)}h ${daylight%60}m`:'—',sub:sunrise&&sunset?`${timeLabel(sunrise)} – ${timeLabel(sunset)}`:'—'},
                    {title:'Wind',icon:<WindCompass deg={current.windDirectionDeg}/>,big:`${dirFor(current.windDirectionDeg)} ${Math.round(current.windMph)} mph`,sub:current.windGustMph!=null?`Gusts ${Math.round(current.windGustMph)} mph`:`${Number(current.windDirectionDeg.toFixed(1))}°`},
                    {title:'UV Index',icon:<ComfortIcon name="sun"/>,big:uv!=null?`${Math.round(uv)} ${uvMeta.label}`:'—',sub:data.uvMaxToday!=null?`High ${Math.round(data.uvMaxToday)} today`:' '},
                    {title:'Pressure',icon:<ComfortIcon name="gauge"/>,big:current.pressureHpa!=null?`${Math.round(current.pressureHpa)} hPa`:'—',sub:current.pressureHpa!=null?(current.pressureHpa>=1022?'High pressure':current.pressureHpa<=1005?'Low pressure':'Steady'):' '}
                  ].map((tile)=>(
                    <div key={tile.title} className="comfort-tile">
                      <p className="comfort-title">{tile.title}</p>
                      <div className="comfort-icon">{tile.icon}</div>
                      <p className="comfort-big">{tile.big}</p>
                      <p className="comfort-sub">{tile.sub}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <footer className="footer">
              <p>Weather data · {data.latitude.toFixed(4)}, {data.longitude.toFixed(4)}{data.timezone?` · ${data.timezone.replace(/_/g,' ')}`:''}</p>
              <p><a href="https://www.rainviewer.com/api/weather-maps-api.html" target="_blank" rel="noopener">Weather Maps API</a></p>
            </footer>
          </main>
        )}

        {data && current && selectedDay && (
          <DayDetail
            day={selectedDay}
            index={selectedIndex}
            placeName={data.placeName}
            hours={data.dayHours?.[selectedDay.date]??[]}
            alerts={data.alerts??[]}
            nowTime={current.time}
            prevDay={daily[selectedIndex-1]??null}
            nextDay={daily[selectedIndex+1]??null}
            onBack={closeDay}
            onSelect={openDay}
          />
        )}
      </div>
    </div>
  )
}
