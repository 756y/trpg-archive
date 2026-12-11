/* 立繪：每個角色的立繪／表情差分。只出現在角色頁，不會進圖庫、作品庫或時間線 */
'use strict';

/* ---------- 分類類型與預設位置（角色卡之後、圖庫之前） ---------- */
Object.assign(TYPES,{sprites:{name:'立繪',label:'立繪（表情差分）',unique:1}});
Object.assign(I,{dots:'<circle class="f" cx="12" cy="5" r="1.8"/><circle class="f" cx="12" cy="12" r="1.8"/><circle class="f" cx="12" cy="19" r="1.8"/>'});
(()=>{const g=DEF_TABS.indexOf('gallery');DEF_TABS.splice(g<0?DEF_TABS.length:g,0,'sprites')})();
Object.assign(NAMES,{Sprite:'這張立繪'});
Object.assign(LIST,{Sprite:d=>tabOf(d.p,d.t).items});

/* ---------- 舊資料補上「立繪」分頁（只補一次，之後刪掉不會再長回來） ---------- */
const norm2=norm;
norm=d=>{const o=norm2(d);
 if(!o.spriteTab){
  const put=list=>{if(list.some(t=>t.type==='sprites'))return;let i=list.findIndex(t=>t.type==='gallery');
   if(i<0){const j=Math.max(list.findIndex(t=>t.type==='sheet'),list.findIndex(t=>t.type==='intro'));i=j<0?list.length:j+1}
   list.splice(i,0,list===o.defaultTabs?{type:'sprites',name:TYPES.sprites.name}:newTab('sprites'))};
  o.chars.forEach(c=>put(c.tabs));
  if(Array.isArray(o.defaultTabs)&&o.defaultTabs.length)put(o.defaultTabs);
  o.spriteTab=1}
 return o};

/* ---------- 畫面 ---------- */
function cSprites(c,t){
 const items=t.items,at=`data-p="${c.id}" data-t="${t.id}"`;
 const card=s=>`<figure class="sp" data-sid="${s.id}"><div class="spi">${EDIT?grip('spg'):''}<img ${IM(s.img)} alt="${esc(c.name)}" loading="lazy" decoding="async" draggable="false" data-zoom data-group="sp${t.id}" data-cap="${esc(c.name)}"></div>
  ${E(`<span class="spw"><button type="button" class="ib sm" data-act="spMenu" aria-haspopup="menu" aria-expanded="false" aria-label="更多" title="更多">${ic('dots')}</button><div class="spm" role="menu" hidden><button type="button" role="menuitem" data-act="spMain" ${at} data-id="${s.id}">設為主圖片</button><button type="button" role="menuitem" class="dg" data-act="delSprite" ${at} data-id="${s.id}">刪除</button></div></span>`)}</figure>`;
 const body=items.length?`<div class="sps" data-sort="Sprite" ${at}>${items.map(card).join('')}</div>`:empty('還沒有立繪。',EDIT?`<button class="btn pri" data-act="addSprite" ${at}>${ic('img')}選擇圖片（可多選）</button>`:'');
 return `${EDIT?`<div class="dz" data-drop="sprite" ${at}>`:''}<div class="sec-h">${H(c,t)}${E(`<button class="btn pri" data-act="addSprite" ${at}>${ic('plus')}上傳立繪</button>`)}</div>${E('<p class="note">這裡的圖只會顯示在角色頁，不會出現在圖庫。</p>')}${body}${EDIT?'</div>':''}`}

const tab0=tabBody;
tabBody=(c,t,i)=>t.type==='sprites'?cSprites(c,t):tab0(c,t,i);

/* ---------- 上傳 ---------- */
async function addSprites(cid,tid,fs){const t=tabOf(cid,tid);if(!t)return;
 const add=[],r=await readMany(fs,2400,(u,f)=>add.push({id:uid(),img:u}));
 if(!add.length){toast('沒有可以讀取的圖片');return}
 t.items.push(...add);save();render();toast(r.bad?`已加入 ${add.length} 張，${r.bad} 個檔案無法讀取`:`已加入 ${add.length} 張立繪`)}

/* ---------- 三個點的選單 ---------- */
const closeSpm=except=>$$('.spm:not([hidden])',app).forEach(m=>{if(m===except)return;m.hidden=true;m.classList.remove('up');const b=m.previousElementSibling;if(b)b.setAttribute('aria-expanded','false')});

Object.assign(A,{
 addSprite(d){pickFiles(true,fs=>addSprites(d.p,d.t,fs))},
 spMenu(d,b){const m=b.nextElementSibling;if(!m)return;const open=m.hidden;closeSpm(open?m:null);m.hidden=!open;b.setAttribute('aria-expanded',String(open));
  if(open){m.classList.remove('up');const r=m.getBoundingClientRect();if(r.bottom>innerHeight-8)m.classList.add('up')}},
 spMain(d){const c=C(d.p),t=tabOf(d.p,d.t),s=t&&t.items.find(x=>x.id===d.id);if(!c||!s)return;
  if(c.avatar===s.img){closeSpm();toast('這張已經是主圖片');return}
  Object.assign(c,{avatar:s.img,avatarArtist:'',avatarLink:''});save();render();toast('已設為主圖片')}});

document.addEventListener('click',e=>{if(!e.target.closest('.spw')||e.target.closest('[role=menuitem]'))closeSpm()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeSpm()});

/* ---------- 拖圖片進來 ---------- */
document.addEventListener('drop',e=>{const z=e.target.closest&&e.target.closest('[data-drop="sprite"]');if(!EDIT||!z||!e.dataTransfer||!e.dataTransfer.files.length)return;
 e.preventDefault();z.classList.remove('dropping');addSprites(z.dataset.p,z.dataset.t,[...e.dataTransfer.files])});
