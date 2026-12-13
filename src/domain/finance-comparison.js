import { baseline, change, decimal, isRate, isUS, money, quarter, round } from './finance.js';

export const universes=[
  {id:'idc',name:'A 股 · IDC 运营', ids:['sinnet','range','aofei','athub']},
  {id:'compute',name:'A 股 · 算力与多元业务', ids:['sharetronic','hongjing','hec','xingyun']},
  {id:'us',name:'美股 · IDC 运营', ids:['gds','vnet']},
];

export const growthFields={salesYoY:'revenue',profitYoY:'profit',coreYoY:'adjusted'};
export const views=[
  {name:'业绩与增长',fields:['revenue','salesYoY','profit','profitYoY','adjusted','coreYoY','grossMargin','profitMargin'],
    tests:[
      ['增收但归母下降',(v,p)=>v.revenue>p.revenue && v.profit<p.profit,['profit','revenue'],'profit-fall'],
      ['归母与扣非反向',(v,p)=>(v.profit-p.profit)*(v.adjusted-p.adjusted)<0,['profit','adjusted'],'core-divergence'],
      ['毛利率下降',(v,p)=>v.grossMargin<p.grossMargin,['grossMargin','revenue','cost'],'gross-fall'],
      ['归母亏损',v=>v.profit<0,['profit','profitMargin'],'loss'],
    ]},
  {name:'现金与投入',fields:['ocf','cashMargin','capex','capexRate','surplus','invest','financing'],
    tests:[
      ['经营现金流覆盖购建',v=>v.surplus>=0,['surplus','ocf','capex'],'cash-cover'],
      ['购建超过经营现金流',v=>v.surplus<0,['surplus','ocf','capex'],'funding-gap'],
      ['经营现金流为负',v=>v.ocf<0,['ocf','cashMargin'],'negative-cash'],
      ['盈利但经营现金流为负',v=>v.profit>0 && v.ocf<0,['ocf','profit'],'profit-without-cash'],
    ]},
  {name:'资产与负债',fields:['debtRatio','assets','liabilities','cash','ar','fixed','parentEquity'],
    tests:[
      ['负债率上升',(v,p)=>v.debtRatio>p.debtRatio,['debtRatio','liabilities','assets'],'debt-rise'],
      ['应收增速高于营收',(v,p)=>p.ar>0 && p.revenue>0 && v.ar/p.ar>v.revenue/p.revenue,['ar','revenue'],'receivables'],
      ['固定资产增加',(v,p)=>v.fixed>p.fixed,['fixed','capex'],'fixed-rise'],
      ['归母净资产减少',(v,p)=>v.parentEquity<p.parentEquity,['parentEquity','profit'],'equity-fall'],
    ]},
];
export const boards=[null,'cash','balance','business'];
export function comparisonParams({board,group,screen,rank}) {
  const out={};
  if (board && boards.includes(board)) out.board=board;
  if (universes.some(t=>t.id===group)) out.group=group;
  const view=views[boards.indexOf(out.board || null)];
  if (view?.tests.some(t=>t[3]===screen)) out.screen=screen;
  if (view?.fields.some(k=>rank===k || rank===k+'-asc')) out.rank=rank;
  return out;
}

export const headings={
  revenue:'营业收入',salesYoY:'营收同比',profit:'归母净利润',profitYoY:'归母同比',adjusted:'扣非归母',coreYoY:'扣非同比',grossMargin:'毛利率',profitMargin:'归母净利率',
  ocf:'经营净现金流',cashMargin:'经营现金流率',capex:'购建支出',capexRate:'购建占营收',surplus:'经营减购建',invest:'投资净现金流',financing:'筹资净现金流',
  debtRatio:'资产负债率',assets:'总资产',liabilities:'总负债',cash:'资金余额',ar:'应收款项',fixed:'固定资产',parentEquity:'归母净资产',
};
export function numeric(row,field) {
  const key=growthFields[field];
  if (!key) return row.values[field];
  const v=row.values[key], prior=baseline(row,key);
  return prior>0 && v>=0 ? (v/prior-1)*100 : null;
}

export function ranking(rows,field,ascending) {
  return [...rows].sort((a,b)=>{
    const x=numeric(a,field),y=numeric(b,field);
    if (x==null || y==null) return Number(x==null)-Number(y==null);
    return ascending?x-y:y-x;
  });
}
export function peerCell(row,field) {
  const key=growthFields[field];
  if (key) return change(row,key);
  const value=row.values[field];
  if (value==null) return ['—',''];
  if (isRate(field)) return [money(value,field),''];
  if (value && Math.abs(value)<5e5) return [money(value),''];
  return [decimal(value/1e8),''];
}
export function peerValue(row,field) {
  const n=numeric(row,field);
  if (n==null) return peerCell(row,field)[0]==='—'?'':peerCell(row,field)[0];
  return growthFields[field] || isRate(field)?round(n):n;
}

export function splitPeriod(period) {
  const q=quarter(period);
  return q===1?(Number(period.slice(0,4))-1)+'Q4':q===3?period.slice(0,4)+'Q2':period;
}

export function segmentPrior(history,item,segment) {
  const period=item.period;
  if (item.segmentScope==='mismatch' || period.startsWith('2022') && segment.name==='IDC及其增值服务') return;
  const prev=history.find(r=>r.period===(Number(period.slice(0,4))-1)+period.slice(4));
  if (prev && prev.segmentScope!=='mismatch') return prev.segments?.find(s=>s.name===segment.name && s.revenue>0);
}

export function segmentMetrics(segment,prev) {
  const margin=s=>s?.cost!=null && s.revenue>0?100*(s.revenue-s.cost)/s.revenue:null;
  const rate=margin(segment),oldRate=margin(prev),reported=segment.rates;
  return {
    margin:reported?.margin ?? rate,
    delta:reported?.delta ?? (rate!=null && oldRate!=null?rate-oldRate:null),
    growth:reported?.growth ?? (prev?.revenue>0?100*(segment.revenue/prev.revenue-1):null),
  };
}

// A revenue bridge is valid only when both periods tie and names and reported growth agree.
export function revenueBridge(history,base) {
  const previous=history.find(t=>t.period===(Number(base.period.slice(0,4))-1)+base.period.slice(4));
  const complete=t=>t?.segments && !t.segmentScope && !round(t.values.revenue-t.segments.reduce((n,s)=>n+s.revenue,0));
  if (!complete(base) || !complete(previous) || previous.segments.length!==base.segments.length) return;
  if (base.restatedPrevious?.revenue!=null && base.restatedPrevious.revenue!==previous.values.revenue) return;
  const items=[];
  for (const segment of base.segments) {
    const prev=segmentPrior(history,base,segment);
    if (!prev || segment.rates?.growth!=null && Math.abs((segment.revenue/prev.revenue-1)*100-segment.rates.growth)>.00501) return;
    items.push({segment,amount:round(segment.revenue-prev.revenue)});
  }
  const total=round(base.values.revenue-previous.values.revenue);
  if (total!==round(items.reduce((n,t)=>n+t.amount,0))) return;
  return {total,previous,items:items.sort((a,b)=>Math.abs(b.amount)-Math.abs(a.amount))};
}

export function segmentRows(companies,histories,period) {
  const groups=[{name:'IDC 服务与解决方案',rows:[]},{name:'AIDC、算力与 AI 业务',rows:[]},{name:'云计算与服务器',rows:[]}];
  const missing=[];
  for (const company of companies) {
    if (isUS(company.id)) continue;
    const h=histories[company.id],base=h.find(t=>t.period===period);
    let found=false;
    if (base?.segmentScope!=='mismatch') for (const segment of base?.segments || []) {
      const {name,revenue}=segment;
      const group=/AIDC|算力|智算|AI业务/.test(name)?1:/IDC|互联网数据中心/.test(name)?0:/云计算|服务器/.test(name)?2:-1;
      if (group<0 || revenue<=0) continue;
      found=true;
      const prev=segmentPrior(h,base,segment);
      groups[group].rows.push({company,base,segment,prev,share:100*revenue/base.values.revenue,...segmentMetrics(segment,prev)});
    }
    if (!found) missing.push(company.name);
  }
  return {groups:groups.filter(g=>g.rows.length),missing};
}
