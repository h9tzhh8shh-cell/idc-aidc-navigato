import { useEffect, useMemo, useState } from 'react';
import { IconArrowDown, IconArrowLeft, IconArrowUp, IconArrowsSort, IconChevronDown, IconChevronRight, IconDownload, IconListCheck } from '@tabler/icons-react';
import { OutLink, SourceLogo } from './components.jsx';
import { baseline, basisName, capexNote, change, evidence, financeRows, isRate, isUS, labelFor, money, pageUrl, rangeName } from './domain/finance.js';
import { boards, growthFields, headings, numeric, peerCell, peerValue, ranking, segmentRows, universes, views } from './domain/finance-comparison.js';
import { checkHistory, comparativeEvidence } from './domain/finance-reconciliation.js';
import { businessType } from './finance-business.jsx';
import { PeerBusiness, exportBusiness } from './finance-peer-business.jsx';
import { PeerTrend } from './finance-peer-trend.jsx';
import { MetricDrawer, PeerAudit } from './finance-proof.jsx';
import { saveCsv, sourceColumns, sourceValues } from './finance-export.js';
import './finance-peers.css';

function exportPeers(visible,period,single) {
  const fields=views.flatMap(t=>t.fields);
  const lines=[['公司','准则','期间','口径',...fields.map(k=>headings[k]+(isRate(k)||k.endsWith('YoY')?'（%）':'（元）')),
    '上年同期营收（元）','上年同期归母（元）','上年同期扣非归母（元）','资金余额口径','应收款项口径','固定资产口径','购建口径','上年同期报告','上年同期更正','同期比较栏有差异的指标','上年同期营收依据','上年同期归母依据','上年同期扣非归母依据','同期单季差额使用的前期报告','同期前期更正公告',...sourceColumns]];
  for (const r of visible) lines.push([r.company.name,basisName(r.id),rangeName(period,single),single?'单季度':'年初累计',
    ...fields.map(k=>peerValue(r,k)),r.prior?.revenue,r.prior?.profit,r.prior?.adjusted,labelFor(r.id,'cash'),labelFor(r.id,'ar'),labelFor(r.id,'fixed'),
    capexNote(r.id),single?r.previous?.url:r.previous?.annual?.url || r.previous?.url,r.previous?.correction?.url,
    Object.keys(r.revisions || {}).map(k=>labelFor(r.id,k)).join('、'),
    ...['revenue','profit','adjusted'].map(k=>r.prior?.[k]!=null?comparativeEvidence(r,k)?.url:''),
    isUS(r.id)?'':r.previous?.before?.url,r.previous?.before?.correction?.url,...sourceValues(r)]);
  saveCsv('同行对比_'+period+(single?'_单季':'_累计'),lines);
}

const tabs=[...views.map(v=>v.name),'IDC 与算力'];
const notes=[
  '均为集团合并数据，含非算力业务。同比使用可比基数，扭亏、转亏及非正基数不按增速排名。两家美股公司列归属母公司损益，不套用 A 股扣非指标。',
  '经营减购建指经营现金流净额扣除购建支出。A 股取购建长期资产付现，万国数据取扣除处置收款的净支出，世纪互联取设备与无形资产购置付现。各家购建范围有别。',
  '余额均取期末。A 股列货币资金、应收账款和固定资产，美股列现金及现金等价物、应收净额和物业设备净额。世纪互联应收含票据。美股夹层权益单列，不计入负债。',
];

const secondLine={revenue:'salesYoY',profit:'profitYoY',adjusted:'coreYoY',ocf:'cashMargin',capex:'capexRate'};

function Matrix({groups,fields,sort,ascending,order,onCompany,onValue}) {
  const SortIcon=ascending?IconArrowUp:IconArrowDown;
  return <div className="peer-scroll" tabIndex={0} role="region" aria-label="同行财务对比">
    <table>
      <thead><tr><th>公司与业务</th>
        {fields.map(k=><th key={k} data-field={k} aria-sort={sort===k?(ascending?'ascending':'descending'):'none'}>
          <button onClick={()=>order(k)} className={sort===k?'chosen':''}>{headings[k]}{sort===k?<SortIcon size={14}/>:<IconArrowsSort size={13}/>}</button>
          {secondLine[k] && <small className="peer-mobile">{headings[secondLine[k]]}</small>}
        </th>)}
        <th aria-label="查看公司财务看板"/>
      </tr></thead>
      {groups.map(items=>{
        const basis=basisName(items[0].id);
        const bar=fields[0];
        const max=bar==='debtRatio'?100:Math.max(1,...items.map(r=>Math.abs(r.values[bar] || 0)));
        return <tbody key={basis}>
          <tr className="peer-divider"><th colSpan={fields.length+2} scope="rowgroup">
            <span>{isUS(items[0].id)?'美股':'A 股'} <b>{basis}</b></span>
          </th></tr>
          {items.map(r=><tr key={r.id} className="fin-peer-row" onClick={event=>{if (!event.target.closest('.peer-value')) onCompany(r.id);}}>
            <th scope="row">
              <button aria-label={'查看'+r.company.name+'财务看板'}>
                {r.logo && <SourceLogo source={r.logo}/>}
                <span>{r.company.name}<small>{businessType[r.id]}</small></span>
              </button>
            </th>
            {fields.map(k=>{
              const [value,dir]=peerCell(r,k);
              const n=numeric(r,k);
              const field=growthFields[k] || k;
              const tip=k.endsWith('YoY')?value:labelFor(r.id,k)+' '+money(n,k,true);
              const [more,color]=secondLine[k]?peerCell(r,secondLine[k]):[];
              return <td key={k} data-field={k} className={(sort===k?'peer-selected ':'')+dir} title={tip}>
                {value==='—'?'—':<button className="peer-value" aria-label={'核对'+r.company.name+headings[k]+' '+value}
                  onClick={()=>onValue({row:r,field})}>
                  {k===bar && n!=null?<span className="peer-amount">
                    <span aria-hidden="true"><i style={{width:Math.min(100,100*Math.abs(n)/max)+'%'}} className={n<0?'negative':''}/></span><b>{value}</b>
                  </span>:value}
                  {more && <small className={'peer-mobile '+color}>{more}</small>}
                </button>}
              </td>;
            })}
            <td><IconChevronRight size={15}/></td>
          </tr>)}
        </tbody>;
      })}
    </table>
  </div>;
}

function FilterContext({test,groups,onCompany}) {
  const [label,,fields]=test;
  return <section className="fin-card peer-evidence">
    <div className="fin-title"><h2>{label} · 逐家核对</h2><span>上年同期 → 本期</span></div>
    {groups.flat().map(r=><div key={r.id} className="peer-reason">
      <button className="text-link" onClick={()=>onCompany(r.id)}>{r.company.name}<IconChevronRight size={15}/></button>
      <div>{fields.filter(k=>r.values[k]!=null).map(key=>{
        const [rate,dir]=change(r,key);
        const prior=baseline(r,key);
        return <div key={key}><span>{labelFor(r.id,key)}</span><span>
          {prior!=null && <>{money(prior,key)} → </>}<b>{money(r.values[key],key)}</b>
        </span>{prior!=null && <span className={dir}>{rate}</span>}</div>;
      })}</div>
      {!r.isSingle && r.comment?<p>{r.comment} <OutLink className="text-link" href={pageUrl(r.url,r.pages.discussion)}>公告原文</OutLink></p>:
        <p><OutLink className="text-link" href={evidence(r,fields[0]).url}>指标原文</OutLink></p>}
    </div>)}
  </section>;
}

export function PeerDashboard({companies,sources,histories,period,single,onOpen,onBack,board,group,screen,rank,onCompare,children}) {
  const entries=useMemo(()=>companies.map(company=>({
    company,rows:financeRows(histories[company.id],single,company.id),
    logo:sources.find(s=>s.sourceType==='company' && s.companyIds?.includes(company.id)),
  })),[companies,histories,single,sources]);
  const checksFor=useMemo(()=>{
    const cache=new Map();
    return id=>{
      if (!cache.has(id)) cache.set(id,checkHistory(histories[id],id));
      return cache.get(id);
    };
  },[histories]);
  useEffect(()=>{
    if (!window.requestIdleCallback) return;
    let i=0, ticket;
    function prepare() {
      checksFor(companies[i++].id);
      if (i<companies.length) ticket=window.requestIdleCallback(prepare);
    }
    ticket=window.requestIdleCallback(prepare);
    return ()=>window.cancelIdleCallback(ticket);
  },[companies,checksFor]);
  const [audit,setAudit]=useState(false);
  const [detail,setDetail]=useState(null);
  const tab=boards.indexOf(board || null),business=board==='business';
  const {fields,tests}=views[tab] || views[0];
  const scope=universes.findIndex(t=>t.id===group),filter=tests.findIndex(t=>t[3]===screen);
  const sort=rank?.split('-')[0] || fields[0],ascending=rank?.endsWith('-asc') || false;
  const inScope=entries.filter(t=>scope<0 || universes[scope].ids.includes(t.company.id));
  const missing=inScope.filter(t=>!t.rows.some(r=>r.period===period));
  const current=inScope.filter(t=>!missing.includes(t)).map(t=>({...t.rows.find(r=>r.period===period),company:t.company,logo:t.logo}));
  const date=period;
  const details=business?segmentRows(inScope.map(t=>t.company),histories,date):null;
  if (details) {
    details.operations=current.filter(r=>isUS(r.id)).map(row=>({row,company:row.company}));
    details.scales=current.filter(r=>r.scale);
  }
  const buckets=tests.map(([,test])=>current.filter(r=>test(r.values,r.prior || {})));
  const filtered=buckets[filter] || current;
  const groups=[false,true].map(us=>ranking(filtered.filter(r=>isUS(r.id)===us),sort,ascending)).filter(t=>t.length);
  const switchTo=id=>onOpen(id,false,period,single);
  const order=k=>onCompare({rank:k+(sort===k && !ascending?'-asc':'')});
  const reset=()=>onCompare({group:null,screen:null,rank:null});
  const empty=business?!details.groups.length && !details.operations.length:!filtered.length;
  function selectTab(i) {
    if (tab===i) return;
    onCompare({board:boards[i],screen:null,rank:null});
  }
  return <section className="fin-page peer-page" id="results" tabIndex={-1} aria-label="同行财务看板">
    <header className="fin-head">
      <div className="fin-identity">
        <button className="fin-back" onClick={onBack} title="返回同行公司" aria-label="返回同行公司"><IconArrowLeft size={19}/></button>
        <div><h1>同行财务看板</h1><p>{business?'公告业务分项 · 人民币 · 保留原分类':'合并报表 · 人民币亿元 · 按会计准则分组排序'}</p></div>
      </div>
      <div className="fin-actions">
        <label className="fin-select fin-btn">单家公司<IconChevronDown size={15}/>
          <select aria-label="进入单家公司" value="" onChange={e=>switchTo(e.target.value)}>
            <option value="" disabled>选择公司</option>
            {companies.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}
          </select>
        </label>
        <button className="fin-btn" onClick={()=>setAudit(true)}><IconListCheck size={17}/>核验记录</button>
        <button className="fin-btn primary" disabled={empty} onClick={()=>business?exportBusiness(details,date,current):exportPeers(groups.flat(),period,single)} title="导出当前筛选的全部对比指标及来源"><IconDownload size={17}/>导出对比</button>
      </div>
    </header>
    <div className="fin-toolbar">
      {children}
      <div aria-live="polite"><strong>{rangeName(period,single)}{single?' · 单季':' · 累计'}</strong><span>{business?'年报与半年报':'本期收录 '+entries.filter(t=>t.rows.some(r=>r.period===period)).length+' 家公司'}</span></div>
    </div>
    <section className="fin-card peer-matrix">
      <div className="fin-title">
        <div className="fin-tabs" aria-label="分析维度" role="group">
          {tabs.map((name,i)=><button key={name} aria-pressed={tab===i} onClick={()=>selectTab(i)}>{name}</button>)}
        </div>
        <label className="fin-select fin-choice">{universes[scope]?.name || '全部公司'}<IconChevronDown size={15}/>
          <select aria-label="筛选公司组" value={scope} onChange={e=>onCompare({group:universes[e.target.value]?.id,screen:null})}>
            <option value={-1}>全部公司</option>
            {universes.map((g,i)=><option key={g.name} value={i}>{g.name}</option>)}
          </select>
        </label>
        {!business && <div className="peer-mobile peer-mobile-sort">
          <label className="fin-select fin-choice">{headings[sort]}<IconChevronDown size={13}/>
            <select aria-label="同行排序指标" value={sort} onChange={e=>order(e.target.value)}>
              {fields.map(k=><option value={k} key={k}>{headings[k]}</option>)}
            </select>
          </label>
          <button className="fin-btn" onClick={()=>order(sort)} aria-label={ascending?'从高到低排序':'从低到高排序'}>
            {ascending?<IconArrowUp size={15}/>:<IconArrowDown size={15}/>}
          </button>
        </div>}
      </div>
      {business?<PeerBusiness key={period} histories={histories} data={details} period={date} onOpen={onOpen}/>:<>
      <div className="peer-filters" aria-label="筛选经营表现" role="group">
        <button aria-pressed={filter===-1} onClick={()=>onCompare({screen:null})}>全部 <b>{current.length}</b></button>
        {tests.map(([label],i)=><button key={label} aria-pressed={filter===i}
          title={buckets[i].map(t=>t.company.name).join('、') || '没有符合条件的公司'} disabled={!buckets[i].length && filter!==i}
          onClick={()=>onCompare({screen:filter===i?null:tests[i][3]})}>{label} <b>{buckets[i].length}</b></button>)}
        <span>点表头排序，点数值看依据，点公司看详情</span>
      </div>
      <p className="peer-mobile peer-mobile-hint">点数值核对原文，点公司看详情。左右滑动查看更多指标。</p>
      {filtered.length?<Matrix key={tab} groups={groups} fields={fields} sort={sort} ascending={ascending} order={order} onCompany={switchTo} onValue={setDetail}/>:
        <div className="fin-empty" role="status"><p>当前期间没有符合条件的公司。</p><button className="fin-btn" onClick={reset}>清除筛选</button></div>}
      <footer className="fin-note">
        {missing.length>0 && <p>此期未收录{missing.map(t=>t.company.name).join('、')}，未补零。</p>}
        <p>{notes[tab]}“—”表示缺少可比数据。</p>
      </footer>
      </>}
    </section>
    {!business && !empty && <>
      {tests[filter] && <FilterContext test={tests[filter]} groups={groups} onCompany={switchTo}/>}
      <PeerTrend key={[scope,tab,filter].join('/')} entries={entries} period={period} single={single} initialGroup={Math.max(0,scope)}
        matches={tests[filter] && groups} initialMetric={tests[filter]?.[2][0] || ['grossMargin','surplus','debtRatio'][tab]}/>
    </>}
    {detail && <MetricDrawer {...detail} company={detail.row.company} onClose={()=>setDetail(null)}/>}
    {audit && <PeerAudit companies={companies} checksFor={checksFor} period={period} onOpen={onOpen} onClose={()=>setAudit(false)}/>}
  </section>;
}
