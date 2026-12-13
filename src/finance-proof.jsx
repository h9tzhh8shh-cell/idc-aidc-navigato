import { useMemo, useState } from 'react';
import { IconAlertTriangle, IconChartLine, IconCheck, IconChevronDown, IconDownload, IconSearch, IconX } from '@tabler/icons-react';
import { Drawer } from './library.jsx';
import { OutLink } from './components.jsx';
import { baseline, capexNote, change, decimal, evidence, financeRows, isCash, isRate, isStock, isUS, labelFor, labels, metricMatches, money, pageUrl, quarter, rangeName, reference, reportName, round, statements, usesDifference } from './domain/finance.js';
import { segmentMetrics, segmentPrior, splitPeriod } from './domain/finance-comparison.js';
import { comparativeEvidence, segmentRef } from './domain/finance-reconciliation.js';
import { exportChecks, exportStatements, statusNames } from './finance-export.js';

const moneyExact=n=>money(n,'',true);

export function ReportLibrary({company,history,row,onPeriod,onClose}) {
  return <Drawer title={company.name+' · 历史财报'} onClose={onClose} className="fin-library">
    <div className="fin-library-body">
      <p>选择报告期切换看板，右侧链接打开原文。{row.id==='vnet'?'年报取 SEC 的 20-F，季报取 6-K。半年数见二季度 6-K，现金流按各季相加。':row.id==='gds'?'来源为港交所。半年累计额取二季度业绩公告，另有中报时一并列出。':'来源为巨潮资讯披露的定期报告。'}</p>
      {[...history].reverse().map(r=><div key={r.period} className={row.period===r.period?'chosen':''}>
        <button onClick={()=>{onPeriod(r.period,false);onClose();}}>
          <strong>{reportName(r.period)}</strong><time>{r.annual?.publishedAt || r.publishedAt}</time>
        </button>
        {r.correction && <OutLink className="text-link" href={pageUrl(r.correction.url,r.correction.page)}>更正</OutLink>}
        {r.annual && <OutLink className="text-link" href={r.annual.url}>{row.id==='vnet'?'20-F':quarter(r.period)===2?'中报':'年报'}</OutLink>}
        <OutLink className="text-link" href={r.url}>{row.id==='vnet'?'6-K':row.id==='gds'?'业绩稿':'PDF 原文'}</OutLink>
      </div>)}
    </div>
  </Drawer>;
}

function NumberLine({name,value,link,sign=1,metric=''}) {
  return <div className="fin-proof-line"><span>{sign<0?'减 · ':''}{name}</span>
    <strong>{money(value,metric,true)}</strong>
    {link && <OutLink className="text-link" href={link.url}>{link.label}</OutLink>}
  </div>;
}
export function Attribution({row}) {
  const v=row.values;
  const deductions=['minority','redeemableMinority','minorityContinue','minorityDiscontinued','redeemableDiscontinued'];
  const preferred=['prefDividend','accretion','redemptionAdjustment','deemedDistribution'];
  const line=(k,sign)=>v[k]!=null && <NumberLine key={k} name={labelFor(row.id,k)} value={v[k]} link={evidence(row,k)} sign={sign}/>;
  return <>
    <p>归属公司 <b>{money(v.profit)}</b>　普通股股东损益 <b>{v.commonProfit==null?'未单列':money(v.commonProfit)}</b></p>
    <details className="fin-attribution">
      <summary>利润归属与扣减项</summary>
      {line('net')}
      {deductions.map(k=>line(k,-1))}
      {line('profit')}
      {preferred.map(k=>line(k,-1))}
      {line('commonProfit')}
      {row.ownerRef && (!row.annual || row.isSingle) && <p>公司应占损益取后续 6-K 的比较栏。</p>}
      <p>从净利润中扣除少数股东应占损益后得到归属公司金额。普通股股东损益还需考虑当期列示的优先分配和赎回价值调整。扣减项为负数时反向计算。</p>
    </details>
  </>;
}

function Check({item}) {
  const {title,parent,parts,omitted,state,sum,difference}=item;
  const [open,setOpen]=useState(false);
  return <details className="fin-proof-check" data-result={state} onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary><IconChevronDown size={15}/><b>{title}</b><span>{state==='equal'?<IconCheck size={15}/>:state==='mismatch'?<IconAlertTriangle size={15}/>:null}{statusNames[state]}</span></summary>
    {open && <div>
      <NumberLine name={parent.name} value={parent.value} link={parent.ref}/>
      {parts.map((p,i)=><NumberLine key={i} name={p.name} sign={p.sign} value={p.value} link={p.ref}/>)}
      {parts.length>1 && <NumberLine name="列示项复算" value={sum}/>}
      <NumberLine name={state==='partial'?'未覆盖金额':'差额'} value={difference}/>
      {omitted.length>0 && <p>未列数的项目包括{omitted.join('、')}，未参与复算。</p>}
      {state==='partial' && <p>仅有部分明细可核实，未覆盖金额仅用于定位差异。</p>}
      {item.note && <p className="proof-warn">{item.note}</p>}
    </div>}
  </details>;
}

function CashOpening({row}) {
  const before=row.previousQuarter;
  const correction=row.correction?.cashPage?row:before.correction?.cashPage?before:null;
  return <section>
    <h3>单季现金变动与期初调整</h3>
    {[row,before].map(r=><NumberLine key={r.period} name={reportName(r.period)+'所列年初数'}
      value={r.source.values.cashStart} link={evidence({...r,isSingle:false},'cashStart')}/>)}
    <NumberLine name="两报年初数之差" value={row.cashOpeningChange}/>
    <NumberLine name="现金净增加额的累计差额" value={row.values.delta}/>
    <NumberLine name="单季期末减期初" value={round(row.values.cashEnd-row.values.cashStart)}/>
    <p>两份公告列示的年初余额不同。累计现金净增加额相减后，还要加上年初数之差，才等于本季余额变动。
      {correction && <OutLink className="text-link" href={pageUrl(correction.correction.url,correction.correction.cashPage)}>更正公告第 4 页</OutLink>}</p>
  </section>;
}

function AdjustmentNotes({row}) {
  const {correction,annual,notice}=row;
  return <>
    {!!row.cashOpeningChange && <CashOpening row={row}/>}
    {notice && <p className="proof-warn">{notice}</p>}
    {correction && <section>
      <h3>前期更正 <OutLink className="text-link" href={pageUrl(correction.url,correction.page)}>{correction.date} 公告</OutLink></h3>
      <p>{correction.note}</p>
      {correction.original && ['revenue','cost'].map(k=><div className="fin-recast" key={k}>{labelFor(row.id,k)}　{moneyExact(correction.original[k])} → {moneyExact(row.source.values[k])}</div>)}
    </section>}
    {annual?.original && <section><h3>年报与业绩稿的差异</h3>
      {Object.entries(annual.original).map(([k,n])=><div className="fin-recast" key={k}>
        {labelFor(row.id,k)}　{money(n,k,true)} → {row.source.values[k]==null?'年报未单列':money(row.source.values[k],k,true)}</div>)}
      <p>左侧为<OutLink className="text-link" href={row.url}>{row.id==='vnet'?'四季业绩稿口径':'业绩稿口径'}</OutLink>，右侧取<OutLink className="text-link" href={annual.url}>全年报告</OutLink>。</p>
    </section>}
    {row.revisions && <details className="fin-revision">
      <summary>同比基数对照 · {Object.keys(row.revisions).length} 项</summary>
      <p>同比优先取本期报告的同期栏。上年原报保留已公告的更正。差异可能来自追溯调整、分类变化或原表未列数。</p>
      {Object.entries(row.revisions).map(([k,n])=><div className="fin-revision-pair" key={k}>
        <b>{labelFor(row.id,k)}</b>
        <NumberLine name="上年原报" value={row.previous.values[k]} metric={k} link={row.previous.values[k]!=null?evidence(row.previous,k):null}/>
        <NumberLine name="本次比较" metric={k} value={n} link={comparativeEvidence(row,k)}/>
      </div>)}
    </details>}
    {row.unavailable?.length>0 && <p className="proof-warn">累计同期栏有变动，无法确认可比单季数。暂不计算以下项目及其衍生指标的单季同比。<br/>{row.unavailable.map(k=>labelFor(row.id,k)).join('、')}</p>}
  </>;
}

export function AuditDrawer({company,row,checks,onClose}) {
  const [onlyIssues,setOnlyIssues]=useState(false);
  const alerts=checks.filter(c=>c.state!=='equal');
  const visible=onlyIssues?alerts:[...alerts,...checks.filter(c=>c.state==='equal')];
  return <Drawer title={company.name+' · 口径核验'} className="fin-library fin-proof" onClose={onClose}>
    <div className="fin-proof-body">
      <h2>{reportName(row.period)} · 合并报表</h2>
      <p>{row.isSingle?'本页按报告原表核验累计额和期末余额。单季度推算过程可在财务明细中查看。':''}
        {isUS(row.id)?'公告金额以人民币千元披露，换算为元复算。表示无发生额的横杠按零列示。':'公告金额以人民币元披露，按分复算。'}
        差额等于主表值减去已披露分项复算值。</p>
      <AdjustmentNotes row={row}/>
      <section className="fin-proof-toolbar">
        <h3>逐项核验</h3>
        <button className="fin-btn" onClick={()=>exportChecks([{company,row,checks}],company.name+'_'+row.period)}><IconDownload size={15}/>导出核验表</button>
      </section>
      <p>“相符”限于所列项目。一个披露单位的差额单列，未把差额作为明细补回。</p>
      {alerts.length>0 && <label className="fin-only"><input type="checkbox" checked={onlyIssues} onChange={e=>setOnlyIssues(e.target.checked)}/>只看存在差异或部分披露的项目</label>}
      <div className="fin-proof-list">
        {visible.map(c=><Check key={c.title} item={c}/>)}
      </div>
      <p>数值复核依据公开文件，涵盖上述关系。复算结果不构成独立审计意见。</p>
    </div>
  </Drawer>;
}

const calculations={
  gross:['营业收入减营业成本',['revenue','cost']], grossMargin:['毛利 ÷ 营业收入',['revenue','cost']],
  profitMargin:['归母净利润 ÷ 营业收入',['profit','revenue']], operatingMargin:['营业利润 ÷ 营业收入',['operating','revenue']],
  expenses:['四项期间费用相加',['selling','admin','rd','finance']], debtRatio:['总负债 ÷ 总资产',['liabilities','assets']],
  cashMargin:['经营现金流净额 ÷ 营业收入',['ocf','revenue']], capexRate:['购建支出 ÷ 营业收入',['capex','revenue']],
  surplus:['经营现金流净额减购建支出',['ocf','capex']], other:['营业收入减 IDC 与云计算收入',['revenue','idc','cloud']],
  idcGross:['IDC 收入减成本',['idc','idcCost']],cloudGross:['云计算收入减成本',['cloud','cloudCost']],
};
function formula(row,key) {
  if (key==='liabilities' && row.source.values.liabilities==null) return ['流动负债与非流动负债合计',['currentLiab','noncurrentLiab']];
  if (key==='capex' && row.id==='vnet') return ['购置物业设备及无形资产的付现合计',['propertySpend','intangibleSpend']];
  return calculations[key];
}
function MetricTrace({row,field}) {
  const rule=formula(row,field);
  const label=labelFor(row.id,field);
  if (rule) return <div className="fin-formula"><h4>{label} · {rule[0]}</h4>
    {rule[1].map(k=><MetricTrace key={k} row={row} field={k}/>)}</div>;
  if (row.cashParts && isCash(field) && !['cashStart','cashEnd'].includes(field)) return <div className="fin-formula">
    <h4>{label} · 6-K 分季相加</h4>
    {row.cashParts.map(p=><NumberLine key={p.period} name={p.period} value={(p.single || p.values)[field]} link={{url:p.url,label:'6-K'}}/>)}
  </div>;
  if (usesDifference(row,field)) return <div className="fin-formula">
    <h4>{label} · 累计差额</h4>
    <NumberLine name={reportName(row.period)} value={row.source.values[field]} link={evidence({...row,isSingle:false,splitKeys:[]},field)}/>
    <NumberLine name={reportName(row.before.period)} sign={-1} value={row.before.values[field]}
      link={evidence({...row.previousQuarter,isSingle:false,splitKeys:[]},field)}/>
  </div>;
  return <NumberLine name={label} metric={field} value={row.values[field]} link={evidence(row,field)}/>;
}

export function MetricDrawer({row,field,company,onClose}) {
  const base=baseline(row,field),name=labelFor(row.id,field);
  return <Drawer title={company.name+' · '+name} onClose={onClose} className="fin-library fin-proof">
    <div className="fin-proof-body">
      <p>{rangeName(row.period,row.isSingle)} · {isStock(field)?'期末余额':row.isSingle?'单季':'年初累计'}</p>
      <h2>{money(row.values[field],field,true)}</h2>
      <section><h3>本期依据</h3><MetricTrace row={row} field={field}/></section>
      {base!=null && <section><h3>上年同期 · {change(row,field)[0]}</h3>
        <NumberLine name="可比金额或比率" metric={field} value={base}/>
        {base!==row.previous?.values[field] ? <><p>下列金额采用本期报告的同期栏或可比基数。</p>
          {row.previous.values[field]!=null && <NumberLine name="上年原报" value={row.previous.values[field]} metric={field} link={evidence(row.previous,field)}/>}
          {(formula(row,field)?.[1] || [field]).map(k=><NumberLine key={k} name={labelFor(row.id,k)} value={row.prior[k]} metric={k} link={comparativeEvidence(row,k)}/>)}</>
          : <MetricTrace row={row.previous} field={field}/>}
      </section>}
      {!!row.cashOpeningChange && isCash(field) && <CashOpening row={row}/>}
      {['capex','surplus','capexRate','grossCapex','propertySpend','intangibleSpend'].includes(field) && <p>{capexNote(row.id)}</p>}
      {row.correction && <p>{row.correction.note} <OutLink className="text-link" href={pageUrl(row.correction.url,row.correction.page)}>更正公告</OutLink></p>}
      {row.segmentDelta && ['idc','cloud','other'].includes(field) && <p>分业务单季差额按百元取整。</p>}
      {isUS(row.id) && <p>原文横杠表示该项无发生额时按零列示，未列数据保留空缺。原文金额单位为人民币千元，每股数据单位为人民币元。成本、费用、优先分配与购建付现以扣减额为正，少数股东损益按归属方向列示。</p>}
    </div>
  </Drawer>;
}

export function SegmentDrawer({company,history,base,segment,onClose}) {
  const row=financeRows(history,false,company.id).find(r=>r.period===base.period);
  const {revenue,cost,costItems,rates}=segment;
  const previous=segmentPrior(history,base,segment);
  const prior=previous && row.previous;
  const {growth,margin,delta}=segmentMetrics(segment,previous);
  const total=row.values.revenue;
  const uncovered=round(total-base.segments.reduce((s,p)=>s+p.revenue,0));
  const breakdown=costItems && round(costItems.reduce((s,p)=>s+p.amount,0));
  const oldGrowth=previous && 100*(revenue/previous.revenue-1);
  return <Drawer title={company.name+' · '+segment.name} onClose={onClose} className="fin-library fin-proof">
    <div className="fin-proof-body">
      <p>{reportName(base.period)} · 合并报表 · 人民币元</p>
      <h2>{moneyExact(revenue)}</h2>
      {segment.note && <p className="proof-warn">{segment.note} {segment.scopePage && <OutLink className="text-link" href={pageUrl(base.url,segment.scopePage)}>业务范围</OutLink>} <OutLink className="text-link" href={pageUrl(base.url,segment.notePage)}>说明原文</OutLink></p>}
      <section><h3>收入占比</h3>
        <NumberLine name="合并营业收入" value={total} link={evidence(row,'revenue')}/>
        <NumberLine name={segment.name} value={revenue} link={segmentRef(base,segment,'revenue')}/>
        {base.segmentScope!=='mismatch' && <NumberLine name="分项收入 ÷ 合并营业收入" value={100*revenue/total} metric="grossMargin"/>}
        {uncovered!==0 && <p className="proof-warn">{base.segmentScope==='partial'?'本期仅披露部分业务，未覆盖':'已列业务收入之和与主表存在差额 '}{moneyExact(uncovered)}。</p>}
      </section>
      {cost!=null && <section><h3>成本与毛利</h3>
        <NumberLine name="营业成本" value={cost} link={segmentRef(base,segment,'cost')}/>
        <NumberLine name="收入减成本" value={round(revenue-cost)}/>
        <NumberLine name={rates?.margin!=null?'公告毛利率':'毛利 ÷ 分项收入'} value={margin} metric="grossMargin" link={rates?.margin!=null?reference(base.url,rates.p):null}/>
      </section>}
      {costItems && <section><h3>成本分析表</h3>
        {costItems.map(c=><NumberLine key={c.name} name={c.name} value={c.amount} link={reference(base.url,c.p)}/>)}
        <NumberLine name="已列明细合计" value={breakdown}/>
        {cost!==breakdown && <p className="proof-warn">分业务表成本减去明细合计为 {moneyExact(round(cost-breakdown))}。毛利按分业务表计算。</p>}
      </section>}
      {(growth!=null || delta!=null || previous) && <section><h3>上年同期比较</h3>
        {previous && <NumberLine name="上年同名分项收入" value={previous.revenue} link={segmentRef(prior,previous,'revenue')}/>}
        {previous && (rates?.growth==null || Math.abs(oldGrowth-growth)<=.00501) && <NumberLine name="同名分项收入增减额" value={round(revenue-previous.revenue)}/>}
        {previous?.cost!=null && <NumberLine name="上年同名分项成本" value={previous.cost} link={segmentRef(prior,previous,'cost')}/>}
        {growth!=null && <NumberLine name={rates?.growth!=null?'公告收入同比':'同名收入复算同比'} value={growth} metric="grossMargin" link={rates?.growth!=null?reference(base.url,rates.p):null}/>}
        {delta!=null && <p>毛利率同比 {delta>0?'+':''}{decimal(delta)} 个百分点，{rates?.delta!=null?<OutLink className="text-link" href={pageUrl(base.url,rates.p)}>取本期公告</OutLink>:'按上年同名分项复算'}。</p>}
        {rates?.growth!=null && previous && Math.abs(oldGrowth-growth)>.00501 && <p className="proof-warn">按上年同名分项复算为 {decimal(oldGrowth)}%，与本期公告的同比口径有差异。看板采用本期公告值。</p>}
        {!previous && <p>没有收录可直接配对的上年同名分项。此处仅展示本期公告披露的同比。</p>}
      </section>}
    </div>
  </Drawer>;
}

export function Statements({company,history,row,series,single,onTrend,onAudit}) {
  const [tab,setTab]=useState('pl'),[exact,setExact]=useState(false),[field,setField]=useState(null);
  const v=row.values;
  const [query,setQuery]=useState('');
  const keyword=query.toLowerCase().replace(/\s/g,'');
  const [segment,setSegment]=useState(null);
  const base=keyword && history.find(r=>r.period===splitPeriod(row.period));
  const matches=base?.segments?.filter(s=>s.name.toLowerCase().replace(/\s/g,'').includes(keyword)
    || keyword==='算力' && /智算|AIDC/.test(s.name)) || [];
  const selected=tab==='segments' && v.idc==null?'pl':tab;
  const fields=Object.keys(keyword?labels:statements[selected].fields).filter(k=>{
    if ((v[k]==null && baseline(row,k)==null) || k==='grossReported' || k==='totalRev') return false;
    return !keyword || metricMatches(row.id,k,keyword);
  });
  return <section className="fin-card fin-statements">
    <div className="fin-title">
      <h2>财务明细</h2>
      <div className="fin-actions">
        <label className="fin-search">
          <IconSearch size={16}/>
          <input aria-label="搜索各表指标" placeholder="搜报表或业务，如应收" value={query}
            onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Escape')setQuery('');}}/>
          {query && <button type="button" aria-label="清空指标搜索" onClick={()=>setQuery('')}><IconX size={15}/></button>}
        </label>
        <button className="fin-btn" aria-pressed={exact} onClick={()=>setExact(!exact)}>{exact?'自动单位':'精确到元'}</button>
        <button className="fin-btn" onClick={()=>exportStatements(company,series,single)} title="导出图表各期的所有指标与来源"><IconDownload size={16}/>导出 CSV</button>
      </div>
    </div>
    <div role="group" aria-label="报表类型" className="fin-tabs">
      {Object.entries(statements).map(([key,s])=>(key!=='segments'||v.idc!=null) && <button key={key} aria-pressed={!keyword && selected===key} onClick={()=>{setTab(key);setQuery('');}}>{s.name}</button>)}
      <button className="fin-to-proof" onClick={onAudit}>口径核验</button>
    </div>
    <p className="fin-table-hint" role="status">{keyword && <>报表指标 <b>{fields.length}</b> 项，业务分项 <b>{matches.length}</b> 项。 </>}
      {fields.length>0 && '点指标看趋势，点金额查看原值和计算过程。表格可左右滑动。'}</p>
    {matches.length>0 && <div className="fin-found">
      <span>{reportName(base.period)} · 累计分项收入</span>
      {matches.map(s=><button className="text-link" key={s.name} onClick={()=>setSegment(s)}>{s.name}　{money(s.revenue)}</button>)}
    </div>}
    {segment && <SegmentDrawer company={company} history={history} base={base} segment={segment} onClose={()=>setSegment(null)}/>}
    {!fields.length && !matches.length && <div className="fin-empty"><p>本期和上年同期都没有匹配的指标。</p><button className="text-link" onClick={()=>setQuery('')}>返回{statements[selected].name}</button></div>}
    {fields.length>0 && <div key={selected+row.period+single+keyword} className="fin-table-wrap" role="region" aria-label="财务明细对照" tabIndex={0}>
      <table><thead><tr><th>指标</th><th>{rangeName(row.period,single)}{!keyword && selected==='bs'?'末':''}</th><th>同比</th><th>上年同期</th><th>同比增减额</th><th>依据</th><th>原文</th></tr></thead>
        <tbody>{fields.map(key=>{
          const n=v[key],prev=baseline(row,key),label=labelFor(row.id,key);
          const diff=key==='eps'?Math.round((n-prev)*1e4)/1e4:round(n-prev),ref=evidence(row,key);
          const [delta,dir]=change(row,key);
          return <tr key={key}>
            <th scope="row"><button onClick={event=>onTrend(key,event.currentTarget)} disabled={n==null} aria-label={'查看'+label+'趋势'}>{label}{keyword && isStock(key)?'（期末）':''}{n!=null && <IconChartLine size={15}/>}</button></th>
            <td>{n==null?'—':<button title="查看原值与计算依据" onClick={()=>setField(key)}>{money(n,key,exact)}</button>}</td>
            <td><span className={'fin-change '+dir}>{delta}</span></td><td>{money(prev,key,exact)}</td>
            <td>{prev==null||n==null?'—':(diff>0?'+':'')+money(diff,key,exact).replace('%',' 个百分点')}</td>
            <td>{n!=null && <button className="fin-trace" aria-label={'核对'+label} onClick={()=>setField(key)}>{formula(row,key)?'公式':usesDifference(row,key)?'差额':row.cashParts && isCash(key) && !['cashStart','cashEnd'].includes(key)?'分季相加':'原值'}</button>}</td>
            <td>{n!=null && <OutLink className="text-link" href={ref.url}>{ref.label}</OutLink>}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>}
    <div className="fin-notes">
      {(keyword?fields.some(isCash):selected==='cf') && <p>{capexNote(row.id)}经营现金流减购建支出未包含其他投资和筹资现金流。</p>}
      {row.discussionDifference && fields.includes(row.discussionDifference.key) && <p>
        <OutLink className="text-link" href={pageUrl(row.url,row.discussionDifference.page)}>管理层讨论第 {row.discussionDifference.page} 页</OutLink>
        的{labelFor(row.id,row.discussionDifference.key)}与主表有差异。采用<OutLink className="text-link" href={evidence({...row,isSingle:false},row.discussionDifference.key).url}>合并报表</OutLink>列示金额。
      </p>}
      {(keyword?fields.some(isStock):selected==='bs') && <p>资产负债表均为期末余额，同比与上年同日比较。资产负债率为总负债除以总资产。{isUS(row.id) && '夹层权益单列，不并入负债。'}</p>}
      {!keyword && selected==='segments' && <p>其余收入按营业收入扣除 IDC 及云计算收入计算，含原文四舍五入差额。季报分业务数据按披露的万元数换算。</p>}
      {!keyword && selected==='pl' && <p>毛利率为毛利除以营业收入，归母净利率为归母净利润除以营业收入。{isUS(row.id)?'归属公司金额取人民币列，尚未扣除优先股股息等项目。':'扣非归母和非经常性损益分别取自公告。'}减值损失以负数列示。</p>}
      {row.before && !isUS(row.id) && <p>单季优先取分季披露，其他流量按本期累计减去前一期累计。每股收益和净资产收益率仅用披露的单季数。</p>}
      {row.revisions && <p>同比优先取本期报告的同期栏。<button className="text-link" onClick={onAudit}>对照上年原报</button></p>}
      {row.unavailable?.length>0 && <p>累计同期栏有变化，部分指标缺少可比单季数。<button className="text-link" onClick={onAudit}>查看影响</button></p>}
      <p>“—”表示缺少同口径数据。按亿元或万元展示时有舍入，核验使用原始精度。点金额可查依据。导出包含图中 {series.length} 期的指标和原文链接。</p>
    </div>
    {field && <MetricDrawer company={company} row={row} field={field} onClose={()=>setField(null)}/>}
  </section>;
}


function AuditRecord({row,company,checks,onOpen,folded}) {
  const [open,setOpen]=useState(false);
  const name=company.name+' · '+reportName(row.period);
  const body=<section className="fin-proof-record">
    <h3><button className="text-link" onClick={()=>onOpen(row.id,false,row.period,false)}>{folded?'进入公司看板':name} ↗</button></h3>
    {row.notice && !checks.some(c=>c.note===row.notice) && <p>{row.notice}</p>}
    <div className="fin-proof-list">{checks.map(c=><Check key={c.title} item={c}/>)}</div>
  </section>;
  if (!folded) return body;
  return <details className="fin-proof-period" onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary><IconChevronDown size={16}/>{name} <span>{checks.length} 项</span></summary>
    {open && body}
  </details>;
}

export function PeerAudit({companies,checksFor,period,onOpen,onClose}) {
  const records=useMemo(()=>companies.flatMap(company=>checksFor(company.id)
    .map(item=>({...item,company}))).sort((a,b)=>b.row.period.localeCompare(a.row.period)),[companies,checksFor]);
  const [state,setState]=useState('mismatch'),[selected,setSelected]=useState(''),[current,setCurrent]=useState(false);
  const scope=records.filter(({row})=>(!selected || selected===row.id) && (!current || row.period===period));
  const checks=scope.flatMap(r=>r.checks);
  const display=scope.map(r=>({...r,checks:r.checks.filter(c=>c.state===state)})).filter(r=>r.checks.length>0);
  return <Drawer title="同行财报 · 核验记录" className="fin-library fin-proof" onClose={onClose}>
    <div className="fin-proof-body">
      <p>以累计报表、期末余额和独立披露的分项逐项复算。差额为主表减分项，不用倒算的余额验证总额。金额统一为人民币元。</p>
      <section className="fin-proof-toolbar">
        <label className="fin-select fin-choice">{companies.find(c=>c.id===selected)?.name || '全部公司'}<IconChevronDown size={15}/>
          <select aria-label="筛选核验公司" value={selected} onChange={e=>setSelected(e.target.value)}>
            <option value="">全部公司</option>
            {companies.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}
          </select>
        </label>
        <button className="fin-btn" disabled={!checks.length} onClick={()=>exportChecks(scope,(companies.find(c=>c.id===selected)?.name || '同行')+'_'+(current?period:'全部期间'))}>
          <IconDownload size={15}/>导出全部核验项
        </button>
      </section>
      <label className="fin-only"><input type="checkbox" checked={current} onChange={e=>setCurrent(e.target.checked)}/>仅看{reportName(period)}</label>
      <div className="fin-proof-filters">
        {['mismatch','rounding','partial','equal'].map(s=><button key={s} onClick={()=>setState(s)} aria-pressed={state===s}>
          {statusNames[s]} <b>{checks.filter(c=>c.state===s).length}</b>
        </button>)}
      </div>
      <p>{state==='rounding'?'A 股为 0.01 元，两家美股公司为 1,000 元。保留原数，不视为完全相等。':
        state==='partial'?'部分明细不完整，仅显示未覆盖的金额。':state==='equal'?'按公告精度复算相符，点报告期展开明细。':'包括主表与附注、讨论或其他报告的差异，采用金额见各项首行。'}</p>
      {!display.length && <p>当前范围内没有该类核验记录。</p>}
      {display.map(item=><AuditRecord {...item} key={state+item.row.id+item.row.period} onOpen={onOpen} folded={state==='equal' && display.length>1}/>)}
    </div>
  </Drawer>;
}
