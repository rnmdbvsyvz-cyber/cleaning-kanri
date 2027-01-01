'use strict';
// 入口。中のデータも、あとから入力した内容も、すべて暗号化してある。正しいパスワードのときだけ、この端末の中で元に戻す
{
  const $=s=>document.querySelector(s),f=$('#gate form'),msg=f.querySelector('[role=alert]'),btn=f.querySelector('button'),pw=$('#pw'),sub=crypto.subtle,te=new TextEncoder(),td=new TextDecoder();
  const un=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u},b64=u=>{let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s)};
  const get=async n=>{const r=await fetch(n);if(!r.ok)throw Error('データを読み込めませんでした');return r.json()},wait=(p,ms)=>Promise.race([p,new Promise(r=>setTimeout(r,ms,undefined))]);
  const pair=async b=>[await sub.importKey('raw',b.slice(0,32),'AES-CBC',false,['decrypt']),await sub.importKey('raw',b.slice(32,64),{name:'HMAC',hash:'SHA-256'},false,['verify'])];
  const open=async(j,k)=>{const iv=un(j.iv),d=un(j.data),all=new Uint8Array(16+d.length);all.set(iv);all.set(d,16);return await sub.verify('HMAC',k[1],un(j.mac),all)?new Uint8Array(await sub.decrypt({name:'AES-CBC',iv},k[0],d)):null};
  const derive=async(p,j)=>{const k=await sub.importKey('raw',te.encode(p),'PBKDF2',false,['deriveBits']);return pair(new Uint8Array(await sub.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:un(j.salt),iterations:j.it},k,512)))};
  const dbP=(async()=>{try{return await window.claude?.use?.('db')??null}catch(e){return null}})();

  // GitHub版の保存先（Googleの表）。20秒ごとに、変わった分だけ読む
  const SHEET=(url,tok)=>{const call=async(c,b)=>{const r=await fetch(url,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({t:tok.o||tok.s,c,...b})}),j=await r.json();if(j.err)throw Error(j.err);return j},again=async g=>{for(let i=0;;i++)try{return await g()}catch(e){if(i>2)throw e;await new Promise(r=>setTimeout(r,1500*(i+1)))}};
    return{doc:p=>({set:v=>again(()=>call(p[0],{id:p.slice(2),v:v.v}))}),collection:c=>({onSnapshot(ok,ng){let since=0,busy=false,first=true;const go=async()=>{if(busy||(!first&&document.hidden))return;busy=true;try{const j=await(first?again(()=>call(c,{since})):call(c,{since}));since=j.n;if(first||j.d.length)await ok({docs:j.d.map(([id,v])=>({id,data:()=>({v})}))});first=false}catch(e){if(first)ng(e)}busy=false};go();setInterval(go,20000);document.addEventListener('visibilitychange',go)}})}};

  // 地図の画像。店舗のまわりだけ入れてあり、無い所は1つ粗い画像を引き伸ばして出す
  const ZS={photo:[8,9,11,13,15,16],pale:[9,11,13,15]},packs={};let mapKey=null;
  const pack=n=>packs[n]??=(async()=>{const b=await open(await get(n+'.json'),mapKey),l=new DataView(b.buffer).getUint32(0);return{b,ix:JSON.parse(td.decode(b.subarray(4,4+l))),o:4+l}})().catch(e=>{delete packs[n];throw e});
  const find=async(kind,t,x,y)=>{if(t>7&&!ZS[kind].includes(t))return;const p=await pack(kind+(t<8?0:t)),v=p.ix[`${t}/${x}/${y}`];return v&&new Blob([p.b.subarray(p.o+v[0],p.o+v[0]+v[1])],{type:kind==='photo'?'image/jpeg':'image/png'})};
  const TILE=async(e,t,x,y,hazard,photo)=>{try{if(hazard)throw 0;const kind=photo?'photo':'pale';let b=await find(kind,t,x,y);
    for(let n=1;!b&&t-n>=4;n++){const a=await find(kind,t-n,x>>n,y>>n);if(!a)continue;const im=await createImageBitmap(a),c=document.createElement('canvas'),s=256/2**n;c.width=c.height=256;c.getContext('2d').drawImage(im,(x%2**n)*s,(y%2**n)*s,s,s,0,0,256,256);im.close();b=await new Promise(r=>c.toBlob(r,'image/jpeg',.8))}
    if(!b)throw 0;const u=URL.createObjectURL(b);e.addEventListener('load',()=>URL.revokeObjectURL(u),{once:true});e.src=u}catch(x){e.onerror?.()}};

  async function start(side,base){
    const T={people:new Map(Object.entries(base.people||{})),tpl:base.tpl,logo2:base.logo2};for(const t of[...OWN,...PUB])T[t]=new Map(Object.entries(base[t]||{}));
    const gcm=async k=>k&&sub.importKey('raw',un(k).slice(0,32),'AES-GCM',false,['encrypt','decrypt']),K={o:await gcm(base.kO),s:await gcm(base.kS)};if(base.kO)mapKey=await pair(un(base.kO));
    // 保存：1件ずつ暗号化して、ページの保存場所に置く。名前も鍵に結びつけ、入れかえられないようにする
    const db=base.url?SHEET(base.url,{o:base.tO,s:base.tS}):await wait(dbP,12000);let keep=!!db,core=null;const seen={},pend={};
    const nosave=()=>{keep=false;if(!$('#nosave'))$('#app')?.insertAdjacentHTML('afterbegin','<p id="nosave">保存できない見え方で開いています。入力は、画面を閉じると消えます</p>')};
    const save=async(t,id,v)=>{core?.bump();if(!keep)return;const c=OWN.includes(t)?'o':'s',n=t+'_'+id,iv=crypto.getRandomValues(new Uint8Array(12)),d=new Uint8Array(await sub.encrypt({name:'AES-GCM',iv,additionalData:te.encode(n)},K[c],te.encode(JSON.stringify(v))));
      const e=b64(iv)+'.'+b64(d);pend[c+n]=e;try{await db.doc(c+'/'+n).set({v:e});if(pend[c+n]===e)seen[c+n]=e}catch(x){console.error(x);nosave()}if(pend[c+n]===e)delete pend[c+n]};
    const sync=c=>new Promise(done=>{db.collection(c).onSnapshot(async s=>{let ch=0;for(const d of s.docs){const e=d.data()?.v;if(typeof e!=='string'||seen[c+d.id]===e||pend[c+d.id])continue;seen[c+d.id]=e;const i=d.id.indexOf('_'),t=d.id.slice(0,i),id=d.id.slice(i+1);if(!(c==='o'?OWN:PUB).includes(t))continue;
      try{const[a,b]=e.split('.'),v=JSON.parse(td.decode(await sub.decrypt({name:'AES-GCM',iv:un(a),additionalData:te.encode(d.id)},K[c],un(b))));if(seen[c+d.id]!==e)continue;v===null?T[t].delete(id):T[t].set(id,v);ch=1}catch(x){console.warn('読めない記録を飛ばしました',d.id)}}if(ch)core?.bump();if(!s.metadata?.fromCache)done(true)},x=>{console.error(x);done(false)})});
    if(db){const r=await Promise.all((side==='o'?['o','s']:['s']).map(c=>wait(sync(c),base.url?30000:12000)));if(!r.every(Boolean))keep=false}
    core=CORE(T,save,side==='o');

    let ac=null,timers=[],h='';const ON=(o,...a)=>{const x=typeof a[2]==='object'?a[2]:{};o.addEventListener(a[0],a[1],{...x,signal:ac.signal})},EVERY=(g,ms)=>timers.push(setInterval(g,ms));
    const ROUTE={get hash(){return h?'#'+h:''},set hash(v){if(v===h)return;h=v;dispatchEvent(new Event('hashchange'))}},FETCH=(p,o)=>p==='/static/pref.json'?fetch('pref.json'):core.api(p,o);
    let store='';try{store=localStorage.getItem('store')||''}catch(e){}
    const run=(s,key='')=>{ac?.abort();timers.forEach(clearInterval);timers=[];ac=new AbortController;h=key;document.querySelectorAll('dialog,#toast').forEach(d=>d.remove());document.body.className=s==='s'?'light':'';document.body.innerHTML='<div id="app"><main></main></div>';
      const HEAD=()=>{const hd=$('#app header'),b=(t,g)=>{const e=document.createElement('button');e.className='txt sw';e.textContent=t;e.onclick=g;return e};if(s==='o')hd.insertBefore(b('現場の画面',()=>staff()),hd.lastElementChild);else{const l=document.createElement('select');l.setAttribute('aria-label','店舗');l.id='shopSel';for(const x of core.stores())l.add(new Option(x.name,x.id,false,x.id===key));l.onchange=()=>staff(l.value);hd.querySelector('h1').hidden=true;hd.prepend(l);if(side==='o')hd.prepend(b('← 経営者',()=>run('o')))}if(!keep)nosave()};
      window.APP=window['SIDE_'+s]({ON,EVERY,FETCH,TILE,ROUTE,HEAD,LOGO:base.logo,INVOICE:p=>core.invoice(p.split('/').pop())})};
    const staff=id=>{const l=core.stores();store=(l.find(x=>x.id===(id||store))||l[0]).id;try{localStorage.setItem('store',store)}catch(e){}run('s',store)};
    const st=document.createElement('link');st.rel='stylesheet';st.href='app.css';await new Promise((ok,ng)=>{st.onload=ok;st.onerror=ng;document.head.append(st)});document.head.querySelectorAll('style').forEach(s=>s.remove());
    side==='o'&&document.documentElement.dataset.side!=='s'?run('o'):staff();
  }
  f.onsubmit=async ev=>{ev.preventDefault();btn.disabled=true;msg.textContent='';btn.textContent='開いています…';
    try{const j=await get('data.json'),k=await derive(pw.value.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,''),j);let side='o',b=await open(j.o,k);if(!b){side='s';b=await open(j.s,k)}
      if(!b){msg.textContent='パスワードが違います';btn.textContent='開く';btn.disabled=false;pw.select();return}await start(side,JSON.parse(td.decode(b)))}
    catch(e){console.error(e);msg.textContent='開けませんでした。電波のよい所で、もう一度お試しください';btn.textContent='開く';btn.disabled=false}};
}
