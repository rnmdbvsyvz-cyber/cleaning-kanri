'use strict';
// 過去のPDFの文字の並びから「どの店舗の・何月の・何の金額か」を探す。決まった形はなく、見出しの位置と言葉で見分ける
window.PASTPARSE=(pages,{stores,company='',file='',today})=>{
  // PDFの中には、見た目は同じでも別の文字（⻑→長 など）や、空白の代わりの記号が入っていることがある
  const RAD=Object.fromEntries(['⻑長','⻄西','⻘青','⻝食','⻤鬼','⻲亀','⻩黄','⻨麦','⻫斉','⻭歯','⻯竜','⻉貝','⻋車','⻅見','⻆角','⻁虎','⺟母','⺠民','⻃西','⻙韋','⻚頁','⻛風','⻜飛','⻢馬','⻥魚','⻦鳥','⻧鹵','⻬斉','⻮歯','⻰竜','⻱亀','⻣骨','⺫目','⺡水','⺼肉','⻂衣','⻌辶'].map(x=>[x[0],x[1]])),nf=t=>String(t??'').replace(/[\u0000-\u001f\u007f\u00ad\u200b-\u200f\ufeff]/g,' ').replace(/[\u2e80-\u2eff]/g,c=>RAD[c]||c).normalize('NFKC').replace(/\s+/g,' ').trim(),flat=t=>nf(t).replace(/\s/g,''),p2=n=>String(n).padStart(2,'0');
  const NUM=/^[¥△▲(-]*\d{1,3}(,\d{3})+(\.\d+)?\)?(円|室|千円|万円|-)?$|^[¥△▲(-]*\d+(\.\d+)?\)?(円|室|千円|万円|-)?$/,isNum=t=>NUM.test(flat(t)),num=t=>{const f=flat(t),v=+f.replace(/[^\d.]/g,'');return/^¥?[△▲(-]/.test(f)?-v:v};
  // 店舗名：正式な名前でも略した名前でも、同じ店舗とみなす
  const key=t=>flat(t).toUpperCase().replace(/ホテル|リブマックス|リブ|BUDGET|リゾート|御中|様|[・･\-‐ー_×X()「」【】:]/g,'').replace(/店$/,''),SK=stores.map(s=>[key(s.name),s.id]).filter(x=>x[0]).sort((a,b)=>b[0].length-a[0].length),memo=new Map;
  const store1=t=>{if(memo.has(t))return memo.get(t);const k=key(t);let r=null;if(k.length>1&&k.length<60){const e=SK.filter(x=>x[0]===k);if(e.length===1)r=e[0][1];else if(!e.length){const c=SK.filter(x=>x[0].length>2&&k.includes(x[0]));if(c.length&&(c.length===1||c.slice(1).every(x=>c[0][0].includes(x[0]))))r=c[0][1];else if(!c.length&&k.length>2){const d=SK.filter(x=>x[0].includes(k));if(d.length===1)r=d[0][1]}}}memo.set(t,r);return r};
  const klen=id=>SK.find(x=>x[1]===id)[0].length,best=l=>l.filter(Boolean).sort((a,b)=>klen(b)-klen(a))[0]||null,store=t=>store1(t)||best(nf(t).split(/[ _　]/).map(w=>{const k=key(w),e=SK.filter(x=>x[0]===k);return k.length>1&&e.length===1?e[0][1]:null}));
  const metric=t=>{const f=flat(t);if(!f||f.length>24)return null;if(/利益|粗利|原価|率|比|前年|昨年|前月|予算|目標|計画|差|累計|税額|消費税|単価|残高|%/.test(f))return'x';if(/スポット|タイミー|単発|派遣/.test(f))return'spot';if(/人件費|給与|給料|賃金|労務費/.test(f))return'labor';if(/外注|委託|下請/.test(f))return'out';if(/備品|消耗品|資材/.test(f))return'supply';if(/室数|部屋数|清掃数/.test(f))return'rooms';if(/売上|売り上げ|請求金?額|収入/.test(f))return'sales';return null};
  const all=pages.flat(),text=all.map(r=>r.map(c=>c.t).join(' ')).join('\n'),ft=flat(text),fn=nf(file).replace(/\.pdf$/i,'');
  const nowY=+today.slice(0,4),nowM=+today.slice(5,7),ok=(y,m)=>y>=2000&&y<=nowY+1&&m>0&&m<13?y+'-'+p2(m):null;
  const full=t=>{t=flat(t);let m=/(?:令和|R)(\d+|元)[年.\/](\d{1,2})(?!\d)/.exec(t);if(m)return ok(2018+(m[1]==='元'?1:+m[1]),+m[2]);m=/(20\d\d)[年.\/-](\d{1,2})(?!\d)/.exec(t);return m?ok(+m[1],+m[2]):null};
  const only=t=>{const m=/^(?:20\d\d年)?(\d{1,2})月(?:分|度|実績|合計|計|売上)?$/.exec(flat(t));return m&&+m[1]>0&&+m[1]<13?+m[1]:null};
  // 表題の年月：「9月分」→期間の最後の日→年月だけ→日付（請求日など）の順で信じる
  const dt=(d=>d&&d.split('-').map(Number))(full((/(?:(?:令和|R)\d+|20\d\d)[年.\/-]\d{1,2}[月.\/-]\d{1,2}/.exec(ft)||[])[0]||''));
  const title=t=>{const f0=flat(t),f=f0.replace(/(作成|発行|請求|印刷|出力|更新|提出)日?[:]?(20\d\d|令和\d+|R\d+)[年\/.-]\d{1,2}[月\/.-]\d{1,2}日?/g,'');if(f!==f0&&/月/.test(f)){const r=title(f);if(r)return r}let m,y=(/(20\d\d)年/.exec(f)||[])[1];const r=/(?:令和|R)(\d+)年/.exec(f);if(!y&&r)y=2018+ +r[1];if(m=/(\d{1,2})月(?:分|度|実績|売上|集計|の)/.exec(f)){const k=+m[1],g=y?ok(+y,k):dt?ok(k>dt[1]?dt[0]-1:dt[0],k):ok(k>nowM?nowY-1:nowY,k);if(g)return[g,y||dt?0:1]}
    m=[...f0.matchAll(/(20\d\d)[年\/.-](\d{1,2})[月\/.-](\d{1,2})日?/g)];if(/[~〜～]/.test(f)&&m.length>1)return[ok(+m[1][1],+m[1][2]),0];if(!m.length){const g=full(f);if(g)return[g,0]}return m.length?[ok(+m[0][1],+m[0][2]),2]:null};
  const fy=(/(20\d\d)年度/.exec(ft)||[])[1],years=[fy,(/(20\d\d)年?/.exec(flat(fn))||[])[1],(/(20\d\d)[年\/.-]/.exec(ft)||[])[1]].filter(Boolean).map(Number),unit=/単位[:：]?\(?千円|\(千円\)/.test(ft)?1000:/単位[:：]?\(?万円|\(万円\)/.test(ft)?1e4:1;
  const cand=[title(fn),...all.slice(0,40).filter(r=>r.filter(c=>isNum(c.t)).length<2).map(r=>title(r.map(c=>c.t).join('')))].filter(x=>x&&x[0]).sort((a,b)=>a[1]-b[1]);
  const bill=/請求書/.test(ft)||/請求書/.test(fn),co=flat(company).replace(/株式会社|有限会社|合同会社/g,''),toUs=co&&new RegExp(co.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'.{0,10}(御中|様)').test(ft);
  const heads=all.slice(0,15).flatMap(r=>{const t=nf(r.map(c=>c.t).join(' '));return[t,...t.split(/[ _:]/)]}).concat(fn,fn.split(/[ _　]/)),base=bill?(toUs?'out':'sales'):heads.map(metric).find(k=>k&&k!=='x')||null;
  let ctxM=cand[0]||null,ctxS=stores.length?store(fn):null,H={m:[],k:[]},fresh=false;const recs=[],unknown=new Map;
  const near=(l,c)=>{let b=null,bd=1e9;for(const h of l){const g=Math.max(0,h.x-(c.x+c.w),c.x-(h.x+h.w)),d=g*3+Math.min(Math.abs(h.x+h.w/2-c.x-c.w/2),Math.abs(h.x+h.w-c.x-c.w));if(d<bd){bd=d;b=h}}return b};
  const yearsFor=l=>{let y=null,prev=0;for(const h of l){if(h.ym){y=+h.ym.slice(0,4);prev=+h.ym.slice(5);continue}if(!h.mo)continue;if(y==null)y=years[0]??(h.mo>nowM?nowY-1:nowY);else if(h.mo<prev)y++;prev=h.mo;h.ym=ok(y,h.mo);h.ck=years.length?0:1}};
  let last=null;const add=(s,ym,k,v,sumRow,c,name)=>{if(!isFinite(v))return;if(k!=='rooms')v*=unit;recs.push({s,ym,k,v:Math.round(v*100)/100,sumRow,ck:c?1:0,name})};
  let rowY={y:null,prev:0};
  for(const row of all){const cells=row.map(c=>({...c,t:nf(c.t)})).filter(c=>c.t&&!/^[△▲-]?[\d.,]+%$/.test(flat(c.t)));if(!cells.length)continue;
    // 「店舗名 1,234,000」のように、名前と数字がくっついた文字を分ける
    for(let i=cells.length-1;i>=0;i--){const m=/^(.*[^\d\s,.¥△▲(-])\s+([¥△▲-]*\d[\d,]*(?:円|室)?)$/.exec(cells[i].t);if(m&&!/[年月日]/.test(cells[i].t)&&!isNum(cells[i].t)){const c=cells[i],q=m[2].length/c.t.length;cells.splice(i,1,{t:m[1],x:c.x,w:c.w*(1-q)},{t:m[2],x:c.x+c.w*(1-q),w:c.w*q})}}
    const nums=cells.filter(c=>isNum(c.t)),words=cells.filter(c=>!isNum(c.t)),line=words.map(c=>c.t).join(' ');
    const days=nums.filter(c=>/^\d{1,2}$/.test(c.t)).map(c=>+c.t),isDays=days.length>6&&days.every((d,i)=>!i||d===days[i-1]+1);
    const typed=words.map(c=>{const mo=only(c.t),ym=mo||/^\D*20\d\d[年\/.-]\d{1,2}月?$/.test(flat(c.t))||/^(令和|R)\d+[年.]\d{1,2}月?$/.test(flat(c.t))?full(c.t):null;return{...c,mo,ym,k:metric(c.t),tot:/^(合計|総合計|計|小計|年計|年間|通期)$/.test(flat(c.t))}});
    // 見出しの行
    const hn=typed.filter(h=>h.mo||h.ym||h.k||h.tot||/^(実績|金額|数量|品名|店舗名?|ホテル名?|施設名?)$/.test(flat(h.t))).length;
    if((!nums.length||isDays)&&cells.length>1&&hn&&!(hn<2&&/単位|年度|20\d\d|令和|作成|発行/.test(line))&&!typed.some(h=>store(h.t))){if(!fresh){H={m:[],k:[]};fresh=true}
      const ms=typed.filter(h=>h.mo||h.ym);if(ms.length){const l=typed.filter(h=>h.mo||h.ym||h.tot);yearsFor(l);H.m=l;H.two=H.k.length>0}
      const rest=typed.filter(h=>!(h.mo||h.ym)&&!(ms.length&&h.tot)&&!/^(店舗名?|ホテル名?|施設名?|エリア|地域|no\.?|月|年月|項目|科目|品名|摘要)$/i.test(flat(h.t)));
      if(rest.some(h=>h.k||h.tot||/^(実績|金額)$/.test(flat(h.t)))){H.k=rest.map(h=>({...h,k:h.k||(/^(実績|金額|合計|計|税込|税込金額)$/.test(flat(h.t))?'v':'x')}));if(H.k.some(h=>/税込/.test(flat(h.t))))H.k.forEach(h=>{if(/税抜/.test(flat(h.t)))h.k='x'});
        if(H.k.some(h=>h.k!=='v'&&h.k!=='x'))H.k.forEach(h=>{if(h.tot)h.k='x'});if(isDays)H.k.push(...nums.map(c=>({...c,k:'x'})))}
      const t=title(line);if(t&&t[1]<2&&t[0]&&!ms.length)ctxM=t;last=null;continue}
    const sid=best(words.map(c=>store(c.t)))||(words.length>1?store(words.map(c=>c.t).join('')):null);
    if(!nums.length){if(sid&&!/住所|〒/.test(line))ctxS=sid;const t=title(line);if(t&&t[0]&&t[1]<2)ctxM=t;continue}
    fresh=false;
    const rk=typed.map(h=>h.k).find(Boolean)||null,tot=typed.some(h=>/(合計|総計|小計|^計$|年計)/.test(flat(h.t))||bill&&/請求(金額|額)|支払金額/.test(flat(h.t)));
    let rm=null;const mc=typed.find(h=>h.ym||h.mo);if(mc){if(mc.ym)rm=[mc.ym,0];else{let y=rowY.y;if(y==null)y=years[0]??(mc.mo>nowM?nowY-1:nowY);else if(mc.mo<rowY.prev)y++;rowY={y,prev:mc.mo};rm=[ok(y,mc.mo),years.length?0:1]}if(mc.ym)rowY={y:+mc.ym.slice(0,4),prev:+mc.ym.slice(5)}}
    const dated=!mc&&/^(20\d\d[\/年.-])?\d{1,2}[\/月]\d{1,2}日?(\(.\))?$/.test(flat(cells[0].t)),name=words.map(c=>c.t).filter(t=>!metric(t)&&!only(t)&&!full(t)).join(' ').slice(0,60);
    if(dated)continue;const s=sid||(mc||rk||tot?ctxS:null);if(!sid&&tot&&!mc&&!ctxS)continue;
    const body=nums.filter(c=>words.length?c.x+c.w>Math.min(...words.map(w=>w.x+w.w)):true),plain=!H.k.length&&!H.m.length,use=plain&&body.length>1?[body[body.length-1]]:body;
    for(const c of use){const hm=H.m.length?near(H.m,c):null,hk=H.k.length?near(H.k,c):null;if(hm?.tot&&!mc)continue;let k=hk?hk.k:null;if(k==='x')continue;let gs=0;if(!k||k==='v'){const t=k==='v';k=rk==='x'?null:rk||base;if(!k&&t&&rk!=='x'){k='sales';gs=1}}else if(rk==='x')continue;const m=rm||(hm?.ym?[hm.ym,hm.ck]:null)||ctxM;if(!k)continue;
      if(!s){if(name.length>1&&!tot&&!/登録番号|電話|TEL|FAX|口座|銀行|〒|住所|丁目|消費税|ページ/i.test(name)&&Math.abs(num(c.t))>=(k==='rooms'?1:100)){const q=key(name)||name;(unknown.get(q)||unknown.set(q,{name,l:[]}).get(q)).l.push([m?.[0]||'',k,num(c.t)*(k==='rooms'?1:unit),m?m[1]||gs:1])}continue}
      add(s,m?.[0]||'',k,num(c.t),tot,m?m[1]||gs:1,name)}}
  // 請求書で店舗ごとの行が無いときは、請求金額を使う
  let tax=/税抜|税別/.test(ft)&&!/税込/.test(ft)?'ex':'in';
  if(bill){const rows=recs.filter(r=>!r.sumRow&&r.k===base);if(rows.length)tax='ex';else{let g=NaN;for(const re of[/ご?請求(金額|額)|税込合計|総合計/,/合計/]){for(let i=0;i<all.length&&isNaN(g);i++){const f=flat(all[i].map(c=>c.t).join(''));if(!re.test(f)||/小計|税抜|対象/.test(f))continue;const v=[...all[i],...(all[i].some(c=>isNum(c.t))?[]:all[i+1]||[])].flatMap(c=>flat(c.t).match(/\d[\d,]*/g)||[]).map(x=>+x.replace(/,/g,'')).filter(x=>x>=100);if(v.length)g=Math.max(...v)}if(!isNaN(g))break}
      const s=ctxS||all.flat().map(c=>/銀行|支店/.test(c.t)?null:store(c.t)).find(Boolean);if(!isNaN(g)){recs.length=0;tax='in';if(s)add(s,ctxM?.[0]||'',base,g,1,ctxM?ctxM[1]:1,'');else{unknown.clear();unknown.set('?',{name:fn,l:[[ctxM?.[0]||'',base,g,ctxM?ctxM[1]:1]]})}}}}
  // 同じ店舗・月・項目が何度も出たら、合計の行を優先。請求書の明細は足す。それ以外で数字が違えば「要確認」
  const out=new Map,g=new Map;for(const r of recs){const q=r.s+'|'+r.ym+'|'+r.k;(g.get(q)||g.set(q,[]).get(q)).push(r)}
  for(const[q,l]of g){const[s,ym,k]=q.split('|'),sm=l.filter(r=>r.sumRow),d=new Set(l.map(r=>r.v)).size>1;let v=sm.length?sm[sm.length-1].v:bill?l.reduce((a,r)=>a+r.v,0):d?Math.max(...l.map(r=>r.v)):l[0].v;const o=out.get(s+'|'+ym)||{store_id:s,ym,ck:0,v:{}};o.v[k]=v;if(l.some(r=>r.ck)||d&&!sm.length&&!bill||!ym||v<0)o.ck=1;out.set(s+'|'+ym,o)}
  return{recs:[...out.values()],unknown:[...unknown.values()].slice(0,80).map(u=>{const m=new Map;for(const[ym,k,v,c]of u.l){const o=m.get(ym)||{ym,v:{},ck:c};o.v[k]=bill?(o.v[k]||0)+v:Math.max(o.v[k]??-1e15,v);m.set(ym,o)}return{name:u.name,l:[...m.values()]}}),tax,chars:ft.length,daily:all.filter(r=>/^(20\d\d[\/年.-])?\d{1,2}[\/月]\d{1,2}日?(\(.\))?$/.test(flat(r[0]?.t||''))).length}};
