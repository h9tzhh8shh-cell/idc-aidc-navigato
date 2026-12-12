import { useMemo, useState } from 'react';
import {
  IconApps, IconArrowRight, IconBuildingBank, IconBuildingSkyscraper, IconChartHistogram, IconCheck,
  IconChevronRight, IconCurrencyYuan, IconNews, IconBooks, IconX, IconChecks,
} from '@tabler/icons-react';
import { Highlight, OutLink, SourceLogo } from './components.jsx';
import { Bookmark, useSavedSources } from './library.jsx';
import { countBy, groupSources, sourceKinds, sourceName } from './domain/source-browser.js';

const categoryIcons = {
  media: IconNews, government: IconBuildingBank, company: IconBuildingSkyscraper,
  research: IconBooks, commercial: IconChartHistogram, exchange: IconCurrencyYuan,
};

export function SourceFolders({ sources, active, onSelect, shortcut = false }) {
  const sizes=useMemo(()=>countBy(sources,'sourceType'),[sources]);
  return <section className={shortcut?'source-folders shortcut-folders':'source-folders'} aria-label="按来源类型查找">
    {shortcut ? <div className="insight-head"><h2><IconApps/>全站来源</h2>
      <button className="text-link" onClick={()=>onSelect()}>全部 {sources.length}<IconChevronRight size={15}/></button>
    </div> : <h2>来源类型</h2>}
    <div className="folder-list">
      {!shortcut && <button aria-pressed={!active.length} onClick={()=>onSelect()}><IconApps/><span>全部来源</span><b>{sources.length}</b></button>}
      {sourceKinds.map(([id,label])=>{
        const Icon=categoryIcons[id];
        return <button key={id} data-folder={id} aria-pressed={shortcut ? undefined : active.includes(id)}
          onClick={()=>onSelect(id)}><Icon/><span>{label}</span><b>{sizes.get(id)||0}</b></button>;
      })}
    </div>
  </section>;
}

export function RelatedSources({ reports, sources, onSource, onBrowse, onFilter }) {
  const counts = useMemo(()=>countBy(reports,'sourceId'),[reports]);
  const outlets = sources.filter(item=>counts.has(item.id)).sort((a,b)=>counts.get(b.id)-counts.get(a.id));
  if (!outlets.length) return null;
  return <section className="matching-sources">
    <div className="insight-head"><h2><IconBooks/>本页来源</h2>
      {onBrowse && <button className="text-link" onClick={onBrowse}>浏览目录<IconChevronRight size={15}/></button>}
    </div>
    {outlets.slice(0,7).map(source=><div key={source.id}>
      <button className="outlet-name" onClick={e=>onSource(source,e)} title={source.name}>
        <SourceLogo source={source}/><span>{sourceName(source)}</span>
      </button>
      {outlets.length>1 ? <button className="text-link" onClick={()=>onFilter(source.id)}>只看这家</button>
        : <OutLink href={source.entryUrl} className="text-link">访问原站</OutLink>}
    </div>)}
  </section>;
}

export function SavedSources({ lookup, onRead }) {
  const saved=useSavedSources(lookup);
  if (!saved.length) return null;
  return <section className="saved-sources">
    <div className="insight-head"><h2>收藏的来源</h2>
      <button className="text-link" onClick={()=>onRead(saved.map(item=>item.id))}>合并阅读<IconChevronRight size={15}/></button></div>
    <div>{saved.slice(0,6).map(item=><button key={item.id} onClick={()=>onRead([item.id])}>{sourceName(item)}</button>)}</div>
  </section>;
}

function Tile({ source, query, count, selecting, selected, toggle, onSource, onRead }) {
  const name=sourceName(source);
  return <article className={'source-tile'+(selected?' selected':'')} data-source-id={source.id}>
    <div className="tile-main">
      <button className="tile-name" title={source.name} onClick={e=>selecting ? toggle() : onSource(source,e)}
        aria-pressed={selecting ? selected : undefined} aria-label={(selecting?'选择':'查看')+name}>
        <SourceLogo source={source}/><span><Highlight text={name} query={query}/></span>
        {selecting && <i>{selected && <IconCheck size={15} stroke={3}/>}</i>}
      </button>
      {!selecting && <Bookmark item={source}/>}
    </div>
    <div className="tile-links">
      {selecting ? <><span>{count} 篇资料</span><span>{selected?'已选中':'选择'}</span></> : <>
      {count ? <button className="text-link" onClick={()=>onRead([source.id])} aria-label={'阅读'+name+'的'+count+'篇资料'}>{count} 篇资料<IconChevronRight size={14}/></button>
        : <span>暂无匹配资料</span>}
      <OutLink href={source.entryUrl} className="text-link">访问原站</OutLink></>}
    </div>
  </article>;
}

export function SourceGrid({ initialSelection, items, reports, filters, onSource, onRead, onType, tools, toggleView }) {
  const [selecting, setSelecting]=useState(Boolean(initialSelection?.length));
  const [selected, setSelected]=useState(initialSelection||[]);
  const [nameFilter, setNameFilter]=useState('');
  const sort=filters.sort==='relevance' && !filters.q?'coverage':filters.sort;
  const { groups, counts } = useMemo(()=>groupSources(items,reports,sort),[items,reports,sort]);
  const many = groups.length>1;
  const term=nameFilter.trim().toLowerCase();
  const visibleGroups = term ? groups.map(group=>({...group,items:group.items.filter(source=>
    [sourceName(source),source.name,source.organization].some(name=>name?.toLowerCase().includes(term))
  )})).filter(group=>group.items.length) : groups;
  const chosen=selected.filter(id=>items.some(item=>item.id===id));
  const total=chosen.reduce((sum,id)=>sum+(counts.get(id)||0),0);
  function toggle(id) {
    setSelected(ids=>ids.includes(id) ? ids.filter(key=>key!==id) : [...ids,id]);
  }
  function cancel() {setSelected([]);setSelecting(false);setNameFilter('');}
  return <div className="directory-gallery">
    <div className="grid-heading results-heading" tabIndex={-1} id="results">
      <h2 role="status">{many?'全部来源':groups[0]?.label}<small>{items.length} 个</small></h2>
      <div className="grid-controls">
        <button className="select-sources" aria-pressed={selecting} onClick={()=>selecting ? cancel() : setSelecting(true)}>
          <IconChecks size={17}/>{selecting?'取消多选':'多选阅读'}</button>
        {selecting ? <input className="pick-source-name" aria-label="在当前目录查找来源" type="search"
          placeholder="按名称找来源" value={nameFilter} onChange={e=>setNameFilter(e.target.value)}/> : <>{toggleView}{tools}</>}
      </div>
      {!many && !!reports.length && !selecting && <button className="read-group" onClick={()=>onRead([])}>
        阅读全部{groups[0].id==='media'?'媒体':''}资料<IconArrowRight size={15}/></button>}
    </div>
    {!visibleGroups.length && <p className="no-source-name">没有相符的来源。<button className="text-link" onClick={()=>setNameFilter('')}>显示当前目录</button></p>}
    {visibleGroups.map(group=>{
      const preview = many && !filters.q && !selecting && !filters.sourceTypes.length && group.items.length>8;
      return <section className="source-group" key={group.id}>
        {many && <div className="source-group-heading"><h3>{group.label} <span>{group.items.length}</span></h3>
          {!selecting && <button className="text-link" onClick={()=>onType(group.id)}>{preview?'查看全部':'只看此类'}<IconChevronRight size={15}/></button>}</div>}
        <div className="tile-grid">{(preview?group.items.slice(0,8):group.items).map(item=>
          <Tile key={item.id} source={item} query={term||filters.q} count={counts.get(item.id)||0}
            selecting={selecting} selected={selecting&&chosen.includes(item.id)} toggle={()=>toggle(item.id)}
            onSource={onSource} onRead={onRead}/>)}
        </div>
      </section>;
    })}
    {selecting && <div className="selection-bar" role="region" aria-label="合并阅读">
      {chosen.length ? <div className="chosen-list">{chosen.map(id=>
        <button key={id} onClick={()=>toggle(id)}>{sourceName(items.find(item=>item.id===id))}<IconX size={14}/></button>)}</div>
        : <span>选择想一起看的来源</span>}
      <button className="text-link" onClick={cancel}>取消</button>
      <button className="button primary" disabled={!total} onClick={()=>onRead(chosen,true)}>{total?'合并阅读 '+total+' 篇':chosen.length?'暂无匹配资料':'合并阅读'}</button>
    </div>}
  </div>;
}
