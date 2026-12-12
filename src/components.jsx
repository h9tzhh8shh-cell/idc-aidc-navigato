import { memo, useMemo, useEffect, useId, useRef, useState } from 'react';
import { Bookmark, Drawer } from './library.jsx';
import { IconChevronDown, IconChevronLeft, IconChevronRight, IconArrowUpRight, IconBuilding } from '@tabler/icons-react';
import data from '../public/assets/catalog.json';
import logos from './logos.json';
import { FinancialPreview } from './financial-components.jsx';
import { SmmPricePreview, smmPriceReportId } from './smm-prices.jsx';
import { evidenceUrl, getReportMatchReason, getSourcePreviewSelection, getSourceReports, TOPICS, sortReportsByDate } from './catalog.js';
import { judgmentLabels } from './domain/catalog.js';
import { sourceName } from './domain/source-browser.js';
const labels = data.labelMaps;

export function Highlight({ text = '', query = '' }) {
  const words = query.trim().split(/\s+/).filter(Boolean).map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!words.length) return text;
  return String(text).split(new RegExp(`(${words.join('|')})`, 'ig')).map((s, i) => i % 2 ? <mark key={i}>{s}</mark> : s);
}
export function SourceLogo({ source, large = false }) {
  return <span className={`source-logo ${large ? 'large' : ''} ${['ornn-gpu', 'hec-disclosures', 'mysteel-computing', 'nea-electricity', 'athub-news', 'athub-disclosures', 'xingyun-disclosures', 'c114-telecom', 'jiemian-industry'].includes(source.id) ? 'dark' : ''}`}>{logos[source.id] ? <img src={logos[source.id]} loading="lazy" alt="" /> : <IconBuilding size={large ? 34 : 27} stroke={1.5} aria-hidden="true" />}</span>;
}
export function OutLink({ href, children, className = '' }) {
  return <a className={className} href={href} target="_blank" rel="noopener noreferrer">{children}<IconArrowUpRight size={17} stroke={1.8} aria-hidden="true" /><span className="sr-only">（在新标签页打开）</span></a>;
}
export function Facet({ title, children, initialOpen = true }) {
  const [open, setOpen] = useState(initialOpen);
  return <section className="facet"><button className="facet-heading" onClick={() => setOpen(!open)} aria-expanded={open}>{title}<IconChevronDown size={16} className={open ? '' : 'rotate'} aria-hidden="true" /></button>{open && <div className="facet-options">{children}</div>}</section>;
}
export function CheckOption({ label, checked, onChange, hint, level = 0 }) {
  return <label className={`check-option ${checked ? 'checked' : ''}`} style={{ '--level': level }}><input type="checkbox" aria-label={label} checked={checked} onChange={onChange} /><span>{label}</span>{hint && <small>{hint}</small>}</label>;
}
export function SourceDetail({ source, showReference = false, onClose, onRead }) {
  const [showRelated, setShowRelated] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const related = getSourceReports(source, { scope: 'all', showReference });
  const historical = sortReportsByDate(source.relatedReports.filter(report => report.contentScope !== 'unavailable' && (report.visibility === 'archived' || report.duplicateOf)));
  return <Drawer title="来源详情" onClose={onClose} actions={<Bookmark item={source}/>}>
    <div className="detail-content"><div className="detail-identity"><SourceLogo source={source} large /><div><h2 id="detail-title">{source.name}</h2><p>{new URL(source.entryUrl).hostname}</p><p>{source.organization} · {source.sourceType === 'company' ? '企业官方来源' : labels.sourceType[source.sourceType]}</p></div></div>
      {source.visibility !== 'active' && <section className="caution"><h3>{source.visibility === 'archived' ? '已归档' : '补充参考'}</h3><p>{source.visibilityReason}</p></section>}
      <div className="detail-actions"><OutLink href={source.entryUrl} className="button primary">访问原站</OutLink>{source.methodologyUrl && <OutLink href={source.methodologyUrl} className="text-link">方法说明</OutLink>}</div>
      {onRead && <section className="recent-source-reports">
        <div><h3>该来源的资料</h3>{related.length>0 && <button className="text-link" onClick={()=>onRead()}>查看全部 {related.length} 篇<IconChevronRight size={15}/></button>}</div>
        {related.slice(0,4).map(item=><button className="source-headline" key={item.id} onClick={()=>onRead(item)}>
          <time>{item.publishedAt || '日期未知'}</time>{item.title}
        </button>)}
        {!related.length && <p className="time-caption">暂无可展示的资料，可直接访问原站。</p>}
      </section>}
      <dl className="detail-facts"><div><dt>覆盖地区</dt><dd>{source.regions.join(' / ')}</dd></div><div><dt>更新频率</dt><dd>{labels.frequency[source.frequency]}</dd></div><div><dt>获取条件</dt><dd>{labels.access[source.access]}</dd></div></dl>
      <section><h3>适合研究什么</h3><ul>{source.questions.map(q => <li key={q}>{q}</li>)}</ul></section>
      <section><h3>主要指标</h3><div className="metric-tags">{source.metrics.map(m => <span key={m}>{m}</span>)}</div></section>
      {!!source.companyIds?.length && <section><h3>关联公司与主体</h3>{source.companyIds.map(id => source.companyLookup[id]).filter(Boolean).map(company => <div className="company-identity" key={company.id}><strong>{company.name} · {company.role === 'core' ? '核心公司' : company.role === 'operator' ? '运营商' : '参考公司'}</strong><p>{company.legalName}</p>{company.securities.length > 0 && <p>{company.securities.map(security => `${security.exchange}:${security.code}`).join(' / ')}</p>}<p>{company.identityNote}</p>{company.identityUrls.map((url, index) => <OutLink key={url} href={url} className="text-link">主体依据 {index + 1}</OutLink>)}</div>)}</section>}
      <details className="detail-disclosure"><summary>完整来源说明<IconChevronDown size={17} /></summary><p>{source.purpose}</p><h4>更新频率说明</h4><p>{source.frequencyNote}</p><h4>获取条件说明</h4><p>{source.accessNote}</p>{source.trackingNote && <><h4>建议跟踪方式</h4><p>{source.trackingNote}</p></>}{source.subscriptionNote && <p>{source.subscriptionNote}</p>}{source.subscriptionUrl && <OutLink href={source.subscriptionUrl} className="text-link">订阅入口</OutLink>}<h4>检索别名</h4><p>{source.aliases.join('、')}</p></details>
      {!onRead && <details className="detail-disclosure" onToggle={e=>setShowRelated(e.currentTarget.open)}><summary>已收录资料（{related.length}）{showReference && ' · 含补充参考'}<IconChevronDown size={17} /></summary>{showRelated && (related.length ? related.map(report => <ReportRow key={report.id} report={report} source={source} />) : <p>暂未收录可展示的具体资料，可前往原站查看。</p>)}</details>}
      {!!historical.length && <details className="detail-disclosure" onToggle={e=>setShowHistory(e.currentTarget.open)}><summary>历史归档与合并记录（{historical.length}）<IconChevronDown size={17} /></summary>{showHistory && historical.map(report => <article className="related-report" key={report.id}><OutLink href={report.url} className="text-link">{report.title}</OutLink><p>{report.visibilityReason || `已合并至 ${report.duplicateOf}`}</p>{report.publishedAt && <p>发布日期：{report.publishedAt}</p>}</article>)}</details>}
    </div>
  </Drawer>;
}
function Attribution({ report, source, onSource }) {
  if (!source) return <span>{report.originalPublisher}</span>;
  const outlet=sourceName(source);
  const credit=report.originalPublisher;
  const different = credit && credit !== outlet && credit !== source.name && credit !== source.organization;
  return <>
    {onSource ? <button className="byline-source" title="查看收录来源" onClick={event=>onSource(source,event)}>{outlet}</button> : <span>{outlet}</span>}
    {different && <span>原发布：{credit}</span>}
    {report.authorship?.type==='repost' && !credit?.includes('转载') && <span>转载</span>}
  </>;
}

export const FeedEntry = memo(function FeedEntry({report, source, filters, onSource, onReport, compact}) {
  const reason = getReportMatchReason(report,source,filters.q);
  return <article data-result-row="" className="report-row feed-entry" data-report-id={report.id}>
    <div className="report-head">
      <h3><button className="report-title" onClick={event=>onReport(report,event)}>
        <Highlight text={report.title} query={filters.q}/></button></h3>
      <Bookmark item={report}/>
    </div>
    <div className="report-byline">
      {report.isNew && <span className="news-flag">新收录</span>}
      <span className="kind" data-kind={report.kind}>{labels.kind[report.kind]}</span>
      <time dateTime={report.publishedAt || undefined}>{report.publishedAt||'日期未知'}</time>
      <Attribution report={report} source={source} onSource={onSource}/>
      <ReportRegion report={report} filters={filters}/>
      <OutLink href={evidenceUrl(report)} className="text-link">原文</OutLink>
    </div>
    {!compact && (report.id===smmPriceReportId ? <SmmPricePreview/> :
      report.financial ? <FinancialPreview report={report} compact/> :
        <CompactSummary report={report} query={filters.q} feed/>
    )}
    {!compact && reason && <p className="match-reason">{reason.label}　<Highlight text={reason.text} query={filters.q}/></p>}
  </article>;
});

export const ReportRow = memo(function ReportRow({ report, source, query = '', onSource, onReport, filters = {}, compact = false }) {
  if (report.id === smmPriceReportId) return <article data-result-row="" className="report-row" data-report-id={report.id}><SmmPricePreview /></article>;
  const reason = getReportMatchReason(report, source, query);
  const actions = <div className="report-actions"><OutLink href={evidenceUrl(report)} className="text-link">访问原文</OutLink>{onSource && <button className="text-link" onClick={event => onSource(source,event)}>来源详情</button>}</div>;
  return <article data-result-row="" className="report-row" data-report-id={report.id}>
    <div className="report-head"><h3>{onReport
      ? <button className="report-title" onClick={event => onReport(report, event)}><Highlight text={report.title} query={query}/></button>
      : <OutLink href={report.url} className="report-title"><Highlight text={report.title} query={query} /></OutLink>}</h3>
      <Bookmark item={report}/></div>
    <p className="report-byline">{report.isNew && <span className="news-flag">新收录</span>}
      {report.discoveredAt && <SourceLogo source={source}/>}
      <span className="kind">{report.discoveredAt ? source.mediaType || '行业媒体' : labels.kind[report.kind]}</span><time>{report.publishedAt || '发布日期未知'}</time><span> · {report.originalPublisher}</span><ReportRegion report={report} filters={filters} /></p>
    {report.financial ? <FinancialPreview report={report} compact={compact} /> : compact ? <CompactSummary key={report.id} report={report} query={query} actions={actions} /> : <p className="report-summary"><Highlight text={report.summary} query={query} /></p>}
    {report.discoveredAt && <p className="discovered-topic">{TOPICS.find(t=>t.id===report.primaryCategoryId)?.label}　{report.sourceNature || ''}</p>}
    {(report.financial || !compact) && <ReadingLimit report={report} />}
    {reason && <p className="match-reason">{reason.label}：<Highlight text={reason.text} query={query} /></p>}
    {(!compact || report.financial) && actions}
    {(report.financial || !compact) && <ReportDetails report={report} />}
  </article>;
});

function ReportRegion({ report, filters }) {
  const singleCountry = filters.regions?.length === 1 && report.regions.length === 1 && filters.regions[0] === report.regions[0];
  if (singleCountry || (filters.scope === 'domestic' && report.regions.length === 1 && report.regions[0] === '中国')) return null;
  return report.regions.length > 0 ? <span> · {report.regions.join(' / ')}</span> : null;
}

function ReadingLimit({ report }) {
  const limit = report.access === 'paid' || report.access === 'mixed' ? (report.contentScope === 'abstract' ? '公开摘要 · 全文需订阅' : '全文需订阅')
    : report.contentScope === 'abstract' ? '仅公开摘要' : null;
  return limit ? <p className="reading-limit">{limit}</p> : null;
}

function ReportDetails({ report, expanded = false }) {
  const [open, setOpen] = useState(expanded);
  return <details className="report-note" open={open} onToggle={event => setOpen(event.currentTarget.open)}><summary>资料依据<IconChevronDown size={14} /></summary>
    {open && <><p>{TOPICS.find(topic => topic.id === report.primaryCategoryId)?.label} · {labels.kind[report.kind]}</p>
    <ReportEvidence report={report} />{report.authorship && <p>作者身份：{{journalist:"媒体记者",brief:"未署名快讯",repost:"转载",platform:"平台作者",contributed:"机构供稿",sponsored:"商业推广"}[report.authorship.type]} · {report.authorship.author}</p>}
    {report.dataPeriod && <p>数据所属期：{report.dataPeriod}</p>}
    {report.regions.length > 0 && <p>资料地区：{report.regions.join(' / ')}</p>}
    {!!report.tags?.length && <p>主题标签：{report.tags.join('、')}</p>}
    {report.originalUrl && report.originalUrl !== report.url && <OutLink href={report.originalUrl} className="text-link">原始文件</OutLink>}
    {report.relatedLinks?.map(link => <p key={link.url}><OutLink href={link.url} className="text-link">{link.role} · {link.publisher}</OutLink>{link.publishedAt && ` · ${link.publishedAt}`}</p>)}
    </>}
  </details>;
}

function ReportEvidence({ report }) {
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' });
  return <div className="report-evidence">{report.judgmentTypes.length > 0 && <p>{report.judgmentTypes.map(type => judgmentLabels[type]).join(' / ')}</p>}{(report.documentStatus || report.jurisdiction) && <p>{report.documentStatus && `文件状态：${report.documentStatus}`}{report.jurisdiction && `${report.documentStatus ? ' · ' : ''}适用法域：${report.jurisdiction}`}</p>}{report.effectiveAt && <p>{report.effectiveAt > today ? '将于' : '文件载明生效日：'}{report.effectiveAt}{report.effectiveAt > today ? '生效' : ''}</p>}{report.deadlineAt && <p>截止日期：{report.deadlineAt}</p>}</div>;
}

const summaryChecks = new Map();
const visibleSummaries = new Set();
let summaryObserver, summaryFrame, resizeTimer;

function scheduleSummaryCheck() {
  if (summaryFrame) return;
  summaryFrame = requestAnimationFrame(() => {
    summaryFrame = null;
    visibleSummaries.forEach(el => summaryChecks.get(el)(
      el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1
    ));
  });
}

function onSummaryResize() {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(scheduleSummaryCheck, 100);
}

function watchSummary(el, setClipped) {
  if (!summaryChecks.size) {
    window.addEventListener('resize', onSummaryResize);
    if (typeof IntersectionObserver !== 'undefined') {
      summaryObserver = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (entry.isIntersecting && summaryChecks.has(entry.target)) visibleSummaries.add(entry.target);
          else visibleSummaries.delete(entry.target);
        }
        scheduleSummaryCheck();
      }, { rootMargin: '200px 0px' });
    }
  }
  summaryChecks.set(el, setClipped);
  if (summaryObserver) summaryObserver.observe(el);
  else { visibleSummaries.add(el); scheduleSummaryCheck(); }
  return () => {
    summaryObserver?.unobserve(el);
    summaryChecks.delete(el);
    visibleSummaries.delete(el);
    if (!summaryChecks.size) {
      window.removeEventListener('resize', onSummaryResize);
      summaryObserver?.disconnect();
      summaryObserver = null;
      clearTimeout(resizeTimer);
      cancelAnimationFrame(summaryFrame);
      summaryFrame = null;
    }
  };
}

function CompactSummary({ report, query, actions, feed = false }) {
  const summaryId = useId();
  const summary = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const [clipped, setClipped] = useState(false);
  useEffect(() => {
    if (!expanded) return watchSummary(summary.current, setClipped);
  }, [expanded, report.summary, query]);
  return <>
    <p ref={summary} id={summaryId} className={`preview-summary ${expanded ? '' : 'summary-collapsed'}`}><Highlight text={report.summary} query={query} /></p>
    <div className="preview-tools">
      {(clipped || expanded) && <button className="text-link summary-toggle" aria-expanded={expanded} aria-controls={summaryId} onClick={() => setExpanded(!expanded)}>{expanded ? '收起摘要' : '展开摘要'}<IconChevronDown size={14} aria-hidden="true" /></button>}
      <ReadingLimit report={report} />{!feed && <ReportDetails report={report} />}{actions}
    </div>
  </>;
}

function PreviewArticle({ report, filters, compact = false, onReport }) {
  if (report.id === smmPriceReportId) return <SmmPricePreview />;
  return <div data-news-id={report.id}>
    <div className="report-head"><button className="preview-title" onClick={event => onReport(report,event)}><Highlight text={report.title} query={filters.q} /></button><Bookmark item={report}/></div>
    <p className="report-byline">{report.publishedAt || '发布日期未知'}<ReportRegion report={report} filters={filters} /></p>
    {compact && !report.financial ? <CompactSummary key={report.id} report={report} query={filters.q} /> : <>{report.financial ? <FinancialPreview report={report} compact={compact} /> : <p className="preview-summary"><Highlight text={report.summary} query={filters.q} /></p>}<ReadingLimit report={report} /><ReportDetails report={report} /></>}
  </div>;
}

export function SourcePreview({ source, filters, compact = false, onReport }) {
  const { report, reports, days } = useMemo(() => getSourcePreviewSelection(source, { ...filters, dateWindow: 'all', asOf: null }), [source, filters]);
  if (!report) return <p className="source-preview-empty">{source.sourceType === 'media' ? '当前条件下近30天暂无收录资料。' : '当前条件下暂无收录资料'}</p>;
  const remaining = reports.slice(1);
  return <div className="source-preview" data-preview-id={report.id}>
    {days && <p className="report-byline">近{days}天 · 展示{reports.length}篇 · 按原文发布日期</p>}
    <PreviewArticle onReport={onReport} report={report} filters={filters} compact={compact} />
    {remaining.length > 0 && <RemainingNews onReport={onReport} key={reports.map(item => item.id).join(':')} remaining={remaining} filters={filters} compact={compact} />}
  </div>;
}

function RemainingNews({ remaining, filters, compact, onReport }) {
  const [open, setOpen] = useState(false);
  return <details className="media-news-fold" onToggle={event => setOpen(event.currentTarget.open)}>
      <summary><span className="fold-closed-label">展开其余{remaining.length}篇</span><span className="fold-open-label">收起其余{remaining.length}篇</span><IconChevronDown size={16} aria-hidden="true" /></summary>
      {open && remaining.map(item=><article className="media-news-item" key={item.id}><PreviewArticle onReport={onReport} report={item} filters={filters} compact={compact} /></article>)}
    </details>;
}

export function ReportDetail({ report, source, onClose, sequence, onStep, onCompany }) {
  const article=useRef(null);
  const index=sequence.findIndex(item=>item.id===report.id);
  const canStep=index>=0 && sequence.length>1;
  useEffect(()=>{
    article.current.closest('dialog').scrollTop=0;
    if (!canStep) return;
    function step(event) {
      if(event.ctrlKey||event.altKey||event.metaKey||event.shiftKey) return;
      const next=event.key==='ArrowLeft'?index-1:event.key==='ArrowRight'?index+1:null;
      if (next!==null && sequence[next]) {event.preventDefault();onStep(sequence[next]);}
    }
    document.addEventListener('keydown',step);
    return ()=>document.removeEventListener('keydown',step);
  },[report.id,canStep,sequence,index,onStep]);
  const actions=<>
    {canStep && <div className="step-reader" role="group" aria-label="连续阅读">
      <button className="icon-button" aria-label="上一篇" title="上一篇（←）" disabled={!index} onClick={()=>onStep(sequence[index-1])}><IconChevronLeft size={18}/></button>
      <span>{index+1} / {sequence.length}</span>
      <button className="icon-button" aria-label="下一篇" title="下一篇（→）" disabled={index===sequence.length-1} onClick={()=>onStep(sequence[index+1])}><IconChevronRight size={18}/></button>
    </div>}
    <Bookmark item={report}/>
  </>;
  return <Drawer title="资料详情" className="reader-dialog" onClose={onClose} actions={actions}>
    <article key={report.id} ref={article} className="detail-content report-reading">
      <div className="report-byline"><span className="kind" data-kind={report.kind}>{labels.kind[report.kind]}</span>{report.publishedAt || '发布日期未知'}</div>
      <h2 aria-live="polite">{report.title}</h2>
      {report.originalTitle && report.originalTitle !== report.title && <p>{report.originalTitle}</p>}
      <p className="reading-publisher"><Attribution source={source} report={report}/></p>
      <p className="reading-body">{report.summary}</p>
      <ReadingLimit report={report}/>
      {report.financial && <FinancialPreview report={report}/>}
      {report.intelligence?.overview && report.intelligence.overview!==report.summary && <section className="reading-analysis">
        <h3>行业解读</h3><p>{report.intelligence.overview}</p>
        {report.intelligence.followup && <p><strong>后续关注</strong>　{report.intelligence.followup}</p>}
      </section>}
      <div className="detail-actions"><OutLink href={evidenceUrl(report)} className="button primary">访问原文</OutLink>
        <span className="time-caption">{labels.access[report.access]}</span></div>
      {report.companyIds?.length>0 && <div className="company-search-links">相关公司
        {report.companyIds.map(id=>data.companies.find(c=>c.id===id)).filter(Boolean).map(company=>
          <button key={company.id} className="text-link" onClick={()=>onCompany(company.id)}>{company.name}<IconChevronRight size={14}/></button>)}
      </div>}
      <ReportDetails report={report} expanded/>
      {canStep && sequence[index+1] && <button className="next-article" onClick={()=>onStep(sequence[index+1])}>
        <span>下一篇 <IconChevronRight size={15}/></span>{sequence[index+1].title}
      </button>}
    </article>
  </Drawer>;
}
