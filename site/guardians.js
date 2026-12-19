/* Aurum · Guardians. Shamir secret sharing over GF(256), done in this tab. A secret is split into n shares;
   any k of them bring it back, fewer reveal nothing about it. Nothing is sent anywhere. */
(()=>{const EXP=new Uint8Array(512),LOG=new Uint8Array(256);let x=1;for(let i=0;i<255;i++){EXP[i]=x;LOG[x]=i;x^=(x<<1)^((x&0x80)?0x11b:0);x&=255}for(let i=255;i<512;i++)EXP[i]=EXP[i-255];
const mul=(a,b)=>a&&b?EXP[LOG[a]+LOG[b]]:0,div=(a,b)=>a?EXP[LOG[a]+255-LOG[b]]:0;
const te=new TextEncoder(),td=new TextDecoder('utf-8',{fatal:true});
const b64=u=>btoa(String.fromCharCode(...u)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),ub64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const hex=u=>[...u].map(v=>v.toString(16).padStart(2,'0')).join('');
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function split(secret,k,n){const s=te.encode(secret);const h=new Uint8Array(await crypto.subtle.digest('SHA-256',s)).subarray(0,4);const p=new Uint8Array(4+s.length);p.set(h);p.set(s,4);
 const id=hex(crypto.getRandomValues(new Uint8Array(4)));const ys=Array.from({length:n},()=>new Uint8Array(p.length));
 for(let j=0;j<p.length;j++){const c=crypto.getRandomValues(new Uint8Array(k));c[0]=p[j];for(let i=1;i<=n;i++){let y=0,xp=1;for(let t=0;t<k;t++){y^=mul(c[t],xp);xp=mul(xp,i)}ys[i-1][j]=y}}
 return ys.map((y,i)=>`AURUM-SHARE1:${id}:${k}:${i+1}:${b64(y)}`)}
async function combine(lines){const sh=[];for(const l of lines){const m=l.trim().match(/^AURUM-SHARE1:([0-9a-f]{8}):(\d{1,2}):(\d{1,3}):([A-Za-z0-9_-]+)$/);if(!m)continue;sh.push({id:m[1],k:+m[2],x:+m[3],y:ub64(m[4])})}
 if(!sh.length)throw new Error('No Aurum shares found. Each share starts with AURUM-SHARE1.');
 const id=sh[0].id;if(sh.some(s=>s.id!==id))throw new Error('These shares come from different splits.');const k=sh[0].k;
 const u=[...new Map(sh.map(s=>[s.x,s])).values()];if(u.length<k)throw new Error(`This secret needs ${k} different shares. You have ${u.length}.`);
 const use=u.slice(0,k),L=use[0].y.length;if(use.some(s=>s.y.length!==L||s.x<1||s.x>255))throw new Error('A share looks damaged.');
 const p=new Uint8Array(L);for(let j=0;j<L;j++){let v=0;for(let a=0;a<k;a++){let num=1,den=1;for(let b=0;b<k;b++){if(a===b)continue;num=mul(num,use[b].x);den=mul(den,use[a].x^use[b].x)}v^=mul(use[a].y[j],div(num,den))}p[j]=v}
 const s=p.subarray(4),h=new Uint8Array(await crypto.subtle.digest('SHA-256',s)).subarray(0,4);if(hex(h)!==hex(p.subarray(0,4)))throw new Error('The shares do not fit together. One may be damaged or from another split.');
 return {text:td.decode(s),k,n:u.length,id}}
window.__gd={split,combine};
const st={mode:'split',secret:'',k:2,n:3,names:[],shares:null,urls:[],rec:'',res:null,show:false,msg:'',kind:''};
const TA="width:100%;min-height:90px;resize:vertical;background:#0a0a09;border:1px solid #2e2c28;border-radius:12px;padding:12px;color:var(--ink);font:17px/1.55 'IBM Plex Mono',monospace;box-sizing:border-box";
const IN="width:100%;height:50px;background:#0a0a09;border:1px solid #2e2c28;border-radius:12px;padding:10px 14px;color:var(--ink);font:18px 'IBM Plex Mono',monospace;box-sizing:border-box";
const LB='font-size:12px;text-transform:none;letter-spacing:0';
function clearUrls(){st.urls.forEach(u=>URL.revokeObjectURL(u));st.urls=[]}
function draw(){const el=document.getElementById('guard');if(!el)return;
 el.innerHTML=`<div style="display:flex;gap:8px"><button class="btn ${st.mode==='split'?'':'o'}" data-a="msplit" style="flex:1">Split a secret</button><button class="btn ${st.mode==='rec'?'':'o'}" data-a="mrec" style="flex:1">Recover</button></div>
 ${st.mode==='split'?`<label class="swm" style="${LB}">Secret to protect (for example your Aurum sealed-files secret key, or a vault backup note)</label>
 <textarea id="gs" style="${TA};-webkit-text-security:disc" maxlength="2000" placeholder="Paste the secret. It stays in this tab." autocomplete="off" spellcheck="false">${esc(st.secret)}</textarea>
 <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="swm" style="margin:0">Any</span><select id="gk" style="${IN};width:76px">${[2,3,4,5,6,7,8,9].map(v=>`<option ${v===st.k?'selected':''}>${v}</option>`).join('')}</select><span class="swm" style="margin:0">of</span><select id="gn" style="${IN};width:76px">${[2,3,4,5,6,7,8,9,10].map(v=>`<option ${v===st.n?'selected':''}>${v}</option>`).join('')}</select><span class="swm" style="margin:0">guardians can recover it</span></div>
 ${Array.from({length:st.n},(_,i)=>`<input class="gnm" data-i="${i}" style="${IN}" placeholder="Guardian ${i+1} name (optional)" value="${esc(st.names[i]||'')}" autocomplete="off">`).join('')}
 <button class="btn" data-a="split">Create ${st.n} shares</button>
 ${st.shares?`<div class="rv2" style="gap:8px"><div><span>Split</span><b>any ${st.k} of ${st.n}</b></div>${st.shares.map((s,i)=>`<div><span>${esc(st.names[i]||'Guardian '+(i+1))}</span><b><a class="tx" href="${st.urls[i]}" download="aurum-share-${i+1}-of-${st.n}${st.names[i]?'-'+esc(st.names[i].replace(/[^A-Za-z0-9_-]/g,'')):''}.txt">Save share ${i+1}</a></b></div>`).join('')}</div>
 <p class="swm">Click each "Save share" and give one file to each guardian. Keep no full set in one place. Test a recovery before you delete the original.</p>`:''}`
 :`<label class="swm" style="${LB}">Paste the shares, one per line, or add the share files</label>
 <textarea id="gr" style="${TA}" placeholder="AURUM-SHARE1:…" spellcheck="false">${esc(st.rec)}</textarea>
 <label class="btn o" style="text-align:center;cursor:pointer">Add share files<input type="file" id="gf" multiple accept=".txt,text/plain" hidden></label>
 <button class="btn" data-a="rec">Recover secret</button>
 ${st.res?`<div class="rv2" style="gap:8px"><div><span>Recovered from</span><b>${st.res.k} shares</b></div><pre style="white-space:pre-wrap;word-break:break-all;margin:0;font:13px 'IBM Plex Mono',monospace">${st.show?esc(st.res.text):'•••••••• (hidden)'}</pre><button class="mx" data-a="show" style="align-self:flex-start;width:auto">${st.show?'Hide':'Show'}</button></div>`:''}`}
 ${st.msg?`<p class="swm ${st.kind}">${esc(st.msg)}</p>`:''}
 <p class="swm" style="font-size:12px">Shamir secret sharing in this tab: any ${st.mode==='split'?st.k:'k'} shares bring the secret back, fewer show nothing about it. Nothing is sent anywhere. Do not paste a wallet seed phrase into any website, this one included.</p>`;
 const g=id=>el.querySelector(id);
 if(g('#gs'))g('#gs').oninput=e=>{st.secret=e.target.value;if(st.shares){st.shares=null;clearUrls()}};
 if(g('#gk'))g('#gk').onchange=e=>{st.k=+e.target.value;if(st.n<st.k)st.n=st.k;st.shares=null;clearUrls();draw()};
 if(g('#gn'))g('#gn').onchange=e=>{st.n=+e.target.value;if(st.k>st.n)st.k=st.n;st.shares=null;clearUrls();draw()};
 el.querySelectorAll('.gnm').forEach(n=>n.oninput=()=>{st.names[+n.dataset.i]=n.value.slice(0,40)});
 if(g('#gr'))g('#gr').oninput=e=>{st.rec=e.target.value;st.res=null};
 if(g('#gf'))g('#gf').onchange=async e=>{for(const f of e.target.files){if(f.size<20000)st.rec+=(st.rec&&!st.rec.endsWith('\n')?'\n':'')+(await f.text()).trim()+'\n'}st.msg='';draw()};
 el.querySelectorAll('[data-a]').forEach(b=>b.onclick=async()=>{const a=b.dataset.a;
  if(a==='msplit'||a==='mrec'){st.mode=a==='msplit'?'split':'rec';st.msg='';draw();return}
  if(a==='show'){st.show=!st.show;draw();return}
  if(a==='split'){const s=st.secret.trim();if(!s){st.msg='Paste a secret first.';st.kind='err';return draw()}if(te.encode(s).length>2000){st.msg='Keep the secret under 2,000 bytes.';st.kind='err';return draw()}
   clearUrls();st.shares=await split(s,st.k,st.n);st.urls=st.shares.map(x=>URL.createObjectURL(new Blob([x+'\n'],{type:'text/plain'})));st.msg=`Created ${st.n} shares. Any ${st.k} recover the secret.`;st.kind='ok';draw();return}
  if(a==='rec'){try{st.res=await combine(st.rec.split(/\s+/));st.show=false;st.msg='Recovered. The shares fit together.';st.kind='ok'}catch(e){st.res=null;st.msg=e.message;st.kind='err'}draw()}})}
window.mountGuard=draw;draw()})();
