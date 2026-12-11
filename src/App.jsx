import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faLayerGroup } from '@fortawesome/free-solid-svg-icons';
import { IconSearch, IconX, IconChevronDown, IconLink, IconFileText, IconAdjustmentsHorizontal, IconCheck } from '@tabler/icons-react';
import archive from '../public/assets/catalog.json';
import { newsDirectory, recentDiscoveries } from './domain/discovery.js';
import { beijingToday, REGION_TREE, TOPICS, INFO_TYPES, decorateSources, filterSources, filterReports, getMatchReason, readQuery, writeQuery, normalizeFilters, isVisible, getSeaSources, getSeaReports, groupReportsByRegion, SUBCATEGORIES, subcategoryCounts, subcategoryNotice, relatedReports } from './catalog.js';
import { Highlight, SourceLogo, OutLink, Facet, CheckOption, SourceDetail, ReportRow, SourcePreview, trapDialogFocus } from './components.jsx';

import { DateControls, BatchView, RelatedReports } from './update-components.jsx';
import { CompanyBrowser } from './company-components.jsx';
import { CompanyDashboard } from './company-dashboard.jsx';
import { HorizontalFilters } from './horizontal-filters.jsx';
import './horizontal.css';
import './research-workspace.css';
import { companyRegistry, companyMatchesQuery, trackedCompanies } from './domain/company-research.js';
import { DiscoveryBar, DiscoveryHighlights, DiscoveryWorkspace, DiscoveryReportDetail, readSavedIssues } from './discovery-components.jsx';

const data = newsDirectory(archive);
const sources = decorateSources(data);
const tracked = trackedCompanies(data);
const labels = data.labelMaps;
const emptyFilters = (scope = 'domestic') => ({ q: '', topics: [], companies: [], subcategory: null, regions: [], types: [], access: [], frequency: [], sort: 'relevance', scope, showReference: false, dateWindow: 'all', asOf: null, readingMode: 'original', batchId: null });
const scopeLabels = { domestic: '国内（中国 / 中国香港）', sea: '东南亚六国', overseas: '海外', all: '全部地区' };
const lookup = Object.fromEntries(sources.map(s => [s.id, s]));
const allRegions = [];
function collectRegions(nodes, ancestors = []) { nodes.forEach(node => { allRegions.push({ ...node, ancestors }); if (node.children) collectRegions(node.children, [...ancestors, node.id]); }); }
collectRegions(REGION_TREE);
const regionById = Object.fromEntries(allRegions.map(n => [n.id, n]));
function leafIds(node) { return node.children?.length ? node.children.flatMap(leafIds) : [node.id]; }

const SourceRow = memo(function SourceRow({ source, filters, mobileLayout, onSource }) {
  const hiddenMatch = filters.q && !filters.q.toLowerCase().split(/\s+/).every(term =>
    (source.name + ' ' + source.purpose).toLowerCase().includes(term));
  const reason = hiddenMatch ? getMatchReason(source, filters.q, filters) : null;
  const open = event => onSource(source, event);
  return <article data-result-row="" className="source-row" data-source-id={source.id}>
    <SourceLogo source={source} />
    <div className="source-copy">
      <h3><button className="source-title" onClick={open}><Highlight text={source.name} query={filters.q} /></button></h3>
      <p className="source-purpose"><Highlight text={source.purpose} query={filters.q} /></p>
      <div className="source-meta"><span><IconFileText size={17} />{labels.sourceType[source.sourceType]}</span>{source.access !== 'free' && <span>{labels.access[source.access]}</span>}</div>
      {hiddenMatch && <p className="match-reason">{reason?.label || '匹配内容'}：<Highlight text={reason?.text || source.aliases.join('、')} query={filters.q} /></p>}
      {mobileLayout && <SourcePreview source={source} filters={filters} compact />}
    </div>
    {!mobileLayout && <div className="source-preview-column"><SourcePreview source={source} filters={filters} compact /></div>}
    <div className="row-actions">
      <OutLink href={source.entryUrl} className="button primary visit-button">访问原站</OutLink>
      <button className="button secondary" onClick={open}>查看详情</button>
    </div>
  </article>;
});

// Keep the full matching set for counts and grouping. Only mount rows as readers approach them.
const DirectoryResults = memo(function DirectoryResults({ items, filters, reportsView, mobileLayout, onSource }) {
  const firstPage = 8;
  const [page, setPage] = useState({ items, limit: firstPage });
  const limit = page.items === items ? page.limit : firstPage;
  const more = useRef(null);
  const list = useRef(null);
  const focusNext = useRef(null);
  const loadMore = useCallback(() => {
    if (document.activeElement === more.current) focusNext.current = limit;
    setPage(previous => ({ items, limit: Math.min(items.length, (previous.items === items ? previous.limit : firstPage) + 40) }));
  }, [items, limit]);
  useEffect(() => {
    if (focusNext.current !== null) {
      list.current?.querySelectorAll('[data-result-row]')[focusNext.current]?.querySelector('button,a')?.focus();
      focusNext.current = null;
    }
    if (!more.current || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) loadMore();
    }, { rootMargin: '64px 0px' });
    observer.observe(more.current);
    return () => observer.disconnect();
  }, [loadMore]);
  const groups = useMemo(() => reportsView && filters.scope === 'all' && !filters.regions.length &&
    filters.topics.length && filters.topics.every(id => ['policy-planning','regulation'].includes(id))
      ? groupReportsByRegion(items) : [{ id: 'all', items }], [items, filters, reportsView]);
  let remaining = limit;
  return <div ref={list}>
    {reportsView ? <div className="report-list">{groups.map(group => {
      if (remaining <= 0) return null;
      const rows = group.items.slice(0, remaining);
      remaining -= rows.length;
      return <section key={group.id} aria-label={group.label || '相关资料'}>
        {group.label && <h3 className="region-group-title">{group.label} <span>{group.items.length}</span></h3>}
        {rows.map(report => <ReportRow key={report.id} compact={!mobileLayout} report={report} source={lookup[report.sourceId]} query={filters.q} filters={filters} onSource={onSource} />)}
      </section>;
    })}</div> : <div className="source-list">{items.slice(0,limit).map(source =>
      <SourceRow key={source.id} source={source} mobileLayout={mobileLayout} filters={filters} onSource={onSource} />
    )}</div>}
    {limit < items.length && <button ref={more} className="button secondary load-more-results" onClick={loadMore}>显示更多{reportsView ? '资料' : '来源'}</button>}
  </div>;
});

export function App() {
  const [mobileLayout, setMobileLayout] = useState(() => window.matchMedia('(max-width: 800px)').matches);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 800px)');
    const syncLayout = () => setMobileLayout(media.matches);
    media.addEventListener('change', syncLayout);
    return () => media.removeEventListener('change', syncLayout);
  }, []);
  const initial = useMemo(() => readQuery(window.location.search), []);
  const [filters, setFilters] = useState({ ...emptyFilters(), ...initial.filters });
  const [draft, setDraft] = useState(initial.filters.q || '');
  const [view, setView] = useState(initial.view);
  const [selectedId, setSelectedId] = useState(initial.selectedId);
  const [navigation, setNavigation] = useState(initial.navigation || {});
  const [issues, setIssues] = useState(() => readSavedIssues(archive));
  const today = beijingToday();
  const recent = useMemo(() => recentDiscoveries(data, today), [today]);
  const reportCatalog = ['daily', 'weekly'].includes(navigation.discovery) ? archive : data;
  const discoveryReport = reportCatalog.reports.find(report => report.id === navigation.report);
  const discoveryTrigger = useRef(null);
  const discoveryMode = navigation.discovery;
  const readingBrief = ['daily', 'weekly'].includes(discoveryMode);
  const [filterNotice, setFilterNotice] = useState(initial.notice || '');
  const companyTrigger = useRef(null);
  const [mobileFilters, setMobileFilters] = useState(false);
  const [moreCountries, setMoreCountries] = useState(initial.filters.regions.some(id => ['泰国', '印尼', '越南', '菲律宾'].includes(id)));
  const [moreTypes, setMoreTypes] = useState(initial.filters.types.some(id => INFO_TYPES.slice(4).some(type => type.id === id)));
  const [toast, setToast] = useState('');
  const [copyFallback, setCopyFallback] = useState('');
  const [dataExplanationOpen, setDataExplanationOpen] = useState(false);
  const searchInput = useRef(null);
  const main = useRef(null);
  const detailTrigger = useRef(null);
  const filterTrigger = useRef(null);
  const filterDialog = useRef(null);
  const historyMode = useRef('replace');
  const southeast = view.startsWith('southeast');
  const reportsView = view.endsWith('reports');
  const documentView = reportsView || discoveryMode === 'articles';
  const effectiveFilters = useMemo(() => normalizeFilters(filters, view), [filters, view]);
  const results = useMemo(() => reportsView ? [] : southeast ? getSeaSources(sources, effectiveFilters) : filterSources(sources, effectiveFilters), [effectiveFilters, southeast, reportsView]);
  const reports = useMemo(() => !reportsView ? [] : southeast ? getSeaReports(data.reports, sources, effectiveFilters) : filterReports(data.reports, sources, effectiveFilters), [effectiveFilters, southeast, reportsView]);
  const currentSource = lookup[selectedId];
  const selectedEvent = data.events?.find(event => event.id === navigation.event);
  const companyId = navigation.company || (navigation.event ? selectedEvent?.companyIds[0] || 'invalid-record' : null);
  const listedOnly = effectiveFilters.topics.length === 1 && effectiveFilters.topics[0] === 'listed-companies';
  const batchMode = reportsView && effectiveFilters.readingMode === 'batches' && !companyId;
  const companyMode = listedOnly && navigation.listedMode !== 'sources' && !companyId && !batchMode;
  const related = useMemo(() => reportsView && effectiveFilters.subcategory && !companyId && !companyMode && !batchMode ? relatedReports(data,sources,effectiveFilters) : [], [reportsView, effectiveFilters, companyId, companyMode, batchMode]);
  const getSubCounts = useCallback(() => {
    if (effectiveFilters.topics.length !== 1) return {};
    const children = SUBCATEGORIES.filter(sub => sub.parentCategoryId === effectiveFilters.topics[0]);
    return children.length ? subcategoryCounts(data, sources, batchMode ? {...effectiveFilters,dateWindow:'all',asOf:null} : effectiveFilters, reportsView, children) : {};
  }, [effectiveFilters, reportsView, batchMode]);
  const subCounts = useMemo(() => mobileFilters ? getSubCounts() : {}, [mobileFilters, getSubCounts]);
  useEffect(() => {
    const query = writeQuery(filters, view, selectedId, navigation);
    const url = window.location.pathname + (query ? `?${query}` : '');
    if (url !== window.location.pathname + window.location.search) window.history[historyMode.current === 'replace' ? 'replaceState' : 'pushState'](null, '', url);
    historyMode.current = 'push';
  }, [filters, view, selectedId, navigation]);
  useEffect(() => {
    function restore() { historyMode.current = 'replace'; const state = readQuery(window.location.search); setFilters({ ...emptyFilters(), ...state.filters }); setDraft(state.filters.q); setView(state.view); setSelectedId(state.selectedId); setNavigation(state.navigation || {}); setFilterNotice(state.notice || ''); }
    function shortcut(e) { if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) && !document.querySelector('dialog[open]')) { e.preventDefault(); searchInput.current?.focus(); } }
    window.addEventListener('popstate', restore); window.addEventListener('keydown', shortcut);
    return () => { window.removeEventListener('popstate', restore); window.removeEventListener('keydown', shortcut); };
  }, []);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(''), 3200); return () => clearTimeout(timer); }, [toast]);
  useEffect(() => { if (mobileFilters) filterDialog.current?.showModal(); }, [mobileFilters]);
  function update(changes) { const raw = { ...filters, ...changes }; setFilterNotice(subcategoryNotice(raw,view)); setFilters(normalizeFilters(raw,view)); if (readingBrief || (changes.topics && companyId)) setNavigation({}); main.current?.scrollTo({ top: 0 }); }
  function toggle(key, id) { update({ [key]: filters[key].includes(id) ? filters[key].filter(x => x !== id) : [...filters[key], id] }); }
  function reset() { setDraft(''); setNavigation(previous => discoveryMode ? { discovery:discoveryMode, returnQuery:previous.returnQuery } : {}); setFilterNotice(''); setFilters(emptyFilters(effectiveFilters.scope)); main.current?.scrollTo({ top: 0 }); }
  function covered(id) { const node = regionById[id]; return filters.regions.includes(id) || node.ancestors.some(p => filters.regions.includes(p)); }
  function toggleRegion(id) {
    const node = regionById[id], parent = node.ancestors.find(p => filters.regions.includes(p));
    if (parent) { const excluded = leafIds(node); update({ regions: [...filters.regions.filter(x => x !== parent), ...leafIds(regionById[parent]).filter(x => !excluded.includes(x))] }); }
    else if (filters.regions.includes(id)) update({ regions: filters.regions.filter(x => x !== id) });
    else update({ regions: [...filters.regions.filter(x => !regionById[x]?.ancestors.includes(id)), id] });
  }
  function regionOption(node, level = 0) {
    return <div key={node.id}><CheckOption label={node.label} checked={covered(node.id)} onChange={() => toggleRegion(node.id)} level={level} hint={node.id === '亚太' ? '含中国、东南亚' : undefined} />{node.children?.map((child, index) => level === 1 && index > 1 && !moreCountries ? null : regionOption(child, level + 1))}{node.id === '东南亚' && <button className="more-options" onClick={() => setMoreCountries(!moreCountries)}>{moreCountries ? '收起国家' : '其他 4 个国家'}<IconChevronDown size={13} className={moreCountries ? 'up' : ''} /></button>}</div>;
  }
  async function copyLink() { try { await navigator.clipboard.writeText(window.location.href); setToast('检索链接已复制，包含当前搜索与筛选条件'); } catch { setCopyFallback(window.location.href); } }
  const openSource = useCallback((source, event) => { detailTrigger.current = event.currentTarget; setSelectedId(source.id); }, []);
  function closeSource() { setSelectedId(null); requestAnimationFrame(() => (detailTrigger.current || searchInput.current)?.focus()); }
  function closeFilters() { setMobileFilters(false); requestAnimationFrame(() => filterTrigger.current?.focus()); }
  function goView(next) {
    const nextFilters = normalizeFilters({ ...filters, readingMode:'original', batchId:null }, next);
    const regionChanged = nextFilters.scope !== effectiveFilters.scope || nextFilters.regions.join() !== effectiveFilters.regions.join();
    const notice = regionChanged ? '已切换至东南亚六国范围，关键词和原文时间条件保留。' : discoveryMode ? '已切换到全部已收录' + (next.endsWith('reports') ? '资料' : '来源') + '，检索条件保留。' : '';
    setNavigation({}); setFilterNotice([notice,subcategoryNotice(filters,next)].filter(Boolean).join(' ')); setView(next); setSelectedId(null); setFilters(nextFilters); main.current?.scrollTo({ top: 0 });
  }
  function goResults(next) { goView(next); if (listedOnly) setNavigation({ listedMode:'sources' }); }
  function goHome() { setNavigation({}); setFilterNotice(''); setView('sources'); setSelectedId(null); setDraft(''); setFilters(emptyFilters()); main.current?.scrollTo({ top: 0 }); }
  function openCompany(id, event) { companyTrigger.current=event?.currentTarget; setNavigation({ company:id, returnQuery:writeQuery(filters,view,null,discoveryMode ? navigation : { listedMode:navigation.listedMode }) }); main.current?.scrollTo({top:0}); }
  function openDiscovery(mode) {
    if (discoveryMode === mode) { closeDiscovery(); return; }
    const returnQuery = ['daily','weekly'].includes(mode) ? writeQuery(filters,view,null,navigation) : navigation.returnQuery ?? writeQuery(filters,view,null,navigation);
    setNavigation({ discovery:mode, returnQuery:returnQuery || 'scope=domestic' }); setSelectedId(null); setFilterNotice(''); main.current?.scrollTo({top:0});
  }
  function closeDiscovery() { const previous=navigation.returnQuery ? readQuery(navigation.returnQuery) : null; setNavigation(previous?.navigation || {}); setView(previous?.view || 'sources'); setFilters(previous?.filters || emptyFilters()); setDraft(previous?.filters.q || ''); setFilterNotice(''); main.current?.scrollTo({top:0}); }
  function openDiscoveryReport(report, event) { discoveryTrigger.current=event?.currentTarget; setNavigation(previous => ({ ...previous, report:report.id })); }
  function closeDiscoveryReport() { setNavigation(previous => ({ ...previous, report:null })); requestAnimationFrame(() => discoveryTrigger.current?.focus()); }
  function openEvent(id) { const event=data.events.find(e=>e.id===id); setNavigation(previous=>({...previous,returnQuery:previous.returnQuery || writeQuery(filters,view,null,previous),company:event?.companyIds.includes(companyId)?companyId:event?.companyIds[0] || companyId,event:id})); }
  function backToSearch() { const previous=navigation.returnQuery?readQuery(navigation.returnQuery):null; if(previous){setFilters(previous.filters);setDraft(previous.filters.q);setView(previous.view);setNavigation(previous.navigation || {});}else setNavigation({}); setFilterNotice(''); requestAnimationFrame(()=>{ if(companyTrigger.current?.isConnected) companyTrigger.current.focus(); else document.getElementById('results')?.focus(); }); }
  const chips = [
    ...(filters.q ? [{ key: 'q', id: filters.q, text: `关键词：${filters.q}` }] : []),
    ...filters.topics.map(id => ({ key: 'topics', id, text: `研究：${TOPICS.find(t => t.id === id)?.label}` })),
    ...(filters.subcategory ? [{key:'subcategory',id:filters.subcategory,text: mobileLayout ? `细分：${SUBCATEGORIES.find(s=>s.id===filters.subcategory)?.name}` : `${TOPICS.find(t=>t.id===filters.topics[0])?.label} / ${SUBCATEGORIES.find(s=>s.id===filters.subcategory)?.name}`}] : []),
    ...filters.companies.map(id=>({key:'companies',id,text:`公司：${data.companies.find(c=>c.id===id)?.name}`})),
    ...filters.regions.map(id => ({ key: 'regions', id, text: `地区：${id}${regionById[id]?.children ? '（含下级地区）' : ''}` })),
    ...filters.types.map(id => ({ key: 'types', id, text: `类型：${INFO_TYPES.find(t => t.id === id)?.label}` })),
    ...filters.access.map(id => ({ key: 'access', id, text: `获取：${labels.access[id]}` })),
    ...filters.frequency.map(id => ({ key: 'frequency', id, text: `频率：${labels.frequency[id]}` })),
  ];
  const topicOnlyFilters = { ...emptyFilters(effectiveFilters.scope), topics: filters.topics };
  const topicOnlyCount = filters.topics.length && !(reportsView ? reports : results).length ? (reportsView ? filterReports(data.reports, sources, topicOnlyFilters) : filterSources(sources, topicOnlyFilters)).length : 0;
  const filtered = Boolean(filters.q || chips.length || southeast);
  const matchingCompanies = companyRegistry(data).filter(company => filters.companies.includes(company.id) || (filters.q && companyMatchesQuery(company,filters.q)));
  const heading = companyId ? '公司全景' : discoveryMode === 'articles' ? '行业报道' : discoveryMode === 'companies' ? '企业发现' : companyMode ? '同业上市公司动态' : southeast ? '东南亚专题' : reportsView ? '动态与报告' : '来源目录';
  const facetContent = (mobile = false) => <>
    <div className="filter-title"><h2>筛选{reportsView ? '资料' : '来源'}</h2><button className="text-link" onClick={reset}>清空</button></div>
    <Facet title="研究方向">{TOPICS.filter(t => t.id !== 'listed-companies').map(t => <div key={t.id}><CheckOption label={t.label} checked={filters.topics.includes(t.id)} onChange={() => toggle('topics', t.id)} />{filters.topics.length===1 && filters.topics[0]===t.id && SUBCATEGORIES.some(s=>s.parentCategoryId===t.id) && <div className="subcategory-options" role="group" aria-label={t.label+'子方向'}><label><input type="radio" name={mobile?'mobile-subcategory':'subcategory'} checked={!filters.subcategory} onChange={()=>update({subcategory:null})} />全部</label>{SUBCATEGORIES.filter(s=>s.parentCategoryId===t.id).map(sub=><label key={sub.id} className={filters.subcategory===sub.id?'checked':''}><input type="radio" name={mobile?'mobile-subcategory':'subcategory'} checked={filters.subcategory===sub.id} onChange={()=>update({subcategory:sub.id})} /><span>{sub.name}</span><small>{subCounts[sub.id]}</small></label>)}</div>}</div>)}</Facet>
    <Facet title="覆盖地区">{(southeast ? regionById['东南亚'].children : REGION_TREE).map(n => regionOption(n))}</Facet>
    <Facet title="信息类型">{INFO_TYPES.slice(0, moreTypes ? undefined : 4).map(t => <CheckOption key={t.id} label={t.label} checked={filters.types.includes(t.id)} onChange={() => toggle('types', t.id)} />)}<button className="more-options" onClick={() => setMoreTypes(!moreTypes)}>{moreTypes ? '收起' : '其他 4 种类型'}<IconChevronDown size={13} className={moreTypes ? 'up' : ''} /></button></Facet>
    {!companyId && <Facet title="关联公司" initialOpen={filters.companies.length>0}>{companyRegistry(data).map(company=><CheckOption key={company.id} label={company.name} checked={filters.companies.includes(company.id)} onChange={()=>toggle('companies',company.id)} />)}</Facet>}
    <Facet title="获取条件" initialOpen={filters.access.length > 0}>{Object.entries(labels.access).map(([id, label]) => <CheckOption key={id} label={label} checked={filters.access.includes(id)} onChange={() => toggle('access', id)} />)}</Facet>
    <Facet title="更新频率" initialOpen={filters.frequency.length > 0}>{Object.entries(labels.frequency).map(([id, label]) => <CheckOption key={id} label={label} checked={filters.frequency.includes(id)} onChange={() => toggle('frequency', id)} />)}</Facet>
    <CheckOption label="显示补充参考资料" checked={filters.showReference} onChange={() => update({ showReference: !filters.showReference })} />
    <details className="filter-rules"><summary>筛选规则</summary><p>父级包含已列子地区；全球、亚太等概览标签不自动代表具体国家。来源按覆盖地区筛选，资料按自身涉及地区筛选。</p><p>同维条件取并集（OR），跨维条件同时满足（AND）。类型和获取条件按实际资料判断，频率表示来源发布节奏；来源目录不使用原文日期窗口。</p></details>
  </>;
  const resultTools = <div className="result-tools">
    <button className="text-link copy-link" onClick={copyLink}><IconLink size={15} />复制检索链接</button>
    <button className="text-link" aria-expanded={dataExplanationOpen} aria-controls="directory-data-explanation" onClick={() => setDataExplanationOpen(!dataExplanationOpen)}>数据说明<IconChevronDown size={14} /></button>
    {dataExplanationOpen && <p id="directory-data-explanation">按地区、研究方向和关键词查找资料，点击标题查看详情或访问原文。</p>}
  </div>;
  return <div className={mobileLayout ? undefined : "horizontal-directory"}>
    <a className="skip-link" href="#results">跳至检索结果</a>
    <header className="app-header"><a className="brand" href="?" onClick={e => { e.preventDefault(); goHome(); }}><FontAwesomeIcon icon={faLayerGroup} aria-hidden="true" /><span><strong>算力研究导航</strong><small>IDC / AIDC Navigator</small></span></a><nav aria-label="主导航">{[['sources', '来源目录'], ['southeast', '东南亚专题'], ['reports', '动态与报告'], ['companies', '同行公司与动态']].map(([id, text]) => {
      const active = !discoveryMode && (id === 'companies' ? Boolean(companyId || companyMode) : !companyId && !companyMode && (view === id || (id === 'southeast' && southeast)));
      return <button key={id} className={active ? 'active' : ''} aria-current={active ? 'page' : undefined} onClick={event => id === 'companies' ? (tracked.some(company => company.id === companyId) ? main.current?.scrollTo({top:0}) : openCompany(tracked[0].id,event)) : goView(id)}>{text}</button>;
    })}</nav><div className="header-meta"><span>资料维护批次：{data.maintainedAt}</span><span>共 {sources.filter(source => isVisible(source)).length} 个正式来源</span></div></header>
    <div className="workspace"><main ref={main} className={`main-panel${readingBrief ? ' reading-brief' : ''}${companyId ? ' company-reading' : ''}`}>
      {!readingBrief && !companyId && <>
      {!southeast && <DiscoveryBar recent={recent} data={data} mode={discoveryMode} issues={issues} onOpen={openDiscovery} />}
      <div className="page-heading"><div><h1>{heading}</h1></div><button ref={filterTrigger} className="button mobile-filter" onClick={() => setMobileFilters(true)}><IconAdjustmentsHorizontal size={18} />筛选{chips.length > 0 && <span>{chips.length}</span>}</button></div>
      <section className="search-workbench" aria-label="检索工作台">
      <div className="directory-query-row">
      <div className="scope-tabs" role="group" aria-label="地区范围">{Object.entries(scopeLabels).map(([id, label]) => <button key={id} aria-pressed={effectiveFilters.scope === id} onClick={() => { if (southeast && id !== 'sea') setView(reportsView ? 'reports' : 'sources'); if (['daily', 'weekly'].includes(discoveryMode)) setNavigation({}); setFilters(previous => normalizeFilters({ ...previous, scope: id, regions: [] })); }}>{id === 'domestic' ? '国内' : label}</button>)}</div>
      {mobileLayout && southeast && <div className="topic-tabs" role="group" aria-label="专题内容"><button aria-pressed={!reportsView} onClick={() => goView('southeast')}>追踪来源</button><button aria-pressed={reportsView} onClick={() => goView('southeast-reports')}>最新动态</button><span>默认覆盖东南亚六国</span></div>}
      {!companyId && <div className="research-result-types" role="group" aria-label="检索对象"><button aria-pressed={!documentView && !discoveryMode && !companyMode} onClick={() => goResults(southeast ? 'southeast' : 'sources')}>信息来源</button><button aria-pressed={documentView && (!companyMode || Boolean(discoveryMode))} onClick={() => goResults(southeast ? 'southeast-reports' : 'reports')}>具体资料</button></div>}
      <form className="search-form" role="search" onSubmit={e => { e.preventDefault(); const q = draft.trim(); setDraft(q); update({ q }); }}><div className="search-input"><IconSearch size={21} stroke={1.8} aria-hidden="true" /><input ref={searchInput} type="search" aria-label={documentView ? '搜索动态与报告' : '搜索来源、机构、指标或关键词'} placeholder={documentView ? '搜索资料标题、机构或关键词' : '搜索来源、机构、指标或关键词'} value={draft} onChange={e => { setDraft(e.target.value); if (!e.target.value) update({ q: '' }); }} />{draft ? <button type="button" className="icon-button" aria-label="清除搜索词" onClick={() => { setDraft(''); update({ q: '' }); searchInput.current?.focus(); }}><IconX size={17} /></button> : <kbd>/</kbd>}</div><button className="button primary search-button" type="submit">搜索</button></form>
      </div>
      {!mobileLayout && southeast && <div className="topic-tabs" role="group" aria-label="专题内容"><button aria-pressed={!reportsView} onClick={() => goView('southeast')}>追踪来源</button><button aria-pressed={reportsView} onClick={() => goView('southeast-reports')}>最新动态</button><span>默认覆盖东南亚六国</span></div>}
      {!mobileLayout && <HorizontalFilters key={view} filters={filters} update={update} toggle={toggle} getSubCounts={getSubCounts} regionOptions={(southeast ? regionById['东南亚'].children : REGION_TREE).map(n => regionOption(n))} companyId={companyId} reportsView={documentView} />}
      </section>
      {chips.length > 0 && <div className="active-filters" aria-label="已选筛选条件">{chips.map(c => <button className="filter-chip" key={`${c.key}-${c.id}`} onClick={() => { if (c.key === 'subcategory') update({subcategory:null}); else if (c.key === 'q') { setDraft(''); update({ q: '' }); } else toggle(c.key, c.id); requestAnimationFrame(() => searchInput.current?.focus()); }} aria-label={`移除${c.text}`}>{c.text}<IconX size={14} /></button>)}{chips.length > 0 && <button className="text-link" onClick={reset}>清空条件</button>}</div>}
      {copyFallback && <div className="copy-fallback"><label>浏览器未能复制，请手动复制链接<input value={copyFallback} readOnly onFocus={e => e.target.select()} autoFocus /></label><button className="text-link" onClick={() => setCopyFallback('')}>关闭</button></div>}
      {filterNotice && <p className="filter-notice" role="status">{filterNotice}<button className="text-link" onClick={()=>setFilterNotice('')}>关闭提示</button></p>}
      {!companyId && !southeast && <DiscoveryHighlights recent={recent} data={data} sources={sources} filters={effectiveFilters} mode={discoveryMode} onReport={openDiscoveryReport} />}
      {!companyId && !companyMode && matchingCompanies.length > 0 && <div className="company-search-links" aria-label="匹配的公司研究"><strong>公司研究</strong>{matchingCompanies.map(company => <button className="text-link" key={company.id} onClick={event => openCompany(company.id,event)}>{company.name} · 公司全景</button>)}</div>}
      {!reportsView && !discoveryMode && !companyId && filters.dateWindow !== 'all' && <div className="retained-date"><span>已保留资料时间条件</span><DateControls filters={effectiveFilters} onChange={update} /></div>}
      {reportsView && !companyId && !discoveryMode && <div className="report-reading-controls"><div className="topic-tabs reading-tabs" role="group" aria-label="阅读方式"><button aria-pressed={!batchMode} onClick={()=>update({readingMode:'original'})}>按原文时间</button><button aria-pressed={batchMode} onClick={()=>update({readingMode:'batches',batchId:filters.batchId || data.changeBatches?.at(-1)?.batchId || null})}>按更新批次</button></div>{!batchMode && !companyMode && <DateControls filters={effectiveFilters} onChange={update} />}</div>}
      {listedOnly && !companyId && !batchMode && !discoveryMode && <div className="topic-tabs" role="group" aria-label="同业浏览方式"><button aria-pressed={companyMode} onClick={()=>setNavigation({})}>按公司浏览</button><button aria-pressed={!companyMode} onClick={()=>setNavigation({listedMode:'sources'})}>保留来源／资料列表</button></div>}
      </>}
      {!discoveryMode && !companyId && (batchMode || companyMode) && resultTools}
      {discoveryMode ? <DiscoveryWorkspace recent={recent} resultTools={resultTools} onFilterChange={update} data={reportCatalog} sources={sources} filters={effectiveFilters} navigation={navigation} onNavigate={changes=>setNavigation(previous=>({...previous,...changes}))} onBack={closeDiscovery} onCompany={openCompany} onReport={openDiscoveryReport} issues={issues} onIssues={setIssues} /> : companyId ? <CompanyDashboard data={data} sources={sources} companyId={companyId} eventId={navigation.event} rangeKey={navigation.companyRange} eventType={navigation.eventType} companyTab={navigation.companyTab} onTab={companyTab=>setNavigation(previous=>({...previous,companyTab}))} onCompany={company=>setNavigation(previous=>({...previous,company,event:null}))} onRange={companyRange=>setNavigation(previous=>({...previous,companyRange}))} onBack={backToSearch} onEventType={eventType=>setNavigation(previous=>({...previous,eventType}))} /> : batchMode ? <BatchView data={data} sources={sources} filters={effectiveFilters} onChange={update} onEvent={openEvent} /> : companyMode ? <CompanyBrowser data={data} sources={sources} filters={effectiveFilters} onCompany={openCompany} /> : <>
      <div className="results-heading" id="results" tabIndex={-1}><h2>{reportsView ? '相关资料' : filtered ? '相关来源' : '全部来源'}<span className="result-count" role="status" aria-label={`${reportsView ? reports.length : results.length} ${reportsView ? '条资料' : '个来源'}`}>{reportsView ? reports.length : results.length}</span></h2><span className="result-hint">{filters.q && '文本匹配'}{filters.q && chips.some(c => c.key !== 'q') && ' + '}{chips.some(c => c.key !== 'q') && '条件筛选'}</span>{resultTools}<label className="sort-control"><span className="sr-only">排序方式</span><select value={filters.sort} onChange={e => update({ sort: e.target.value })}><option value="relevance">{reportsView ? (filters.q ? '相关性优先' : '发布日期优先') : '综合相关性'}</option>{(reportsView || filters.sort === 'published') && <option value="published">{reportsView ? '按原文发布时间从新到旧' : '资料日期排序已保留'}</option>}<option value="name">名称顺序</option><option value="verified">最近核查</option></select><IconChevronDown size={16} aria-hidden="true" /></label></div>
      {!(reportsView ? reports : results).length ? <div className="empty-state"><IconSearch size={36} stroke={1.3} /><h3>当前范围暂无匹配收录</h3><p>可移除部分条件，放宽筛选。</p><div className="empty-actions">{topicOnlyCount > 0 && <button className="button primary" onClick={() => { setDraft(''); update(topicOnlyFilters); requestAnimationFrame(() => searchInput.current?.focus()); }}>仅按研究方向查看（{topicOnlyCount}）</button>}<button className={`button ${topicOnlyCount > 0 ? 'secondary' : 'primary'}`} onClick={reset}>{southeast ? '清空条件，查看本专题' : '清空条件，保留当前范围'}</button></div></div> : <DirectoryResults items={reportsView ? reports : results} filters={effectiveFilters} reportsView={reportsView} mobileLayout={mobileLayout} onSource={openSource} />}
      <RelatedReports reports={related} strictCount={reports.length} onRelax={()=>update({subcategory:null})} />
      </>}
      <footer className="results-footer"><span>{discoveryMode ? '发现与报告' : batchMode ? '批次变化' : companyId || companyMode ? '公司与事项' : `显示 ${reportsView ? reports.length : results.length} ${reportsView ? '条资料' : '个来源'}`}</span><span>更新日期 {data.maintainedAt}</span></footer>
    </main></div>
    {mobileFilters && <dialog ref={filterDialog} className="mobile-filter-dialog" onKeyDown={trapDialogFocus} onCancel={closeFilters} aria-labelledby="mobile-filter-title"><div className="mobile-filter-top"><strong id="mobile-filter-title">组合筛选</strong><button className="icon-button" aria-label="关闭筛选" onClick={closeFilters}><IconX size={22} /></button></div><div className="mobile-facets">{facetContent(true)}</div><div className="mobile-filter-bottom"><button className="button primary" onClick={closeFilters}>{discoveryMode ? (["daily","weekly"].includes(discoveryMode) ? "返回报告" : "查看筛选结果") : `查看 ${reportsView ? reports.length : results.length} 个结果`}</button></div></dialog>}
    {currentSource && <SourceDetail key={currentSource.id} source={currentSource} showReference={filters.showReference} onClose={closeSource} />}
    {discoveryReport && <DiscoveryReportDetail key={discoveryReport.id} report={discoveryReport} data={reportCatalog} onClose={closeDiscoveryReport} />}
    {toast && <div className="toast" role="status"><IconCheck size={19} />{toast}</div>}
  </div>;
}
