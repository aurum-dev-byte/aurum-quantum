/* Aurum · Sealed files. Runs only in this page. Hybrid quantum-resistant sealing: ML-KEM-768 (FIPS 203) plus X25519,
   both secrets mixed with HKDF-SHA-256 into an AES-256-GCM key. A file is readable only with the matching secret key.
   Libraries: @noble/post-quantum and @noble/curves (audited, open source). Your secret key stays in this tab unless you save it. */
import {ml_kem768} from 'https://cdn.jsdelivr.net/npm/@noble/post-quantum@0.2.1/ml-kem/+esm';
import {x25519} from 'https://cdn.jsdelivr.net/npm/@noble/curves@1.6.0/ed25519/+esm';
const MAGIC=new TextEncoder().encode('AURUMSEAL1'),SKP='AURUM-SK1:',PKP='AURUM-PK1:',MAX=200*1024*1024;
const b64=u=>{let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode(...u.subarray(i,i+0x8000));return btoa(s)};
const unb64=s=>Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0));
const cat=(...a)=>{const o=new Uint8Array(a.reduce((n,x)=>n+x.length,0));let p=0;for(const x of a){o.set(x,p);p+=x.length}return o};
const hex=u=>[...u].map(b=>b.toString(16).padStart(2,'0')).join('');
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const size=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KB':(n/1048576).toFixed(1)+' MB';
const st={tab:'keys',sk:null,pk:null,id:'',to:'',out:[],msg:'',kind:'',busy:false};window.__seal=st;
function say(m,k=''){st.msg=m;st.kind=k;draw()}
async function kid(pk){return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',pk))).slice(0,16)}
async function fromSeed(seed){const k=ml_kem768.keygen(seed.subarray(0,64)),xs=seed.subarray(64,96);return{seed,kemSk:k.secretKey,xs,pk:cat(k.publicKey,x25519.getPublicKey(xs))}}
async function setKey(seed){const k=await fromSeed(seed);st.sk=k;st.pk=PKP+b64(k.pk);st.id=await kid(k.pk)}
async function create(){const seed=crypto.getRandomValues(new Uint8Array(96));await setKey(seed);say('New key made in this tab. Save the secret key now: without it, sealed files cannot be opened.','ok')}
function parsePk(s){s=String(s||'').trim();if(!s.startsWith(PKP))throw new Error('That is not an Aurum public key (it starts with AURUM-PK1:).');const u=unb64(s.slice(PKP.length));if(u.length!==1184+32)throw new Error('The public key has the wrong length.');return u}
async function loadSk(text){text=String(text||'').trim();const m=text.match(/AURUM-SK1:[A-Za-z0-9+/=\s]+/);if(!m)throw new Error('No Aurum secret key found (it starts with AURUM-SK1:).');const u=unb64(m[0].slice(SKP.length));if(u.length!==96)throw new Error('The secret key has the wrong length.');await setKey(u)}
async function derive(ss1,ss2,xPub,eph){const base=await crypto.subtle.importKey('raw',cat(ss1,ss2),'HKDF',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:new Uint8Array(32),info:cat(new TextEncoder().encode('aurum-seal-v1'),xPub,eph)},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function sealOne(file,pk){const kemPk=pk.subarray(0,1184),xPub=pk.subarray(1184);const {cipherText,sharedSecret}=ml_kem768.encapsulate(kemPk);
 const e=crypto.getRandomValues(new Uint8Array(32)),eph=x25519.getPublicKey(e),ss2=x25519.getSharedSecret(e,xPub);const key=await derive(sharedSecret,ss2,xPub,eph);
 const iv=crypto.getRandomValues(new Uint8Array(12)),head=cat(MAGIC,cipherText,eph,iv);const meta=new TextEncoder().encode(JSON.stringify({name:file.name,type:file.type||'',size:file.size}));
 const ml=new Uint8Array(4);new DataView(ml.buffer).setUint32(0,meta.length);const body=new Uint8Array(await file.arrayBuffer());
 const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:head},key,cat(ml,meta,body)));return new Blob([head,ct],{type:'application/octet-stream'})}
async function openOne(file){const u=new Uint8Array(await file.arrayBuffer());const L=MAGIC.length;if(u.length<L+1088+32+12+16||new TextDecoder().decode(u.subarray(0,L))!=='AURUMSEAL1')throw new Error(file.name+' is not an Aurum sealed file.');
 const ctk=u.subarray(L,L+1088),eph=u.subarray(L+1088,L+1120),iv=u.subarray(L+1120,L+1132),head=u.subarray(0,L+1132);
 const ss1=ml_kem768.decapsulate(ctk,st.sk.kemSk),ss2=x25519.getSharedSecret(st.sk.xs,eph);const key=await derive(ss1,ss2,st.sk.pk.subarray(1184),eph);
 let pt;try{pt=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:head},key,u.subarray(L+1132)))}catch{throw new Error(file.name+' was not sealed to this key, or it was changed.')}
 const ml=new DataView(pt.buffer,pt.byteOffset,4).getUint32(0),meta=JSON.parse(new TextDecoder().decode(pt.subarray(4,4+ml)));return{name:String(meta.name||'opened-file').replace(/[\\/]/g,'_'),blob:new Blob([pt.subarray(4+ml)],{type:meta.type||'application/octet-stream'})}}
function addOut(name,blob,note){st.out.push({name,url:URL.createObjectURL(blob),size:blob.size,note})}
async function doSeal(files){st.busy=true;say('Sealing…');try{const pk=st.to.trim()?parsePk(st.to):st.sk?st.sk.pk:null;if(!pk)throw new Error('Make or load a key, or paste the public key of the person you seal for.');
 for(const f of files){if(f.size>MAX)throw new Error(f.name+' is larger than 200 MB.');if(!st.to.trim()&&/^aurum-secret-key/i.test(f.name))throw new Error('That is your secret key file. Sealing it with the same key would lock it behind itself. Keep it as a plain file somewhere safe and offline.');addOut(f.name+'.aurum',await sealOne(f,pk),'sealed')}st.busy=false;say(`${files.length} file${files.length>1?'s':''} sealed. Click each name below to download it; the original files were not changed.`,'ok')}catch(e){st.busy=false;say(e.message||String(e),'err')}}
async function doOpen(files){st.busy=true;say('Opening…');try{if(!st.sk)throw new Error('Load your secret key first (Keys tab).');for(const f of files){const r=await openOne(f);addOut(r.name,r.blob,'opened')}st.busy=false;say('Opened. Click each name below to download it.','ok')}catch(e){st.busy=false;say(e.message||String(e),'err')}}
const TA="width:100%;min-height:90px;resize:vertical;background:#0a0a09;border:1px solid #2e2c28;border-radius:12px;padding:12px;color:var(--ink);font:12px/1.5 'IBM Plex Mono',monospace;box-sizing:border-box;word-break:break-all";
const FILE="display:block;border:1px dashed #3a3833;border-radius:12px;padding:18px;text-align:center;cursor:pointer;color:var(--soft);font:500 13.5px 'IBM Plex Mono',monospace;text-transform:none;letter-spacing:0";
function draw(){const el=document.getElementById('seal');if(!el)return;const T=st.tab;
 el.innerHTML=`<div class="bar"><span>${st.sk?'Key '+st.id:'No key loaded'}</span><span>ML-KEM-768 + X25519 · AES-256-GCM</span></div>
 <div class="bar slip"><span>Step</span><span><button data-t="keys" class="${T==='keys'?'on':''}">Keys</button><button data-t="seal" class="${T==='seal'?'on':''}">Seal</button><button data-t="open" class="${T==='open'?'on':''}">Open</button></span></div>
 ${T==='keys'?`${st.sk?`<label class="swm" style="font-size:12px">Your public key (share it so others can seal files for you)</label><textarea readonly style="${TA}">${esc(st.pk)}</textarea>
   <button class="btn o" data-a="copypk">Copy public key</button><button class="btn" data-a="savesk">Save secret key file</button>
   <p class="swm" style="font-size:12px">The secret key opens every file sealed to this key. Keep the saved file offline and never paste it into a chat or a website you do not trust. Aurum does not keep a copy.</p>`
  :`<button class="btn" data-a="create">Make a new key</button>`}
  <label class="swm" style="${FILE}">Load a saved secret key file<input type="file" id="skf" accept=".txt,text/plain" hidden></label>`:''}
 ${T==='seal'?`<label class="swm" style="font-size:12px">Seal for (leave empty to seal for your own key)</label><textarea id="sto" style="${TA};min-height:70px" placeholder="AURUM-PK1:…">${esc(st.to)}</textarea>
  <label class="swm" style="${FILE}">${st.busy?'Working…':'Choose files to seal (one or many)'}<input type="file" id="sf" multiple hidden></label>`:''}
 ${T==='open'?`<label class="swm" style="${FILE}">${st.busy?'Working…':'Choose .aurum files to open'}<input type="file" id="of" multiple accept=".aurum" hidden></label>`:''}
 ${st.msg?`<p class="swm ${st.kind}">${esc(st.msg)}</p>`:''}
 ${st.out.length?`<p class="swm" style="font-size:12px;margin:0">Click a name to save the file. Files listed here vanish when you close the tab.</p><div class="rv2">${st.out.map(o=>`<div><span>${esc(o.note)} · ${esc(size(o.size))}</span><b><a class="tx" href="${o.url}" download="${esc(o.name)}">${esc(o.name)}</a></b></div>`).join('')}</div><button class="btn o" data-a="clear">Clear list</button>`:''}
 <p class="swm" style="font-size:12px">Everything runs in this page; no file or key is uploaded. Sealing mixes a post-quantum key exchange (ML-KEM-768) with a classic one (X25519), so a file stays closed unless both are broken. Lose the secret key and the files cannot be opened by anyone, Aurum included.</p>`;
 el.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{st.tab=b.dataset.t;st.msg='';draw()});
 const to=el.querySelector('#sto');if(to)to.oninput=()=>{st.to=to.value};
 const sf=el.querySelector('#sf');if(sf)sf.onchange=()=>sf.files.length&&doSeal([...sf.files]);
 const of=el.querySelector('#of');if(of)of.onchange=()=>of.files.length&&doOpen([...of.files]);
 const skf=el.querySelector('#skf');if(skf)skf.onchange=async()=>{try{await loadSk(await skf.files[0].text());say('Secret key loaded in this tab.','ok')}catch(e){say(e.message,'err')}};
 el.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>({create,
  copypk:async()=>{try{await navigator.clipboard.writeText(st.pk);say('Public key copied.','ok')}catch{say('Copy was blocked. Select the key and copy it by hand.','err')}},
  savesk:()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([`Aurum secret key ${st.id}\nKeep this file private. Anyone with it can open files sealed to key ${st.id}.\n\n${SKP}${b64(st.sk.seed)}\n`],{type:'text/plain'}));a.download=`aurum-secret-key-${st.id}.txt`;document.body.append(a);a.click();a.remove();say('Secret key file saved by your browser. Store it somewhere safe and offline.','ok')},
  clear:()=>{st.out.forEach(o=>URL.revokeObjectURL(o.url));st.out=[];say('')}})[b.dataset.a]())}
window.mountSeal=()=>draw();window.mountSeal();
