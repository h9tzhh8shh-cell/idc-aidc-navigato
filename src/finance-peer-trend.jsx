import { useState } from 'react';
import { IconChevronDown } from '@tabler/icons-react';
import { change, comparableRows, isUS, money, quarter, rangeName } from './domain/finance.js';
import { headings, universes } from './domain/finance-comparison.js';
import { chartScale, linePath, useChartWidth } from './finance-chart.jsx';

const colors=['#205dec','#009d92','#d58a20','#7953c8','#bd466e','#43884b','#47577b','#079cc9'];
const metrics=Object.keys(headings).filter(k=>!k.endsWith('YoY'));

function Lines({entries,period,single,metric}) {
  const [ref,width]=useChartWidth(),[hover,setHover]=useState(null),[hidden,setHidden]=useState([]);
  const series=entries.map(({company,rows},i)=>({company,color:colors[i],rows:comparableRows(rows,period,single)}));
  const periods=Array.from(new Set(series.flatMap(s=>s.rows.map(r=>r.period)))).sort();
  const active=hover ?? periods.length-1;
  const visible=series.filter(s=>!hidden.includes(s.company.id));
  const values=visible.flatMap(s=>s.rows.map(r=>r.values[metric])).filter(Number.isFinite);
  const {unit,ticks,divisor}=chartScale(values.length?values:[0],metric,false);
  const left=Math.max(40,...ticks.map(t=>String(t).length*7+12));
  const height=width<490?206:236, bottom=height-30, top=31;
  const step=(width-left-6)/periods.length;
  const x=i=>left+step*(i+.5);
  const y=n=>bottom-(bottom-top)*(n/divisor-ticks[0])/(ticks.at(-1)-ticks[0]);
  const describe=p=>visible.map(s=>s.company.name+' '+money(s.rows.find(r=>r.period===p)?.values[metric],metric)).join('，');
  function toggle(id) {
    setHidden(hidden.includes(id)?hidden.filter(i=>i!==id):[...hidden,id]);
  }
  return <div className="peer-visual">
    <div ref={ref} className="fin-plot peer-lines" role="group" aria-label={headings[metric]+'多公司走势'}
      onPointerLeave={()=>setHover(null)} onBlur={()=>setHover(null)} onKeyDown={e=>{if (e.key==='Escape') setHover(null);}}>
      {periods.length<2 || !values.length ? <div className="fin-snapshot">{values.length?'仅有一个报告期，暂不绘制趋势。':'当前选择没有同口径数据。'}</div>:width>0 && <>
        <svg width={width} height={height} aria-hidden="true">
          <text x={left-10} y={13} textAnchor="end">{unit}</text>
          {ticks.map(t=><g key={t}>
            <line x1={left} y1={y(t*divisor)} x2={width-2} y2={y(t*divisor)} stroke={t===0?'#a9b9ce':'#dde5ef'} strokeDasharray={t===0?'':'3 4'}/>
            <text x={left-10} y={y(t*divisor)+4} textAnchor="end">{t}</text>
          </g>)}
          <line x1={x(active)} x2={x(active)} y1={top-7} y2={bottom} stroke="#adc1e0" strokeDasharray="4 3"/>
          {periods.map((p,i)=>(step>=39 || (periods.length-i)%2) ? <text key={p} textAnchor="middle" x={x(i)} y={height-6}
            className={active===i?'current':''}>{single?p.slice(2):p.slice(0,4)}</text>:null)}
          {visible.map(({company,color,rows})=>{
            const points=rows.map(r=>r.values[metric]==null?null:[x(periods.indexOf(r.period)),y(r.values[metric])]);
            return <g key={company.id}>
              <path d={linePath(points,rows)} strokeWidth="2.6" fill="none" stroke={color} strokeLinejoin="round"/>
              {points.map((p,i)=>p && <circle key={i} cx={p[0]} cy={p[1]} r={rows[i].period===periods[active]?5.5:3.7} stroke="white" strokeWidth="1.6" fill={color}/>)}
            </g>;
          })}
        </svg>
        {periods.map((p,i)=><button key={p} style={{left:left+i*step,width:step}}
          aria-label={rangeName(p,single)+'，'+describe(p)} onPointerMove={e=>{if (e.pointerType==='mouse') setHover(i);}}
          onClick={()=>setHover(i)} onFocus={()=>setHover(i)}/>)}
      </>}
    </div>
    <div className="peer-legend">
      <p><strong>{rangeName(periods[active],single)}</strong><span>同比</span></p>
      {series.map(({company,color,rows})=>{
        const row=rows.find(r=>r.period===periods[active]);
        const [delta,dir]=row?change(row,metric):['—',''];
        const show=!hidden.includes(company.id);
        return <button key={company.id} aria-pressed={show} disabled={show && visible.length===1}
          onClick={()=>toggle(company.id)} title={(show?'隐藏':'显示')+company.name+'趋势线'}>
          <span><i style={{background:color}}/>{company.name}</span>
          <b>{money(row?.values[metric],metric)}</b><span className={dir}>{delta}</span>
        </button>;
      })}
      <p className="fin-note">点公司名显隐曲线，点图中日期查看当期数值。</p>
    </div>
  </div>;
}

export function PeerTrend({entries,period,single,initialGroup,matches,initialMetric}) {
  const groups=[...universes,{name:'全部 A 股',ids:[...universes[0].ids,...universes[1].ids]}];
  if (matches) for (const rows of matches) groups.push({
    name:'筛选结果 · '+(isUS(rows[0].id)?'美股':'A 股'),ids:rows.map(r=>r.id),
  });
  const [group,setGroup]=useState(matches?4:initialGroup);
  const [picked,setPicked]=useState(initialMetric);
  const selected=groups[group] || groups[4] || groups[initialGroup];
  const related=selected.ids.map(id=>entries.find(x=>x.company.id===id)).filter(t=>t?.rows.some(r=>r.period===period));
  const options=metrics.filter(k=>related.some(t=>t.rows.some(r=>r.period<=period && r.values[k]!=null)));
  const metric=options.includes(picked)?picked:'profit';
  const revised=related.some(t=>t.rows.some(r=>r.period===period && r.previous && r.prior?.[metric]!=null && r.prior[metric]!==r.previous.values[metric]));
  return <section className="fin-card peer-trend">
    <div className="fin-title">
      <h2>同行走势</h2>
      <div className="fin-actions">
        <label className="fin-select fin-choice">{selected.name}<IconChevronDown size={15}/>
          <select aria-label="选择走势公司组" value={groups.indexOf(selected)} onChange={e=>setGroup(Number(e.target.value))}>
            {groups.map((u,i)=><option key={i} value={i}>{u.name}</option>)}
          </select>
        </label>
        <label className="fin-select fin-choice">{headings[metric]}<IconChevronDown size={15}/>
          <select aria-label="选择同行走势指标" value={metric} onChange={e=>setPicked(e.target.value)}>
            {options.map(k=><option key={k} value={k}>{headings[k]}</option>)}
          </select>
        </label>
      </div>
    </div>
    <p className="fin-caption">{single?'最多近八个单季度':'历年 1–'+quarter(period)*3+' 月'} · 集团合并口径，资产和负债取期末值。{selected.ids.includes('gds') && period>='2024Q4'?'万国数据在 2024 年末国际业务出表处断开。':''}{revised && '同比采用本期可比基数，与上年原报的走势点有差异。'}</p>
    <Lines key={selected.ids.join('-')+period+single} entries={related} metric={metric} period={period} single={single}/>
  </section>;
}
