import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { IconBookmark, IconBookmarkFilled, IconX, IconArrowRight } from '@tabler/icons-react';

const key = 'aidc-library-v1';
const Library = createContext(null);

export function Drawer({ title, children, onClose, actions, className = '' }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog className={'detail-dialog ' + className} ref={ref} aria-label={title}
    onCancel={event => { event.preventDefault(); event.stopPropagation(); onClose(); }}
    onClick={event => {
      if (event.target !== ref.current) return;
      const {left,right,top,bottom}=ref.current.getBoundingClientRect();
      if (event.clientX<left || event.clientX>right || event.clientY<top || event.clientY>bottom) onClose();
    }}>
    <div className="detail-header"><strong>{title}</strong>{actions}
      <button className="icon-button" onClick={onClose} aria-label={'关闭' + title} autoFocus><IconX size={21}/></button>
    </div>
    {children}
  </dialog>;
}

function loadItems() {
  try {
    const ids = JSON.parse(localStorage.getItem(key));
    return Array.isArray(ids) ? ids.filter(id => typeof id === 'string') : [];
  } catch { return []; }
}

export function LibraryProvider({ children, notify }) {
  const [ids, setIds] = useState(loadItems);
  useEffect(() => {
    function sync(event) { if (!event.key || event.key === key) setIds(loadItems()); }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  function toggle(id) {
    const saved = ids.includes(id);
    const next = saved ? ids.filter(key => key !== id) : [id, ...ids];
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setIds(next);
      if (!document.querySelector('dialog[open]')) notify(saved ? '已移出收藏夹' : '已收藏到此浏览器');
    } catch { notify('浏览器无法保存收藏，请检查本地存储权限'); }
  }
  return <Library.Provider value={{ ids, toggle }}>{children}</Library.Provider>;
}

export function Bookmark({ item }) {
  const { ids, toggle } = useContext(Library);
  const id = (item.name ? 'source/' : 'report/') + item.id;
  const saved = ids.includes(id);
  const Icon = saved ? IconBookmarkFilled : IconBookmark;
  const label = saved ? '取消收藏' : '收藏';
  return <button className="icon-button bookmark" onClick={() => toggle(id)} title={label}
    aria-label={label + (item.name || item.title)} aria-pressed={saved}><Icon size={18} stroke={1.75}/></button>;
}

export function useSavedSources(sources) {
  const { ids } = useContext(Library);
  return ids.filter(key=>key.startsWith('source/')).map(key=>sources[key.slice(7)]).filter(Boolean);
}

export function SavedItems({ sources, reports, onSource, onReport, onRead, onClose }) {
  const saved=useSavedSources(sources);
  const { ids } = useContext(Library);
  const [tab, setTab] = useState('all');
  const items = ids.map(id => {
    const [type, key] = id.split('/');
    return type === 'source' ? sources[key] : reports[key];
  }).filter(Boolean);
  const filtered = items.filter(item => tab === 'all' || Boolean(item.name) === (tab === 'sources'));
  return <Drawer title="我的收藏" onClose={onClose}>
    <div className="detail-content saved">
      <div className="segment" role="group" aria-label="收藏类型">
        {Object.entries({ all:'全部', sources:'来源', reports:'资料' }).map(([id, text]) =>
          <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>{text}</button>)}
      </div>
      <p className="time-caption">收藏仅保存在当前浏览器中。</p>
      {saved.length>0 && tab!=='reports' && <button className="button primary read-saved" onClick={()=>{onClose();onRead(saved.map(item=>item.id));}}>阅读收藏来源的动态（{saved.length}）<IconArrowRight size={17}/></button>}
      {filtered.map(item => <div className="saved-row" key={item.id}>
        <button onClick={e => { onClose(); (item.name ? onSource : onReport)(item, e); }}>
          <small>{item.name ? '来源' : (item.publishedAt || '日期未知') + '　' + item.originalPublisher}</small>
          {item.name || item.title}
        </button>
        <Bookmark item={item}/>
      </div>)}
      {!filtered.length && <div className="empty-state"><IconBookmark size={36} stroke={1.4}/><h3>还没有收藏{tab === 'all' ? '' : tab === 'sources' ? '的来源' : '的资料'}</h3><p>点击来源名称或资料标题旁的书签，方便再次查找。</p></div>}
    </div>
  </Drawer>;
}

export function Guide({ date, onClose }) {
  return <Drawer title="数据与检索说明" onClose={onClose}>
    <div className="detail-content guide">
      <h3>数据截至 {date}</h3>
      <p>本站人工整理 IDC、AIDC 与算力租赁资料。首页默认显示国内动态，切换到“全部地区”可查看各地资料。普通新闻通常保留两周，涉及公司、事项证据或财务的资料另行保留。收藏的新闻只要仍在资料库中，就能从“我的收藏”打开。快报、周报按各期归档。</p>
      <h3>如何查找</h3>
      <p>按 <kbd>/</kbd> 聚焦搜索框，用空格隔开多个关键词。可搜来源、公司简称、证券代码、研究指标或资料标题。在来源目录中按机构类型筛选，点击名称查看详情。选择多选阅读，可合并几家来源的资料。点书签收藏来源，之后可在“我的收藏”里直接阅读这些来源的新动态。带斜箭头的链接在新标签页打开原站。</p>
      <p>同类筛选可以多选，满足其中一项即可。不同类别的条件需同时满足。选择单个研究方向后可以进一步细分。复制检索链接可保留当前筛选。</p>
      <h3>范围与时间</h3>
      <p>国内含中国内地和中国香港。上级地区包含已列出的下级地区，全球、亚太等宽泛标签不代表特定国家。来源按覆盖范围或匹配的资料筛选，报告按自身涉及的地区筛选。</p>
      <p>资料时间按原文发布日期计算，不会排除来源。“新闻媒体”按收录平台筛选，含该媒体下的报道、公告和政策。“新闻报道”按文章类型筛选，可能来自媒体、企业或政府网站。“近期发现”保留近 21 天新增的非固定追踪媒体报道。</p>
      <p>报价取自 SMM 已核对的报价快照。卡型、租期和计价方式不同，请按同一口径比较。</p>
    </div>
  </Drawer>;
}
