// Amounts in CNY, rates in percentage points and EPS in CNY per ordinary share.
export const statements = {
  pl: { name:'利润表', fields:{
    revenue:'营业收入', cost:'营业成本', gross:'毛利', grossMargin:'综合毛利率', operating:'营业利润', operatingMargin:'营业利润率',
    pretax:'利润总额', tax:'所得税费用', net:'净利润', minority:'少数股东损益', redeemableMinority:'可赎回少数股东损益',
    minorityContinue:'持续经营少数股东损益', minorityDiscontinued:'终止经营少数股东损益',
    redeemableDiscontinued:'终止经营可赎回少数股东损益',
    profit:'归母净利润', profitMargin:'归母净利率', adjusted:'扣非归母净利润', nonRecurring:'非经常性损益净额',
    redemptionAdjustment:'可赎回权益赎回价值调整', longInvestmentLoss:'长期投资减值损失', deemedDistribution:'视作分配给优先股股东的金额',
    commonProfit:'普通股股东损益', prefDividend:'优先股股息', accretion:'可赎回少数股权增值', eps:'基本每股收益', roe:'加权平均净资产收益率',
    expenses:'期间费用', selling:'销售费用', admin:'管理费用', rd:'研发费用', finance:'财务费用', interest:'利息费用', surcharges:'税金及附加',
    otherIncome:'其他收益', investmentIncome:'投资收益', fairValue:'公允价值变动收益', creditLoss:'信用减值损失', impairment:'资产减值损失',
    disposal:'资产处置收益', nonopIncome:'营业外收入', nonopCost:'营业外支出', exchange:'汇兑收益', hedge:'净敞口套期收益',
    equityEarnings:'权益法投资损益', deconsolidation:'子公司出表损益', netInterest:'利息费用净额', interestIncome:'利息收入',
    opex:'经营费用净额', otherOperating:'其他经营收益', goodwillLoss:'商誉减值', loanLoss:'贷款减值', debtGain:'债务清偿收益',
    otherExpense:'其他费用', otherUS:'其他损益净额', ppa:'收购价调整收益', netContinue:'持续经营净利润', netDiscontinued:'终止经营净利润',
    parentContinue:'持续经营归母损益', parentDiscontinued:'终止经营归母损益', totalRev:'营业总收入', opCost:'营业总成本',
    service:'服务收入', equipment:'设备销售', grossReported:'毛利（直接披露）',
  } },
  cf: { name:'现金流量表', fields:{
    ocf:'经营现金流净额', capex:'购建支出', surplus:'经营现金流减购建支出', cashMargin:'经营现金流率', capexRate:'购建支出占营收',
    invest:'投资现金流净额', financing:'筹资现金流净额', salesCash:'销售商品、提供劳务收现', taxBack:'税费返还', ocOtherIn:'其他经营流入',
    ocIn:'经营现金流入小计', purchases:'采购商品、接受劳务付现', staff:'职工相关付现', taxesPaid:'支付各项税费', ocOtherOut:'其他经营流出',
    ocOut:'经营现金流出小计', invIn:'投资现金流入小计', cashInvest:'投资支付现金', invOut:'投资现金流出小计',
    recover:'收回投资收到的现金', returns:'取得投资收益收到的现金', sellAssets:'处置长期资产收现净额', sellSubs:'处置子公司及其他营业单位收现净额',
    invOtherIn:'其他投资流入', buySubs:'收购子公司及其他营业单位付现净额', invOtherOut:'其他投资流出',
    finIn:'筹资现金流入小计', borrow:'借款收到现金', repay:'偿还债务付现', finOut:'筹资现金流出小计',
    capitalRaised:'吸收投资收到的现金', debtIssued:'发行债券收到的现金', divInterest:'分配股利、利润或偿付利息付现', finOtherIn:'其他筹资流入', finOtherOut:'其他筹资流出',
    cashFx:'汇率变动影响',
    delta:'现金及等价物净增加额', cashStart:'期初现金及等价物', cashEnd:'期末现金及等价物', cashReclass:'现金重分类',
    cashExit:'终止经营现金及受限资金扣减额', cashRunning:'持续经营期末现金（含受限）',
    propertySpend:'购置物业及设备', intangibleSpend:'购置无形资产', grossCapex:'购置物业、设备及土地使用权', disposalProceeds:'处置设备等收款',
    da:'折旧与摊销', stockComp:'股份支付', ocfContinue:'持续经营现金流净额', ocfDiscontinued:'终止经营现金流净额',
  } },
  bs: { name:'资产负债表', fields:{
    assets:'总资产', liabilities:'总负债', debtRatio:'资产负债率', equity:'所有者权益', parentEquity:'归母净资产', nonControlling:'少数股东权益',
    mezzanine:'夹层权益', cash:'货币资金', restricted:'流动受限资金', ar:'应收账款', receivables:'应收票据', inventory:'存货',
    contract:'合同资产', tradingAssets:'交易性金融资产', derivAssets:'衍生金融资产', discountReceivables:'应收款项融资', prepayment:'预付款项', otherReceivables:'其他应收款',
    dueAssets:'一年内到期的非流动资产', otherCurrentAssets:'其他流动资产', currentAssets:'流动资产合计',
    debtInvestment:'债权投资', longReceivables:'长期应收款', longEquity:'长期股权投资', otherEquityInvest:'其他权益工具投资', otherFinancial:'其他非流动金融资产',
    fixed:'固定资产', cip:'在建工程', goodwill:'商誉', rou:'使用权资产',
    intangibles:'商誉及无形资产', investReal:'投资性房地产',
    intangible:'无形资产', development:'开发支出', longDeferred:'长期待摊费用', deferredTaxAssets:'递延所得税资产', otherNoncurrentAssets:'其他非流动资产',
    noncurrentAssets:'非流动资产合计', stLoan:'短期借款', payable:'应付账款',
    paynotes:'应付票据', mature:'一年内到期的非流动负债', currentLoans:'一年内到期的长期借款', dueLoans:'短期及一年内到期的借款',
    tradingLiab:'交易性金融负债', derivLiab:'衍生金融负债', advance:'预收款项', contractLiab:'合同负债', wages:'应付职工薪酬', taxPayable:'应交税费', otherPayable:'其他应付款', otherCurrentLiab:'其他流动负债',
    currentLiab:'流动负债合计', ltLoan:'长期借款', lease:'租赁负债', bonds:'应付债券',
    longPayable:'长期应付款', provisions:'预计负债', deferredIncome:'递延收益', deferredTaxLiab:'递延所得税负债', otherNoncurrentLiab:'其他非流动负债',
    noncurrentLiab:'非流动负债合计',
    capital:'股本', otherEquity:'其他权益工具', premium:'资本公积', treasury:'库存股', oci:'其他综合收益', reserve:'专项储备', surplusReserve:'盈余公积', retained:'未分配利润',
    prepaidAssets:'预付费用及其他流动资产', vatRefund:'待抵扣增值税', longInvest:'长期投资', landRights:'土地使用权净额',
    opLeaseDue:'经营租赁负债（流动）', opLeaseLong:'经营租赁负债（非流动）', financeDue:'融资租赁负债（流动）', financeLong:'融资租赁负债（非流动）',
    accrued:'应计费用及其他应付款', redeemable:'可赎回少数股东权益', preferred:'可赎回优先股', paidIn:'额外实收资本',
    accumulatedOCI:'累计其他综合收益', deficit:'累计亏损', disposedCur:'终止经营流动资产', disposedNon:'终止经营非流动资产',
    disposedCurLiab:'终止经营流动负债', disposedNonLiab:'终止经营非流动负债', saleAssets:'持有待售流动资产', saleLiab:'持有待售流动负债',
    currentBonds:'一年内到期的债券', noncurrentBonds:'应付债券（非流动）', restrictedLong:'非流动受限资金', shortInvest:'短期投资',
    relatedAr:'关联方应收款（流动）', longRelatedAr:'关联方应收款（非流动）', combinedIntangible:'无形资产及其他长期资产', derivative:'衍生金融工具资产',
    convertibleDue:'可转换本票（流动）', convertibleLong:'可转换本票（非流动）', deferredRevenue:'递延收入', grantDue:'递延政府补助（流动）',
    grantLong:'递延政府补助（非流动）', relatedAp:'关联方应付款（流动）', longRelatedAp:'关联方应付款（非流动）', unrecognizedTax:'未确认税收利益',
    treasuryUS:'库存股（减项）', statutory:'法定公积', perpetual:'永续可转换优先股',
    balance:'负债及权益总计',
  } },
  segments: { name:'IDC 与云计算', fields:{
    idc:'IDC 及增值服务收入', idcCost:'IDC 营业成本', power:'其中 · IDC 电费', depreciation:'其中 · IDC 折旧摊销',
    idcGross:'IDC 毛利', idcMargin:'IDC 毛利率', cloud:'云计算及相关服务收入', cloudCost:'云计算营业成本',
    cloudGross:'云计算毛利', cloudMargin:'云计算毛利率', other:'其余收入（差额）',
  } },
};
export const labels=Object.assign({},...Object.values(statements).map(s=>s.fields));
export const isRate=k=>k.endsWith('Margin') || ['debtRatio','roe','capexRate'].includes(k);
export const isStock=k=>Object.hasOwn(statements.bs.fields,k);
export const isSegment=k=>Object.hasOwn(statements.segments.fields,k);
export const changedSegment=k=>k.startsWith('idc') || ['power','depreciation','other'].includes(k);
export const isCash=k=>Object.hasOwn(statements.cf.fields,k);
export const isUS=id=>id==='gds' || id==='vnet';
export const round=n=>Math.round(n*100)/100;
export const quarter=period=>Number(period.at(-1));
export const reportName=period=>period.slice(0,4)+' 年'+['','一季报','半年报','三季报','年报'][quarter(period)];
export const rangeName=(period,single)=>{
  const end=quarter(period)*3;
  return period.slice(0,4)+' 年 '+(single?end-2:1)+'–'+end+' 月';
};
export const asOf=period=>period.slice(0,4)+' 年 '+quarter(period)*3+' 月末';
export const basisName=id=>isUS(id)?'美国会计准则':'中国企业会计准则';
export const capexNote=id=>id==='gds'?'购建支出采用业绩稿的物业、设备及土地使用权购置净支出，已扣处置收款。':
  id==='vnet'?'购建支出为购置物业及设备、无形资产两项付现金额之和，不含融资租赁偿付。':
  '购建支出为购建固定资产、无形资产和其他长期资产支付的现金。';

const usNames={capital:'普通股股本',revenue:'净营业收入',cash:'现金及现金等价物',fixed:'物业及设备净额',rou:'经营租赁使用权资产',
  pretax:'计税及权益法损益前利润',creditLoss:'坏账准备变动',cashStart:'期初现金（含受限）',cashEnd:'期末现金（含受限）',delta:'现金净增加额（含受限）'};
const issuerNames={
  vnet:{taxPayable:'应交所得税',advance:'客户预收款',ar:'应收账款及票据净额',payable:'应付账款及票据',bonds:'可转换票据',otherIncome:'其他收入',profit:'归属世纪互联净利润'},
  gds:{longInvest:'权益法等长期股权投资',currentBonds:'可转债（流动）',noncurrentBonds:'可转债（非流动）',financeDue:'融资租赁及其他融资义务（流动）',financeLong:'融资租赁及其他融资义务（非流动）',ar:'应收账款净额',capex:'购建净支出',profit:'归属万国数据净利润'},
};
export function labelFor(id,k) {
  return issuerNames[id]?.[k] || (isUS(id) && usNames[k]) || labels[k];
}

const aliases={
  revenue:'营收 销售收入',profit:'归母净利 归母利润',adjusted:'扣非利润 扣非净利润',
  ocf:'经营性现金流 经营净现金流 经营活动产生的现金流量净额 cfo',capex:'资本开支 资本性支出 购建长期资产付现',
  invest:'投资净现金流 投资活动产生的现金流量净额',financing:'筹资净现金流 筹资活动产生的现金流量净额',
  ar:'应收款项',equity:'净资产 股东权益',assets:'资产总额 资产总计',liabilities:'负债总额 负债合计',
  cash:'资金余额',
};
export function metricMatches(id,key,keyword) {
  return [labelFor(id,key),labels[key],key,aliases[key] || ''].some(t=>t.toLowerCase().replace(/\s/g,'').includes(keyword));
}

export function derive(input,id) {
  const v={...input};
  if (v.currentLiab!=null && v.noncurrentLiab!=null) v.liabilities??=round(v.currentLiab+v.noncurrentLiab);
  if (v.assets>0 && v.liabilities!=null) v.debtRatio=100*v.liabilities/v.assets;
  if (v.propertySpend!=null && v.intangibleSpend!=null) v.capex=round(v.propertySpend+v.intangibleSpend);
  if (v.revenue!=null && v.cost!=null) v.gross=round(v.revenue-v.cost);
  if (v.ocf!=null && v.capex!=null) v.surplus=round(v.ocf-v.capex);
  if (v.revenue>0) {
    for (const [key,base] of Object.entries({grossMargin:'gross',operatingMargin:'operating',profitMargin:'profit',cashMargin:'ocf',capexRate:'capex'})) {
      if (v[base]!=null) v[key]=100*v[base]/v.revenue;
    }
  }
  if (!isUS(id) && ['selling','admin','rd','finance'].every(k=>v[k]!=null))
    v.expenses=round(v.selling+v.admin+v.rd+v.finance);
  if (v.revenue!=null && v.idc!=null && v.cloud!=null) v.other=round(v.revenue-v.idc-v.cloud);
  if (v.idcCost!=null && v.idc!=null) v.idcGross=round(v.idc-v.idcCost);
  if (v.cloudCost!=null && v.cloud!=null) v.cloudGross=round(v.cloud-v.cloudCost);
  return v;
}

// Flow items are additive. Never subtract balances, period-opening cash, rates or EPS.
function quarterAmounts(item,previous,annual,id) {
  const q=quarter(item.period), values={}, splitKeys=[];
  for (const [key,n] of Object.entries(item.values)) {
    if (isStock(key) || key==='cashEnd' || q===1) values[key]=n;
    else if (!isUS(id) && previous) {
      if (key==='cashStart') values.cashStart=previous.values.cashEnd;
      else if (previous.values[key]!=null && !isSegment(key) && !isRate(key) && key!=='eps')
        values[key]=round(n-previous.values[key]);
    }
  }
  Object.assign(values,item.single);
  if (q>1 && annual?.quarters) {
    for (const [key,figures] of Object.entries(annual.quarters)) {
      if (item.single?.[key]!=null && !(key==='revenue' && item.correction?.original)) continue;
      values[key]=figures[q-1];
      splitKeys.push(key);
    }
  }
  const segmentDelta=q>1 && previous?.values.idc!=null && item.values.idc!=null && item.single?.idc==null;
  if (segmentDelta) for (const k of ['idc','cloud']) values[k]=Math.round((item.values[k]-previous.values[k])/100)*100;
  return {values,splitKeys,segmentDelta};
}

// A comparative balance at year end applies to Q4 as well. A revised year-to-date
// flow is not a revised stand-alone quarter unless that quarter was disclosed.
function comparatives(item,before,previous,id) {
  if (!previous) return {};
  const revisions={...(before?item.singlePrevious:item.restatedPrevious)};
  const base={...previous.rawValues};
  const unavailable=[];
  if (before) {
    for (const [k,n] of Object.entries(item.restatedPrevious || {})) if (isStock(k)) revisions[k]=n;
    if (!isUS(id)) {
      const changes={...before.restatedPrevious,...item.restatedPrevious};
      for (const [k,n] of Object.entries(changes)) {
        if (base[k]==null || isStock(k) || k==='cashEnd' || k==='cashStart' || isRate(k) || k==='eps') continue;
        if (item.single?.[k]!=null || revisions[k]!=null || (!n && !base[k])) continue;
        delete base[k];
        unavailable.push(k);
      }
    }
  }
  if (id==='gds') {
    const split=['minorityContinue','minorityDiscontinued','redeemableDiscontinued'];
    const combined=['minority','redeemableMinority'];
    for (const k of item.values.minorityContinue!=null?combined:split) delete base[k];
  }
  const prior=derive({...base,...revisions},id);
  return {prior,revisions:Object.keys(revisions).length?revisions:null,unavailable};
}

export function financeRows(history,single,id) {
  const index=new Map(history.map(item=>[item.period,item]));
  const rows=[];
  for (const item of history) {
    const period=item.period, year=Number(period.slice(0,4)), q=quarter(period);
    const before=single && q>1 ? index.get(year+'Q'+(q-1)) : null;
    const annual=index.get(year+'Q4');
    const current=single?quarterAmounts(item,before,annual,id):{values:item.values};
    const previous=rows.find(r=>r.period===(year-1)+'Q'+q);
    const {prior,revisions,unavailable}=comparatives(item,before,previous,id);
    const values=derive(current.values,id);
    // GDS's 2024 results mix continuing revenue and capital spending with consolidated earnings and cash flow.
    if (id==='gds' && period==='2024Q4') {
      for (const k of ['profitMargin','cashMargin','surplus']) delete values[k];
    }
    if (id==='gds' && period>='2024Q4' && period<='2025Q4' && prior)
      for (const k of ['profitMargin','cashMargin','surplus']) delete prior[k];
    const cashOpeningChange=before && !isUS(id) && item.values.cashStart!=null && before.values.cashStart!=null
      ? round(item.values.cashStart-before.values.cashStart) : 0;
    rows.push({...item,id,isSingle:single,values,rawValues:current.values,prior,previous,before,revisions,unavailable,cashOpeningChange,
      source:item,previousQuarter:before?rows.at(-1):null,annualReport:annual,splitKeys:current.splitKeys,segmentDelta:current.segmentDelta,
      nextFiling:item.correction?.original?index.get((year+1)+'Q'+q):null,
      cashParts:id==='vnet' && !single && [2,3].includes(q) ? history.filter(t=>t.period.startsWith(String(year)) && t.period<=period) : null});
  }
  return rows;
}

export function comparableRows(rows, period, single) {
  return rows.filter(r=>r.period<=period && (single || quarter(r.period)===quarter(period))).slice(-8);
}

export function baseline(row,key) {
  if (row.period.startsWith('2022') && changedSegment(key)) return;
  return row.prior?.[key];
}
export function idcUnitEconomics(history,period,aidc=false) {
  const records=[];
  for (const r of history) {
    if (r.period>period) break;
    const segment=r.segments?.find(s=>s.costItems && (aidc?s.name==='AIDC业务':s.name.startsWith('IDC')));
    if (!segment) continue;
    const {revenue,cost,costItems}=segment;
    const power=costItems.find(s=>s.name==='电费'||s.name==='水电');
    const depreciation=costItems.find(s=>s.name==='折旧摊销');
    if (!power || !depreciation || !revenue) continue;
    const other=costItems.filter(s=>s!==power && s!==depreciation).reduce((sum,s)=>sum+s.amount,0);
    if (Math.abs(round(power.amount+depreciation.amount+other-cost))>.01) continue;
    records.push({
      period:r.period,year:r.period.slice(0,4),url:pageUrl(r.url,power.p),energy:power.name,segment:segment.name,
      parts:[power.amount,depreciation.amount,other,revenue-cost].map(n=>100*n/revenue),
    });
  }
  return records.filter(t=>quarter(t.period)===quarter(records.at(-1).period)
    && !(records.length>1 && t.segment==='IDC及其增值服务' && t.year==='2021'));
}

const derivedKeys={gross:'cost',grossMargin:'cost',profitMargin:'profit',operatingMargin:'operating',cashMargin:'ocf',expenses:'selling',
  debtRatio:'liabilities',surplus:'capex',capexRate:'capex',other:'idc',idcGross:'idcCost',cloudGross:'cloudCost'};
export function sourceField(r,key) {
  const k=derivedKeys[key] || key;
  if (k==='capex' && r.id==='vnet') return 'propertySpend';
  if (k==='liabilities' && r.source.values.liabilities==null) return 'currentLiab';
  return k;
}
export function sectionFor(key) {
  return ['eps','roe','adjusted','nonRecurring'].includes(key)?'summary':isStock(key)?'bs':
    ['power','depreciation'].includes(key)?'idcCosts':isSegment(key)?'segments':isCash(key)?'cf':'pl';
}
export const pageUrl=(url,page)=>typeof page==='number'?url+'#page='+page:url;
export function reference(url,page,prefix='') {
  return {page,url:pageUrl(url,page),label:prefix+(typeof page==='number'?'第 '+page+' 页':page || '原文')};
}
export function evidence(row,key) {
  const raw=sourceField(row,key), root=row.source;
  if (row.splitKeys?.includes(raw)) {
    const annual=row.annualReport;
    return reference(annual.url,annual.quarterPages?.[raw] || annual.pages.quarters,'年报分季 · ');
  }
  if (root.correction?.original?.[raw]!=null) {
    if (raw==='opCost') return reference(row.nextFiling.url,row.nextFiling.fieldPages[raw] || row.nextFiling.pages.pl,'同期栏 · ');
    return reference(root.correction.url,root.correction.page,'更正 · ');
  }
  const stock=isStock(raw);
  if (root.annual && (!row.isSingle || stock)) {
    const {url,pages,fields}=root.annual;
    if (pages?.[raw] || fields?.includes(raw)) return reference(url,pages?.[raw] || '20-F');
  }
  if (root.ownerRef && raw==='profit') return reference(root.ownerRef,'6-K 比较栏');
  if (row.id==='vnet') {
    if (row.cashParts && raw==='cashStart') return reference(row.cashParts[0].url,'一季度 · 6-K');
    return reference(root.url,row.cashParts && isCash(raw) && raw!=='cashEnd'?'分季汇总':'6-K');
  }
  const section=raw==='eps' && row.id==='gds'?'pl':sectionFor(raw);
  if (row.before && row.isSingle && raw==='cashStart' && !isUS(row.id))
    return reference(row.before.url,row.before.fieldPages.cashEnd || row.before.pages.cf,'上期 · ');
  if (row.isSingle && row.period.endsWith('Q3') && ['revenue','profit','adjusted','eps','roe'].includes(raw) && !isUS(row.id))
    return reference(root.url,root.fieldPages[raw==='revenue'||raw==='profit'?'summary'+raw:raw] || root.pages.summary);
  return reference(root.url,root.fieldPages[raw] || root.pages[section]);
}
export function usesDifference(row,key) {
  const f=sourceField(row,key);
  return Boolean(row.before && !isUS(row.id) && !isStock(f) && !['cashEnd','cashStart'].includes(f)
    && row.source.single?.[f]==null && !row.splitKeys.includes(f) && (!isSegment(f) || row.segmentDelta));
}

export function profitBridge({values:v,prior:p,id}) {
  if (!p || ['gross','pretax','tax','net','profit'].some(k=>v[k]==null || p[k]==null)) return [];
  const delta=k=>round(v[k]-p[k]);
  const parts=[['毛利',delta('gross')]];
  const items=isUS(id)?[['经营费用','opex',-1],['净利息费用','netInterest',-1],['子公司出表','deconsolidation',1],['利息费用','interest',-1]]:
    [['期间费用','expenses',-1],['投资收益','investmentIncome',1],['信用减值','creditLoss',1],['资产减值','impairment',1]];
  for (const [label,k,sign] of items) if (p[k]!=null && v[k]!=null) parts.push([label,sign*delta(k)]);
  parts.push(['其他税前项（差额）',round(delta('pretax')-parts.reduce((s,[,n])=>s+n,0))]);
  if (isUS(id)) {
    const equity=round((v.equityEarnings || 0)-(p.equityEarnings || 0));
    if (equity) parts.push(['权益法投资损益',equity]);
    const discontinued=round((v.netDiscontinued || 0)-(p.netDiscontinued || 0));
    if (discontinued) parts.push(['终止经营',discontinued]);
  }
  parts.push(['所得税',-delta('tax')],['少数股东损益',round(delta('profit')-delta('net'))]);
  return parts.filter(([,n])=>n!==0).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]));
}

export const decimal=(n,digits=2)=>n.toLocaleString('zh-CN',{minimumFractionDigits:digits,maximumFractionDigits:digits});
export function measure(key,n,exact=false) {
  if (!Number.isFinite(n)) return ['—',''];
  if (isRate(key)) return [decimal(n),'%'];
  if (key==='eps') return [n.toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:4}),'元/股'];
  if (!exact && Math.abs(n)>=1e8) return [decimal(n/1e8),'亿元'];
  if (!exact && Math.abs(n)>=1e4) return [decimal(n/1e4),'万元'];
  return [decimal(n),'元'];
}
export const money=(n,key='',exact=false)=>measure(key,n,exact).join('');
export const signedMoney=n=>(n>0?'+':'')+money(n);

export function change(row,key) {
  const now=row.values[key], prev=baseline(row,key);
  if (now==null || prev==null) return ['—',''];
  const direction=now>prev?'up':now<prev?'down':'';
  const signed=n=>(n>0?'+':'')+decimal(n);
  if (isRate(key)) return [signed(now-prev)+' 个百分点',direction];
  if (prev===0) return [now===0?'持平':'基期为零',''];
  if (['profit','adjusted','net','operating','pretax','eps','commonProfit','gross'].includes(key)) {
    if (prev<0 && now>0) return ['扭亏为盈','up'];
    if (prev>0 && now<0) return ['由盈转亏','down'];
    if (prev<0 && now<0 && now!==prev) return [now>prev?'亏损收窄':'亏损扩大',direction];
  }
  if (prev<0) return [now>0?'由负转正':now===prev?'持平':now===0?'回到零':signedMoney(round(now-prev)),direction];
  if (['ocf','surplus'].includes(key) && now<0) return ['由正转负','down'];
  return [signed((now-prev)/prev*100)+'%',direction];
}
