import { useMemo, useState } from 'react';
import { IconAdjustmentsHorizontal, IconChevronDown, IconX } from '@tabler/icons-react';
import { CheckOption, Facet } from './components.jsx';
import { Drawer } from './library.jsx';
import { REGION_TREE, TOPICS, INFO_TYPES, SUBCATEGORIES, normalizeFilters, subcategoryCounts, dateRange, beijingToday } from './catalog.js';
import { sourceKinds, documentKinds, matchesKinds, sourceName } from './domain/source-browser.js';
import data from '../public/assets/catalog.json';

const labels = {
  sourceTypes: '来源类型', sourceIds:'指定来源', topics: '研究方向', regions: '覆盖地区', types:'信息类型',
  companies:'关联公司', access:'获取条件', frequency:'更新频率'
};
const names = items => Object.fromEntries(items.map(x => [x.id,x.label || x.name]));
const options = {
  sourceTypes:Object.fromEntries(sourceKinds), sourceIds:Object.fromEntries(data.sources.filter(s=>s.visibility==='active').map(s=>[s.id,sourceName(s)])),
  topics:names(TOPICS.filter(t=>t.id!=='listed-companies')), types:names(INFO_TYPES), companies:names(data.companies),
  access:data.labelMaps.access, frequency:data.labelMaps.frequency, subcategory:names(SUBCATEGORIES)
};
const regions = new Map();
function index(nodes, parents = []) {
  for (const node of nodes) {
    regions.set(node.id,{...node,parents});
    if (node.children) index(node.children,[...parents,node.id]);
  }
}
index(REGION_TREE);
const leaves = node => node.children ? node.children.flatMap(leaves) : [node.id];
const toggle = (ids, id) => ids.includes(id) ? ids.filter(i=>i!==id) : [...ids,id];

function Filters({ initial, view, onChange, onClose, previewCount, reportsView }) {
  const [filters, setFilters] = useState(initial);
  const [companyText, setCompanyText] = useState('');
  const [sourceText, setSourceText]=useState('');
  const matches=useMemo(()=>previewCount(filters),[filters,previewCount]);
  function change(values) { setFilters(normalizeFilters({...filters,...values},view)); }
  function region(node) {
    const parent = regions.get(node.id).parents.find(id=>filters.regions.includes(id));
    function select() {
      if (parent) {
        const excluded = leaves(node);
        change({regions:[...filters.regions.filter(r=>r!==parent), ...leaves(regions.get(parent)).filter(r=>!excluded.includes(r))]});
      } else change({regions:toggle(filters.regions,node.id)});
    }
    return <div key={node.id}>
      <CheckOption label={node.label} checked={Boolean(parent)||filters.regions.includes(node.id)} onChange={select}/>
      {node.children && <div className="children">{node.children.map(region)}</div>}
    </div>;
  }
  function apply() { onChange(filters); onClose(); }
  function clear() {
    change({sourceTypes:[],sourceIds:[],topics:[],subcategory:null,regions:[],types:[],companies:[],access:[],frequency:[],showReference:false,scope:initial.scope});
    setCompanyText('');setSourceText('');
  }
  return <Drawer title="组合筛选" onClose={onClose} className="filter-drawer">
    <div className="filter-scroll">
      <p className="time-caption">同组可多选，不同组的条件需同时满足。</p>
      <Facet title="覆盖地区" initialOpen={filters.regions.length>0}>{(view.startsWith('southeast') ? regions.get('东南亚').children : REGION_TREE).map(region)}</Facet>
      {['sourceTypes','sourceIds','types','topics','companies','access','frequency'].map(field=>
        <Facet title={labels[field]+(filters[field].length ? '（'+filters[field].length+'）':'')} key={field}
          initialOpen={['sourceTypes','types'].includes(field)||(field!=='sourceIds'&&filters[field].length>0)}>
          {field==='sourceIds' && <input type="search" value={sourceText} aria-label="筛选来源名称" placeholder="搜媒体、机构或企业" onChange={e=>setSourceText(e.target.value)}/>}
          {field === 'companies' && <input type="search" value={companyText} aria-label="筛选公司名称" placeholder="查找公司" onChange={e=>setCompanyText(e.target.value)}/>}
          {Object.entries(options[field]).filter(([,label])=>(field!=='companies' && field!=='sourceIds') || label.toLowerCase().includes((field==='companies'?companyText:sourceText).trim().toLowerCase())).map(([id,label])=>
            <CheckOption key={id} label={label} checked={filters[field].includes(id)} onChange={()=>change({[field]:toggle(filters[field],id)})}/>)}
        </Facet>)}
      <CheckOption label="包含补充参考资料" checked={filters.showReference} onChange={()=>change({showReference:!filters.showReference})}/>
    </div>
    <div className="filter-actions"><button className="button secondary" onClick={clear}>重置面板</button><button className="button primary" onClick={apply}>查看 {matches} {reportsView?'篇资料':'个来源'}</button></div>
  </Drawer>;
}

export function HorizontalFilters({ filters, view, update, sources, catalog, reportsView, reset, previewCount, showTime, kindTabs, children }) {
  const [open, setOpen] = useState(false);
  const subs = useMemo(()=>filters.topics.length!==1?[]:SUBCATEGORIES.filter(sub=>sub.parentCategoryId===filters.topics[0]),[filters]);
  const counts = useMemo(()=>subs.length ? subcategoryCounts(catalog,sources,filters,reportsView,subs) : {},[subs,catalog,sources,filters,reportsView]);
  const named = filters.sourceIds;
  const fields=['sourceTypes','types','regions','companies','access','frequency','topics'].filter(field=>{
    if (field==='types' && kindTabs && documentKinds.some(([,kinds])=>matchesKinds(filters.types,kinds))) return false;
    if (field==='sourceTypes' && !reportsView && filters.sourceTypes.length===1) return false;
    return true;
  });
  const chips = fields.flatMap(field=>filters[field].map(id=>({
    name:options[field]?.[id]||id, remove:{[field]:toggle(filters[field],id)}
  })));
  if (filters.showReference) chips.push({name:'补充参考',remove:{showReference:false}});
  const advanced = chips.length;
  if (filters.q) chips.unshift({name:'“'+filters.q+'”',remove:{q:''}});
  if (named.length>4) chips.unshift({name:'已选 '+named.length+' 个来源',remove:{sourceIds:[]}});
  else chips.unshift(...named.map(id=>({name:options.sourceIds[id]||id,remove:{sourceIds:toggle(named,id)}})));
  return <div className="filters">
    <div className="filter-line">
      {children}
      <div className="filter-fields">
        <label className="picker topic-picker">
          <select aria-label="研究方向" value={filters.topics.length>1?'many':filters.topics[0]||''}
            onChange={event=>update({topics:event.target.value?[event.target.value]:[],subcategory:null})}>
            <option value="">全部方向</option>
            {filters.topics.length>1 && <option value="many" disabled>多个方向</option>}
            {TOPICS.filter(t=>t.id!=='listed-companies'||filters.topics.includes(t.id)).map(t=><option key={t.id} value={t.id}>{t.label}</option>)}
          </select><IconChevronDown size={14}/>
        </label>
        {showTime && <label className="picker time-picker">
          <select aria-label="原文发布时间" value={filters.dateWindow} onChange={event=>{
            const value=event.target.value;
            update({dateWindow:value,asOf:value==='day'?catalog.maintainedAt:['7','30'].includes(value)?beijingToday():null});
          }}>
            <option value="all">全部时间</option><option value="7">近 7 天</option><option value="30">近 30 天</option>
            <option value="day">指定日期</option><option value="unknown">日期未知</option>
          </select><IconChevronDown size={14}/>
        </label>}
        <button className="open-filter" aria-label="组合筛选" aria-haspopup="dialog" onClick={()=>setOpen(true)}><IconAdjustmentsHorizontal size={16}/><span>筛选</span>{advanced>0 && <b>{advanced}</b>}</button>
      </div>
    </div>
    {subs.length>0 && <div className="subtopics" role="group" aria-label="细分方向">
      <button aria-pressed={!filters.subcategory} onClick={()=>update({subcategory:null})}>全部细分</button>
      {subs.map(sub=><button key={sub.id} aria-pressed={filters.subcategory===sub.id} onClick={()=>update({subcategory:sub.id})}>{sub.name} <small>{counts[sub.id]}</small></button>)}
    </div>}
    {(chips.length>0 || (showTime && filters.dateWindow!=='all')) && <div className="active-filters">
      {showTime && filters.dateWindow==='day' && <label className="day-picker">发布日期<input type="date" aria-label="指定发布日期" value={filters.asOf} max={beijingToday()}
        onChange={event=>{if (event.target.value) update({asOf:event.target.value});}}/></label>}
      {showTime && dateRange(filters.dateWindow,filters.asOf) && <button className="filter-chip" onClick={()=>update({dateWindow:'all',asOf:null})}>
        {dateRange(filters.dateWindow,filters.asOf).from} 至 {filters.asOf}<IconX size={14}/></button>}
      {chips.map(({name,remove},i)=><button className="filter-chip" aria-label={'移除'+name} key={i} onClick={()=>update(remove)}>{name}<IconX size={14}/></button>)}
      <button className="text-link" onClick={reset}>清空条件</button>
    </div>}
    {open && <Filters initial={filters} view={view} onChange={update} onClose={()=>setOpen(false)} previewCount={previewCount} reportsView={reportsView}/>}
  </div>;
}
