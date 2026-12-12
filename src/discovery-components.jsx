import { useEffect, useState } from 'react';
import { OutLink } from './components.jsx';
import { filterReports } from './catalog.js';
import { latestFinancial } from './domain/financial.js';
import { FinancialAmounts } from './financial-components.jsx';
import { discoveryBatch, industryDiscoveryReports, generateIssue, saveIssue, validateDiscovery } from './domain/discovery.js';
import { WEEKLY_FORMAT } from './domain/weekly.js';
import { BriefReader } from './brief-reader.jsx';
import { DateControls } from './update-components.jsx';
import './discovery.css';

const storageKey = 'navigator-local-briefs-v1';
export function readSavedIssues(data) {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (!Array.isArray(saved)) return data.discovery?.issues || [];
    return saved.filter(issue => {
      try {
        if (issue.format === WEEKLY_FORMAT) return validateDiscovery({ ...data, discovery: { ...data.discovery, issues: [issue] } }).length === 0;
        const snapshot = { ...data, reports: data.reports.filter(report => issue.reportIds.includes(report.id)) }; const expected = generateIssue(snapshot, { kind: issue.kind, date: issue.requestedDate || issue.date, batchId: issue.batchId, generatedAt: issue.generatedAt, weekPolicy: issue.weekPolicy || 'containing', weeklyFormat: 'legacy' }); return ['id', 'periodStart', 'periodEnd', 'partial', 'cutoffAt'].every(key => expected[key] === issue[key]) && issue.reportIds.length > 0 && new Set(issue.reportIds).size === issue.reportIds.length && issue.reportIds.every(id => expected.reportIds.includes(id)); }
      catch { return false; }
    }).reduce(saveIssue, data.discovery?.issues || []);
  } catch { return data.discovery?.issues || []; }
}
export function DiscoveryHighlights({ data, recent, sources, filters, mode, onReport }) {
  const batch = discoveryBatch(data);
  if (!batch?.highlightReportIds.length) return null;
  const highlighted = recent.reports.filter(report => batch.highlightReportIds.includes(report.id));
  const reports = filterReports(mode === 'articles' ? industryDiscoveryReports(data, highlighted) : highlighted, sources, filters);
  return reports.length ? <aside className="discovery-highlights" aria-label="本次重点情报"><strong>本次重点情报</strong>{reports.map(report => <button className="text-link" key={report.id} onClick={event => onReport(report, event)}>{report.title}</button>)}</aside> : null;
}
function FinancialCell({ data, company, metric }) {
  const { report } = latestFinancial(data, company.id);
  const value = report?.financial?.[metric];
  return <div className="discovery-financial"><span className="mobile-column-label">{metric === 'revenue' ? '营业收入' : '净利润'}</span>{value ? <><FinancialAmounts metric={value} /><p>{report.financial.period.label.split('｜').map(line => <span key={line}>{line}</span>)}</p><small>{value.label} · {value.attribution}</small><small>披露 {report.publishedAt}</small><OutLink href={report.financial.evidence.url} className="text-link">财报原文</OutLink></> : <strong>—</strong>}</div>;
}
function TextIdentity({ name }) { return <span className="discovery-wordmark" aria-label={`${name}文字标识`}>{name}</span>; }
export function DiscoveryWorkspace({ data, recent, sources, filters, navigation, onNavigate, onBack, onCompany, onReport, onFilterChange, resultTools }) {
  const mode = navigation.discovery;
  if (['daily', 'weekly'].includes(mode)) return <Archive data={data} kind={mode} navigation={navigation} onNavigate={onNavigate} onReport={onReport} onBack={onBack} />;
  const feed = recent.reports;
  const matched = filterReports(feed, sources, filters);
  const matchingIds = new Set(matched.map(report => report.id));
  const reports = filters.sort === 'published' ? matched : feed.filter(report => matchingIds.has(report.id));
  const companies = recent.companies.filter(company => reports.some(report => report.companyIds.includes(company.id)));
  return <section className="discovery-workspace" id="results" tabIndex={-1}>
    <div className="discovery-heading"><div><h2>企业发现 <span>{companies.length}</span></h2><p className="time-caption">近21天收录的企业及其资料 · 当前筛选在此范围内生效</p></div><div className="discovery-toolbar">{resultTools}<button className="button secondary" onClick={onBack}>返回原检索</button></div></div>
    <div className="discovery-search-controls"><DateControls filters={filters} onChange={onFilterChange} /></div>
    {!companies.length ? <div className="discovery-empty"><p>当前条件暂无企业结果，可调整筛选或返回原检索。</p></div> : <div className="discovery-company-list">
      <div className="discovery-table-head company-grid"><span>企业名称与业务身份</span><span>营业收入</span><span>净利润</span><span>重大动作与简要概括</span><span>操作</span></div>
      {companies.map(company => <article className="discovery-company-row company-grid" key={company.id} data-company-id={company.id}>
        <div className="discovery-identity"><TextIdentity name={company.discoveryProfile.wordmark || company.name} /><div><h3>{company.name} {company.isNew && <span className="discovery-new" aria-label="本次新增">NEW</span>}</h3><span className="discovery-tag">参考企业</span><p>{company.discoveryProfile.businessIdentity}</p></div></div>
        <FinancialCell data={data} company={company} metric="revenue" /><FinancialCell data={data} company={company} metric="profit" />
        <div className="discovery-actions-copy">{reports.filter(report => report.companyIds.includes(company.id)).slice(0, 3).map(report => <div key={report.id}><button className="discovery-title" onClick={event => onReport(report, event)}>{report.title}</button><p className="discovery-date">原文 {report.publishedAt}</p><p>{report.summary}</p></div>)}</div>
        <div className="discovery-row-actions"><OutLink href={company.discoveryProfile.website} className="button secondary">访问官网</OutLink><button className="button primary" onClick={event => onCompany(company.id, event)}>查看详情</button></div>
      </article>)}
    </div>}
  </section>;
}

function Archive({ data, ...props }) {
  const [archive, setArchive] = useState(null);
  const [issues, setIssues] = useState([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let ignore = false;
    import('../public/assets/catalog.json?issues').then(module => {
      if (ignore) return;
      const full = { ...data, discovery: { ...data.discovery, issues: module.default } };
      setArchive(full);
      setIssues(readSavedIssues(full));
    }).catch(() => { if (!ignore) setFailed(true); });
    return () => { ignore = true; };
  }, [data]);
  if (failed) return <div className="empty-state" role="alert">简报加载失败，请刷新重试。<button className="text-link" onClick={props.onBack}>返回检索</button></div>;
  if (!archive) return <p className="brief-notice" role="status">正在打开简报…</p>;
  return <BriefReader key={props.kind} data={archive} issues={issues} onIssues={setIssues} {...props}/>;
}
