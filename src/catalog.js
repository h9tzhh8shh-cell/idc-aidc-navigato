import catalog from '../public/assets/catalog.json' with { type: 'json' };
import { comparisonParams } from './domain/finance-comparison.js';
import { kindLabels, SEA_REGIONS } from './domain/catalog.js';
import { companyRegistry, companySearchTerms, companyMatchesQuery, trackedCompanies } from './domain/company-research.js';

export const DOMESTIC_REGIONS = ['中国', '中国香港'];
const regionOptions = ids=>ids.map(id=>({id,label:id}));
const canonicalRegion = region=>region==='印度尼西亚' ? '印尼' : region;
export const REGION_TREE = [
  {id:'全球',label:'全球'},
  {id:'亚太',label:'亚太',children:[
    ...regionOptions([...DOMESTIC_REGIONS,'中国台湾']),
    {id:'东南亚',label:'东南亚',children:regionOptions(SEA_REGIONS)},
    ...regionOptions(['日本','韩国','印度','澳大利亚','新西兰']),
  ]},
  {id:'北美',label:'北美',children:regionOptions(['美国','加拿大'])},
  {id:'欧洲',label:'欧洲',children:regionOptions(['欧盟','英国','法国','德国','荷兰','比利时','西班牙','葡萄牙','瑞典','挪威','芬兰','希腊'])},
  {id:'拉丁美洲',label:'拉丁美洲',children:regionOptions(['巴西','智利','巴拉圭'])},
  {id:'中东',label:'中东',children:regionOptions(['沙特阿拉伯','阿联酋','阿曼','以色列'])},
  {id:'非洲',label:'非洲',children:regionOptions(['埃及'])},
  ...regionOptions(['土耳其','格鲁吉亚','俄罗斯','海外']),
];

// The maintained catalog owns the business categories; labels are never inferred.
export const TOPICS = catalog.categories.map(category => ({ id: category.id, label: category.name }));
export const INFO_TYPES = Object.entries(kindLabels).map(([id, label]) => ({ id, label }));
export const SUBCATEGORIES = catalog.subcategories || [];

const unique = values => [...new Set(values)];
const textOf = values => values.flat(Infinity).filter(Boolean).join(' ');
const termsOf = q => String(q || '').trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
const includesAll = (text, terms) => terms.every(term => text.toLocaleLowerCase().includes(term));
const flattenRegions = nodes => nodes.flatMap(node => [node.id, ...flattenRegions(node.children || [])]);
const regionIds = flattenRegions(REGION_TREE);
export const FOREIGN_REGIONS = regionIds.filter(id=>![...DOMESTIC_REGIONS,'全球','亚太','中国台湾'].includes(id));
const regionCoverage = new Map();
function indexRegions(nodes) {
  nodes.forEach(node => {
    regionCoverage.set(node.id, new Set(flattenRegions([node])));
    indexRegions(node.children || []);
  });
}
indexRegions(REGION_TREE);

const allowed = {
  topics: TOPICS.map(topic => topic.id),
  sourceTypes: Object.keys(catalog.labelMaps.sourceType),
  sourceIds: catalog.sources.map(source => source.id),
  regions: regionIds,
  types: INFO_TYPES.map(type => type.id),
  access: ['free', 'registration', 'mixed', 'paid', 'unknown'],
  frequency: ['daily', 'weekly', 'monthly', 'quarterly', 'semiannual', 'annual', 'irregular', 'unknown'],
  companies: companyRegistry(catalog).map(company => company.id),
};
const oldTopics = {
  infrastructure: ['industry'], market: ['industry'], rental: ['rental-prices'],
  financial: ['listed-companies'], policy: ['policy-planning', 'regulation'],
};
const scopes = ['domestic', 'sea', 'overseas', 'all'];
const extraViews = ['reports', 'southeast', 'southeast-reports'];
const isSeaView = view => view === 'southeast' || view === 'southeast-reports';

const beijingCalendar = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' });
export const beijingToday = (now = new Date()) => beijingCalendar.format(now);
export function validDay(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
}
export function dateRange(window, asOf) {
  if (!['7','15','30'].includes(window) || !validDay(asOf)) return null;
  return { from: new Date(Date.parse(asOf) - (Number(window)-1)*86400000).toISOString().slice(0,10), through: asOf };
}
export function matchesPublishedDate(report, filters, today = beijingToday()) {
  if (report.publishedAt && (!validDay(report.publishedAt) || report.publishedAt > today)) return false;
  if (filters.dateWindow === 'day') return report.publishedAt === filters.asOf;
  if (filters.dateWindow === 'unknown') return report.publishedAt === null;
  const range = dateRange(filters.dateWindow, filters.asOf);
  return !range || Boolean(report.publishedAt && report.publishedAt >= range.from && report.publishedAt <= range.through);
}

export function normalizeFilters(filters = {}, view = 'sources') {
  const clean = {
    q: String(filters.q || '').trim(),
    sort: ['relevance', 'name', 'verified', 'published'].includes(filters.sort) ? filters.sort : 'relevance',
    scope: scopes.includes(filters.scope) ? filters.scope : 'all',
    showReference: filters.showReference === true,
    dateWindow: ['day','7','30','unknown'].includes(filters.dateWindow) ? filters.dateWindow : 'all',
    asOf: null,
    readingMode: filters.readingMode === 'batches' ? 'batches' : 'original',
    batchId: /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(filters.batchId || '') ? filters.batchId : null,
  };
  if (['day','7','30'].includes(clean.dateWindow)) {
    if (validDay(filters.asOf) && filters.asOf <= beijingToday()) clean.asOf = filters.asOf;
    else clean.dateWindow = 'all';
  }
  for (const [key, values] of Object.entries(allowed)) {
    const selected = Array.isArray(filters[key]) ? filters[key] : [];
    const mapped = key === 'topics' ? selected.flatMap(value => oldTopics[value] || [value])
      : key === 'regions' ? selected.map(canonicalRegion) : selected;
    clean[key] = unique(mapped.filter(value => values.includes(value)));
  }
  clean.regions = clean.regions.filter(region => !clean.regions.some(parent => parent !== region && regionCoverage.get(parent)?.has(region)));
  clean.subcategory = clean.topics.length === 1 && SUBCATEGORIES.some(item => item.id === filters.subcategory && item.parentCategoryId === clean.topics[0]) ? filters.subcategory : null;
  if (isSeaView(view)) {
    const countries = SEA_REGIONS.filter(country => matchesRegion([country], clean.regions));
    clean.regions = !countries.length || countries.length === SEA_REGIONS.length ? [] : countries;
    clean.scope = 'sea';
  } else if (clean.regions.length) {
    clean.scope = clean.regions.every(region => DOMESTIC_REGIONS.includes(region)) ? 'domestic'
      : clean.regions.every(region => region === '东南亚' || SEA_REGIONS.includes(region)) ? 'sea' : clean.regions.every(region=>FOREIGN_REGIONS.includes(region)) ? 'overseas' : 'all';
  }
  return clean;
}

export function isVisible(item, filters = {}) {
  return !item.duplicateOf && item.visibility !== 'archived' &&
    (item.visibility !== 'reference' || filters.showReference === true);
}

// A selected parent includes recorded descendants; a broad tag proves no country.
export function matchesRegion(recordedRegions = [], selectedRegions = []) {
  if (!selectedRegions.length) return true;
  return selectedRegions.some(selected => recordedRegions.some(region =>
    canonicalRegion(region) === canonicalRegion(selected) || regionCoverage.get(selected)?.has(canonicalRegion(region))
  ));
}

function matchesScope(regions = [], scope = 'all') {
  return scope === 'all' || regions.some(region => (scope === 'domestic' ? DOMESTIC_REGIONS : scope === 'overseas' ? FOREIGN_REGIONS : SEA_REGIONS).includes(canonicalRegion(region)));
}
const matchesAny = (values = [], selected = []) => !selected.length || selected.some(value => values.includes(value));

function companyTerms(record, source) {
  return (record.companyIds || []).flatMap(id => {
    const company = source.companyLookup?.[id];
    if (!company) return [];
    return companySearchTerms(company);
  });
}

// A record's issuer vocabulary depends on the decorated source and its catalog.
const searchIndexes = new WeakMap();
function matchesSearch(record, source, terms) {
  if (!terms.length) return true;
  let index = searchIndexes.get(source);
  if (!index) { index = new WeakMap(); searchIndexes.set(source, index); }
  let fields = index.get(record);
  if (!fields) {
    const text = record === source ? sourceText(source) : reportText(record, source);
    fields = { text: text.toLocaleLowerCase(), names: companyTerms(record, source).map(name => name.toLocaleLowerCase()) };
    index.set(record, fields);
  }
  return terms.every(term => fields.text.includes(term) || fields.names.some(name =>
    /^[a-z0-9.:_-]+$/i.test(term) ? name === term || name.split(/\s+/u).includes(term) : name.includes(term)));
}

function matchFilters(filters, view) {
  const clean = normalizeFilters(filters, view);
  return { ...clean, terms: termsOf(clean.q), today: beijingToday() };
}

function sourceText(source) {
  return textOf([source.name, source.purpose, source.organization, source.metrics || [], source.aliases || [], source.regions || [], source.questions || [], source.tags || []]);
}

function reportText(report, source) {
  return textOf([report.title, report.summary, report.dataPeriod, report.stage, report.regions || [], report.tags || [],
    report.originalPublisher, report.eventType, report.jurisdiction, source.name, source.organization]);
}

export function decorateSources(data) {
  const companyLookup = Object.fromEntries(companyRegistry(data).map(company => [company.id, company]));
  const reportsBySource = new Map();
  for (const report of data.reports) {
    if (!reportsBySource.has(report.sourceId)) reportsBySource.set(report.sourceId, []);
    reportsBySource.get(report.sourceId).push(report);
  }
  return data.sources.map(source => {
    const relatedReports = reportsBySource.get(source.id) || [];
    return {
      ...source,
      types: unique(relatedReports.filter(report => isVisible(report)).map(report => report.kind)),
      topicIds: [...source.categoryIds],
      searchText: sourceText(source).toLocaleLowerCase(),
      relatedReports,
      companyLookup,
    };
  });
}

function matchesPublisher(source, filters) {
  return (!filters.sourceTypes.length || filters.sourceTypes.includes(source.sourceType)) &&
    (!filters.sourceIds.length || filters.sourceIds.includes(source.id));
}

function matchesReport(report, source, filters) {
  return matchesPublisher(source, filters) && isVisible(report, filters) &&
    matchesPublishedDate(report, filters, filters.today) &&
    matchesAny([report.primaryCategoryId], filters.topics) &&
    (!filters.subcategory || report.primarySubcategoryId === filters.subcategory) &&
    matchesAny(report.companyIds, filters.companies) &&
    matchesScope(report.regions, filters.scope) && matchesRegion(report.regions, filters.regions) &&
    matchesAny([report.kind], filters.types) && matchesAny([report.access], filters.access) &&
    matchesAny([source.frequency], filters.frequency) &&
    matchesSearch(report, source, filters.terms);
}

function matchesSource(source, filters) {
  // A selected document type requires one complete article match, never inferred source types.
  return !filters.types.length && matchesAny(source.categoryIds, filters.topics) &&
    (!filters.subcategory || source.subcategoryIds?.includes(filters.subcategory)) &&
    matchesAny(source.companyIds, filters.companies) &&
    matchesScope(source.regions, filters.scope) && matchesRegion(source.regions, filters.regions) &&
    matchesAny([source.access], filters.access) && matchesAny([source.frequency], filters.frequency) &&
    matchesSearch(source, source, filters.terms);
}

function relevance(item, terms) {
  if (!terms.length) return 0;
  const name = (item.name || item.title || '').toLocaleLowerCase();
  const purpose = (item.purpose || item.summary || '').toLocaleLowerCase();
  return terms.reduce((score, term) => score + (name.includes(term) ? 5 : 0) + (purpose.includes(term) ? 2 : 0), 0);
}

export function sortReportsByDate(reports) {
  return [...reports].sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''));
}

function sortItems(items, filters, byReportDate = false) {
  const terms = termsOf(filters.q);
  return [...items].sort((a, b) => {
    if (filters.sort === 'published') return (b.publishedAt || '').localeCompare(a.publishedAt || '');
    if (filters.sort === 'name') return (a.name || a.title).localeCompare(b.name || b.title, 'zh-CN');
    if (filters.sort === 'verified') return (b.verifiedAt || '').localeCompare(a.verifiedAt || '');
    return relevance(b, terms) - relevance(a, terms) ||
      (byReportDate ? (b.publishedAt || '').localeCompare(a.publishedAt || '') : 0);
  });
}

export function filterSources(sources, filters = {}) {
  const clean = matchFilters({ ...filters, dateWindow: 'all', asOf: null });
  const seen = new Set();
  return sortItems(sources.filter(source => {
    if (seen.has(source.id) || !isVisible(source, clean) || !matchesPublisher(source, clean)) return false;
    seen.add(source.id);
    return matchesSource(source, clean) || (source.relatedReports || []).some(report => matchesReport(report, source, clean));
  }), clean);
}

export function filterReports(reports, sources, filters = {}) {
  const clean = matchFilters(filters);
  const sourcesById = new Map(sources.map(source => [source.id, source]));
  const seen = new Set();
  return sortItems(reports.filter(report => {
    const source = sourcesById.get(report.sourceId);
    if (!source || seen.has(report.id) || !matchesReport(report, source, clean)) return false;
    seen.add(report.id);
    // Report visibility is independent of source visibility; explicit SMM archives live in data.
    return true;
  }), clean, true);
}

export function getSourceReports(source, filters = {}) {
  const clean = matchFilters(filters);
  return sortReportsByDate((source.relatedReports || []).filter(report => matchesReport(report, source, clean)));
}

export function getSourcePreviewSelection(source, filters = {}, today = beijingToday()) {
  const media = source.sourceType === 'media';
  const empty = { report: null, reports: [], days: media ? 30 : null };
  if (!isVisible(source, filters)) return empty;
  const reports = getSourceReports(source, media ? { ...filters, dateWindow: 'all', asOf: null } : filters);
  if (!media) return { report: reports[0] || null, reports: reports.slice(0, 1), days: null };
  const qualified = reports.filter(report => report.kind === 'news' &&
    ['verified', 'partial'].includes(report.verificationStatus) && ['full', 'abstract'].includes(report.contentScope) &&
    report.summary?.trim() && report.authorship?.type !== 'sponsored')
    .sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || '') || a.id.localeCompare(b.id));
  for (const days of [7, 15, 30]) {
    const selected = qualified.filter(item => matchesPublishedDate(item, { dateWindow: String(days), asOf: today }, today)).slice(0, 5);
    if (selected.length === 5 || days === 30) return { report: selected[0] || null, reports: selected, days };
  }
  return empty;
}

export function getSourcePreview(source, filters = {}, today = beijingToday()) {
  return getSourcePreviewSelection(source, filters, today).report;
}

export function getSeaSources(sources, filters = {}) {
  const clean = matchFilters(filters, 'southeast');
  const candidates = sources.filter(source => source.tags?.includes('东南亚专题') ||
    (source.relatedReports || []).some(report => matchesReport(report, source, clean)));
  return filterSources(candidates, clean);
}

export function getSeaReports(reports, sources, filters = {}) {
  return filterReports(reports, sources, normalizeFilters(filters, 'southeast-reports'));
}

export function groupReportsByRegion(reports) {
  const groups = [
    { id: 'domestic', label: '国内', items: [] },
    { id: 'sea', label: '东南亚', items: [] },
    { id: 'other', label: '其他 / 跨地区', items: [] },
  ];
  const seen = new Set();
  for (const report of reports) {
    if (seen.has(report.id)) continue;
    seen.add(report.id);
    const regions = report.regions || [];
    const group = regions.length && regions.every(region => DOMESTIC_REGIONS.includes(region)) ? 0
      : regions.length && regions.every(region => SEA_REGIONS.includes(canonicalRegion(region))) ? 1 : 2;
    groups[group].items.push(report);
  }
  return groups.filter(group => group.items.length);
}

export function getMatchReason(source, q, filters = {}) {
  const terms = termsOf(q);
  if (!terms.length) return null;
  const fields = [
    ['指标匹配', source.metrics], ['别名匹配', source.aliases], ['用途匹配', source.purpose],
    ['地区匹配', source.regions], ['机构匹配', source.organization], ['名称匹配', source.name],
    ['研究问题匹配', source.questions], ['标签匹配', source.tags], ['主体匹配', companyTerms(source, source)],
  ];
  for (const [label, value] of fields) {
    const matches = (Array.isArray(value) ? value : [value]).filter(item => item && terms.some(term => item.toLocaleLowerCase().includes(term)));
    if (matches.length) return { label, text: matches.join(' · ') };
  }
  const matching = getSourceReports(source, { ...filters, q })[0];
  return matching ? { label: '资料匹配', text: matching.title } : null;
}

export function getReportMatchReason(report, source, q) {
  const terms = termsOf(q);
  if (!terms.length) return null;
  const visible = textOf([report.title, report.summary, report.dataPeriod, report.stage, report.regions || [], source.name, source.organization, report.originalPublisher]);
  if (includesAll(visible, terms)) return null;
  const tags = (report.tags || []).filter(tag => terms.some(term => tag.toLocaleLowerCase().includes(term)));
  if (tags.length) return { label: '主题标签匹配', text: tags.join(' · ') };
  const companyNames = companyTerms(report, source);
  if (companyNames.some(name => terms.some(term => name.toLocaleLowerCase().includes(term)))) {
    return { label: '主体匹配', text: companyNames.join(' · ') };
  }
  return { label: '机构匹配', text: source.organization };
}

export function writeQuery(filters, view = 'sources', selectedId = null, navigation = {}) {
  const clean = normalizeFilters(filters, view);
  const params = new URLSearchParams();
  if (clean.q) params.set('q', clean.q);
  for (const key of Object.keys(allowed)) clean[key].forEach(value => params.append(key, value));
  if (clean.sort !== 'relevance') params.set('sort', clean.sort);
  if (extraViews.includes(view)) params.set('view', view);
  if (selectedId && /^[a-z0-9][a-z0-9-]{0,79}$/i.test(selectedId)) params.set('source', selectedId);
  if (clean.showReference) params.set('showReference', '1');
  if (clean.subcategory) params.set('subcategory', clean.subcategory);
  if (clean.dateWindow !== 'all') params.set('dateWindow',clean.dateWindow);
  if (clean.asOf) params.set('asOf',clean.asOf);
  if (view.endsWith('reports') || navigation.company || navigation.event) {
    if (clean.readingMode === 'batches' && !navigation.company && !navigation.event) params.set('readingMode','batches');
    if (clean.batchId && clean.readingMode === 'batches') params.set('batch',clean.batchId);
  }
  for (const key of ['company', 'event']) if (navigation[key] && /^[a-z0-9][a-z0-9-]{0,100}$/.test(navigation[key])) params.set(key, navigation[key]);
  if (['90','30','2026-h1'].includes(navigation.companyRange)) params.set('companyRange', navigation.companyRange);
  if (['media','compare','finance'].includes(navigation.companyTab)) params.set('companyTab', navigation.companyTab);
  if (navigation.companyTab==='finance') {
    if (/^\d{4}Q[1-4]$/.test(navigation.period)) params.set('period',navigation.period);
    if (navigation.basis==='single') params.set('basis','single');
    if (navigation.peers) params.set('peers','1');
    if (navigation.peers) for (const [key,value] of Object.entries(comparisonParams(navigation))) params.set(key,value);
  }
  if (navigation.listedMode === 'sources') params.set('listedMode', 'sources');
  if (['acquisition','capital','contract','risk','project','technology'].includes(navigation.eventType)) params.set('eventType',navigation.eventType);
  if (navigation.returnQuery && navigation.returnQuery.length < 4000) params.set('return',navigation.returnQuery);
  if (['companies','articles','daily','weekly'].includes(navigation.discovery)) params.set('discover', navigation.discovery);
  for (const key of ['issue', 'report']) if (/^[a-z0-9][a-z0-9-]{0,179}$/.test(navigation[key] || '')) params.set(key, navigation[key]);
  // Non-bare links carry scope explicitly; otherwise legacy-query parsing means all.
  if (clean.scope !== 'domestic' || params.size) params.set('scope', clean.scope);
  return params.toString();
}

export function readQuery(search = '') {
  const params = new URLSearchParams(search);
  const view = extraViews.includes(params.get('view')) ? params.get('view') : 'sources';
  const source = params.get('source');
  const selectedId = source && /^[a-z0-9][a-z0-9-]{0,79}$/i.test(source) ? source : null;
  const filters = { q: params.get('q') || '', sort: params.get('sort'), showReference: params.get('showReference') === '1', subcategory: params.get('subcategory'), dateWindow: params.get('dateWindow'), asOf: params.get('asOf') };
  if (view.endsWith('reports') || params.has('company') || params.has('event')) Object.assign(filters,{readingMode:params.get('readingMode'),batchId:params.get('batch')});
  for (const key of Object.keys(allowed)) filters[key] = params.getAll(key);
  const clean = normalizeFilters(filters, view);
  const hasLegacyQuery = clean.q || Object.keys(allowed).some(key => clean[key].length) ||
    selectedId || extraViews.includes(params.get('view')) || params.get('view') === 'sources' ||
    ['name', 'verified', 'published'].includes(params.get('sort')) || clean.showReference;
  filters.scope = scopes.includes(params.get('scope')) ? params.get('scope') : hasLegacyQuery ? 'all' : 'domestic';
  const state = { filters: normalizeFilters(filters, view), view, selectedId };
  const notice = subcategoryNotice(filters, view);
  if (notice) state.notice = notice;
  if ((params.has('dateWindow') && !['all','day','7','30','unknown'].includes(params.get('dateWindow'))) ||
      (['day','7','30'].includes(filters.dateWindow) && state.filters.dateWindow === 'all') ||
      (params.has('asOf') && (!validDay(params.get('asOf')) || params.get('asOf') > beijingToday()))) state.notice = '日期条件无效，已恢复全部时间。';
  if (params.has('company') || params.has('event') || params.has('listedMode') || params.has('return') || params.has('eventType') || params.has('discover') || params.has('issue') || params.has('report')) {
    state.navigation = {};
    for (const key of ['company', 'event']) if (params.has(key)) state.navigation[key] = /^[a-z0-9][a-z0-9-]{0,100}$/.test(params.get(key)) ? params.get(key) : 'invalid-record';
    if (['2026','90','30','2026-h1'].includes(params.get('companyRange'))) state.navigation.companyRange=params.get('companyRange');
    if (['media','compare','finance'].includes(params.get('companyTab'))) state.navigation.companyTab = params.get('companyTab');
    if (state.navigation.companyTab==='finance') {
      if (/^\d{4}Q[1-4]$/.test(params.get('period'))) state.navigation.period=params.get('period');
      if (params.get('basis')==='single') state.navigation.basis='single';
      if (params.get('peers')==='1') state.navigation.peers=true;
      if (state.navigation.peers) Object.assign(state.navigation,comparisonParams(Object.fromEntries(params)));
    }
    if (params.get('listedMode') === 'sources') state.navigation.listedMode = 'sources';
    if (['acquisition','capital','contract','risk','project','technology'].includes(params.get('eventType'))) state.navigation.eventType=params.get('eventType');
    if (params.get('return') && params.get('return').length < 4000) state.navigation.returnQuery=params.get('return');
    if (['companies','articles','daily','weekly'].includes(params.get('discover'))) state.navigation.discovery=params.get('discover');
    for (const key of ['issue', 'report']) if (params.has(key)) state.navigation[key] = /^[a-z0-9][a-z0-9-]{0,179}$/.test(params.get(key)) ? params.get(key) : 'invalid-record';
  }
  return state;
}

export function subcategoryNotice(filters, view = 'sources') {
  if (!filters.subcategory || normalizeFilters(filters, view).subcategory) return '';
  return normalizeFilters(filters, view).topics.length > 1
    ? '多方向联合检索暂不细分，已清除子方向。'
    : '子方向不属于当前单一研究方向或已失效，已清除；其他筛选条件保留。';
}

export function subcategoryCounts(data, sources, filters, reportsView = false, subcategories = SUBCATEGORIES) {
  return Object.fromEntries(subcategories.map(sub => {
    const scoped = { ...filters, topics: [sub.parentCategoryId], subcategory: sub.id };
    return [sub.id, (reportsView ? filterReports(data.reports, sources, scoped) : filterSources(sources, scoped)).length];
  }));
}

export function companyGroups(data, filters = {}) {
  const clean = normalizeFilters(filters);
  const regional = clean.scope !== 'all' || clean.regions.length > 0;
  const records = [...data.reports, ...(data.events || [])].filter(record => isVisible(record, clean) &&
    matchesScope(record.regions, clean.scope) && matchesRegion(record.regions, clean.regions));
  const matchingCompanies = new Set(clean.q ? filterReports(data.reports, decorateSources(data), { ...clean, topics: [], subcategory: null }).flatMap(report => report.companyIds || []) : []);
  const matchesCompany = company => (!clean.companies.length || clean.companies.includes(company.id)) &&
    (!regional || records.some(record => record.companyIds.includes(company.id))) &&
    (companyMatchesQuery(company, clean.q) || matchingCompanies.has(company.id));
  const registry = companyRegistry(data);
  const lookup = new Map(registry.map(company => [company.id, company]));
  return [
    { id: 'core', name: '核心公司', items: trackedCompanies(data) },
    { id: 'operator', name: '电信运营商', items: ['china-mobile','china-telecom','china-unicom-h'].map(id => lookup.get(id)).filter(Boolean) },
    { id: 'reference', name: '其他已收录主体', items: registry.filter(company => company.role === 'reference') },
  ].map(group => ({ ...group, items: group.items.filter(matchesCompany) }));
}

export function milestoneReport(node, data) { return data.reports.find(report => report.id === node?.primaryEvidenceReportId); }
export function evidenceUrl(report) {
  return (report.evidenceLevel === 'official-body' && report.relatedLinks?.find(link => link.role.startsWith('指定披露同件'))?.url) || report.url;
}
export function eventTimeline(event, data) {
  return [...event.milestones].sort((a,b) => (milestoneReport(b,data)?.publishedAt || '').localeCompare(milestoneReport(a,data)?.publishedAt || ''));
}
export function companyEvents(data, companyId, filters = {}) {
  const clean = normalizeFilters(filters);
  return (data.events || []).filter(event => isVisible(event, clean) && event.companyIds.includes(companyId) &&
    matchesScope(event.regions, clean.scope) && matchesRegion(event.regions, clean.regions) && (!filters.eventType || event.type === filters.eventType))
    .sort((a,b) => b.priority-a.priority || a.id.localeCompare(b.id));
}
export function companyActions(data,companyId,filters={}) {
  const clean=normalizeFilters(filters);
  return data.reports.filter(report=>isVisible(report,clean)&&report.importantAction&&report.companyIds.includes(companyId)&&matchesScope(report.regions,clean.scope)&&matchesRegion(report.regions,clean.regions)).sort((a,b)=>(b.publishedAt||'').localeCompare(a.publishedAt||''));
}
export function companyReports(data, sources, companyId, filters = {}) {
  return filterReports(data.reports, sources, { ...filters, topics: [], subcategory: null, companies: [companyId] });
}

export function relatedReports(data, sources, filters = {}) {
  const clean = normalizeFilters(filters);
  if (!clean.subcategory || filterReports(data.reports,sources,clean).length > 2) return [];
  return filterReports(data.reports,sources,{...clean,subcategory:null}).filter(report =>
    report.primarySubcategoryId !== clean.subcategory && report.relatedSubcategoryIds?.includes(clean.subcategory)).slice(0,3);
}

export function batchChanges(data, sources, batch, filters = {}) {
  const allowedReports = new Set(filterReports(data.reports,sources,{...filters,dateWindow:'all',asOf:null}).map(r=>r.id));
  const allowedSources = new Set(filterSources(sources,{...filters,dateWindow:'all',asOf:null}).map(s=>s.id));
  return batch.changes.filter(change => change.objectType === 'report' ? allowedReports.has(change.objectId)
    : change.objectType === 'event' ? change.afterRefs.some(id=>allowedReports.has(id)) : allowedSources.has(change.objectId));
}
