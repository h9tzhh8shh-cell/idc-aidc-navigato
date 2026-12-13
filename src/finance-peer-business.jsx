import { useState } from 'react';
import { SegmentDrawer } from './finance-proof.jsx';
import { IconChevronRight } from '@tabler/icons-react';
import { OutLink } from './components.jsx';
import { decimal, evidence, money, pageUrl, rangeName, reportName, round } from './domain/finance.js';
import { segmentRef } from './domain/finance-reconciliation.js';
import { Capacity, SegmentChange } from './finance-business.jsx';
import { saveCsv } from './finance-export.js';

export function exportBusiness(data,period,current) {
  const lines=[['公司','拆分期间','公告业务名称','收入（元）','收入同比（%）','占合并收入（%）','成本（元）','毛利率（%）','毛利率同比变动（百分点）',
    '合并收入（元）','上年同名收入（元）','上年同名成本（元）','收入同比口径','毛利率口径','毛利率变动口径',
    '收入原文','成本原文','合并收入原文','公告比率原文','上年同名收入原文','上年同名成本原文','备注','业务范围','合同说明']];
  const num=v=>v==null?'':round(v);
  for (const {rows} of data.groups) for (const {company,base,segment,prev,share,growth,margin,delta} of rows) {
    const r=current.find(t=>t.id===company.id);
    const rates=segment.rates;
    const method=(k,value)=>value==null?'':rates?.[k]!=null?'本期公告':k==='margin'?'按分项收入及成本复算':'按上年同名分项复算';
    lines.push([company.name,rangeName(period,false),segment.name,segment.revenue,num(growth),num(share),segment.cost,num(margin),num(delta),
      r.values.revenue,prev?.revenue,prev?.cost,method('growth',growth),method('margin',margin),method('delta',delta),
      segmentRef(base,segment,'revenue').url,segment.cost==null?'':segmentRef(base,segment,'cost').url,evidence(r,'revenue').url,
      rates && pageUrl(base.url,rates.p),prev && segmentRef(r.previous,prev,'revenue').url,prev?.cost==null?'':segmentRef(r.previous,prev,'cost').url,
      segment.note,segment.scopePage && pageUrl(base.url,segment.scopePage),segment.notePage && pageUrl(base.url,segment.notePage)]);
  }
  if (data.scales.length) {
    lines.push([],['公司','报告期','公司披露口径','规模原值','范围与时点','原始公告']);
    for (const r of data.scales) for (const t of [r.previous,r]) if (t?.scale) {
      const s=t.scale;
      lines.push([r.company.name,reportName(t.period),s.name,s.value,s.context,pageUrl(t.url,s.page)]);
    }
  }
  if (data.operations.length) {
    lines.push([],['公司','期末','业务范围','单位','在营规模','已使用','利用率（%）','签约率（%）','在建面积（平方米）','成熟项目利用率（%）','爬坡项目利用率（%）','单柜月经常性收入（元）','规模原文','已使用原文','利用率原文','签约率原文','在建面积原文']);
    for (const {company,row} of data.operations) {
      const v=row.operation;
      lines.push([company.name,row.period,v.market,row.id==='gds'?'平方米':v.market==='批发 IDC'?'MW':'个',v.service,v.used,v.rate,v.commit,v.construction,v.mature,v.ramp,'',
        pageUrl(row.url,v.servicePage),v.used==null?'':pageUrl(row.url,v.usedPage),pageUrl(row.url,v.ratePage),
        v.commitPage && pageUrl(row.url,v.commitPage),v.constructionPage && pageUrl(row.url,v.constructionPage)]);
      if (v.retail) lines.push([company.name,row.period,'零售 IDC','个',v.retail,v.retailUsed,v.retailRate,'','','','',v.mrr,row.url,row.url,row.url,'','']);
    }
  }
  saveCsv('同行业务分项_'+period,lines);
}

function CapacityTable({rows,period,onOpen}) {
  const prior=rows.find(r=>r.previous?.scale)?.previous;
  function cell(row) {
    const s=row?.scale;
    if (!s) return <span>—</span>;
    return <div>
      <OutLink className="text-link" href={pageUrl(row.url,s.page)}>{s.value}</OutLink>
      <span>{s.name}</span>
      {s.context && <small>{s.context}</small>}
    </div>;
  }
  return <section className="peer-scale">
    <div className="fin-title"><h2>数据中心运营规模</h2></div>
    <p>机柜折算功率和电力统计范围各异。按报告原称列示，仅看已建成、交付或运营规模。</p>
    <div className="peer-scale-head"><span>公司</span>{prior && <span>{reportName(prior.period)}</span>}<span>{reportName(period)}</span></div>
    {rows.map(r=><div key={r.id}>
      <button className="text-link" onClick={()=>onOpen(r.id,false,period,false)}>{r.company.name}<IconChevronRight size={14}/></button>
      {prior && cell(r.previous)}
      {cell(r)}
    </div>)}
  </section>;
}

export function PeerBusiness({data,histories,period,onOpen}) {
  const [selected,setSelected]=useState(null);
  const {groups,missing,operations,scales}=data;
  const notes=groups.flatMap(g=>g.rows).filter(r=>r.segment.note);
  return <>
    <div className="peer-seg-intro">
      <strong>{reportName(period)} · {rangeName(period,false).split('年 ')[1]}累计</strong>
      <span>点公司看对应财报，点收入核对业务分项与合并口径。</span>
    </div>
    {groups.length>0 && <div className="peer-scroll peer-seg-table" tabIndex={0} role="region" aria-label="算力相关业务分项">
      <table>
        <thead><tr><th>公司与公告分项</th><th>收入<small className="peer-mobile">同比</small></th><th data-field="salesYoY">收入同比</th><th>占合并营收</th><th>毛利率</th><th>毛利率同比</th><th>营业成本</th><th>原文</th></tr></thead>
        {groups.map(group=><tbody key={group.name}>
          <tr className="peer-divider"><th colSpan={8} scope="rowgroup"><span>{group.name}</span></th></tr>
          {group.rows.map(({company,base,segment,share,growth,margin,delta})=><tr className="fin-peer-row" key={company.id+segment.name}
            onClick={e=>{if (!e.target.closest('a,.fin-open-value')) onOpen(company.id,false,period,false);}}>
            <th scope="row"><button><span>{company.name}<small>{segment.name}</small></span></button></th>
            <td><button className="fin-open-value" onClick={()=>setSelected({company,base,segment})} aria-label={'核对'+company.name+segment.name+'收入'} title="查看收入占比与毛利计算">{money(segment.revenue)}</button>
              <small className="peer-mobile"><SegmentChange base={base} item={segment} value={growth}/></small></td>
            <td data-field="salesYoY"><SegmentChange base={base} item={segment} value={growth}/></td>
            <td><div className="peer-amount"><span aria-hidden="true"><i style={{width:share+'%'}}/></span><b>{decimal(share,1)}%</b></div></td>
            <td>{margin==null?'—':decimal(margin)+'%'}</td>
            <td><SegmentChange base={base} item={segment} value={delta} field="delta"/></td>
            <td>{segment.cost!=null?<a title={money(segment.cost,'',true)+' · 成本原文'} target="_blank" rel="noreferrer"
              href={segmentRef(base,segment,'cost').url}>{money(segment.cost)}</a>:'—'}</td>
            <td><OutLink className="text-link" href={segmentRef(base,segment,'revenue').url}>第 {segment.p} 页</OutLink></td>
          </tr>)}
        </tbody>)}
      </table>
    </div>}
    {(missing.length>0 || groups.length>0) && <footer className="fin-note">
      {notes.map(({segment,base})=><p key={segment.name} className="peer-footnote">
        {segment.note} {segment.scopePage && <OutLink className="text-link" href={pageUrl(base.url,segment.scopePage)}>业务范围</OutLink>} <OutLink className="text-link" href={pageUrl(base.url,segment.notePage)}>合同说明</OutLink>
      </p>)}
      {missing.length>0 && <p>{missing.join('、')}在该期没有可独立列示的同口径分项。</p>}
      <p>仅列 A 股报告中单列的相关业务。同比优先采用公告披露的可比口径，缺少时按上年同名分项复算。“—”表示缺少可比数。点成本看原文。</p>
    </footer>}
    {selected && <SegmentDrawer {...selected} history={histories[selected.company.id]} onClose={()=>setSelected(null)}/>}
    {scales.length>0 && <CapacityTable rows={scales} period={period} onOpen={onOpen}/>}
    {operations.length>0 && <div className="peer-operations">
      {operations.map(({company,row})=><div key={company.id}>
        <button onClick={()=>onOpen(company.id,false,period,false)}>{company.name}<IconChevronRight size={16}/></button>
        <Capacity row={row}/>
      </div>)}
    </div>}
  </>;
}
