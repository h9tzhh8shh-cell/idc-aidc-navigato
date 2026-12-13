import { useEffect, useMemo, useRef, useState } from 'react';
import { IconArrowLeft, IconArrowRight, IconGripHorizontal, IconBuildingFactory2, IconUsers, IconArrowsExchange, IconCpu, IconBuildingBank, IconShieldCheck, IconDatabase, IconChartBar } from '@tabler/icons-react';
import { OutLink, SourceLogo } from './components.jsx';
import { FinancialChange } from './financial-components.jsx';
import { filterReports } from './catalog.js';
import { amount } from './domain/financial.js';
import { trackedCompanies } from './domain/company-research.js';
import { companyRange, companyDashboardActions, companyFinancialAt, comparablePeers, companyHighlights, companyMediaRange, companyMediaReports, dashboardTypes } from './domain/company-dashboard.js';
import './company-dashboard.css';

const eventIcons = { project: IconBuildingFactory2, contract: IconUsers, acquisition: IconArrowsExchange, technology: IconCpu, capital: IconBuildingBank, risk: IconShieldCheck };
export const securityName = company => company.securities.map(s => ['SZSE','深交所'].includes(s.exchange) ? `${s.code}.SZ` : ['SSE','上交所'].includes(s.exchange) ? `${s.code}.SH` : `${s.exchange}:${s.code}`).join(' / ');

function PeerComparison({ data, company, companies, financial, through, onCompany }) {
  const [field,setField] = useState('revenue');
  const peers = comparablePeers(data,companies.includes(company)?companies:[company,...companies],financial,through,field);
  if (peers.length<2) return <p className="company-dashboard-empty">本期暂无可直接比较的同行财报，可切换公司或时间范围。</p>;
  const low = Math.min(0,...peers.map(row=>row.value));
  const high = Math.max(0,...peers.map(row=>row.value));
  const position = value => 100*(value-low)/(high-low || 1);
  const zero = position(0);
  const period = financial.financial.period;
  return <section className="peer-comparison">
    <div className="peer-intro">
      <div><h3>{period.label}</h3><p>与{company.name}同一报告期、同一币种的公司整体业绩，含其他业务。</p></div>
      <div className="segment" role="group" aria-label="选择对比指标">
        {[['revenue','营业收入'],['profit','归母净利润']].map(([key,label])=>
          <button key={key} aria-pressed={field===key} onClick={()=>setField(key)}>{label}</button>)}
      </div>
    </div>
    <div className="peer-row peer-labels"><span>公司</span><span>本期金额</span><span>上年同期</span><span>同比变化</span><span>来源</span></div>
    {peers.map(({company:item,metric,value,report})=>{
      const current = company.id===item.id;
      return <div key={item.id} className={'peer-row'+(current?' current':'')}>
        <button className="peer-company" aria-current={current?'true':undefined} onClick={()=>onCompany(item.id)}>{item.name}</button>
        <div className="peer-this">
          <span className="peer-track" aria-hidden="true"><i style={{left:zero+'%'}}/>
            <b className={value<0?'negative':''} style={{left:Math.min(position(value),zero)+'%',width:Math.abs(position(value)-zero)+'%'}}/>
          </span>
          <strong title={metric.label}>{amount(metric)}</strong>
        </div>
        <span className="peer-prior">{amount(metric,metric.priorValue)}</span>
        <FinancialChange metric={metric}/>
        <OutLink href={report.financial.evidence.url} className="text-link">财报</OutLink>
      </div>;
    })}
  </section>;
}

function Timeline({ actions, eventId, expanded }) {
  const entries = expanded ? actions : companyHighlights(actions);
  const ordered = [...entries].reverse();
  if (!actions.length) return <p className="company-dashboard-empty">当前范围暂无重大动作。</p>;
  return <ol className="timeline-list">
      {ordered.map(action=>{
        const Icon = eventIcons[action.type];
        return <li key={action.id} data-event-id={action.id} className={action.id===eventId?'selected-event':''}>
          <time dateTime={action.date}>{action.date}</time>
          <div className="event-symbol" data-type={action.type}><Icon size={18}/></div>
          <div className="event-body">
            <h4><OutLink href={action.url}>{action.title}</OutLink></h4>
            <p>{action.summary}</p>
            <div className="event-meta"><span>{dashboardTypes[action.type]}</span>{action.publisher}</div>
            {action.nodes.length>1 && <details open={eventId===action.id || undefined}><summary>{action.nodes.length} 个进展节点</summary>
              {action.nodes.map(node=><p key={node.id}>{node.occurredAt || node.report?.publishedAt}　<OutLink href={node.report.originalUrl || node.report.url}>{node.title}</OutLink></p>)}
            </details>}
          </div>
        </li>;
      })}
    </ol>;
}

function MediaReports({ reports, companyId, rangeKey, height, onHeight, expanded }) {
  const viewport = useRef(null);
  const drag = useRef(null);
  const [measuredHeight, setMeasuredHeight] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setMeasuredHeight(Math.round(entry.contentRect.height)));
    observer.observe(viewport.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => { viewport.current?.scrollTo({ top: 0 }); }, [companyId, rangeKey]);
  function resize(value) { onHeight(Math.max(80, Math.min(1200, value))); }
  function beginResize(event) {
    if (event.button !== 0) return;
    drag.current = { y: event.clientY, height: viewport.current.getBoundingClientRect().height };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function endResize() { drag.current = null; }
  function resizeByKey(event) {
    const current = viewport.current.getBoundingClientRect().height;
    const next = { ArrowDown: current + 40, ArrowUp: current - 40, Home: 80, End: 1200 }[event.key];
    if (next !== undefined) { event.preventDefault(); resize(next); }
  }
  return <>
    <div id="company-media-window" className="company-media-window" ref={viewport} tabIndex={0} role="region" aria-label="相关媒体报道列表" style={{ height: expanded ? undefined : height ?? undefined, maxHeight: expanded ? 'none' : height ?? 340 }}>
      {reports.length ? <ol className="company-media-list">{reports.map(report => <li key={report.id} data-report-id={report.id}>
        <time dateTime={report.publishedAt}>{report.publishedAt}</time>
        <div className="company-media-content"><h4><OutLink href={report.originalUrl || report.url}>{report.title}</OutLink></h4><p>{report.summary}</p>
          <div className="company-media-meta"><span>{report.originalPublisher}</span><span className="company-media-kind">{report.authorship?.type === 'repost' ? '转载' : report.judgmentTypes.includes('opinion') ? '解读' : '报道'}</span></div>
        </div><OutLink className="company-media-source" href={report.originalUrl || report.url}>阅读原文</OutLink>
      </li>)}</ol> : <p className="company-dashboard-empty">当前时间范围暂无媒体报道。</p>}
    </div>
    {reports.length > 0 && <div className="company-media-resize" role="separator" tabIndex={0} aria-label="调整媒体报道窗口高度" aria-controls="company-media-window" aria-orientation="horizontal" aria-valuemin={80} aria-valuemax={Math.max(1200, measuredHeight)} aria-valuenow={measuredHeight} onPointerDown={beginResize} onPointerMove={event => { if (drag.current) resize(drag.current.height + event.clientY - drag.current.y); }} onPointerUp={endResize} onPointerCancel={endResize} onLostPointerCapture={endResize} onKeyDown={resizeByKey}>
      <IconGripHorizontal size={19} aria-hidden="true"/><span>拖动调整高度</span>
    </div>}
  </>;
}

export function CompanyDashboard({ data, sources, companyId, eventId, rangeKey = '2026', eventType = '', companyTab = 'timeline', onCompany, onRange, onEventType, onTab, onRead, onBack }) {
  const [showAll, setShowAll] = useState(false);
  const [mediaHeight, setMediaHeight] = useState(null);
  const [mediaExpanded, setMediaExpanded] = useState(false);
  const title = useRef(null);
  const company = data.companies.find(company => company.id === companyId);
  const companies = trackedCompanies(data);
  const quickIds = ['sinnet', 'xingyun', 'vnet', 'sharetronic', 'gds', 'hec'];
  const quickCompanies = companies.filter(item => quickIds.includes(item.id));

  const range = companyRange(rangeKey);
  const mediaRange = companyMediaRange(undefined, range);
  const displayedMediaRange = mediaRange || range;
  const comparing = companyTab==='compare';
  const readingMedia = companyTab === 'media';
  const mediaReports = readingMedia ? companyMediaReports(data, companyId, mediaRange) : [];
  const actions = useMemo(() => readingMedia ? [] : companyDashboardActions(data, companyId, range, eventType), [data, companyId, range.start, range.end, eventType, readingMedia]);

  const through = range.end < data.maintainedAt ? range.end : data.maintainedAt;
  const financial = useMemo(() => companyFinancialAt(data, companyId, through), [data, companyId, through]);
  const reportCount = useMemo(()=>filterReports(data.reports,sources,{companies:[companyId]}).length,[data,sources,companyId]);
  const source = sources.find(source => source.sourceType === 'company' && source.companyIds?.includes(companyId));
  const website = company?.discoveryProfile?.website || source?.entryUrl;
  useEffect(() => { setShowAll(Boolean(eventId)); }, [companyId, rangeKey, eventType, eventId]);
  useEffect(() => {
    if (eventId && showAll) document.querySelector('.selected-event')?.scrollIntoView({block:'center'});
  }, [eventId, showAll]);
  useEffect(() => { title.current?.focus({ preventScroll: true }); }, [companyId]);
  useEffect(() => { setMediaHeight(null); setMediaExpanded(false); }, [companyId, rangeKey]);
  function changeTabByKey(event, index) {
    const next = { ArrowRight: (index+1)%3, ArrowLeft: (index+2)%3, Home: 0, End: 2 }[event.key];
    if (next !== undefined) { event.preventDefault(); onTab(['timeline','media','compare'][next]); event.currentTarget.parentElement.children[next].focus(); }
  }
  if (!company) return <section className="empty-state"><h2>未找到该公司</h2><button className="button secondary" onClick={onBack}>返回检索</button></section>;
  if (eventId && !data.events.some(event => event.id === eventId && event.companyIds.includes(companyId))) return <section className="empty-state"><h2>未找到该公司的事项</h2><button className="button secondary" onClick={onBack}>返回检索</button></section>;
  return <section className="company-dashboard" id="results" tabIndex={-1} aria-label="同行公司看板">
    <div className="company-dashboard-controls">
      {companies.some(item => item.id === companyId) ? <div className="company-switcher" role="group" aria-label="公司选择">{quickCompanies.map(item =>
        <button key={item.id} aria-pressed={item.id === companyId} onClick={() => onCompany(item.id)}>{item.name}<small>{securityName(item)}</small></button>
      )}</div> : <span className="company-detail-name">{company.name}</span>}
      <select className="more-companies" aria-label="选择同行公司" value={companyId} onChange={event=>onCompany(event.target.value)}>
        {!companies.includes(company) && <option value={company.id}>{company.name}</option>}
        {companies.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
      <label><span>时间范围</span><select aria-label="时间范围" value={rangeKey} onChange={e => onRange(e.target.value)}>
        <option value="2026">2026-01-01 至今</option><option value="90">近90天</option><option value="30">近30天</option><option value="2026-h1">2026年上半年</option>
      </select></label>
      <button className="text-link company-dashboard-back" onClick={onBack}><IconArrowLeft size={16} aria-hidden="true"/>返回检索</button>
    </div>
    <div className="company-dashboard-overview">
      <div className="company-dashboard-identity">{source && <SourceLogo source={source} large/>}<div><h2 ref={title} tabIndex={-1}>{company.name}<small>{securityName(company)}</small></h2><p>{company.discoveryProfile?.businessIdentity || company.legalName}</p><div className="company-links">{companies.includes(company) && <>
        <button className="fin-entry" onClick={()=>onTab('finance')}><IconChartBar size={16}/>财务看板</button>
        <button className="fin-entry fin-entry-compare" onClick={()=>onTab('finance',true)}>同行财务对比<IconArrowRight size={14}/></button>
      </>}{reportCount>0 && <button className="text-link" onClick={()=>onRead(company.id)}>全部关联资料 {reportCount} 篇<IconArrowRight size={14}/></button>}{website && <OutLink className="text-link" href={website}>公司官网</OutLink>}</div></div></div>
      <div className="company-dashboard-financial" aria-label="公司财务">
        {['revenue', 'profit'].map((key, index) => { const metric = financial?.financial[key]; const formatted = metric && amount(metric).match(/^([-\d,.]+)(.+)$/); const Icon = index ? IconChartBar : IconDatabase; return <article className={`company-metric company-metric-${key}`} key={key} data-financial-id={financial?.id}>
          <div className="company-metric-heading"><Icon size={22} aria-hidden="true"/><h3>{index ? '净利润' : '营业收入'}</h3>{financial && <OutLink className="company-metric-source" href={financial.financial.evidence.url}>财报</OutLink>}</div>
          {metric ? <><strong className="company-metric-value"><span>{formatted[1]}</span><small>{formatted[2]}</small></strong><div className="company-metric-change"><span>同比</span><FinancialChange metric={metric}/></div><p className="prior">上年同期 {amount(metric,metric.priorValue)}</p><p>{financial.financial.period.label}{index && metric.label.includes('归属') ? ' · 归母' : ''}</p></> : <p className="company-metric-empty">暂无财报</p>}
        </article>; })}
      </div>
    </div>
    <section className="company-timeline-section" aria-label="公司重大动作与媒体报道">
      <div className="company-research-heading">
        <div className="company-research-tabs" role="tablist" aria-label="公司研究内容">{[['timeline', '重大动作'], ['media', '媒体报道'], ['compare', '同行业绩对比']].map(([id, label], index) => <button key={id} id={`company-tab-${id}`} role="tab" aria-selected={companyTab === id} aria-controls={`company-panel-${id}`} tabIndex={companyTab === id ? 0 : -1} onClick={() => onTab(id)} onKeyDown={event => changeTabByKey(event, index)}>{label}</button>)}</div>
        <span className="company-range-label">{comparing ? '截至 '+through+' 已披露' : readingMedia ? `${rangeKey === '2026' ? '近三个月 · ' : ''}${displayedMediaRange.start} — ${displayedMediaRange.end}` : `${range.start} — ${range.end}`}</span>
        {readingMedia ? mediaReports.length > 4 && <button className="text-link company-panel-expand" onClick={() => { setMediaHeight(null); setMediaExpanded(!mediaExpanded); }} aria-expanded={mediaExpanded} aria-controls="company-media-window">{mediaExpanded ? '收起' : '查看全部'}<IconArrowRight size={15} aria-hidden="true"/></button> : !comparing && actions.length > 8 && <button className="text-link company-panel-expand" onClick={()=>setShowAll(!showAll)} aria-expanded={showAll}>{showAll ? '仅看重点' : `查看全部 ${actions.length} 项`}<IconArrowRight size={15} aria-hidden="true"/></button>}
      </div>
      {comparing ? <div role="tabpanel" id="company-panel-compare" aria-labelledby="company-tab-compare"><PeerComparison data={data} company={company} companies={companies} financial={financial} through={through} onCompany={onCompany}/></div> : readingMedia ? <div role="tabpanel" id="company-panel-media" aria-labelledby="company-tab-media"><MediaReports reports={mediaReports} companyId={companyId} rangeKey={rangeKey} height={mediaHeight} expanded={mediaExpanded} onHeight={value => { setMediaHeight(value); setMediaExpanded(false); }}/></div> : <div role="tabpanel" id="company-panel-timeline" aria-labelledby="company-tab-timeline">
      <div className="company-event-filters" role="group" aria-label="事件类型">{[['', '全部'], ...Object.entries(dashboardTypes)].map(([id, label]) => <button key={id} aria-pressed={eventType === id} onClick={() => onEventType(id)}>{label}</button>)}</div>
      <Timeline actions={actions} eventId={eventId} expanded={showAll}/>
      </div>}
    </section>
  </section>;
}
