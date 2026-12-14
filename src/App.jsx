import { lazy, memo, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { IconArrowUp, IconBookmark, IconCheck, IconChevronDown, IconChevronRight, IconClock, IconHelpCircle, IconLink, IconSearch, IconMenu2, IconX, IconArrowsSort, IconLayoutGrid, IconList, IconListDetails, IconArrowLeft, IconDots } from '@tabler/icons-react';
import archive from '../public/assets/catalog.json';
import { newsDirectory, recentDiscoveries, industryDiscoveryReports } from './domain/discovery.js';
import { beijingToday, decorateSources, filterSources, filterReports, getMatchReason, getSourceReports, readQuery, writeQuery, normalizeFilters, getSeaSources, getSeaReports, groupReportsByRegion, subcategoryNotice, relatedReports } from './catalog.js';
import { Highlight, SourceLogo, OutLink, SourceDetail, FeedEntry, SourcePreview, ReportDetail } from './components.jsx';
import { BatchView, RelatedReports } from './update-components.jsx';
import { CompanyBrowser } from './company-components.jsx';
import { CompanyDashboard } from './company-dashboard.jsx';
import './finance.css';
import { HorizontalFilters } from './horizontal-filters.jsx';
import { companyMatchesQuery, trackedCompanies } from './domain/company-research.js';
import { DiscoveryHighlights, DiscoveryWorkspace } from './discovery-components.jsx';
import { Search } from './search.jsx';
import { Prices, PriceDialog } from './insights.jsx';
import { SavedSources, RelatedSources, SourceFolders, SourceGrid } from './source-browser.jsx';
import { documentKinds, matchesKinds, sourceName } from './domain/source-browser.js';
import { LibraryProvider, Bookmark, Guide, SavedItems } from './library.jsx';
import './horizontal.css';
import './research-workspace.css';
import './reading.css';

const FinanceDashboard=lazy(()=>import('./finance-dashboard.jsx'));
const data = newsDirectory(archive);
const sources = decorateSources(data);
const tracked = trackedCompanies(data);
const labels = data.labelMaps;
const lookup = Object.fromEntries(sources.map(s => [s.id, s]));
// Bookmarks and direct links can outlast the ordinary news window.
const reportIndex = Object.fromEntries(archive.reports.filter(r=>r.visibility!=='archived' && !r.duplicateOf).map(r=>[r.id,r]));
const allSources = filterSources(sources);
const scopes = { domestic: '国内', sea: '东南亚', overseas: '海外', all: '全部地区' };
const navigationItems = { home:'行业动态', sources:'来源目录', companies:'同行公司', southeast:'东南亚专题', daily:'每日快报', weekly:'行业周报' };
const homeQuery='view=reports&scope=domestic';
const readLocation=()=>readQuery(location.search || homeQuery);
const initialQuery=readLocation();
const recent = recentDiscoveries(data,beijingToday());
const coverage = industryDiscoveryReports(data,recent.reports);

function Header({ current, navigate, panel }) {
  const [menu, setMenu] = useState(false);
  const mobileMenu = useRef(null);
  const toggle = useRef(null);
  useEffect(()=>{
    if (!menu) return;
    const outside = e => { if (!mobileMenu.current.contains(e.target) && !toggle.current.contains(e.target)) setMenu(false); };
    const escape = e => { if (e.key==='Escape') {setMenu(false); toggle.current.focus();} };
    document.addEventListener('pointerdown',outside);
    document.addEventListener('keydown',escape);
    return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
  },[menu]);
  return <header className="app-header">
    <div className="wrap">
      <a className="brand" href="?" onClick={e=>{e.preventDefault();navigate('home');}}>
        <img src="/assets/icons/navigator.svg" alt="" width="34" height="34"/>算力研究导航
      </a>
      <button ref={toggle} className="icon-button menu-trigger" aria-label="主菜单" aria-expanded={menu} aria-controls="navigation" onClick={()=>setMenu(!menu)}>{menu?<IconX/>:<IconMenu2/>}</button>
      <nav ref={mobileMenu} id="navigation" className={menu?'open':''} aria-label="主导航">
        {Object.entries(navigationItems).map(([key,label])=><button key={key} aria-current={current===key?'page':undefined}
          onClick={()=>{setMenu(false);navigate(key);}}>{label}</button>)}
      </nav>
      <div className="header-tools">
        <span className="update-date"><IconClock size={16}/>资料更新 {data.maintainedAt}</span>
        <button className="show-saved" aria-label="我的收藏" onClick={()=>panel('saved')}><IconBookmark size={19} stroke={1.8}/><span>我的收藏</span></button>
        <button className="icon-button" aria-label="数据与检索说明" title="数据与检索说明" onClick={()=>panel('help')}><IconHelpCircle size={21} stroke={1.8}/></button>
      </div>
    </div>
  </header>;
}

const SourceRow = memo(function SourceRow({ source, filters, onSource, onReport }) {
  const reason = filters.q && !filters.q.toLowerCase().split(/\s+/).every(term =>
    (source.name+' '+source.purpose).toLowerCase().includes(term)) ? getMatchReason(source, filters.q, filters) : null;
  const open = event => onSource(source,event);
  return <article data-result-row="" className="source-row" data-source-id={source.id}>
    <div className="source-copy">
      <div className="source-identity">
        <SourceLogo source={source}/>
        <h3><button className="source-title" onClick={open}><Highlight text={source.name} query={filters.q}/></button></h3>
        <Bookmark item={source}/>
      </div>
      <p className="source-purpose"><Highlight text={source.purpose} query={filters.q}/></p>
      {reason && <p className="match-reason">{reason.label}　<Highlight text={reason.text} query={filters.q}/></p>}
      <div className="source-meta">
        <span className="kind" data-kind={source.sourceType}>{labels.sourceType[source.sourceType]}</span>
        {source.access!=='free' && <span className="access">{labels.access[source.access]}</span>}
        <button className="source-open" onClick={open}>来源详情<IconChevronRight size={14}/></button>
        <OutLink href={source.entryUrl} className="text-link">访问原站</OutLink>
      </div>
    </div>
    <div className="source-preview-column"><SourcePreview source={source} filters={filters} onReport={onReport} compact/></div>
  </article>;
});

// Keep the full matching set for counts and grouping. Only mount rows as readers approach them.
const DirectoryResults = memo(function DirectoryResults({ items, filters, reportsView, onReport, onSource, compact, restoredRows = 0 }) {
  const firstPage = Math.max(12,restoredRows);
  const [page, setPage] = useState({ items, limit: firstPage });
  const limit = page.items === items ? page.limit : firstPage;
  const more = useRef(null);
  const list = useRef(null);
  const focusNext = useRef(null);
  const loadMore = useCallback(() => {
    if (document.activeElement === more.current) focusNext.current = limit;
    setPage(previous => ({ items, limit: Math.min(items.length, (previous.items === items ? previous.limit : firstPage) + 16) }));
  }, [items, limit, firstPage]);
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
        {rows.map(report => <FeedEntry key={report.id} compact={compact} onReport={onReport} report={report} source={lookup[report.sourceId]} query={filters.q} filters={filters} onSource={onSource} />)}
      </section>;
    })}</div> : <div className="source-list">{items.slice(0,limit).map(source =>
      <SourceRow key={source.id} source={source} onReport={onReport} filters={filters} onSource={onSource} />
    )}</div>}
    {limit < items.length && <button ref={more} className="button secondary load-more-results" onClick={loadMore}>显示更多{reportsView ? '资料' : '来源'}</button>}
  </div>;
});

function EmptyResults({ filters, industry, documentView, alternate, previewCount, showList, update, reset, searchAll }) {
  const unit=documentView?'篇':'个';
  const suggestions=[];
  function offer(label,changes) {
    if (suggestions.length>=2) return;
    const count=previewCount({...filters,...changes});
    if (count) suggestions.push(<button key={label} className="button secondary" onClick={()=>update(changes)}>{label} · {count} {unit}</button>);
  }
  if (documentView && filters.dateWindow!=='all') offer('不限日期',{dateWindow:'all',asOf:null});
  if (filters.scope!=='all' || filters.regions.length) offer('全部地区',{scope:'all',regions:[]});
  if (filters.types.length) offer('不限资料类型',{types:[]});
  if (filters.sourceIds.length) offer('不限指定来源',{sourceIds:[]});
  if (filters.sourceTypes.length) offer('不限来源类型',{sourceTypes:[]});
  if (filters.topics.length) offer('全部方向',{topics:[],subcategory:null});
  const all = filters.q && !suggestions.length ? (documentView?filterReports(data.reports,sources,{q:filters.q,showReference:filters.showReference})
    :filterSources(sources,{q:filters.q,showReference:filters.showReference})).length : 0;
  return <div className="empty-state"><IconSearch size={34} stroke={1.4}/><h3>当前范围没有匹配的{documentView?'资料':'来源'}</h3>
    <p>{suggestions.length?'放宽其中一个条件，保留其他筛选。':all?'其他范围有相符结果，可以保留关键词继续查找。':filters.q?'试试更短的关键词，或检查公司名称和代码。':'可以清空条件，或查看其他范围。'}</p>
    <div className="empty-actions">
      {suggestions}
      {all>0 && <button className="button secondary" onClick={searchAll}>全库搜索 · {all} {unit}</button>}
      {industry ? <button className="button secondary" onClick={()=>showList(true)}>检索全部资料</button>
        : alternate>0 && <button className="button secondary" onClick={()=>showList(!documentView)}>查看匹配的{documentView?'来源':'资料'}（{alternate}）</button>}
      <button className="button primary" onClick={reset}>清空条件</button>
    </div>
  </div>;
}

function BackToTop({ main }) {
  const [visible,setVisible] = useState(false);
  useEffect(()=>{
    const panel = main.current;
    const update = () => setVisible(panel.scrollTop > 450);
    panel.addEventListener('scroll',update,{passive:true});
    return ()=>panel.removeEventListener('scroll',update);
  },[main]);
  return visible && <button aria-label="回到顶部" className="back-top icon-button" onClick={()=>main.current.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}><IconArrowUp size={20}/></button>;
}

export function App() {
  const [route,setRoute] = useState(initialQuery);
  const { filters, view, selectedId, navigation = {} } = route;
  const [panel,setPanel] = useState(null);
  const [toast,setToast] = useState('');
  const [copyFallback,setCopyFallback] = useState('');
  const [grid,setGrid] = useState(true);
  const [compact,setCompact] = useState(false);
  const readingAnchor = useRef(null);
  const searchInput = useRef(null);
  const main = useRef(null);
  const trigger = useRef(null);
  const historyMode = useRef('replaceState');
  const locations = useRef(new Map());
  const discoveryMode = navigation.discovery;
  const readingBrief = ['daily','weekly'].includes(discoveryMode);
  const selectedEvent = navigation.event && data.events.find(e=>e.id===navigation.event);
  const companyId = navigation.company || (navigation.event ? selectedEvent?.companyIds[0] || 'invalid-record' : null);
  const financeCompany = navigation.companyTab==='finance' && tracked.find(c=>c.id===companyId);
  const southeast = view.startsWith('southeast');
  const reportsView = view.endsWith('reports');
  const listedOnly = filters.topics.length===1 && filters.topics[0]==='listed-companies';
  const batchMode = reportsView && filters.readingMode==='batches' && !discoveryMode;
  const companyMode = listedOnly && navigation.listedMode!=='sources' && !batchMode && !discoveryMode;
  const industry = discoveryMode==='articles';
  const documentView = reportsView || industry;
  const isDirectory = !documentView && !discoveryMode && !companyMode;
  const activeNav = readingBrief ? discoveryMode : companyId || companyMode ? 'companies' : southeast ? 'southeast' : isDirectory ? 'sources' : 'home';
  const selectedReport = readingBrief ? archive.reports.find(r=>r.id===navigation.report) : reportIndex[navigation.report];
  const currentSource = lookup[selectedId];
  const results = useMemo(()=>southeast ? getSeaSources(sources,filters) : filterSources(sources,filters),[filters,southeast]);
  const folderSources = useMemo(()=>{
    if (!isDirectory || !filters.sourceTypes.length) return results;
    return (southeast?getSeaSources:filterSources)(sources,{...filters,sourceTypes:[]});
  },[results,filters,southeast,isDirectory]);
  const reportPool = useMemo(()=>southeast ? getSeaReports(data.reports,sources,filters) : filterReports(data.reports,sources,filters),[filters,southeast]);
  const articles = useMemo(()=>{
    const matches = filterReports(coverage,sources,filters);
    if (filters.sort==='published') return matches;
    const ids = new Set(matches.map(r=>r.id));
    return coverage.filter(r=>ids.has(r.id));
  },[filters]);
  const reports = discoveryMode==='articles' ? articles : reportPool;
  const suggestions = useMemo(()=>{
    if (!filters.q) return {sources:results, reports};
    const base = {...filters, q:''};
    return {
      sources:(southeast ? getSeaSources : filterSources)(sources,base),
      reports:filterReports(discoveryMode==='articles' ? coverage : data.reports,sources,base),
    };
  },[filters,results,reports,southeast,discoveryMode]);
  const related = useMemo(()=>reportsView && filters.subcategory && !companyMode && !discoveryMode && !batchMode ? relatedReports(data,sources,filters) : [],[reportsView,filters,companyMode,discoveryMode,batchMode]);
  const dateDefault = reportsView && !industry && !filters.q;
  const sortValue = (industry && filters.sort!=='published') || (dateDefault && filters.sort==='published') ? 'relevance' : filters.sort;
  const items = documentView ? reports : results;
  const matchingCompanies = data.companies.filter(c=>filters.companies.includes(c.id)||(filters.q && companyMatchesQuery(c,filters.q)));
  const query = writeQuery(filters,view,selectedId,navigation) || 'scope=domestic';
  function toggleDensity(event) {
    const edge=event.currentTarget.closest('.results-heading').getBoundingClientRect().bottom;
    const row=Array.from(main.current.querySelectorAll('.feed-entry')).find(el=>el.getBoundingClientRect().bottom>edge);
    if (row) readingAnchor.current={row,top:Math.max(edge,row.getBoundingClientRect().top)};
    setCompact(!compact);
  }
  useLayoutEffect(()=>{
    if (!readingAnchor.current) return;
    const {row,top}=readingAnchor.current;
    main.current.scrollTop+=row.getBoundingClientRect().top-top;
    readingAnchor.current=null;
  },[compact]);
  useLayoutEffect(()=>{
    if (route.position) main.current.scrollTop=route.position.top;
  },[route.position]);
  const sequence = useMemo(()=>{
    if (currentSource) return getSourceReports(currentSource,{scope:'all',showReference:filters.showReference});
    if (!documentView || companyId || readingBrief || batchMode) return [];
    if (filters.scope==='all' && !filters.regions.length && filters.topics.length && filters.topics.every(id=>['policy-planning','regulation'].includes(id))) {
      return groupReportsByRegion(reports).flatMap(group=>group.items);
    }
    return reports;
  },[currentSource,filters,documentView,companyId,readingBrief,batchMode,reports]);
  useEffect(()=>{
    const url = window.location.pathname + (query===homeQuery ? '' : '?'+query);
    if (url!==location.pathname+location.search) {
      const detail = (selectedId || navigation.report) && (historyMode.current==='pushState' ? !route.returning : window.history.state?.openedDetail);
      window.history[historyMode.current](detail ? {openedDetail:true} : null,'',url);
    }
    historyMode.current='pushState';
    setCopyFallback('');
  },[query,selectedId,navigation.report]);
  useEffect(()=>{
    if (currentSource || selectedReport || !trigger.current) return;
    const el = trigger.current.isConnected ? trigger.current : document.querySelector('.show-saved');
    el?.focus({preventScroll:true});
    trigger.current=null;
  },[currentSource,selectedReport]);
  useEffect(()=>{
    function restore() {
      historyMode.current='replaceState';
      setPanel(null);
      const next=readLocation();
      const key=writeQuery(next.filters,next.view,next.selectedId,next.navigation) || 'scope=domestic';
      const position=locations.current.get(key);
      // Preserve the rendered pages when returning from a detail in the same list.
      setRoute(prev=>{
        if (writeQuery(prev.filters,prev.view)===writeQuery(next.filters,next.view)) {
          next.filters=prev.filters;
          if (prev.selectedId || prev.navigation?.report) return next;
        }
        return {...next,position:position||{top:0}};
      });
    }
    function shortcut(e) {
      if (e.key==='/' && !['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName) && !document.querySelector('dialog[open]') && searchInput.current) {
        e.preventDefault();
        main.current.scrollTo({top:0});
        searchInput.current.focus({preventScroll:true});
        searchInput.current.select();
      }
    }
    window.addEventListener('popstate',restore);
    window.addEventListener('keydown',shortcut);
    return ()=>{window.removeEventListener('popstate',restore);window.removeEventListener('keydown',shortcut);};
  },[]);
  useEffect(()=>{if(!toast)return; const t=setTimeout(()=>setToast(''),2400);return ()=>clearTimeout(t);},[toast]);

  function go(next, selection) {
    const last = locations.current;
    last.delete(query);
    last.set(query,{top:main.current.scrollTop,rows:main.current.querySelectorAll('[data-result-row]').length,selection});
    if (last.size>24) last.delete(last.keys().next().value);
    setPanel(null);
    setRoute(next);
    if (!next.position) main.current.scrollTo({top:0});
  }
  function update(changes) {
    const raw={...filters,...changes};
    const targetView=southeast && changes.scope && changes.scope!=='sea' ? (reportsView?'reports':'sources') : view;
    go({view:targetView,filters:normalizeFilters(raw,targetView),navigation,notice:subcategoryNotice(raw,targetView)});
  }
  function reset() {
    go({view,filters:normalizeFilters({scope:filters.scope},view),navigation:discoveryMode ? navigation : {}});
  }
  function openFolder(kind) {
    setGrid(true);
    go({view:'sources',filters:normalizeFilters({scope:'all',sourceTypes:kind?[kind]:[]})});
  }
  function selectFolder(kind) {
    update({sourceTypes:kind?[kind]:[],sourceIds:[]});
  }
  function showList(isReports,changes={},selection) {
    const next=southeast ? (isReports?'southeast-reports':'southeast') : (isReports?'reports':'sources');
    const clean=normalizeFilters({...filters,readingMode:'original',batchId:null,...changes},next);
    const nav=clean.topics.includes('listed-companies') ? {listedMode:'sources'} : {};
    if (isDirectory && isReports) nav.returnQuery=query;
    if (!isReports) setGrid(true);
    go({view:next,filters:clean,navigation:nav},selection);
  }
  function readSelection(ids,combined=false) {
    showList(true,ids.length?{sourceIds:ids,sourceTypes:[],sort:'published'}:{sort:'published'},combined?ids:null);
  }
  function readSources(ids) {
    const returnQuery=writeQuery(filters,view,null,{...navigation,report:null}) || 'scope=domestic';
    go({view:'reports',filters:normalizeFilters({scope:'all',sourceIds:ids,showReference:filters.showReference}),navigation:{returnQuery}});
  }
  function readCompany(id) {
    go({view:'reports',filters:normalizeFilters({scope:'all',companies:[id]}),navigation:{returnQuery:query}});
  }
  function openCompany(id) {
    go({filters,view,navigation:{company:id,returnQuery:query}});
  }
  function discover(mode) {
    const regular=mode==='daily'||mode==='weekly';
    const clean=regular ? filters : normalizeFilters({scope:filters.scope,q:filters.q,regions:filters.regions});
    go({filters:clean,view:regular?view:'reports',navigation:{discovery:mode,returnQuery:readingBrief ? navigation.returnQuery : query}});
  }
  function back() {
    const key=navigation.returnQuery || homeQuery;
    go({...readQuery(key),position:locations.current.get(key),returning:true});
  }
  function closeFinance() {
    go({filters,view,navigation:{...navigation,companyTab:null,period:null,basis:null,peers:null,board:null,group:null,screen:null,rank:null}});
  }
  function navigate(key) {
    if (key==='home') go(readQuery(homeQuery));
    else if (key==='sources') openFolder();
    else if (key==='companies') {
      if (financeCompany) closeFinance();
      else if (companyId) main.current.scrollTo({top:0}); else openCompany(tracked[0].id);
    } else if (key==='southeast') {
      go({view:'southeast-reports',filters:normalizeFilters({},'southeast-reports')});
    } else discover(key);
  }
  function search(q) {
    if (!industry && ['全部媒体','新闻媒体','媒体名单','所有媒体'].includes(q)) openFolder('media');
    else update({q});
  }
  function previewCount(next) {
    if (industry) return filterReports(coverage,sources,next).length;
    if (documentView) return filterReports(data.reports,sources,next).length;
    return (southeast?getSeaSources:filterSources)(sources,next).length;
  }
  function stepReport(report) {
    historyMode.current='replaceState';
    setRoute({...route,navigation:{...navigation,report:report.id}});
  }
  const openSource = useCallback((source,event)=>{
    trigger.current=event.currentTarget;
    setRoute(prev=>({...prev,returning:false,selectedId:source.id}));
  },[]);
  const openReport = useCallback((report,event)=>{
    trigger.current=event.currentTarget;
    setRoute(prev=>({...prev,returning:false,navigation:{...prev.navigation,report:report.id}}));
  },[]);
  function closeDetail() {
    if (window.history.state?.openedDetail) {
      window.history.back();
      return;
    }
    historyMode.current='replaceState';
    setRoute({...route,selectedId:null,navigation:{...navigation,report:null}});
  }
  async function copyLink() {
    try { await navigator.clipboard.writeText(location.href); setToast('已复制当前检索链接'); }
    catch { setCopyFallback(location.href); }
  }
  const tools = <div className="result-tools">
    <button className="icon-button" aria-label="复制检索链接" title="复制检索链接" onClick={copyLink}><IconLink size={18}/></button>
  </div>;
  const readerData = readingBrief ? archive : data;
  const discovery = <DiscoveryWorkspace data={readerData} recent={recent} sources={sources} filters={filters} navigation={navigation}
    resultTools={tools} onFilterChange={update} onNavigate={changes=>setRoute({...route,navigation:{...navigation,...changes}})}
    onBack={back} onCompany={openCompany} onReport={openReport}/>;

  const hasList = !companyMode && !batchMode && discoveryMode!=='companies';
  const kindTabs = hasList && documentView && !industry;
  const showDirectory = isDirectory && hasList;
  const summaryView = showDirectory && !grid;
  const sourceCards = showDirectory && grid;
  const pricesRelevant = ['domestic','all'].includes(filters.scope);
  const exactOutlet = kindTabs && filters.q && !filters.sourceIds.length && results.find(s=>
    sourceName(s).toLowerCase()===filters.q.toLowerCase() && reports.some(r=>r.sourceId===s.id));
  const quickSource = !exactOutlet && !filters.sourceIds.length && !filters.sourceTypes.length && kindTabs ? (
    matchesKinds(filters.types,['news']) ? {label:'只看新闻媒体',ids:['media']} :
    matchesKinds(filters.types,['policy','regulation']) ? {label:'只看政府和交易所',ids:['government','exchange']} :
    matchesKinds(filters.types,['disclosure']) ? {label:'只看企业和交易所',ids:['company','exchange']} : null
  ) : null;
  const onPrices = ()=>setPanel('price');
  const toggleView = <button className="view-toggle" onClick={()=>setGrid(!grid)} title={grid?'切换到来源与近期摘要对照列表':'切换到精简的来源名录'}>
    {grid?<IconListDetails size={17}/>:<IconLayoutGrid size={16}/>}{grid?'摘要列表':'精简目录'}</button>;
  const sorting = <div className="result-actions">
    <label className="sort-control"><IconArrowsSort size={16}/>
      <select aria-label="排序方式" value={sortValue} onChange={e=>update({sort:e.target.value})}>
        <option value="relevance">{industry?'新增收录优先':dateDefault?'最新发布':sourceCards && !filters.q?'收录量优先':'综合排序'}</option>
        {!dateDefault && (documentView || filters.sort==='published') && <option value="published">{documentView?'最新发布':'保留日期排序'}</option>}
        {!industry && <><option value="name">{documentView?'标题排序':'名称排序'}</option><option value="verified">最近核查</option></>}
      </select><IconChevronDown size={14}/>
    </label>{tools}
  </div>;
  const options = <label className="more-view" title="更多浏览方式">
    <IconDots size={19}/><select aria-label="更多浏览方式" value="" onChange={event=>{
      const mode=event.target.value;
      if (mode==='batches') update({readingMode:'batches',batchId:filters.batchId||data.changeBatches?.at(-1)?.batchId});
      else discover(mode);
    }}>
      <option value="" disabled>更多浏览方式</option>
      {!southeast && <option value="articles">行业报道 · 近期发现</option>}
      {!southeast && recent.companies.length>0 && <option value="companies">新企业</option>}
      <option value="batches">按更新批次浏览</option>
    </select>
  </label>;
  const guidedSearch = Boolean(filters.q || filters.sourceIds.length || filters.sourceTypes.length || filters.companies.length || filters.types.length || filters.topics.length || filters.scope==='sea' || filters.scope==='overseas');
  const showMarket = pricesRelevant && (!guidedSearch || filters.topics.includes('rental-prices') || filters.types.includes('data-release') || /H100|4090|租赁|报价/i.test(filters.q));
  const title = southeast ? '东南亚算力专题' : showDirectory ? '行业来源目录' : industry ? '近期媒体发现' : 'IDC / AIDC 行业动态';
  return <LibraryProvider notify={setToast}>
    <a className="skip-link" href="#results">跳至检索结果</a>
    <Header current={activeNav} navigate={navigate} panel={setPanel}/>
    <main ref={main} className={'main-panel'+(readingBrief?' reading-brief':'')+(companyId?' company-reading':'')}>
      <div className="wrap">
        {readingBrief ? discovery : financeCompany ?
          <Suspense fallback={<p role="status" className="finance-loading">正在读取财报…</p>}>
          <FinanceDashboard company={financeCompany} companies={tracked} sources={sources} peers={navigation.peers}
            board={navigation.board} group={navigation.group} screen={navigation.screen} rank={navigation.rank}
            onCompare={changes=>setRoute({...route,navigation:{...navigation,...changes}})}
            period={navigation.period} single={navigation.basis==='single'} onBack={closeFinance}
            onOpen={(company,peers,period,single)=>go({filters,view,navigation:{...navigation,company,peers,period,basis:single?'single':null,event:null}})}
            onPeriod={(period,single)=>setRoute({...route,navigation:{...navigation,period,basis:single?'single':null}})}/>
          </Suspense> : companyId ?
          <CompanyDashboard data={data} sources={sources} companyId={companyId} onRead={readCompany} eventId={navigation.event}
            rangeKey={navigation.companyRange} eventType={navigation.eventType} companyTab={navigation.companyTab}
            onTab={(companyTab,peers)=>companyTab==='finance' ? go({filters,view,navigation:{...navigation,companyTab,peers,period:navigation.companyRange==='2026-h1'?'2026Q2':undefined}}) : setRoute({...route,navigation:{...navigation,companyTab}})}
            onCompany={company=>setRoute({...route,navigation:{...navigation,company,event:null}})}
            onRange={companyRange=>setRoute({...route,navigation:{...navigation,companyRange}})}
            onBack={back} onEventType={eventType=>setRoute({...route,navigation:{...navigation,eventType}})}/>
          : <>
          <Search key={activeNav} input={searchInput} query={filters.q} sources={suggestions.sources} reports={suggestions.reports} companies={data.companies}
            onSubmit={search} onSource={openSource} onReport={openReport} onCompany={openCompany} directory={showDirectory}
            onMedia={()=>openFolder('media')} onPrices={pricesRelevant?onPrices:null}
            countries={filters.scope==='sea' ? filters.regions : null}
            onCountry={country=>update({regions:filters.regions.length===1 && filters.regions[0]===country ? [] : [country]})}
            title={title} rackAisle={activeNav==='home' && !industry}/>
          <div className={'workspace'+(showDirectory?' browsing':hasList?' reading':' wide')}>
            {showDirectory && <aside className="folder-rail">
              <SourceFolders sources={folderSources} active={filters.sourceTypes} onSelect={selectFolder}/>
              <SavedSources lookup={lookup} onRead={readSources}/>
            </aside>}
            <section className={compact && documentView?'directory compact':'directory'} aria-label="检索工作台">
              {kindTabs && <div className="library-nav">
                <div role="group" className="list-tabs" aria-label="资料类型">
                  {documentKinds.map(([label,kinds],i)=><button key={label} aria-label={label} aria-pressed={matchesKinds(filters.types,kinds)} onClick={()=>update({types:kinds})}>
                    <span>{label}</span><span className="short-kind">{['全部','新闻','披露','政策','研报','数据'][i]}</span>
                  </button>)}
                </div>
                {options}
              </div>}
              {(industry || batchMode) && <div className="mode-title">
                <h2>{industry?'行业报道 · 近期发现':'按更新批次浏览'}</h2>
                <button className="text-link" onClick={()=>industry?back():update({readingMode:'original'})}><IconArrowLeft size={15}/>返回动态</button>
              </div>}
              {industry && <p className="mode-caption">近 21 天新收录的非固定追踪媒体报道。<button className="text-link" onClick={()=>showList(true,{types:['news'],sourceTypes:['media'],sourceIds:[]})}>查看全部媒体新闻</button></p>}
              <HorizontalFilters filters={filters} view={view} update={update} sources={sources} catalog={data} reportsView={documentView}
                reset={reset} previewCount={previewCount} showTime={documentView&&hasList} kindTabs={kindTabs}>
                <div className="segment regions" role="group" aria-label="地区范围">
                  {Object.entries(scopes).map(([id,label])=><button key={id} aria-pressed={filters.scope===id}
                    onClick={()=>update({scope:id,regions:[]})}>{label}</button>)}
                </div>
                <label className="picker region-picker">
                  <select aria-label="地区范围" value={filters.scope} onChange={event=>update({scope:event.target.value,regions:[]})}>
                    {Object.entries(scopes).map(([id,label])=><option key={id} value={id}>{label}</option>)}
                  </select><IconChevronDown size={14}/>
                </label>
              </HorizontalFilters>
              {route.notice && <p className="filter-notice" role="status">{route.notice}<button aria-label="关闭提示" className="icon-button" onClick={()=>setRoute({...route,notice:null})}><IconX size={16}/></button></p>}
              {copyFallback && <div className="copy-fallback"><label>请手动复制链接<input value={copyFallback} readOnly onFocus={e=>e.target.select()} autoFocus/></label><button className="text-link" onClick={()=>setCopyFallback('')}>关闭</button></div>}
              {!southeast && documentView && hasList && <DiscoveryHighlights recent={recent} data={data} sources={sources} filters={filters} mode={discoveryMode} onReport={openReport}/>}
              {!companyMode && matchingCompanies.length>0 && <div className="company-search-links">公司研究{matchingCompanies.map(c=><button className="text-link" key={c.id} onClick={()=>openCompany(c.id)}>{c.name}<IconChevronRight size={14}/></button>)}</div>}
              {showDirectory && filters.dateWindow!=='all' && <div className="retained-date">已保留资料日期条件，来源数量不限日期。<button className="text-link" onClick={()=>update({dateWindow:'all',asOf:null})}>取消日期限制</button></div>}
              {listedOnly && !batchMode && !discoveryMode && <div className="topic-tabs" role="group" aria-label="同业浏览方式">
                <button aria-pressed={companyMode} onClick={()=>setRoute({...route,navigation:{}})}>按公司浏览</button>
                <button aria-pressed={!companyMode} onClick={()=>setRoute({...route,navigation:{listedMode:'sources'}})}>按列表浏览</button>
              </div>}
              {discoveryMode==='companies' ? discovery : batchMode ?
                <BatchView data={data} sources={sources} filters={filters} onChange={update} onEvent={event=>go({view,filters,navigation:{event,returnQuery:query}})}/>
                : companyMode ? <CompanyBrowser data={data} sources={sources} filters={filters} onCompany={openCompany}/> :
                  sourceCards && items.length ?
                    <SourceGrid initialSelection={route.position?.selection} items={items} reports={reports} filters={filters} onSource={openSource} onRead={readSelection} onType={selectFolder} tools={sorting} toggleView={toggleView}/>
                  : <>
                  <div className="results-heading" id="results" tabIndex={-1}>
                    <span className="result-count" role="status">{items.length} {documentView?'篇资料':'个来源'}</span>
                    {summaryView && toggleView}
                    {exactOutlet && <button className="quick-source" onClick={()=>update({q:'',sourceIds:[exactOutlet.id]})}>只看{sourceName(exactOutlet)} · {previewCount({...filters,q:'',sourceIds:[exactOutlet.id]})} 篇</button>}
                    {quickSource && <button className="quick-source" onClick={()=>update({sourceTypes:quickSource.ids})}>{quickSource.label}</button>}
                    {documentView && !industry && navigation.returnQuery && <button className="text-link return-to-sources" onClick={back}><IconArrowLeft size={14}/>{navigation.returnQuery.includes('company=')?'返回公司':navigation.returnQuery.includes('view=reports')?'返回原检索':'返回来源'}</button>}
                    {documentView && !navigation.returnQuery && !industry && (guidedSearch||southeast) && <button className="text-link return-to-sources" onClick={()=>showList(false)}>相关来源 {results.length}<IconChevronRight size={14}/></button>}
                    {documentView && <button className="density" aria-pressed={compact} title={compact?'显示摘要':'仅标题和出处'} onClick={toggleDensity}>
                      {compact?<IconListDetails size={17}/>:<IconList size={17}/>}{compact?'显示摘要':'只看标题'}
                    </button>}
                    {sorting}
                  </div>
                  {items.length ? <DirectoryResults restoredRows={route.position?.rows} items={items} filters={filters} reportsView={documentView} compact={compact} onReport={openReport} onSource={openSource}/> :
                    <EmptyResults filters={filters} industry={industry} documentView={documentView} previewCount={previewCount}
                      alternate={documentView?results.length:reports.length} showList={showList} update={update} reset={reset}
                      searchAll={()=>go({view:documentView?'reports':'sources',filters:normalizeFilters({q:filters.q,scope:'all',showReference:filters.showReference})})}/>}
                  <RelatedReports reports={related} onRelax={()=>update({subcategory:null})}/>
                </>}
            </section>
            {hasList && !showDirectory && <aside className="news-rail" aria-label="常用入口">
              {guidedSearch && reports.length ? <RelatedSources reports={reports} sources={results} onSource={openSource}
                onBrowse={industry?null:()=>showList(false)} onFilter={id=>update({sourceIds:[id]})}/>
                : <SourceFolders shortcut sources={allSources} onSelect={openFolder}/>}
              {filters.types.includes('news') && reports.length>0 && <button className="more-sources-link" onClick={()=>openFolder('media')}><IconListDetails size={17}/>全部新闻媒体 <span>{allSources.filter(s=>s.sourceType==='media').length}</span><IconChevronRight size={15}/></button>}
              <SavedSources lookup={lookup} onRead={readSources}/>
              {showMarket && <Prices onOpen={onPrices}/>}
            </aside>}
          </div>
        </>}
        <footer className="results-footer"><span>算力研究导航</span><span>资料更新于 {data.maintainedAt}</span></footer>
      </div>
      <BackToTop main={main}/>
    </main>
    {panel==='saved' && <SavedItems sources={lookup} reports={reportIndex} onRead={readSources} onClose={()=>setPanel(null)} onSource={openSource} onReport={openReport}/>}
    {panel==='help' && <Guide date={data.maintainedAt} onClose={()=>setPanel(null)}/>}
    {panel==='price' && <PriceDialog onClose={()=>setPanel(null)}/>}
    {currentSource && !selectedReport && <SourceDetail key={currentSource.id} source={currentSource} showReference={filters.showReference}
      onRead={item=>item ? setRoute({...route,returning:false,navigation:{...navigation,report:item.id}}) : readSources([currentSource.id])}
      onClose={closeDetail}/>}
    {selectedReport && <ReportDetail report={selectedReport} source={lookup[selectedReport.sourceId]} onClose={closeDetail} sequence={sequence} onStep={stepReport} onCompany={openCompany}/>}
    {toast && <div className="toast" role="status"><IconCheck size={18}/>{toast}</div>}
  </LibraryProvider>;
}
