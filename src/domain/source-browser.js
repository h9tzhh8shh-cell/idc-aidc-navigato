// The host that carries an article can differ from its credited author or publisher.
export const sourceKinds = [
  ['media', '新闻媒体'], ['company', '企业官方'], ['government', '政府机构'],
  ['exchange', '交易所'], ['research', '研究机构'], ['commercial', '商业数据'],
];

export const documentKinds = [
  ['全部动态', []], ['新闻报道', ['news']], ['公司披露', ['disclosure']],
  ['政策监管', ['policy', 'regulation']], ['研究报告', ['report','broker-report']],
  ['数据发布', ['data-release', 'methodology']],
];

export function sourceName(source) {
  if (source.sourceType !== 'media') return source.name;
  if (source.id === 'dcd-southeast-asia') return 'DCD 东南亚';
  if (source.id === 'dcd-global-news') return 'DCD 全球';
  if (source.name.startsWith('路透社')) return '路透社';
  if (source.name === '央视新闻') return source.name;
  return source.organization;
}

export function countBy(items, field) {
  const counts = new Map();
  for (const item of items) counts.set(item[field], (counts.get(item[field]) || 0) + 1);
  return counts;
}

export function groupSources(sources, reports, sort) {
  const counts = countBy(reports,'sourceId');
  const groups = sourceKinds.map(([id,label])=>{
    const items = sources.filter(source=>source.sourceType===id);
    if (sort==='name') items.sort((a,b)=>sourceName(a).localeCompare(sourceName(b),'zh-CN'));
    if (sort==='coverage') items.sort((a,b)=>(counts.get(b.id)||0)-(counts.get(a.id)||0));
    return {id,label,items};
  }).filter(group=>group.items.length);
  return {groups, counts};
}

export function matchesKinds(selected, kinds) {
  return selected.length === kinds.length && kinds.every(id=>selected.includes(id));
}
