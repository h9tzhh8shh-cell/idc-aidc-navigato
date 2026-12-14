import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { IconArrowUpRight, IconBuilding, IconFileText, IconSearch, IconX } from '@tabler/icons-react';
import { Highlight } from './components.jsx';
import { companyMatchesQuery } from './domain/company-research.js';
import { SEA_REGIONS } from './domain/catalog.js';

export function Search({ input, query, sources, reports, companies, onSubmit, onSource, onReport, onCompany, countries, onCountry, title, directory, rackAisle, onMedia, onPrices }) {
  const [draft, setDraft] = useState(query);
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(-1);
  const composing = useRef(false);
  const id = useId();
  useLayoutEffect(() => { setDraft(query); setActive(-1); }, [query]);
  const q = draft.trim();
  const suggestions = useMemo(() => {
    if (!focused || !q || q === query) return [];
    const terms = q.toLowerCase().split(/\s+/);
    const matches = text => terms.every(term => text.toLowerCase().includes(term));
    return [
      ...companies.filter(c=>companyMatchesQuery(c,q)).slice(0,2).map(item=>({kind:'公司', item})),
      ...sources.filter(s=>matches(s.name+' '+s.organization)).slice(0,3).map(item=>({kind:'来源', item})),
      ...reports.filter(r=>matches(r.title)).slice(0,3).map(item=>({kind:'资料', item})),
    ];
  }, [q, query, focused, companies, sources, reports]);
  const open = suggestions.length > 0;
  useEffect(()=>{
    if (open && active>=0) document.getElementById(id+'-'+active)?.scrollIntoView({block:'nearest'});
  },[id,open,active]);
  function choose({kind,item}) {
    setFocused(false); setActive(-1); setDraft(query);
    const event = {currentTarget:input.current};
    if (kind === '公司') onCompany(item.id,event);
    else if (kind === '来源') onSource(item,event);
    else onReport(item,event);
  }
  function submit(value) {
    setFocused(false); setActive(-1); setDraft(value);
    onSubmit(value);
    input.current?.blur();
  }
  function keydown(e) {
    if (e.nativeEvent.isComposing || composing.current) return;
    if (e.key === 'Escape') {
      setFocused(false); setActive(-1);
      if (!open) { setDraft(query); input.current.blur(); }
    } else if (open && ['ArrowUp','ArrowDown'].includes(e.key)) {
      e.preventDefault();
      setActive(i => e.key === 'ArrowUp' ? (i<=0 ? suggestions.length-1 : i-1) : (i+1)%suggestions.length);
    }
  }
  const shortcuts = ['算力租赁','智算中心','液冷','光模块','电力'];
  return <section className={directory?'hero directory-hero':'hero'} aria-label="资料检索">
    <div className={rackAisle?'rack-aisle':'fabric'} aria-hidden="true"/>
    <div className="hero-content">
      <div className="hero-line"><h1>{title}</h1></div>
      <form role="search" onSubmit={e => {
        e.preventDefault();
        if (composing.current) return;
        if (suggestions[active]) choose(suggestions[active]);
        else submit(q);
      }}>
        <div className="search-input">
          <IconSearch size={22} stroke={1.85}/>
          <input ref={input} type="search" role="combobox" aria-label="搜索来源、资料或公司" autoComplete="off"
            aria-controls={open ? id : undefined} aria-autocomplete="list" aria-expanded={open}
            aria-activedescendant={open && active>=0 ? id+'-'+active : undefined}
            placeholder={directory?'搜索媒体、机构或企业':'搜索动态、公司或代码'} value={draft}
            onCompositionStart={()=>{composing.current=true;}}
            onCompositionEnd={()=>{composing.current=false;}}
            onChange={e=>{setDraft(e.target.value); setFocused(true); setActive(-1); if (!e.target.value && query) onSubmit('');}}
            onFocus={()=>setFocused(true)} onBlur={()=>{setFocused(false); setActive(-1);}} onKeyDown={keydown}/>
          {draft ? <button type="button" aria-label="清除搜索词" className="icon-button" onClick={()=>{setDraft(''); if (query) onSubmit(''); input.current.focus();}}><IconX size={18}/></button> : <kbd>/</kbd>}
          <button type="submit" className="primary button">搜索</button>
        </div>
        {open && <div className="suggestions" id={id} role="listbox" aria-label="直接打开">
          {suggestions.map(({item,kind},i)=><div id={id+'-'+i} key={kind+item.id} role="option" aria-selected={active===i}
            onMouseDown={e=>e.preventDefault()} onClick={()=>choose(suggestions[i])} onMouseMove={()=>setActive(i)}>
            {kind === '资料' ? <IconFileText size={17}/> : <IconBuilding size={17}/>}
            <span>{kind}</span><strong><Highlight text={item.name||item.title} query={q}/></strong><IconArrowUpRight size={15}/>
          </div>)}
        </div>}
      </form>
      {countries ? <div className="shortcuts countries" role="group" aria-label="国家筛选">
        <span>国家筛选</span>{SEA_REGIONS.map(country=><button key={country} aria-pressed={countries.includes(country)} onClick={()=>onCountry(country)}>{country}</button>)}
      </div> : <div className="shortcuts"><span>常用检索</span>{shortcuts.map(term=><button key={term} onClick={()=>submit(term)}>{term}</button>)}
        {!directory && <button className="mobile-media" onClick={onMedia}>新闻媒体</button>}
        {onPrices && <button className="mobile-prices" onClick={onPrices}>算力报价</button>}
      </div>}
    </div>
  </section>;
}
