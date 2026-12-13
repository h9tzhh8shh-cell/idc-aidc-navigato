import { isRate, isUS, labelFor, labels, pageUrl, quarter, rangeName, round } from './domain/finance.js';

export function saveCsv(name,lines) {
  const text=lines.map(row=>row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob(['\uFEFF',text],{type:'text/csv;charset=utf-8'}));
  link.download=name+'.csv';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}

export const sourceColumns=['报告原文披露日','报告原文','年报或中报披露日','年报或中报','更正日','更正公告','分季表','差额计算使用的上期报告','上期更正公告','现金流累计使用的各季公告','归属利润比较栏','两报年初现金差额（元）','口径说明'];
export function sourceValues(r) {
  const before=!isUS(r.id) && r.before;
  return [
    r.publishedAt,r.url,r.annual?.publishedAt,r.annual?.url,r.correction?.date,r.correction && pageUrl(r.correction.url,r.correction.page),
    r.splitKeys?.length?pageUrl(r.annualReport.url,r.annualReport.pages.quarters):'',
    before?.url,before?.correction?.url,r.cashParts?.map(t=>t.url).join(' '),r.ownerRef,r.cashOpeningChange || '',
    [r.notice,r.correction?.note,r.cashOpeningChange?'两期年初数不同。单季余额变动还需计入年初现金差额。':'',r.segmentDelta?'单季业务分项由两期累计额相减，约至百元。':'',
      r.isSingle && quarter(r.period)>1?'资产负债表列期末余额。':'',r.unavailable?.length?'部分单季缺少可比同期数。':''].filter(Boolean).join(''),
  ];
}

export function exportStatements(company,rows,single) {
  const fields=Object.keys(labels).filter(k=>rows.some(r=>r.values[k]!=null));
  const lines=[
    ['公司','期间','口径',...fields.map(k=>labelFor(company.id,k)+'（'+(isRate(k)?'%':k==='eps'?'元/股':'元')+'）'),
      ...sourceColumns],
    ...rows.map(r=>[company.name,rangeName(r.period,single),single?'单季度':'年初累计',
      ...fields.map(k=>r.values[k]==null?'':isRate(k)?round(r.values[k]):r.values[k]),
      ...sourceValues(r)]),
  ];
  saveCsv(company.name+'_'+rows.at(-1).period+'_'+(single?'单季':'累计')+'财务数据',lines);
}

export function exportChecks(records,name) {
  const lines=[['公司','报告期','核验项目','状态','主表项目','主表金额（元，仅首行）','分项复算（元，仅首行）','差额（元，仅首行）','分项','加减','分项金额（元）','计入复算（元）','主表依据','分项依据','未参与复算的空项','口径与差额说明']];
  for (const {company,row,checks} of records) for (const c of checks) for (const [i,p] of c.parts.entries())
    lines.push([company.name,row.period,c.title,statusNames[c.state],c.parent.name,i?'':c.parent.value,i?'':c.sum,i?'':c.difference,
      p.name,p.sign===-1?'减':'加',p.value,(p.sign || 1)*p.value,c.parent.ref.url,p.ref.url,i?'':c.omitted.join('、'),i?'':c.note]);
  saveCsv(name+'_合并报表核验',lines);
}
export const statusNames={equal:'相符',rounding:'一个披露单位',partial:'部分披露',mismatch:'存在差异'};
