import { IconChevronRight, IconCpu } from '@tabler/icons-react';
import { PriceBoard } from './smm-prices.jsx';
import prices from '../public/assets/smm-prices.json';
import { priceQuoteState } from './domain/prices.js';
import { Drawer } from './library.jsx';

export function PriceDialog({onClose}) {
  return <Drawer className="market" title="报价详情" onClose={onClose}>
    <div className="market-body"><PriceBoard titleId="full-price-title"/></div>
  </Drawer>;
}

function QuoteRange({quote:q, scale}) {
  const x = value=>100*(value-scale[0])/(scale[1]-scale[0]);
  return <span className="quote-range">
    <span>{q.low.toFixed(2)}</span>
    <span className="quote-track" aria-hidden="true">
      <i style={{left:x(q.low)+'%',width:(x(q.high)-x(q.low))+'%'}}/>
      <b style={{left:x(q.mean)+'%'}}/>
    </span>
    <span>{q.high.toFixed(2)}</span>
  </span>;
}

function quoteName(label) {
  const [unit, area, duration] = label.split(' · ');
  if (!duration) return label;
  return area.replace(/（.+?）/g,'')+' · '+duration+unit;
}

export function Prices({onOpen}) {
  const quotes = prices.groups.flatMap(group => group.quotes);
  const dates = new Set(quotes.map(q => priceQuoteState(q).dateLabel));
  const comparisons = new Set(quotes.map(q => priceQuoteState(q).comparison?.date));
  const common = comparisons.size === 1 && !comparisons.has(undefined);
  return <section className="insight price-snapshot">
    <div className="insight-head"><h2><IconCpu/>算力租赁报价</h2>
      <button className="text-link" onClick={onOpen}>报价详情<IconChevronRight size={15}/></button></div>
    <div className="price-cap">SMM 快照　{dates.size === 1 ? [...dates][0] : '分项报价'}<span>{quotes[0]?.unit}</span></div>
    {prices.groups.map(group => <div className="quote-group" key={group.model}>
      <h3>{group.model}<span>{group.type}</span></h3>
      {group.quotes.map(q => {
        const {comparison, dateLabel} = priceQuoteState(q);
        const delta = comparison?.percent;
        return <button className="quote-line" key={q.productCode} onClick={onOpen} aria-label={q.label+'，均价'+q.mean+'，区间'+q.low+'至'+q.high+' '+q.unit} title={q.label}>
          <span>{quoteName(q.label)}{dates.size>1 && <small>{dateLabel}</small>}</span>
          <b>{q.mean.toFixed(2)}</b><span className={delta>0?'rise':delta<0?'fall':''}>{comparison ? (delta>0?'+':'')+delta.toFixed(2)+'%' : '—'}</span>
          <QuoteRange quote={q} scale={group.scale}/>
        </button>;
      })}
    </div>)}
    <p className="axis-note">横条为报价区间，圆点为均价。<br/>{common ? '与 ' + [...comparisons][0] + ' 同口径均价相比' : '各项比较口径见报价详情'}</p>
  </section>;
}
