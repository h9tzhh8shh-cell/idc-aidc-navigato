import { evidence, financeRows, isUS, labelFor, quarter, reference, sectionFor, sourceField } from './finance.js';

// Only compare independently disclosed totals and children. Resolution is one fen or one RMB thousand.
export function checkHistory(history,id,period) {
  const single=isUS(id)?financeRows(history,true,id):null;
  const rows=financeRows(history,false,id);
  return rows.filter(row=>!period || row.period===period)
    .map(row=>({row,checks:verify(row,single,rows.find(r=>r.period===(Number(row.period.slice(0,4))-1)+'Q4'))}));
}
export function reconcile(history,id,period) {
  return checkHistory(history,id,period)[0].checks;
}

function verify(row,single,yearEnd) {
  const {id,period}=row;
  const v=row.values, results=[], unit=isUS(id)?1000:0.01;
  const integer=n=>Math.round(n/unit);
  const entry=(k,target=row)=>({name:labelFor(id,k),value:target.values[k],ref:evidence(target,k)});
  function add(group,title,parent,parts,scope='') {
    if (parent.value==null || !parts.length) return;
    const listed=parts.filter(p=>p.value!=null);
    if (!listed.length) return;
    const total=listed.reduce((s,p)=>s+(p.sign||1)*integer(p.value),0);
    const diff=integer(parent.value)-total;
    const state=scope || (!diff?'equal':Math.abs(diff)===1?'rounding':'mismatch');
    results.push({group,title,parent,parts:listed,omitted:parts.filter(p=>p.value==null).map(p=>p.name),
      sum:isUS(id)?total*1000:total/100,difference:isUS(id)?diff*1000:diff/100,state});
  }
  function equation(title,total,keys) {
    const parts=keys.split(' ').map(k=>({...entry(k.replace(/^-/,'')),sign:k.startsWith('-')?-1:1}));
    add(sectionFor(total),title,entry(total),parts);
  }
  if (v.noncurrentAssets!=null) equation('资产构成','assets','currentAssets noncurrentAssets');
  if (v.noncurrentLiab!=null && row.source.values.liabilities!=null) equation('负债构成','liabilities','currentLiab noncurrentLiab');
  if (v.nonControlling!=null) equation('股东权益构成','equity','parentEquity nonControlling');
  if (v.balance!=null) equation('资产总计与负债及权益总计','assets','balance');
  if (v.totalRev!=null) equation('营业总收入与营业收入','totalRev','revenue');
  const debt=row.source.values.liabilities==null?'currentLiab noncurrentLiab':'liabilities';
  equation('资产负债表平衡','assets',debt+(v.mezzanine!=null?' mezzanine':'')+' equity');
  if (!isUS(id)) {
    equation('流动资产明细','currentAssets','cash tradingAssets derivAssets receivables ar discountReceivables prepayment otherReceivables inventory contract dueAssets otherCurrentAssets');
    equation('非流动资产明细','noncurrentAssets','debtInvestment longReceivables longEquity otherEquityInvest otherFinancial investReal fixed cip rou intangible development goodwill longDeferred deferredTaxAssets otherNoncurrentAssets');
    equation('流动负债明细','currentLiab','stLoan tradingLiab derivLiab paynotes payable advance contractLiab wages taxPayable otherPayable mature otherCurrentLiab');
    equation('非流动负债明细','noncurrentLiab','ltLoan bonds lease longPayable provisions deferredIncome deferredTaxLiab otherNoncurrentLiab');
    equation('归母净资产明细','parentEquity','capital otherEquity premium -treasury oci reserve surplusReserve retained');
    equation('投资现金流入','invIn','recover returns sellAssets sellSubs invOtherIn');
    equation('投资现金流出','invOut','capex cashInvest buySubs invOtherOut');
    equation('筹资现金流入','finIn','capitalRaised borrow debtIssued finOtherIn');
    equation('筹资现金流出','finOut','repay divInterest finOtherOut');
    equation('营业总成本','opCost','cost surcharges selling admin rd finance');
    equation('营业利润','operating','revenue -opCost otherIncome investmentIncome hedge exchange fairValue creditLoss impairment disposal');
    equation('利润总额','pretax','operating nonopIncome -nonopCost');
    equation('净利润','net','pretax -tax');
    equation('扣非与非经常性损益','profit','adjusted nonRecurring');
    equation('经营现金流入','ocIn','salesCash taxBack ocOtherIn');
    equation('经营现金流出','ocOut','purchases staff taxesPaid ocOtherOut');
    equation('经营现金流净额','ocf','ocIn -ocOut');
    equation('投资现金流净额','invest','invIn -invOut');
    equation('筹资现金流净额','financing','finIn -finOut');
  } else {
    if (id==='gds') {
      equation('流动资产明细','currentAssets','cash ar vatRefund prepaidAssets saleAssets disposedCur');
      equation('非流动资产明细','noncurrentAssets','longInvest fixed landRights rou intangibles otherNoncurrentAssets disposedNon');
      equation('流动负债明细','currentLiab','dueLoans currentBonds payable accrued opLeaseDue financeDue saleLiab disposedCurLiab');
      equation('非流动负债明细','noncurrentLiab','ltLoan noncurrentBonds opLeaseLong financeLong otherNoncurrentLiab disposedNonLiab');
      equation('夹层权益构成','mezzanine','preferred redeemable');
      equation('归母净资产明细','parentEquity','capital paidIn accumulatedOCI deficit');
      equation('普通股股东损益','commonProfit','profit -prefDividend -accretion -redemptionAdjustment');
      if (v.noncurrentAssets==null) equation('资产总计与流动及非流动项目','assets','currentAssets longInvest fixed landRights rou intangibles otherNoncurrentAssets disposedNon');
      if (v.noncurrentLiab==null) equation('负债合计与流动及非流动项目','liabilities','currentLiab ltLoan noncurrentBonds opLeaseLong financeLong otherNoncurrentLiab disposedNonLiab');
      equation('净营业收入构成','revenue','service equipment');
      equation('营业利润','operating','grossReported -selling -admin -rd impairment');
      equation('税前及权益法损益前利润','pretax','operating -netInterest exchange otherUS ppa deconsolidation');
      if (v.grossCapex!=null) equation('购建净支出','capex','grossCapex -disposalProceeds');
    } else {
      equation('流动资产明细','currentAssets','cash restricted shortInvest ar relatedAr prepaidAssets');
      equation('非流动资产明细','noncurrentAssets','restrictedLong longInvest fixed intangible combinedIntangible landRights rou goodwill deferredTaxAssets derivative longRelatedAr otherNoncurrentAssets');
      equation('流动负债明细','currentLiab','stLoan currentLoans convertibleDue currentBonds financeDue opLeaseDue payable relatedAp taxPayable advance deferredRevenue grantDue accrued');
      equation('非流动负债明细','noncurrentLiab','ltLoan bonds convertibleLong noncurrentBonds financeLong opLeaseLong unrecognizedTax deferredTaxLiab grantLong longRelatedAp derivLiab');
      equation('归母净资产明细','parentEquity','capital treasuryUS paidIn statutory accumulatedOCI deficit perpetual');
      equation('税前及权益法损益前利润','pretax','operating -interest interestIncome exchange otherIncome -otherExpense fairValue debtGain deconsolidation longInvestmentLoss');
      equation('期末现金与资产负债表','cashEnd','cash restricted restrictedLong');
      equation('经营费用净额','opex','selling rd admin -otherOperating -creditLoss -impairment -goodwillLoss -loanLoss');
      equation('营业利润','operating','grossReported -opex');
      if (v.accretion!=null || v.deemedDistribution!=null) equation('普通股股东损益','commonProfit','profit -accretion -deemedDistribution');
    }
    equation('毛利','grossReported','revenue -cost');
    equation('净利润','net','pretax -tax'+(v.equityEarnings!=null?' equityEarnings':'')+(v.netDiscontinued!=null?' netDiscontinued':''));
    if (v.parentContinue!=null) equation('归属母公司的持续与终止经营','profit','parentContinue parentDiscontinued');
    if (v.ocfContinue!=null) equation('持续与终止经营现金流','ocf','ocfContinue ocfDiscontinued');
  }
  if (v.minorityContinue!=null) {
    equation('持续经营净利润归属','netContinue','parentContinue minorityContinue');
    equation('终止经营净利润归属','netDiscontinued','parentDiscontinued minorityDiscontinued redeemableDiscontinued');
    equation('净利润归属','net','profit minorityContinue minorityDiscontinued redeemableDiscontinued');
  } else if (v.minority!=null || v.redeemableMinority!=null)
    equation('净利润归属','net','profit minority'+(v.redeemableMinority!=null?' redeemableMinority':''));
  equation('现金净变动','delta','ocf invest financing cashFx');
  equation('期末现金','cashEnd','cashStart delta'+(v.cashReclass!=null?' cashReclass':''));
  if (v.cashRunning!=null) equation('持续经营期末现金','cashRunning','cashEnd cashExit');
  if (yearEnd?.values.cashEnd!=null && !row.cashParts) {
    const k=yearEnd.values.cashRunning!=null?'cashRunning':'cashEnd';
    add('opening','本年期初与上年期末现金',entry('cashStart'),[{...entry(k,yearEnd),name:'上年'+labelFor(id,k)}]);
  }
  if (v.netDiscontinued!=null && v.netContinue!=null) equation('持续与终止经营净利润','net','netContinue netDiscontinued');
  if (v.netContinue!=null && v.netDiscontinued==null && v.net!==v.netContinue)
    add('pl','持续与终止经营净利润',entry('net'),[entry('netContinue'),entry('netDiscontinued')],'partial');
  if (row.discussionDifference) {
    const {key,value,page}=row.discussionDifference;
    add('discussion','讨论与主表 · '+labelFor(id,key),entry(key),[{name:'管理层讨论',value,ref:reference(row.url,page)}]);
  }
  if (row.segments) for (const key of ['revenue','cost']) {
    const parts=row.segments.map(item=>({name:item.name,value:item[key],ref:segmentRef(row,item,key)}));
    if (parts.some(p=>p.value!=null)) add('segments',key==='cost'?'分业务成本合计':'分业务收入合计',
      entry(key),parts,row.segmentScope==='partial' || parts.some(p=>p.value==null)?'partial':'');
  }
  for (const segment of row.segments || []) if (segment.costItems) {
    const ref=segmentRef(row,segment,'cost');
    const parts=segment.costItems.map(item=>({name:item.name,value:item.amount,ref:reference(row.url,item.p)}));
    add('costs',segment.name+' · 成本明细',{name:segment.name+'成本',value:segment.cost,ref},parts);
  }
  if (row.quarters) {
    for (const [k,values] of Object.entries(row.quarters)) {
      const ref=reference(row.url,row.quarterPages?.[k] || row.pages.quarters);
      add('quarters','四季合计 · '+labelFor(id,k),entry(k),values.map((value,i)=>({name:'Q'+(i+1),value,ref})));
    }
  }
  const q=quarter(period), yr=period.slice(0,4);
  if (!isUS(id) && q<4 && row.annualReport?.quarters) {
    for (const [k,values] of Object.entries(row.annualReport.quarters)) {
      const a=row.annualReport;
      const ref=reference(a.url,a.quarterPages?.[k] || a.pages.quarters,'年报 · ');
      add('quarters','年报'+['','一季度','上半年','前三季'][q]+' · '+labelFor(id,k),entry(k),values.slice(0,q).map((value,i)=>({name:'Q'+(i+1),value,ref})));
      if (q===3 && row.single?.[k]!=null && !(k==='revenue' && row.correction?.original))
        add('quarters','单三季度 · '+labelFor(id,k),{name:'三季报单季值',value:row.single[k],ref:evidence({...row,isSingle:true},k)},[{name:'年报分季值',value:values[2],ref}]);
    }
  }
  if (isUS(id) && q>1) {
    const quarters=single.filter(x=>x.period.startsWith(yr) && x.period<=period);
    const fields=['revenue','profit','cost'];
    if (!row.cashParts) fields.push('ocf','invest','financing',...(id==='vnet'?['propertySpend','intangibleSpend']:['capex']));
    for (const k of fields) {
      if (id==='gds' && period==='2024Q4' && k!=='profit') continue;
      add('quarters','各季合计 · '+labelFor(id,k),entry(k),quarters.map(r=>({...entry(k,r),name:'Q'+quarter(r.period)})));
    }
  }
  for (const c of results) if (c.state==='mismatch') {
    if (c.group==='opening') c.note=row.correction?.cashPage?row.correction.note:'期初与上年末不一致。分别保留当期与上年公告值，未假设差额原因。';
    else if (c.group==='discussion') c.note='管理层讨论与合并报表不一致。指标及同比取合并报表，保留讨论中的数值供对照。';
    else if (c.group==='costs' && results.some(t=>t.group==='costs' && t.difference===-c.difference))
      c.note='另一业务的成本差额等额反向。两表分类有差异，毛利率沿用分业务口径，未在业务间调拨成本。';
    else c.note=row.notice;
  }
  return results;
}

export function segmentRef(row,item,key) {
  const page=key==='cost' && item.cp || item.p;
  return reference(item.corrected?row.correction.url:row.url,page,item.corrected?'更正 · ':'');
}

export function comparativeEvidence(row,key) {
  const field=sourceField(row,key);
  if (row.revisions?.[field]!=null) {
    if (row.id==='vnet') return reference(row.url,'6-K 比较栏');
    const ref=evidence({...row,source:{...row.source,correction:null},splitKeys:[]},field);
    return {...ref,label:'同期栏 · '+ref.label};
  }
  return row.previous && evidence(row.previous,key);
}
