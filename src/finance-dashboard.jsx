import { useMemo, useRef, useState } from 'react';
import { IconArrowLeft, IconBook2, IconChartLine, IconChevronDown, IconChevronLeft, IconChevronRight, IconFileText, IconInfoCircle, IconLayoutGrid, IconListCheck } from '@tabler/icons-react';
import { OutLink, SourceLogo } from './components.jsx';
import { baseline, basisName, capexNote, change, changedSegment, comparableRows, decimal, evidence, financeRows, idcUnitEconomics, isSegment, isStock, isUS, labelFor, money as amount, pageUrl, profitBridge, quarter, rangeName, reportName, round, signedMoney as signed, statements, measure } from './domain/finance.js';
import { splitPeriod } from './domain/finance-comparison.js';
import { reconcile } from './domain/finance-reconciliation.js';
import { securityName } from './company-dashboard.jsx';
import { FinanceChart } from './finance-chart.jsx';
import { Business } from './finance-business.jsx';
import { Attribution, AuditDrawer, ReportLibrary, Statements } from './finance-proof.jsx';
import { PeerDashboard } from './finance-peers.jsx';
import histories from './assets/finance-history.json';

const kpis=['revenue','profit','grossMargin','ocf','debtRatio'];
const modes=[[4,'年度'],[2,'半年度'],[3,'前三季度'],[1,'一季度'],[0,'单季度']];
const calendar=Array.from(new Set(Object.values(histories).flatMap(h=>h.map(t=>t.period)))).sort().map(period=>({period}));

function Delta({row,field}) {
  const [label,dir]=change(row,field);
  return <span className={'fin-change '+dir}>{label}</span>;
}

function PeriodControl({history,row,single,onPeriod,business=false}) {
  const mode=single?0:quarter(row.period);
  const periods=m=>history.filter(r=>!m || quarter(r.period)===m);
  const list=periods(mode), index=list.findIndex(r=>r.period===row.period);
  function switchTo(m) {
    const options=periods(m);
    const inYear=options.findLast(r=>r.period.slice(0,4)===row.period.slice(0,4));
    const target=!m ? row : index===list.length-1 ? options.at(-1) : inYear || options.at(-1);
    onPeriod(target.period,!m);
  }
  return <div className="fin-controls">
    <div className="fin-options" role="group" aria-label="统计周期">
      {(business?modes.slice(0,2):modes).map(([m,name])=><button key={m} aria-pressed={mode===m} onClick={()=>switchTo(m)}>{name}</button>)}
    </div>
    <div className="fin-dates">
      <button aria-label="上一期" disabled={index===0} onClick={()=>onPeriod(list[index-1].period,single)}><IconChevronLeft size={16}/></button>
      <label className="fin-select">
        {single ? row.period.replace('Q',' Q') : row.period.slice(0,4)+' 年'} <IconChevronDown size={15}/>
        <select aria-label="选择报告期" value={row.period} onChange={e=>onPeriod(e.target.value,single)}>
          {[...list].reverse().map(r=><option value={r.period} key={r.period}>{single?r.period.replace('Q',' Q')+' · '+rangeName(r.period,true).split('年 ')[1]:reportName(r.period)}</option>)}
        </select>
      </label>
      <button aria-label="下一期" disabled={index===list.length-1} onClick={()=>onPeriod(list[index+1].period,single)}><IconChevronRight size={16}/></button>
    </div>
  </div>;
}

function Indicators({row,metric,onMetric}) {
  return <div className="fin-kpis" role="group" aria-label="选择趋势指标">
    {kpis.map(key=>{
      const [num,unit]=measure(key,row.values[key]);
      return <button key={key} disabled={row.values[key]==null} onClick={()=>onMetric(key)} aria-pressed={key===metric} aria-controls="fin-trend">
        <span className="fin-label">{key==='profit'?'归母净利润':labelFor(row.id,key)}{key==='debtRatio' && <small>期末</small>}<IconChartLine size={18}/></span>
        <strong>{num}<small>{unit}</small></strong>
        <span className="fin-yoy">{row.values[key]==null?'未取得同口径数':baseline(row,key)!=null?<>同比 <Delta row={row} field={key}/></>:'无可比同期数'}</span>
      </button>;
    })}
  </div>;
}

function Trend({row,series,single,metric,onMetric,onReturn}) {
  const prior=baseline(row,metric);
  const reclassified=changedSegment(metric) && row.period>='2022Q1' && series.some(r=>r.period<'2022Q1');
  const shown=reclassified?series.filter(r=>r.period>='2022Q1'):series;
  return <section className="fin-card fin-trend" id="fin-trend">
    <div className="fin-title">
      <h2>{labelFor(row.id,metric)}趋势</h2>
      <label className="fin-select fin-choice">切换指标<IconChevronDown size={15}/>
        <select aria-label="切换趋势指标" value={metric} onChange={e=>onMetric(e.target.value)}>
          {Object.values(statements).map(s=><optgroup key={s.name} label={s.name}>
            {Object.keys(s.fields).filter(k=>row.values[k]!=null && !['grossReported','totalRev'].includes(k)).map(k=><option value={k} key={k}>{labelFor(row.id,k)}</option>)}
          </optgroup>)}
        </select>
      </label>
    </div>
    <p className="fin-caption">{single?'近 '+shown.length+' 个季度':isStock(metric)?'各年 '+quarter(row.period)*3+' 月末':'各年 1–'+quarter(row.period)*3+' 月累计'}
      {isStock(metric) && single && ' · 季末余额'}{!kpis.includes(metric) && <>　当期 <b>{amount(row.values[metric],metric)}</b></>}{prior!=null && <>　上年同期{row.prior[metric]!==row.previous?.values[metric]?'（可比）':''} <b>{amount(prior,metric)}</b></>}</p>
    <FinanceChart key={metric+row.period+single} rows={shown} single={single} metric={metric}/>
    {reclassified && <p className="fin-note">2021 年 IDC 运营管理服务单列，已从趋势中排除。</p>}
    {isSegment(metric) && shown.some(r=>r.segmentDelta) && <p className="fin-note">二、四季度分业务收入按累计差额计算，约至百元。</p>}
    {row.id==='gds' && shown.some(r=>r.period<'2024Q4') && row.period>='2024Q4' && <p className="fin-note">2024 年末国际业务出表。前后按各期原口径列示，折线断开。</p>}
    {shown.some(r=>r.previous && baseline(r,metric)!=null && baseline(r,metric)!==r.previous.values[metric]) && <p className="fin-note">趋势点使用历年原报和已发更正，同比按当期报告的可比基数计算。</p>}
    {shown.some(r=>r.values[metric]==null) && <p className="fin-note">缺少同口径披露的期间留空。</p>}
    {onReturn && <button className="text-link" onClick={onReturn}>返回财务明细 · {labelFor(row.id,metric)}</button>}
  </section>;
}

function CashFlow({row,series,single}) {
  const term=labelFor(row.id,'capex');
  return <section className="fin-card fin-cash">
    <div className="fin-title"><h2>经营现金流与{term}</h2><OutLink className="text-link" href={evidence(row,'ocf').url}>现金流量表</OutLink></div>
    <div className="fin-key"><span><i className="idc"/>经营现金流净额 <b>{amount(row.values.ocf)}</b></span><span><i className="capex"/>{term} <b>{amount(row.values.capex)}</b></span></div>
    <FinanceChart key={row.period+single} rows={series} single={single} bars/>
    <p className="fin-summary"><span>经营现金流减{term} <strong>{signed(row.values.surplus)}</strong></span>{row.prior?.surplus!=null && <span>上年同期 {signed(row.prior.surplus)}</span>}</p>
    <p className="fin-note">{capexNote(row.id)}{row.cashParts && '本期由各季度 6-K 相加。'}</p>
  </section>;
}

function Earnings({row}) {
  const v=row.values, bridge=profitBridge(row), hasBridge=bridge.length>0;
  const items=hasBridge?bridge:['gross','operating','pretax','net','profit','adjusted','commonProfit']
    .filter(k=>v[k]!=null).map(k=>[labelFor(row.id,k),v[k]]);
  const difference=hasBridge?round(v.profit-row.prior.profit-items.reduce((sum,[,n])=>sum+n,0)):0;
  const max=Math.max(1,...items.map(([,n])=>Math.abs(n)));
  return <section className="fin-card fin-earnings">
    <div className="fin-title"><h2>{hasBridge?'归母净利润变动拆解':'各层级利润'}</h2><OutLink className="text-link" href={evidence(row,'profit').url}>利润原文</OutLink></div>
    <p className="fin-caption">{hasBridge?<>较上年同期 <strong>{signed(round(v.profit-row.prior.profit))}</strong>　按各项影响金额的绝对值排序</>:'无完整可比的上年同期数据，展示当期已披露利润。'}</p>
    <div className="fin-bridge">{items.map(([name,n])=><div key={name}>
      <span>{name}</span><div><i className={n<0?'negative':'positive'} style={{width:Math.abs(n)/max*50+'%'}}/></div>
      <b className={n<0?'down':n>0?'up':''}>{hasBridge?signed(n):amount(n)}</b>
    </div>)}</div>
    <div className="fin-earnings-foot">
      {isUS(row.id)?<Attribution row={row}/>:
        <p>扣非归母净利润 <b>{amount(v.adjusted)}</b>　非经常性损益 <b>{signed(v.nonRecurring)}</b></p>}
      {difference!==0 && <p>各项影响合计与归母变动相差 {amount(Math.abs(difference),'',true)}，保留主表原值。</p>}
      {hasBridge && <details><summary>拆解口径</summary><p>正值增加利润，负值减少利润。费用及所得税按反向列示，少数股东影响为归母与净利润变动之差。“其他税前项”为税前利润变动扣除图中已列税前项目后的差额，含未单列的损益。</p></details>}
    </div>
  </section>;
}

function IdcCosts({history,period,id}) {
  const [kind,setKind]=useState('AIDC'),[focus,setFocus]=useState(null);
  const aidcYears=idcUnitEconomics(history,period,true);
  const aidc=kind==='AIDC' && aidcYears.length>0;
  const years=aidc?aidcYears:idcUnitEconomics(history,period);
  if (!years.length) return null;
  const latest=years.find(r=>r.period===focus) || years.at(-1);
  const prev=years.find(r=>Number(r.year)===Number(latest.year)-1);
  const names=[latest.energy,'折旧摊销','其余成本','毛利'];
  const half=latest.period.endsWith('Q2');
  const changePer100=i=>{
    const n=latest.parts[i]-prev.parts[i];
    return !round(n)?'持平':(n>0?'增加':'减少')+decimal(Math.abs(n))+' 元';
  };
  return <section className="fin-card fin-unit">
    <div className="fin-title">
      <h2>每 100 元 {aidc?'AIDC':'IDC'} 收入的去向</h2>
      {aidcYears.length?<div className="fin-options" aria-label="成本拆分业务" role="group">
        {['IDC','AIDC'].map(k=><button key={k} aria-pressed={kind===k} onClick={()=>{setKind(k);setFocus(null);}}>{k}</button>)}
      </div>:<span>{half?'半年报':'年报'}专项 · 单位为元</span>}
    </div>
    <div className="fin-economics">
      <div>
        <div className="fin-key">{names.map((name,i)=><span key={name}><i className={'part-'+i}/>{name}</span>)}</div>
        {years.map(r=><div className="fin-cost-row" key={r.year}>
          <OutLink className="text-link" href={r.url}>{r.year}</OutLink>
          <button className="fin-cost-track" onClick={()=>setFocus(r.period)} aria-pressed={latest.period===r.period}
            aria-label={r.year+' 年 '+r.parts.map((n,i)=>names[i]+decimal(n)+'元').join('，')}>
            {r.parts.map((n,i)=><span className={'part-'+i} key={i} style={{width:n+'%'}} title={names[i]+' '+decimal(n)+' 元'}>
              <span className="fin-cost-full">{decimal(n)}</span><span className="fin-cost-short">{decimal(n,1)}</span>
            </span>)}
          </button>
        </div>)}
      </div>
      <div className="fin-unit-focus">
        <p>{latest.year} 年{half?'上半年':''}每百元收入，{latest.energy}与折旧摊销合计</p>
        <b>{decimal(latest.parts[0]+latest.parts[1])}<small> 元</small></b>
        <div className="fin-unit-list">{latest.parts.map((n,i)=><span key={i}><i className={'part-'+i}/>{names[i]} <strong>{decimal(n)}</strong></span>)}</div>
        {prev && <p>较 {prev.year} 年同期，{latest.energy}{changePer100(0)}，折旧摊销{changePer100(1)}，毛利{changePer100(3)}。</p>}
        <OutLink className="text-link" href={latest.url}>{reportName(latest.period)} · 成本明细</OutLink>
      </div>
    </div>
    <p className="fin-note">点色带查看各年明细。取历年{half?'半年报':'年报'}，按{latest.segment}收入计算。{id==='sinnet'?'2021 年 IDC 运营管理服务单列。':aidc?'仅纳入分别披露电费与折旧摊销的期间。':id==='aofei'?'水电合并列报。':''}其余成本为公告中其他各项成本之和，四舍五入后合计可能略有差异。</p>
  </section>;
}

function CompanyFinance({company,companies,sources,history,period,single,onPeriod,onOpen,onBack}) {
  const rows=useMemo(()=>financeRows(history,single,company.id),[history,single,company.id]);
  const row=rows.find(r=>r.period===period);
  const checks=useMemo(()=>row?reconcile(history,company.id,period):[],[row,history,company.id,period]);
  const [metric,setMetric]=useState('revenue');
  const [drawer,setDrawer]=useState(null);
  const [origin,setOrigin]=useState(null);
  const top=useRef(null);
  const source=sources.find(s=>s.sourceType==='company' && s.companyIds?.includes(company.id));
  const series=comparableRows(rows,period,single);
  const active=row?.values[metric]!=null?metric:'revenue';
  const mismatch=row?.cashOpeningChange || checks.some(c=>c.state==='mismatch');
  const primary=(!single && row?.annual) || row;
  const openAudit=()=>setDrawer('audit');
  function returnToTable() {
    origin.button.focus({preventScroll:true});
    origin.button.scrollIntoView({block:'center',inline:'nearest'});
    setOrigin(null);
  }
  function chooseMetric(key,button) {
    setOrigin(button?{button,row,key}:null);
    setMetric(key);
    const panel=top.current.closest('main');
    const chart=document.getElementById('fin-trend').getBoundingClientRect();
    const offset=chart.top-panel.getBoundingClientRect().top;
    if (offset<0 || offset+chart.height>panel.clientHeight)
      panel.scrollBy({top:offset-12,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  }
  return <section className="fin-page" id="results" tabIndex={-1} aria-label={company.name+'财务看板'}>
    <header className="fin-head">
      <div className="fin-identity">
        <button className="fin-back" onClick={onBack} title="返回公司概况" aria-label="返回公司概况"><IconArrowLeft size={19}/></button>
        {source && <SourceLogo source={source} large/>}
        <div><h1><label className="fin-select fin-switch">{company.name}<IconChevronDown size={19}/>
          <select aria-label="切换财务公司" value={company.id} onChange={e=>onOpen(e.target.value,false,period,single)}>
            {companies.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label><span>财务看板</span></h1>
          <p>{securityName(company)}　{basisName(company.id)}<span> · 合并报表</span> · 人民币</p></div>
      </div>
      <div className="fin-actions">
        <button className="fin-btn" onClick={()=>setDrawer('library')}><IconBook2 size={17}/>历史财报 <b>{history.length}</b></button>
        {row && <button className={'fin-btn'+(mismatch?' fin-flagged':'')} onClick={openAudit}><IconListCheck size={17}/>口径核验</button>}
        {row && <OutLink className="fin-btn" href={primary.url}><IconFileText size={17}/>本期原文</OutLink>}
        <button className="fin-btn primary" onClick={()=>onOpen(company.id,true,period,single)}><IconLayoutGrid size={17}/>同行总览</button>
      </div>
    </header>
    {!row?<section className="fin-card fin-empty">
      <h2>{company.name}暂未收录{reportName(period)}</h2>
      <p>{history[0].notice}</p>
      <button className="fin-btn primary" onClick={()=>onPeriod(history[0].period,false)}>查看{reportName(history[0].period)}</button>
    </section>:<>
      <div className="fin-toolbar">
        <PeriodControl history={history} row={row} single={single} onPeriod={onPeriod}/>
        <div aria-live="polite"><strong>{rangeName(period,single)}{single?' · 单季':' · 累计'}</strong><span>{primary.publishedAt || row.publishedAt} 披露</span></div>
      </div>
      {(row.notice || row.correction) && <aside className="fin-disclosure fin-alert">
        <strong><IconInfoCircle size={17}/>{row.correction?'更正口径':'口径提示'}</strong>
        <p>{row.notice || row.correction.note}</p><button className="text-link" onClick={openAudit}>查看依据</button>
      </aside>}
      {row.unavailable?.length>0 && <aside className="fin-disclosure fin-alert">
        <strong><IconInfoCircle size={17}/>单季同比</strong>
        <p>上年累计数有变化，部分单季缺少可比值，相关同比留空。</p><button className="text-link" onClick={openAudit}>查看影响</button>
      </aside>}
      {!!row.cashOpeningChange && <aside className="fin-disclosure fin-alert">
        <strong><IconInfoCircle size={17}/>单季现金</strong>
        <p>两份累计报表的年初现金相差 {amount(Math.abs(row.cashOpeningChange),'',true)}，本季现金余额变动与两期累计净增加额之差不同。</p><button className="text-link" onClick={openAudit}>核对年初数</button>
      </aside>}
      <div ref={top}><Indicators row={row} metric={active} onMetric={chooseMetric}/></div>
      <div className="fin-grid">
        <Trend row={row} series={series} single={single} metric={active} onMetric={setMetric}
          onReturn={origin?.row===row && origin.key===active && origin.button.isConnected?returnToTable:null}/>
        <Business key={row.period} row={row} history={history} company={company} onPeriod={onPeriod}/>
      </div>
      {row.comment && <aside className="fin-disclosure">
        <strong><IconInfoCircle size={17}/>{reportName(period)}摘述</strong>
        <p>{row.comment}</p><OutLink className="text-link" href={pageUrl(row.url,row.pages.discussion)}>{typeof row.pages.discussion==='number'?'第 '+row.pages.discussion+' 页':'业绩原文'}</OutLink>
      </aside>}
      <div className="fin-grid">
        <CashFlow row={row} series={series} single={single}/>
        <Earnings row={row}/>
      </div>
      {['sinnet','aofei','range'].includes(company.id) && <IdcCosts key={period} history={history} period={period} id={company.id}/>}
      <Statements company={company} history={history} row={row} series={series} single={single} onTrend={chooseMetric} onAudit={openAudit}/>
      {drawer==='audit' && <AuditDrawer company={company} row={row} checks={checks} onClose={()=>setDrawer(null)}/>}
    </>}
    {drawer==='library' && <ReportLibrary company={company} history={history} row={row || {id:company.id}} onClose={()=>setDrawer(null)} onPeriod={onPeriod}/>}
  </section>;
}

export default function FinanceDashboard(props) {
  const {company,period,single,onPeriod}=props;
  const date=calendar.find(t=>t.period===period) || calendar.at(-1);
  if (props.peers) {
    const business=props.board==='business';
    const shown=business?calendar.find(t=>t.period===splitPeriod(date.period)):date;
    if (!shown) return <section className="fin-card fin-empty">
      <h2>截至{reportName(date.period)}，没有已收录的业务拆分</h2>
      <button className="fin-btn primary" onClick={()=>onPeriod(calendar.find(t=>quarter(t.period)===2).period,false)}>切至首个半年报</button>
      <button className="text-link" onClick={()=>props.onCompare({board:null,rank:null,screen:null})}>返回业绩与增长</button>
    </section>;
    const selected=shown;
    return <PeerDashboard {...props} histories={histories} period={selected.period} single={!business && single}>
      <PeriodControl history={calendar} row={selected} single={!business && single} onPeriod={onPeriod} business={business}/>
    </PeerDashboard>;
  }
  return <CompanyFinance {...props} key={company.id} history={histories[company.id]} period={date.period}/>;
}
