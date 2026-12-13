import { useState } from 'react';
import { SegmentDrawer } from './finance-proof.jsx';
import { IconArrowUpRight, IconChevronDown } from '@tabler/icons-react';
import { OutLink } from './components.jsx';
import { asOf, baseline, change, decimal, evidence, isUS, labels, money, pageUrl, reportName, round, signedMoney } from './domain/finance.js';
import { revenueBridge, segmentMetrics, segmentPrior, splitPeriod } from './domain/finance-comparison.js';
import { segmentRef } from './domain/finance-reconciliation.js';

const palette=['#2464ed','#09a69d','#83a8f0','#6759c3','#e1ab59','#bdcce0','#d6dfea'];
export const businessType={sinnet:'IDC 与云计算',athub:'定制数据中心',aofei:'IDC 与云网',range:'IDC 与 AIDC',
  sharetronic:'存储及算力设备',hec:'材料与 AI 业务',xingyun:'电商与服务器',hongjing:'算力与智慧城市',vnet:'批发及零售 IDC',gds:'数据中心运营'};

export function SegmentChange({base,item,value,field='growth'}) {
  if (value==null) return '—';
  const label=(value>0?'+':'')+decimal(value)+(field==='growth'?'%':' 个百分点');
  return <span className={value>0?'up':value<0?'down':''}>{item.rates?.[field]!=null?
    <a href={pageUrl(base.url,item.rates.p)} title={'公告披露 · 第 '+item.rates.p+' 页'} target="_blank" rel="noreferrer">{label}</a>:
    <span title="根据上年同名分项复算">{label}</span>}</span>;
}

export function Capacity({row}) {
  const v=row.operation, gds=row.id==='gds', wholesale=v.market==='批发 IDC';
  const unit=gds?'㎡':wholesale?'MW':'个';
  const size=n=>decimal(n,0)+' '+unit;
  const prev=row.previous?.operation;
  const diff=prev?.market===v.market?round(v.rate-prev.rate):null;
  return <section className="fin-card fin-capacity">
    <div className="fin-title"><h2>{gds?'机房面积':'批发 IDC'===v.market?'批发 IDC 容量':'机柜'}与利用率</h2>
      <OutLink className="text-link" href={pageUrl(row.url,v.usedPage)}>运营披露</OutLink></div>
    <p className="fin-caption">{asOf(row.period)} · {v.market}{gds && <>　<OutLink className="text-link" href={pageUrl(row.url,v.ratePage)}>利用率原文</OutLink></>}</p>
    <div className="fin-occupancy">
      <strong>{decimal(v.rate,1)}<small>%</small></strong>
      {diff!=null && <span>同比 <b className={diff>0?'up':diff<0?'down':''}>{diff>0?'+':''}{decimal(diff,1)} 个百分点</b></span>}
    </div>
    <div className="fin-meter" aria-hidden="true"><i style={{width:v.rate+'%'}}/>{gds && <i style={{width:(v.commit-v.rate)+'%'}}/>}</div>
    <div className="fin-cap-line">
      {v.used!=null && <span>已使用 <b>{size(v.used)}</b></span>}
      <span>{wholesale?'在运容量':gds?'在营面积':'在管机柜'} <b>{size(v.service)}</b></span>
    </div>
    <div className="fin-cap-detail">
      {gds && <><span>在建面积 <a className="text-link" href={pageUrl(row.url,v.constructionPage)} target="_blank" rel="noreferrer"><b>{size(v.construction)}</b></a></span>
        <span>在营面积签约率 <a className="text-link" href={pageUrl(row.url,v.commitPage)} target="_blank" rel="noreferrer"><b>{decimal(v.commit,1)}%</b></a></span></>}
      {wholesale && <><span>成熟项目利用率 <b>{decimal(v.mature,1)}%</b></span><span>爬坡项目利用率 <b>{decimal(v.ramp,1)}%</b></span></>}
    </div>
    <div className="fin-summary">
      {wholesale?<p>零售 IDC 在运 {decimal(v.retail,0)} 个机柜，已用 {decimal(v.retailUsed,0)} 个，利用率 {decimal(v.retailRate,1)}%。单柜月经常性收入 {decimal(v.mrr,0)} 元。</p>:
        gds?<p>签约率与利用率相差 <b>{decimal(v.commit-v.rate,1)} 个百分点</b>。浅色段为已签约但尚未使用的比例差。</p>:
        <p>{v.used==null?'公司披露复合利用率，未按该比例反推客户使用机柜数。':'按全公司机柜数量统计，2024 年起批发与零售业务分别披露。'}</p>}
    </div>
  </section>;
}

function Expenses({row}) {
  const keys=['selling','admin','rd','finance'].filter(k=>row.values[k]!=null);
  const max=Math.max(...keys.map(k=>Math.abs(row.values[k])),1);
  if (!keys.length) return <section className="fin-card">
    <div className="fin-title"><h2>可用数据范围</h2></div>
    <p className="fin-caption">{row.notice || '该期只列明报告直接披露的指标。'}</p>
  </section>;
  return <section className="fin-card">
    <div className="fin-title"><h2>期间费用构成</h2><OutLink className="text-link" href={evidence(row,keys[0]).url}>利润表</OutLink></div>
    <p className="fin-caption">该期没有可比的分业务收入，以下为本期费用。</p>
    <div className="fin-expenses">{keys.map(k=><div key={k}>
      <span>{labels[k]}</span><div><i style={{width:Math.abs(row.values[k])/max*100+'%'}}/></div><b>{money(row.values[k])}</b>
    </div>)}</div>
    {row.values.expenses!=null && <p className="fin-summary">合计 <strong>{money(row.values.expenses)}</strong>　占收入 {decimal(row.values.expenses/row.values.revenue*100)}%</p>}
  </section>;
}

function SinnetQuarter({row}) {
  const v=row.values;
  const parts=[['idc','IDC 及增值'],['cloud','云计算'],['other','其余收入']];
  const margins=v.idcMargin!=null;
  return <section className="fin-card fin-segments">
    <div className="fin-title"><h2>业务收入构成</h2><OutLink className="text-link" href={evidence(row,'idc').url}>业务披露</OutLink></div>
    <div className="fin-stack" aria-hidden="true">{parts.map(([k])=><i key={k} className={k} style={{width:100*v[k]/v.revenue+'%'}}/>)}</div>
    <table><thead><tr><th>业务</th><th>占比</th><th>收入</th><th>同比</th>{margins && <th>毛利率</th>}</tr></thead>
      <tbody>{parts.map(([k,name])=>{
        const [label,dir]=change(row,k);
        return <tr key={k}><th scope="row"><i className={k}/>{name}</th><td>{decimal(100*v[k]/v.revenue,1)}%</td>
          <td>{money(v[k])}</td><td className={dir}>{label}</td>{margins && <td>{money(v[k+'Margin'],k+'Margin')}</td>}</tr>;
      })}</tbody>
    </table>
    <div className="fin-summary">
      {baseline(row,'idc')!=null && <p>收入同比变动　IDC <b>{signedMoney(round(v.idc-row.prior.idc))}</b>，云计算 <b>{signedMoney(round(v.cloud-row.prior.cloud))}</b>。</p>}
      {margins && baseline(row,'idcMargin')!=null && <p>IDC 毛利率由 <b>{money(row.prior.idcMargin,'idcMargin')}</b> 变为 <b>{money(v.idcMargin,'idcMargin')}</b>。</p>}
      <p>{row.segmentDelta?'单季分项取累计差额，约至百元。':'分项按公告精度列示。'}其余收入为差额。</p>
    </div>
  </section>;
}

function RevenueChange({bridge,onSelect}) {
  const {total,previous,items}=bridge;
  const main=items[0],max=Math.max(Math.abs(main.amount),1);
  return <details className="fin-revenue-change">
    <summary>
      <span>营收同比 <b>{signedMoney(total)}</b>，{main.segment.name} <b>{signedMoney(main.amount)}</b></span>
      <span>拆解<IconChevronDown size={14}/></span>
    </summary>
    <div className="fin-bridge">{items.map(({segment,amount:n})=><div key={segment.name}>
      <button onClick={()=>onSelect(segment)} className="text-link">{segment.name}</button>
      <div aria-hidden="true"><i className={n<0?'negative':'positive'} style={{width:Math.abs(n)/max*50+'%'}}/></div>
      <b className={n<0?'down':n>0?'up':''} title={money(n,'',true)}>{signedMoney(n)}</b>
    </div>)}</div>
    <p className="fin-note">本期收入减去 <OutLink className="text-link" href={segmentRef(previous,previous.segments[0],'revenue').url}>{reportName(previous.period)}</OutLink> 同名业务收入。按变动金额绝对值排序，点业务名核对两期原数。</p>
  </details>;
}

export function Business({row,history,company,onPeriod}) {
  const [selected,setSelected]=useState(null);
  if (isUS(row.id)) return <Capacity row={row}/>;
  if (row.values.idc!=null && (!row.segments || row.isSingle)) return <SinnetQuarter row={row}/>;
  const base=history.find(t=>t.period===splitPeriod(row.period) && t.segments);
  if (!base) return <Expenses row={row}/>;
  const here=base.period===row.period && !row.isSingle;
  const pieces=base.segments, total=base.values.revenue;
  const gap=round(total-pieces.reduce((s,x)=>s+x.revenue,0));
  const bad=base.segmentScope==='mismatch';
  const margin=pieces.some(item=>item.cost!=null);
  const primary=segmentRef(base,pieces[0],'revenue');
  const hasPrev=pieces.some(item=>item.rates?.growth!=null || segmentPrior(history,base,item));
  const highlighted=pieces.find(item=>item.note);
  const flaggedCost=pieces.some(s=>s.costItems && Math.abs(round(s.cost-s.costItems.reduce((sum,x)=>sum+x.amount,0)))>.01);
  const bridge=revenueBridge(history,base);
  return <section className="fin-card fin-segments">
    <div className="fin-title">
      <h2>{bad?'业务附注差异':'业务收入构成'}</h2>
      <OutLink className="text-link" href={primary.url}>业务披露</OutLink>
    </div>
    {!here && <div className="fin-other-date">
      <button onClick={()=>onPeriod(base.period,false)}>{reportName(base.period)}<IconArrowUpRight size={14}/></button>
      <span>最近可用分项，按报告累计口径</span>
    </div>}
    {!bad && <div className="fin-stack" aria-hidden="true">{pieces.map((p,i)=><i key={p.name} style={{width:100*p.revenue/total+'%',background:palette[i]}}/>)}
      {gap>0 && <i className="fin-uncovered" style={{width:100*gap/total+'%'}}/>}</div>}
    <table className="fin-products"><thead><tr><th>业务</th><th>收入</th>{!bad && <th>占比</th>}{hasPrev && <th>同比</th>}{margin && <th>毛利率</th>}</tr></thead>
      <tbody>{pieces.map((p,i)=>{
        const {growth:pct,margin:rate}=segmentMetrics(p,segmentPrior(history,base,p));
        return <tr key={p.name}>
          <th scope="row"><i style={{background:palette[i]}}/><a href={segmentRef(base,p,'revenue').url} title={p.name+' · 收入原文'} target="_blank" rel="noreferrer">{p.name}</a></th>
          <td><button className="fin-open-value" aria-label={'查看'+p.name+'收入和成本'} title="核对分项与合并收入" onClick={()=>setSelected(p)}>{money(p.revenue)}</button></td>
          {!bad && <td>{decimal(100*p.revenue/total,1)}%</td>}
          {hasPrev && <td><SegmentChange base={base} item={p} value={pct}/></td>}
          {margin && <td>{rate!=null?<a href={segmentRef(base,p,'cost').url} target="_blank" rel="noreferrer" title={'成本 '+money(p.cost,'',true)}>{decimal(rate)}%</a>:'—'}</td>}
        </tr>;
      })}</tbody>
    </table>
    {selected && <SegmentDrawer company={company} history={history} base={base} segment={selected} onClose={()=>setSelected(null)}/>}
    {bridge && <RevenueChange bridge={bridge} onSelect={setSelected}/>}
    {base.scale && <p className="fin-note fin-scale-note">{base.scale.name} <OutLink className="text-link" href={pageUrl(base.url,base.scale.page)}>{base.scale.value}</OutLink>{base.scale.context && ' · '+base.scale.context}</p>}
    {highlighted && <p className="fin-note">{highlighted.note} {highlighted.scopePage && <OutLink className="text-link" href={pageUrl(base.url,highlighted.scopePage)}>业务范围</OutLink>} <OutLink className="text-link" href={pageUrl(base.url,highlighted.notePage)}>合同说明</OutLink></p>}
    {bad?<p className="fin-note">{base.notice}</p>:gap>0?
      <p className="fin-note">仅列已披露项目。其余 {money(gap)} 为差额，未计入业务分类。</p>:
      (hasPrev || flaggedCost) && <p className="fin-note">{hasPrev?'同比优先用公告值，缺少时按同名分项复算。':''}{flaggedCost?'成本分析表与分产品表的成本分类有差异，毛利率按分产品表计算。':''}</p>}
  </section>;
}
