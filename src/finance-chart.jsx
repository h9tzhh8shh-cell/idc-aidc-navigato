import { useId, useLayoutEffect, useRef, useState } from 'react';
import { change, decimal, isRate, labelFor, measure, rangeName } from './domain/finance.js';

export function chartScale(values, key, bars) {
  const maxAbs=Math.max(...values.map(Math.abs));
  const divisor=isRate(key)||key==='eps'?1:maxAbs>=1e8?1e8:maxAbs>=1e4?1e4:1;
  const unit=isRate(key)?'%':key==='eps'?'元/股':divisor===1e8?'亿元':divisor===1e4?'万元':'元';
  const nums=values.map(n=>n/divisor);
  if (bars) nums.push(0);
  const min=Math.min(...nums), max=Math.max(...nums);
  const span=(max-min || Math.abs(max)*.25 || 1);
  const base=10**Math.floor(Math.log10(span/4));
  const step=base*[1,1.5,2,2.5,3,4,5,6,8,10].find(n=>n*base>=span/4);
  const lo=Math.floor((min-(min===max?span/2:0))/step);
  const hi=Math.ceil((max+(min===max?span/2:0))/step);
  const ticks=Array.from({length:hi-lo+1},(_,i)=>Number(((lo+i)*step).toPrecision(10)));
  return {unit,divisor,ticks};
}

function valueLabel(n,divisor,key) {
  if (key==='eps') return measure(key,n)[0];
  if (n && divisor>1 && Math.abs(n/divisor)<.005) return measure('',n).join('').replace(/元$/,'');
  return decimal(n/divisor);
}

export function useChartWidth() {
  const container=useRef(null);
  const [width,setWidth]=useState(0);
  useLayoutEffect(()=>{
    const box=container.current;
    setWidth(box.clientWidth);
    const observer=new ResizeObserver(()=>setWidth(box.clientWidth));
    observer.observe(box);
    return ()=>observer.disconnect();
  },[]);
  return [container,width];
}

export function linePath(points,rows) {
  return points.map((p,i)=>{
    if (!p) return '';
    const separate=rows[i].id==='gds' && rows[i-1]?.period<'2024Q4' && rows[i].period>='2024Q4';
    return (points[i-1] && !separate?'L':'M')+p.join(',');
  }).join(' ');
}

export function FinanceChart({ rows, single, metric, bars=false }) {
  const [container,width]=useChartWidth();
  const id=useId();
  const [active,setActive]=useState(null);
  const keys=bars?['ocf','capex']:[metric];
  const values=rows.flatMap(r=>keys.map(k=>r.values[k])).filter(Number.isFinite);
  if (!values.length) return <div className="fin-snapshot" ref={container}><p>该期间没有同口径的披露数据。</p></div>;
  if (!bars && values.length===1) return <div className="fin-snapshot" ref={container}>
    <strong>{measure(metric,values[0]).join('')}</strong>
    <p>截至本期只有一个同口径数据点，暂不绘制趋势。</p>
  </div>;
  const {unit,divisor,ticks}=chartScale(values,keys[0],bars);
  const left=Math.max(38,...ticks.map(t=>String(t).length*7+12));
  const height=width<500?198:220, bottom=height-46, top=26;
  const space=(width-left-3)/rows.length;
  const x=i=>left+space*(i+.5);
  const y=n=>bottom-(bottom-top)*(n/divisor-ticks[0])/(ticks.at(-1)-ticks[0]);
  const bw=Math.min(21,space*.32);
  const selected=rows[active];
  const idCode=rows[0].id;
  const inset=space<38;
  const fillBase=ticks[0]<0?y(Math.min(0,ticks.at(-1)*divisor)):bottom;
  const points=rows.map((r,i)=>r.values[metric]==null?null:[x(i),y(r.values[metric])]);
  const path=linePath(points,rows);
  const describe=r=>keys.map(k=>labelFor(idCode,k)+' '+measure(k,r.values[k]).join('')).join('，');
  return <div ref={container} className="fin-plot" role="group" aria-label={bars?'经营现金流与购建支出对比':labelFor(idCode,metric)+'趋势'}
    onPointerLeave={()=>setActive(null)} onBlur={()=>setActive(null)} onKeyDown={e=>{if(e.key==='Escape') setActive(null);}}>
    {width>0 && <>
      <svg width={width} height={height} aria-hidden="true">
        <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="var(--fin-blue)" stopOpacity=".17"/><stop offset="1" stopColor="var(--fin-blue)" stopOpacity=".015"/>
        </linearGradient></defs>
        <text x={left-10} y={11} textAnchor="end">{unit}</text>
        {ticks.map(t=><g key={t}>
          <line x1={left} y1={y(t*divisor)} x2={width-2} y2={y(t*divisor)} stroke={t===0?'#a9b9ce':'#dde5ef'} strokeDasharray={t===0?'':'3 4'}/>
          <text x={left-10} y={y(t*divisor)+4} textAnchor="end">{t}</text>
        </g>)}
        {selected && <line x1={x(active)} x2={x(active)} y1={top-5} y2={bottom} stroke="#8eafe8" strokeDasharray="4 3"/>}
        {!bars && <>
          {points.every(Boolean) && !path.includes(' M') && <path d={path+' L'+x(rows.length-1)+','+fillBase+' H'+x(0)+' Z'} fill={'url(#'+id+')'}/>}
          <path d={path} fill="none" stroke="var(--fin-blue)" strokeWidth="2.7" strokeLinejoin="round"/>
        </>}
        {rows.map((r,i)=>{
          const year=r.period.slice(0,4), last=i===rows.length-1, focus=selected?i===active:last;
          const date=single?year.slice(2)+r.period.slice(4):year;
          const point=points[i];
          const below=point && point[1]>top+20 && (point[1]>(points[i-1]?.[1]??point[1]-1) && point[1]>(points[i+1]?.[1]??point[1]-1));
          const label=point && valueLabel(r.values[metric],divisor,metric);
          const show=last || space>=Math.max(36,(label?.length||0)*7+7) || (rows.length-1-i)%2===0 && space*2>(label?.length||0)*7+8;
          return <g key={r.period} textAnchor="middle">
            {(last || !inset || (rows.length-1-i)%2===0) && <text x={x(i)} y={height-7} className={focus?'current':''}>{date}</text>}
            {bars ? keys.map((k,j)=>{
              const n=r.values[k];
              if (!Number.isFinite(n)) return null;
              const yEnd=y(n), cx=x(i)+(j?1:-1)*(bw+3)/2;
              return <g key={k}>
                <rect x={cx-bw/2} y={Math.min(yEnd,y(0))} width={bw} height={Math.abs(yEnd-y(0))} rx="3" fill={j?'var(--fin-capex)':'var(--fin-blue)'} opacity={focus?1:.83}/>
                {space>=96 && Math.abs(n/divisor)<1000 && (!n || Math.abs(n/divisor)>=.05) && <text x={cx+(j?6:-6)} y={yEnd+(n<0?14:-7)} className="bar-value">{decimal(n/divisor,1)}</text>}
              </g>;
            }) : points[i] && <>
              {focus && <circle cx={x(i)} cy={points[i][1]} r="10" fill="var(--fin-blue)" opacity=".13"/>}
              <circle cx={x(i)} cy={points[i][1]} r={focus?5:3.8} fill={focus?'var(--fin-blue)':'white'} stroke={focus?'white':'var(--fin-blue)'} strokeWidth="2"/>
              {show && <text className={focus?'value current':'value'} x={Math.max(left+label.length*3.2,Math.min(x(i),width-label.length*3.65-3))} y={point[1]+(below?19:-12)}>{label}</text>}
            </>}
          </g>;
        })}
      </svg>
      {rows.map((r,i)=><button key={r.period} style={{left:left+i*space,width:space}} aria-label={rangeName(r.period,single)+'，'+describe(r)}
        onPointerMove={e=>{if(e.pointerType==='mouse' && active!==i) setActive(i);}} onClick={()=>setActive(i)} onFocus={()=>setActive(i)}/>)}
      {selected && <div role="tooltip" className="fin-tooltip" style={{left:Math.max(0,Math.min(width-212,x(active)+(x(active)>width/2?-222:10)))}}>
        <strong>{rangeName(selected.period,single)}</strong>
        {keys.map(k=><div key={k}><span>{labelFor(idCode,k)}</span><b>{measure(k,selected.values[k]).join('')}</b></div>)}
        {bars ? <div><span>两项差额</span><b>{measure('',selected.values.surplus).join('')}</b></div> :
          <div><span>同比</span><b>{change(selected,metric)[0]}</b></div>}
      </div>}
    </>}
  </div>;
}
