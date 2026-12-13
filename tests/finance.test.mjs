import test from 'node:test';
import assert from 'node:assert/strict';
import data from '../public/assets/catalog.json' with {type:'json'};
import { readQuery,writeQuery } from '../src/catalog.js';
import { baseline, change, comparableRows, evidence, financeRows, idcUnitEconomics, labels, metricMatches, measure, profitBridge, round, isRate, isStock, isUS, quarter, usesDifference } from '../src/domain/finance.js';

import index from '../src/assets/finance-history.json' with {type:'json'};
import { checkHistory, comparativeEvidence } from '../src/domain/finance-reconciliation.js';
import { boards, peerCell, numeric, ranking, revenueBridge, segmentMetrics, segmentPrior, segmentRows, splitPeriod, views, universes } from '../src/domain/finance-comparison.js';

const history=index.sinnet;
const cumulative=financeRows(history,false,'sinnet'), quarterly=financeRows(history,true,'sinnet');
const latest=cumulative.at(-1);
const byPeriod=(rows,period)=>rows.find(r=>r.period===period);
const equalAmount=(actual,expected)=>assert.equal(round(actual),round(expected));

test('Sinnet filings are continuous with original CNINFO PDFs and source pages for each metric',()=>{
  assert.equal(history.length,23);
  assert.equal(new Set(history.map(r=>r.url)).size,history.length);
  for (const [i,r] of history.entries()) {
    assert.equal(r.period,(2021+Math.floor(i/4))+'Q'+(i%4+1));
    assert.match(r.url,new RegExp('^https://static\\.cninfo\\.com\\.cn/finalpage/'+r.publishedAt+'/\\d+\\.PDF$','i'));
  }
  for (const r of [...cumulative,...quarterly]) {
    for (const [key,n] of Object.entries(r.values)) {
      assert.ok(labels[key] && Number.isFinite(n),r.period+' '+key);
      assert.ok(evidence(r,key).page>0,r.period+' '+key);
    }
  }
  assert.equal(evidence(latest,'profit').page,10);
  assert.equal(evidence(latest,'capex').page,12);
});

test('statement identities and profit attribution reconcile to cents in every period',()=>{
  for (const r of [...cumulative,...quarterly]) {
    const v=r.values;
    equalAmount(v.assets,v.equity+v.liabilities);
    equalAmount(v.pretax,v.net+v.tax);
    equalAmount(v.profit,v.net-v.minority);
    // A blank YTD cell cannot be turned into a quarterly zero to force a match.
    if (r.before) equalAmount(v.operating,r.source.values.operating-r.before.values.operating);
    else equalAmount(v.operating,v.gross-v.surcharges-v.expenses+['investmentIncome','otherIncome','fairValue','creditLoss','impairment','disposal'].reduce((s,k)=>s+(v[k]??0),0));
    if (r.prior?.profit!=null) equalAmount(profitBridge(r).reduce((s,x)=>s+x[1],0),v.profit-r.prior.profit);
    if (v.idc!=null) equalAmount(v.revenue,v.idc+v.cloud+v.other);
    if (v.idcCost!=null) {
      assert.equal(round(100*v.idcGross/v.idc),v.idcMargin);
      assert.equal(round(100*v.cloudGross/v.cloud),v.cloudMargin);
    }
  }
});

test('single quarters reconcile to the original filings without subtracting stocks, EPS or margins',()=>{
  for (const [i,r] of quarterly.entries()) {
    const ytd=quarterly.slice(i-i%4,i+1);
    for (const field of ['revenue','profit','adjusted','ocf','capex','invest','financing'])
      equalAmount(ytd.reduce((sum,q)=>sum+q.values[field],0),history[i].values[field]);
    assert.equal(r.values.assets,history[i].values.assets);
    if (i%2===1) {
      assert.equal(r.values.roe,undefined);
      assert.equal(r.values.eps,undefined);
    }
  }
  const q3=quarterly.at(-1);
  assert.equal(q3.values.profit,142283.2);
  assert.deepEqual(measure('profit',q3.values.profit),['14.23','万元']);
  assert.equal(q3.values.idc,651539000);
  assert.equal(q3.values.idcMargin,undefined);
  const q2=byPeriod(quarterly,'2026Q2');
  assert.equal(q2.values.idc,605818300);
  assert.equal(q2.segmentDelta,true);
  assert.equal(q3.segmentDelta,false);
  assert.equal(byPeriod(quarterly,'2024Q4').values.idc,undefined);
  assert.equal(q3.values.eps,0);
  assert.equal(change(q3,'profit')[0],'-99.50%');
  assert.equal(latest.values.profit,60999942.18);
  assert.equal(latest.values.invest,-907893861.65);
  assert.equal(change(latest,'idcMargin')[0],'-10.02 个百分点');
});

test('restatement, changes in classification and loss transitions use comparable figures',()=>{
  const y21=byPeriod(cumulative,'2021Q4'), y22=byPeriod(cumulative,'2022Q4');
  assert.equal(y21.values.profit,836208334.39);
  assert.equal(y22.prior.profit,836288271.88);
  assert.equal(comparativeEvidence(y22,'profit').url.split('#')[0],y22.url);
  assert.equal(baseline(y22,'idc'),undefined);
  assert.equal(change(byPeriod(cumulative,'2025Q4'),'profit')[0],'由盈转亏');
  assert.equal(change(byPeriod(cumulative,'2023Q4'),'profit')[0],'扭亏为盈');
  assert.equal(change(cumulative[0],'revenue')[0],'—');
});

test('trends and IDC cost breakdown are time-bounded and never combine quarter and YTD values',()=>{
  assert.deepEqual(comparableRows(cumulative,'2024Q2',false).map(r=>r.period),['2021Q2','2022Q2','2023Q2','2024Q2']);
  assert.equal(comparableRows(quarterly,'2026Q3',true).at(0).period,'2024Q4');
  assert.equal(idcUnitEconomics(history,'2021Q3').length,0);
  const years=idcUnitEconomics(history,'2026Q3');
  assert.deepEqual(years.map(r=>r.year),['2022','2023','2024','2025']);
  for (const r of years) equalAmount(r.parts.reduce((a,b)=>a+b),100);
  assert.equal(round(years.at(-1).parts[1]),28.81);
});

test('finance deep links restore the chosen period and single-quarter mode only on the finance screen',()=>{
  const query='?company=sinnet&companyTab=finance&period=2025Q4&basis=single';
  const {filters,view,navigation}=readQuery(query);
  assert.deepEqual(navigation,{company:'sinnet',companyTab:'finance',period:'2025Q4',basis:'single'});
  assert.deepEqual(readQuery(writeQuery(filters,view,null,navigation)).navigation,navigation);
  assert.equal(readQuery(query.replace('2025Q4','2025Q5')).navigation.period,undefined);
  assert.equal(readQuery(query.replace('finance','media')).navigation.basis,undefined);
});

const companyRows=(id,single=false)=>financeRows(index[id],single,id);
const find=(id,p,single=false)=>byPeriod(companyRows(id,single),p);
const ids=Object.keys(index);
const records=ids.flatMap(id=>checkHistory(index[id],id));
const ledger=records.flatMap(({row,checks})=>checks.map(c=>({...c,issuer:row.id,period:row.period})));

test('all ten tracked issuers are present, with continuous dated disclosures and working source coordinates',()=>{
  assert.deepEqual(ids.sort(),universes.flatMap(t=>t.ids).sort());
  assert.equal(records.length,217);
  for (const id of ids) {
    const h=index[id];
    assert.equal(h[0].period,id==='range'?'2022Q3':id==='hongjing'?'2022Q4':'2021Q1');
    assert.equal(h.at(-1).period,'2026Q3');
    assert.equal(new Set(h.map(r=>r.url)).size,h.length);
    for (const [i,r] of h.entries()) {
      const code=p=>Number(p.slice(0,4))*4+quarter(p);
      assert.equal(code(r.period),code(h[0].period)+i);
      assert.match(r.publishedAt,/^20\d\d-\d\d-\d\d$/);
      assert.ok(r.publishedAt.slice(0,4)>=r.period.slice(0,4));
      assert.equal(new URL(r.url).hostname,id==='gds'?'www1.hkexnews.hk':id==='vnet'?'www.sec.gov':'static.cninfo.com.cn');
    }
    for (const single of [false,true]) for (const r of companyRows(id,single)) {
      for (const [k,n] of Object.entries(r.values)) {
        const key=[id,r.period,k,single].join('/');
        assert.ok(labels[k] && Number.isFinite(n),key);
        const ref=evidence(r,k);
        assert.ok(ref.page && ref.url.startsWith('https://'),key);
        if (isStock(k) && !isRate(k)) assert.equal(n,findBalance(h,r,k),key);
        if (isRate(k) || isStock(k) || k==='eps') assert.equal(usesDifference(r,k) && !['grossMargin','operatingMargin','profitMargin','capexRate','cashMargin'].includes(k),false,key);
        if (!isRate(k) && k!=='eps') {
          if (isUS(id)) assert.equal(Math.abs(n%1000),0,key);
          else assert.equal(round(n),n,key);
        }
      }
      const v=r.values;
      equalAmount(v.assets,v.liabilities+v.equity+(v.mezzanine??0));
      if (v.cost!=null) equalAmount(v.gross,v.revenue-v.cost);
      if (v.surplus!=null) equalAmount(v.surplus,v.ocf-v.capex);
      if (v.opex!=null) equalAmount(v.operating,v.gross-v.opex);
      if (v.grossMargin!=null) assert.equal(round(v.grossMargin),round(v.gross/v.revenue*100));
      const parts=profitBridge(r);
      if (parts.length) {
        const residual=round(v.profit-r.prior.profit-parts.reduce((s,p)=>s+p[1],0));
        const hecTail=r.period==='2026Q1'?0.01:r.isSingle && r.period==='2026Q2'?-0.01:0;
        assert.equal(Math.abs(residual-(id==='hec'?hecTail:0)),0,id+r.period);
      }
    }
  }
  function findBalance(h,row,key) {
    const v=byPeriod(h,row.period).values;
    return key==='liabilities' && v.liabilities==null?round(v.currentLiab+v.noncurrentLiab):v[key];
  }
});

test('all 84 overlapping figures use the same period, scope, currency, and comparative as the research catalog',()=>{
  let checked=0;
  for (const {financial:f} of data.reports) {
    if (!f || !index[f.companyId]) continue;
    const p=f.period;
    const row=find(f.companyId,p.end.slice(0,4)+'Q'+Number(p.end.slice(5,7))/3,p.start.slice(5,7)!=='01');
    for (const key of ['revenue','profit']) {
      const amount=f[key],unit=amount.unit==='千元'?1000:1;
      assert.equal(row.values[key],amount.value*unit);
      assert.equal(baseline(row,key),amount.priorValue*unit);
      checked+=2;
    }
  }
  assert.equal(checked,84);
});

test('published totals and children have independent sources and every material difference is pinned',()=>{
  const unexpected=[];
  for (const c of ledger) {
    assert.ok(c.parent.ref?.url && c.parent.ref.page);
    for (const p of c.parts) assert.ok(p.ref?.url && p.ref.page && Number.isFinite(p.value));
    equalAmount(c.sum,c.parts.reduce((sum,p)=>sum+p.value*(p.sign??1),0));
    equalAmount(c.difference,c.parent.value-c.sum);
    if (c.state==='mismatch') unexpected.push([c.issuer,c.period,c.title,c.difference]);
    if (c.state==='rounding') assert.equal(Math.abs(c.difference),isUS(c.issuer)?1000:0.01);
    if (c.state==='equal') assert.equal(c.difference,0);
    if (c.state==='partial') assert.ok(c.group==='segments' || c.issuer==='xingyun' && c.period==='2021Q2');
  }
  assert.deepEqual(unexpected.sort(),[
    ['sharetronic','2024Q1','本年期初与上年期末现金',-7.92],
    ['xingyun','2023Q1','本年期初与上年期末现金',-0.02],
    ['xingyun','2025Q3','本年期初与上年期末现金',-7323007.16],
    ['aofei','2023Q1','讨论与主表 · 信用减值损失',161302.70],
    ['aofei','2023Q2','讨论与主表 · 营业外支出',-210],
    ['sinnet','2023Q4','讨论与主表 · 营业外收入',1900],
    ['sinnet','2026Q3','讨论与主表 · 投资现金流净额',174905.66],
    ['xingyun','2023Q2','讨论与主表 · 经营现金流净额',-1235751.82],
    ['xingyun','2023Q2','分业务收入合计',15581800.70],
    ['xingyun','2023Q2','分业务成本合计',13114783.47],
    ['xingyun','2023Q3','年报前三季 · 经营现金流净额',10243189.65],
    ['xingyun','2024Q1','营业总成本',526739.31],
    ['athub','2021Q4','互联网数据中心服务业 · 成本明细',3673352.64],
    ['athub','2021Q4','解决方案 · 成本明细',-3673352.64],
    ['athub','2022Q4','互联网数据中心服务业 · 成本明细',900000],
    ['athub','2022Q4','云销售 · 成本明细',-900000],
    ['athub','2025Q4','互联网数据中心服务业 · 成本明细',-393880.39],
    ['athub','2025Q4','解决方案 · 成本明细',393880.39],
    ['gds','2023Q4','各季合计 · 投资现金流净额',-545000],
    ['vnet','2022Q4','各季合计 · 经营现金流净额',-162080000],
    ['vnet','2022Q4','各季合计 · 筹资现金流净额',162079000],
    ['vnet','2025Q4','各季合计 · 购置无形资产',23712000],
  ].sort());
  assert.equal(ledger.filter(c=>c.state==='partial').length,25);
  assert.equal(ledger.filter(c=>c.state==='rounding').length,20);
  assert.ok(ledger.filter(c=>c.state==='equal').length>=6874);
});

test('corrections retain original amounts, applicable filings and revised comparative bases',()=>{
  const hj=find('hongjing','2025Q3'), hjQ1=find('hongjing','2025Q1');
  assert.equal(hj.correction.original.revenue,1550970081.55);
  assert.equal(hj.values.revenue,1021460726.78);
  assert.equal(hj.values.cost,784963553.79);
  equalAmount(hj.values.gross,hj.correction.original.revenue-hj.correction.original.cost);
  assert.equal(find('hongjing','2026Q3').prior.revenue,hj.values.revenue);
  assert.equal(comparativeEvidence(hjQ1,'cost').url,hjQ1.url+'#page=8');
  assert.equal(evidence(hjQ1,'cost').url,hjQ1.correction.url+'#page=2');
  assert.equal(find('hongjing','2025Q2').segments,undefined);
  assert.equal(find('xingyun','2025Q1').values.capex,undefined);
  assert.equal(find('xingyun','2025Q2',true).values.capex,undefined);
  assert.equal(find('sinnet','2022Q4',true).values.impairment,undefined);
  assert.equal(evidence(find('sinnet','2022Q4'),'cloudCost').page,28);
  assert.equal(find('hongjing','2022Q4',true).values.grossMargin,undefined);
  assert.equal(find('range','2022Q3',true).values.cost,undefined);
  assert.equal(find('gds','2024Q4').annual.original.eps,2.29);
  assert.equal(find('gds','2024Q4').values.eps,2.27);
  for (const k of ['profitMargin','cashMargin','surplus']) {
    assert.equal(find('gds','2024Q4').values[k],undefined);
    assert.equal(baseline(find('gds','2025Q2'),k),undefined);
  }
});

test('US GAAP attribution, per-quarter cash flow and operating metrics stay in original scopes',()=>{
  const gds=find('gds','2026Q3',true),vnet=find('vnet','2026Q3',true);
  assert.deepEqual([gds.values.revenue,gds.values.profit],[3180062000,26606000]);
  assert.deepEqual([vnet.values.revenue,vnet.values.profit],[2963457000,-83077000]);
  const v=find('vnet','2026Q3');
  assert.equal(v.values.profit,-750515000);
  assert.equal(v.values.commonProfit,-2462708000);
  assert.equal(v.values.ocf,v.cashParts.reduce((s,p)=>s+(p.single||p.values).ocf,0));
  assert.equal(evidence(v,'cashStart').url,v.cashParts[0].url);
  assert.equal(v.values.capex,v.values.propertySpend+v.values.intangibleSpend);
  for (const {row:r} of records.filter(t=>isUS(t.row.id))) {
    const v=r.operation;
    assert.ok(v.service>0 && v.rate<=100 && v.rate>=0);
    const tolerance=v.market==='批发 IDC'?.5:0;
    if (v.used!=null) {
      assert.ok(v.rate+.05>=100*(v.used-tolerance)/(v.service+tolerance));
      assert.ok(v.rate-.05<=100*(v.used+tolerance)/(v.service-tolerance));
    }
    if (v.retail) assert.ok(Math.abs(100*v.retailUsed/v.retail-v.retailRate)<.05);
  }
});

test('peers compare only meaningful growth rates and screen for cash and earnings divergence',()=>{
  const rows=ids.map(id=>find(id,'2026Q3'));
  const cases=(i,j)=>rows.filter(r=>views[i].tests[j][1](r.values,r.prior)).map(r=>r.id).sort();
  assert.deepEqual(cases(0,0),['hec','range','vnet']);
  assert.deepEqual(cases(0,1),['athub','range']);
  assert.deepEqual(cases(1,0),['athub','sinnet']);
  assert.equal(peerCell(find('xingyun','2026Q3'),'profitYoY')[0],'扭亏为盈');
  assert.equal(numeric(find('vnet','2026Q3'),'profitYoY'),null);
  for (const asc of [true,false]) {
    const a=ranking(rows.filter(r=>!isUS(r.id)),'profitYoY',asc);
    assert.equal(a.at(-1).id,'xingyun');
  }
  const query='?company=vnet&companyTab=finance&peers=1&period=2025Q2&basis=single';
  const {filters,view,navigation}=readQuery(query);
  assert.equal(navigation.peers,true);
  assert.deepEqual(readQuery(writeQuery(filters,view,null,navigation)).navigation,navigation);
});

test('stand-alone quarters do not treat revised cumulative flows as single-quarter comparatives',()=>{
  const r=find('athub','2023Q3',true);
  assert.equal(r.prior.profit,32358316.91);
  assert.equal(r.prior.net,undefined);
  assert.equal(r.prior.grossMargin,undefined);
  assert.deepEqual(profitBridge(r),[]);
  const a=find('sinnet','2022Q4',true);
  assert.equal(a.prior.profit,undefined);
  assert.ok(a.unavailable.includes('profit'));
  assert.deepEqual(change(a,'profit'),['—','']);
  assert.equal(a.prior.assets,find('sinnet','2022Q4').prior.assets);
  assert.equal(a.prior.debtRatio,find('sinnet','2022Q4').prior.debtRatio);
  assert.ok(a.values.profit!=null && a.prior.revenue!=null);
  for (const id of ids) for (const item of companyRows(id,true)) {
    for (const k of item.unavailable || []) {
      assert.equal(baseline(item,k),undefined);
      assert.equal(item.singlePrevious?.[k],undefined);
      assert.ok(!isStock(k));
    }
  }
});

test('business comparisons preserve exact report classifications and published rates',()=>{
  let margins=0, growths=0, deltas=0;
  for (const {row:r} of records) for (const s of r.segments || []) {
    const old=segmentPrior(index[r.id],r,s);
    const rates=segmentMetrics(s,old);
    if (s.rates) assert.ok(Number.isInteger(s.rates.p) && s.rates.p>0);
    if(s.rates?.margin!=null) {
      assert.equal(rates.margin,s.rates.margin);
      assert.ok(Math.abs(100*(s.revenue-s.cost)/s.revenue-rates.margin)<0.00501);
      margins++;
    }
    if (s.rates?.delta!=null) {assert.equal(rates.delta,s.rates.delta);deltas++;}
    if (s.rates?.growth!=null) {assert.equal(rates.growth,s.rates.growth);growths++;}
    else if (!old) assert.equal(rates.growth,null);
  }
  assert.deepEqual([margins,growths,deltas],[182,221,177]);
  assert.equal(splitPeriod('2026Q3'),'2026Q2');
  assert.equal(splitPeriod('2025Q1'),'2024Q4');
  const companies=ids.map(id=>({id,name:id}));
  const details=p=>segmentRows(companies,index,p).groups.flatMap(g=>g.rows);
  assert.equal(details('2022Q4').find(t=>t.company.id==='sinnet' && t.segment.name.startsWith('IDC')).growth,3);
  assert.ok(!details('2023Q2').some(t=>t.company.id==='xingyun'));
  const r=details('2026Q2').filter(t=>t.company.id==='range');
  assert.equal(r.length,2);
  assert.equal(round(r.reduce((a,b)=>a+b.share,0)),100);
  assert.equal(idcUnitEconomics(index.range,'2026Q2',true).at(-1).parts[1].toFixed(2),'43.05');
  assert.equal(idcUnitEconomics(index.aofei,'2026Q3').at(-1).energy,'水电');
});


test('consolidated income reconciles to the issuer and then to ordinary shareholders in both period modes',()=>{
  let split=0, common=0;
  for (const id of ids.filter(isUS)) for (const single of [false,true]) for (const row of companyRows(id,single)) {
    const v=row.values;
    const sum=keys=>keys.reduce((n,k)=>n+(v[k]??0),0);
    assert.equal(v.net,v.profit+sum(['minority','redeemableMinority','minorityContinue','minorityDiscontinued','redeemableDiscontinued']));
    if (v.minorityContinue!=null) {
      assert.equal(v.minority,undefined);
      assert.equal(v.netContinue,v.parentContinue+v.minorityContinue);
      assert.equal(v.netDiscontinued,v.parentDiscontinued+v.minorityDiscontinued+v.redeemableDiscontinued);
      split++;
    }
    if (v.commonProfit!=null) {
      assert.equal(v.profit,v.commonProfit+sum(['prefDividend','accretion','redemptionAdjustment','deemedDistribution']));
      common++;
    }
  }
  assert.deepEqual([split,common],[10,74]);
});

test('operator scale keeps the reported units, scope and source, and all amendments are traceable',()=>{
  const scales=records.filter(({row})=>row.scale);
  assert.equal(scales.length,41);
  for (const {row} of scales) {
    const {name,page,value}=row.scale;
    assert.ok(page>0 && name && /架|个|座|栋|MW/.test(value));
    assert.equal(quarter(row.period)%2,0);
  }
  const amended=records.filter(({row})=>row.correction);
  assert.equal(amended.length,15);
  assert.equal(new Set(amended.map(({row})=>row.correction.url)).size,9);
  const urls=records.flatMap(({row:r})=>[r.url,r.annual?.url,r.correction?.url]).filter(Boolean);
  assert.equal(new Set(urls).size,238);
});

test('revenue changes include only complete, matched classifications and reconcile to the consolidated change',()=>{
  let n=0;
  for (const id of ids) for (const item of index[id]) {
    const bridge=revenueBridge(index[id],item);
    if (!bridge) continue;
    n++;
    assert.equal(round(bridge.items.reduce((a,t)=>a+t.amount,0)),round(item.values.revenue-bridge.previous.values.revenue));
    for (const {segment,amount} of bridge.items)
      equalAmount(amount,segment.revenue-bridge.previous.segments.find(p=>p.name===segment.name).revenue);
  }
  assert.equal(n,24);
  const bridge=revenueBridge(index.range,find('range','2026Q2'));
  assert.equal(bridge.total,1249470966.42);
  assert.equal(bridge.items[0].amount,1113169920.79);
  for (const id of ['hec','aofei','athub','xingyun']) assert.equal(revenueBridge(index[id],find(id,'2026Q2')),undefined);
});

test('peer links retain scope, screening and ordering only when valid for the selected view',()=>{
  const base='?company=sinnet&companyTab=finance&peers=1';
  for (const [i,v] of views.entries()) for (const t of v.tests) for (const g of universes) {
    const rank=v.fields[1]+'-asc';
    const {filters,view,navigation}=readQuery(base+'&group='+g.id+'&screen='+t[3]+'&board='+boards[i]+'&rank='+rank);
    assert.deepEqual([navigation.screen,navigation.group,navigation.rank],[t[3],g.id,rank]);
    assert.deepEqual(readQuery(writeQuery(filters,view,null,navigation)).navigation,navigation);
  }
  const bad=readQuery(base+'&board=business&screen=receivables&rank=ar&group=missing').navigation;
  assert.deepEqual(bad,{company:'sinnet',companyTab:'finance',peers:true,board:'business'});
  assert.equal(readQuery(base+'&board=cash&screen=profit-fall').navigation.screen,undefined);
});

test('opening cash carries through discontinued operations and flags nonmatching report bases',()=>{
  const r=find('gds','2024Q4');
  assert.equal(r.values.cashExit,-10045974000);
  assert.equal(r.values.cashRunning,find('gds','2025Q1').values.cashStart);
  assert.equal(evidence(r,'cashRunning').page,302);
  assert.ok(ledger.filter(c=>c.state==='mismatch').every(c=>c.note));
  const changes=ids.flatMap(id=>companyRows(id,true)).filter(t=>t.cashOpeningChange);
  assert.equal(changes.length,4);
  for (const row of changes) {
    const v=row.values;
    equalAmount(v.cashEnd-v.cashStart,v.delta+row.cashOpeningChange);
  }
  assert.equal(find('xingyun','2025Q4',true).cashOpeningChange,7323007.16);
});

test('natural search terms resolve to the announced metric without merging scopes',()=>{
  for (const [term,key] of [['营收','revenue'],['归母利润','profit'],['资本开支','capex'],['cfo','ocf'],['应收款项','ar'],['净资产','equity']]) {
    for (const id of ids) assert.ok(metricMatches(id,key,term));
  }
  assert.equal(metricMatches('vnet','commonProfit','归母利润'),false);
  assert.equal(metricMatches('range','ocf','资本开支'),false);
});
