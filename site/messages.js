/* Aurum · Messages and Lookup. Sealed end to end with ML-KEM-768 + X25519 -> HKDF-SHA-256 -> AES-256-GCM, done in this page.
   Your messaging key is derived from one wallet signature (no transaction). Keys and messages travel as events of the
   Aurum Mailbox contract: no owner, no storage, no funds, deployed at a fixed CREATE2 address by whoever uses it first.
   Who wrote to whom, and when, is public on chain; only the content is sealed. */
import {createPublicClient,http,defineChain,encodeFunctionData,parseAbi,parseAbiItem,getAddress,isAddress,toBytes,toHex,hexToBytes} from 'https://cdn.jsdelivr.net/npm/viem@2.21.54/+esm';
import {ml_kem768} from 'https://cdn.jsdelivr.net/npm/@noble/post-quantum@0.2.1/ml-kem/+esm';
import {x25519} from 'https://cdn.jsdelivr.net/npm/@noble/curves@1.6.0/ed25519/+esm';
const RPC='https://rpc.mainnet.chain.robinhood.com',EXP='https://robinhoodchain.blockscout.com';
const chain=defineChain({id:4663,name:'Robinhood Chain',nativeCurrency:{name:'Ether',symbol:'ETH',decimals:18},rpcUrls:{default:{http:[RPC]}}});
const pc=createPublicClient({chain,transport:http(RPC,{timeout:20000,retryCount:2})});
const MAILBOX=getAddress('0xAac2e90C33C25906Aae279D71f4695b7656add4c'),DEPLOYER='0x4e59b44847b379578588920cA78FbF26c0B4956C',DEPLOY_DATA='0x0000000000000000000000000000000000000000000000000000000000000001608060405234801561001057600080fd5b5061024d806100206000396000f3fe608060405234801561001057600080fd5b50600436106100365760003560e01c8063510f6b871461003b578063c89acc8614610050575b600080fd5b61004e610049366004610145565b610063565b005b61004e61005e366004610187565b6100aa565b336001600160a01b03167f7af854acd24d0aeaeb076324cf5068408d33457397919ff329b9dc1a1cee356d838360405161009e9291906101e8565b60405180910390a25050565b336001600160a01b0316836001600160a01b03167f24cfd3ed6f64f88075a1f15540139e65963e8219cd00965c7b9ae198d4e4fc1a84846040516100ef9291906101e8565b60405180910390a3505050565b60008083601f84011261010e57600080fd5b50813567ffffffffffffffff81111561012657600080fd5b60208301915083602082850101111561013e57600080fd5b9250929050565b6000806020838503121561015857600080fd5b823567ffffffffffffffff81111561016f57600080fd5b61017b858286016100fc565b90969095509350505050565b60008060006040848603121561019c57600080fd5b83356001600160a01b03811681146101b357600080fd5b9250602084013567ffffffffffffffff8111156101cf57600080fd5b6101db868287016100fc565b9497909650939450505050565b60208152816020820152818360408301376000818301604090810191909152601f909201601f1916010191905056fea26469706673582212200a020e17ded0d138569c66e93cf34de88b341d5ce6e578ce6047b98fefa8d77964736f6c63430008180033';
const FROM=141780000n,SPAN=10000000n;
const mAbi=parseAbi(['function publishKey(bytes key)','function send(address to, bytes data)']);
const evKey=parseAbiItem('event Key(address indexed owner, bytes key)'),evMsg=parseAbiItem('event Message(address indexed to, address indexed from, bytes data)');
const PKM=new TextEncoder().encode('AURUMPK1'),MM=new TextEncoder().encode('AURUMMSG1');
const SIGN_TEXT='Aurum messages key\n\nSign this only on useaurum.dev. It creates your private messaging key inside this browser tab. It is not a transaction and costs nothing.\n\nVersion 1';
const cat=(...a)=>{const o=new Uint8Array(a.reduce((n,x)=>n+x.length,0));let p=0;for(const x of a){o.set(x,p);p+=x.length}return o};
const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const short=a=>a.slice(0,6)+'…'+a.slice(-4);
const nice=e=>{const m=(e&&(e.shortMessage||e.message))||String(e);if(/user rejected|denied/i.test(m))return'You declined in the wallet. Nothing was sent.';return m.split('\n')[0].slice(0,220)};
const P=[];addEventListener('eip6963:announceProvider',e=>{if(e.detail&&e.detail.provider&&!P.find(x=>x.provider===e.detail.provider))P.push(e.detail)});dispatchEvent(new Event('eip6963:requestProvider'));
const eth=()=>{try{const o=P.find(x=>/okx/i.test(x.info&&(x.info.rdns+' '+x.info.name)));return (o&&o.provider)||window.okxwallet||window.ethereum||(P[0]&&P[0].provider)||null}catch{return null}};
const st={acct:null,live:null,key:null,pub:null,pubBlock:null,look:'',lookRes:null,to:'',text:'',inbox:null,prep:null,busy:false,msg:'',kind:'',links:[]};window.__msg=st;
function say(m,k=''){st.msg=m;st.kind=k;draw()}
async function ensureChain(){const id=await eth().request({method:'eth_chainId'});if(parseInt(id,16)===4663)return;
 try{await eth().request({method:'wallet_switchEthereumChain',params:[{chainId:'0x1237'}]})}catch(e){if(e.code===4902||/unrecognized|not added/i.test(e.message||''))await eth().request({method:'wallet_addEthereumChain',params:[{chainId:'0x1237',chainName:'Robinhood Chain',nativeCurrency:{name:'Ether',symbol:'ETH',decimals:18},rpcUrls:[RPC],blockExplorerUrls:[EXP]}]});else throw e}}
async function connect(){if(!eth())return say('No browser wallet found. Install a wallet extension, then reload this page.','err');say('Opening your wallet…');
 try{const [a]=await eth().request({method:'eth_requestAccounts'});st.acct=getAddress(a);st.key=null;say('');status()}catch(e){say(nice(e),'err')}}
async function status(){try{st.live=!!(await pc.getBytecode({address:MAILBOX}));if(st.live&&st.acct){const k=await lookup(st.acct);st.pub=k&&k.pk;st.pubBlock=k&&k.block}draw()}catch(e){say('Could not read the chain: '+nice(e),'err')}}
async function logs(ev,args){const head=await pc.getBlockNumber();const out=[];for(let f=FROM;f<=head;f+=SPAN){const t=f+SPAN-1n<head?f+SPAN-1n:head;out.push(...await pc.getLogs({address:MAILBOX,event:ev,args,fromBlock:f,toBlock:t}))}return out}
async function lookup(addr){const L=await logs(evKey,{owner:addr});for(let i=L.length-1;i>=0;i--){const u=hexToBytes(L[i].args.key);if(u.length===8+1184+32&&eq(u.subarray(0,8),PKM))return{pk:u.subarray(8),block:L[i].blockNumber}}return null}
async function hk(ikm,info,len){const k=await crypto.subtle.importKey('raw',ikm,'HKDF',false,['deriveBits']);return new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt:new Uint8Array(32),info},k,len*8))}
async function unlock(){if(!st.acct)return connect();st.busy=true;say('Sign the message in your wallet. It is not a transaction.');
 try{const sig=await eth().request({method:'personal_sign',params:[toHex(new TextEncoder().encode(SIGN_TEXT)),st.acct]});
  const seed=await hk(hexToBytes(sig),new TextEncoder().encode('aurum-msg-key-v1|'+st.acct.toLowerCase()),96);const k=ml_kem768.keygen(seed.subarray(0,64)),xs=seed.subarray(64);
  st.key={kemSk:k.secretKey,xs,pk:cat(k.publicKey,x25519.getPublicKey(xs))};st.busy=false;
  if(st.pub&&!eq(st.pub,st.key.pk))return say('Your wallet signed differently than when your key was published, so old messages cannot be opened with this key. You can publish this key again.','err');
  say(st.pub?'Unlocked. Your key matches the published one.':'Unlocked. Publish your key so others can write to you.','ok');if(st.pub)inbox()}
 catch(e){st.busy=false;say(nice(e),'err')}}
async function derive(ss1,ss2,xPub,eph,from,to){const b=await crypto.subtle.importKey('raw',cat(ss1,ss2),'HKDF',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:new Uint8Array(32),info:cat(new TextEncoder().encode('aurum-msg-v1'),xPub,eph,toBytes(from),toBytes(to))},b,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function seal(text,pk,from,to){const {cipherText,sharedSecret}=ml_kem768.encapsulate(pk.subarray(0,1184));const xPub=pk.subarray(1184),e=crypto.getRandomValues(new Uint8Array(32)),eph=x25519.getPublicKey(e);
 const key=await derive(sharedSecret,x25519.getSharedSecret(e,xPub),xPub,eph,from,to),iv=crypto.getRandomValues(new Uint8Array(12)),head=cat(MM,cipherText,eph,iv);
 return cat(head,new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:head},key,new TextEncoder().encode(JSON.stringify({v:1,t:text})))))}
async function unseal(u,from,to){const L=MM.length;if(u.length<L+1088+32+12+16||!eq(u.subarray(0,L),MM))throw 0;const ct=u.subarray(L,L+1088),eph=u.subarray(L+1088,L+1120),iv=u.subarray(L+1120,L+1132),head=u.subarray(0,L+1132);
 const key=await derive(ml_kem768.decapsulate(ct,st.key.kemSk),x25519.getSharedSecret(st.key.xs,eph),st.key.pk.subarray(1184),eph,from,to);
 return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:head},key,u.subarray(L+1132)))).t}
async function inbox(){if(!st.key)return;st.inbox={loading:true,items:[]};draw();
 try{const L=(await logs(evMsg,{to:st.acct})).slice(-30).reverse();const items=[];
  for(const l of L){let text=null;try{text=await unseal(hexToBytes(l.args.data),getAddress(l.args.from),st.acct)}catch{}items.push({from:getAddress(l.args.from),block:l.blockNumber,tx:l.transactionHash,text})}
  const bl=await Promise.all([...new Set(items.map(i=>i.block))].map(b=>pc.getBlock({blockNumber:b}).then(x=>[b,x.timestamp])));const tm=new Map(bl);
  items.forEach(i=>i.time=new Date(Number(tm.get(i.block))*1000).toISOString().replace('T',' ').slice(0,16)+' UTC');st.inbox={items};draw()}
 catch(e){st.inbox=null;say('Could not load the inbox: '+nice(e),'err')}}
async function doLookup(){const a=st.look.trim();if(!isAddress(a))return say('Type a full 0x address.','err');st.lookRes={loading:true};draw();
 try{const k=await lookup(getAddress(a));st.lookRes=k?{ok:true,block:k.block,addr:getAddress(a)}:{ok:false,addr:getAddress(a)};draw()}catch(e){st.lookRes=null;say(nice(e),'err')}}
async function prep(kind){if(!st.acct)return connect();st.busy=true;st.prep=null;say('Preparing, then simulating on mainnet…');
 try{await ensureChain().catch(()=>{});const from=st.acct;let step;
  if(kind==='deploy')step={k:'deploy',label:'Set up the Aurum Mailbox (one time, for everyone)',to:DEPLOYER,data:DEPLOY_DATA};
  else if(kind==='publish'){if(!st.key)throw new Error('Unlock first.');step={k:'publish',label:'Publish your messaging public key',to:MAILBOX,data:encodeFunctionData({abi:mAbi,functionName:'publishKey',args:[toHex(cat(PKM,st.key.pk))]})}}
  else{const to=st.to.trim();if(!isAddress(to))throw new Error('Type the full 0x address you write to.');const text=st.text.trim();if(!text)throw new Error('Write a message first.');if(text.length>1000)throw new Error('Keep the message under 1,000 characters.');
   const k=await lookup(getAddress(to));if(!k)throw new Error('That address has not published an Aurum key yet, so it cannot read sealed messages.');
   const sealed=await seal(text,k.pk,from,getAddress(to));step={k:'send',label:`Send a sealed message to ${short(getAddress(to))}`,to:MAILBOX,data:encodeFunctionData({abi:mAbi,functionName:'send',args:[getAddress(to),toHex(sealed)]})}}
  await pc.call({account:from,to:step.to,data:step.data});const [gas,gp]=await Promise.all([pc.estimateGas({account:from,to:step.to,data:step.data}),pc.getGasPrice()]);
  st.prep={step,fee:gas*gp,at:Date.now()};st.busy=false;say('Simulated on mainnet. Review, then sign in your wallet.','ok')}
 catch(e){st.busy=false;say('Nothing was prepared: '+nice(e),'err')}}
async function sign(){const pr=st.prep;if(!pr)return;if(Date.now()-pr.at>300000){st.prep=null;return say('This step expired. Prepare it again.','err')}st.busy=true;draw();
 try{await ensureChain();say('Confirm in your wallet…');const h=await eth().request({method:'eth_sendTransaction',params:[{from:st.acct,to:pr.step.to,data:pr.step.data,value:'0x0'}]});
  st.links.push(h);window.aurRc&&aurRc(pr.step.k==='send'?'message':pr.step.k==='publish'?'key':'mailbox',4663,h);draw();const r=await pc.waitForTransactionReceipt({hash:h,timeout:120000});if(r.status!=='success')throw new Error('The transaction reverted on chain.');
  st.busy=false;st.prep=null;const k=pr.step.k;if(k==='send'){st.text='';setTimeout(inbox,6000);setTimeout(inbox,15000)}if(k==='publish'){st.pub=st.key.pk;setTimeout(inbox,800)}if(k==='deploy')st.live=true;setTimeout(status,12000);say({deploy:'Mailbox set up.',publish:'Key published. Others can now write to you.',send:'Message sent, sealed for the recipient.'}[k],'ok');status()}
 catch(e){st.busy=false;say(nice(e),'err')}}
const TA="width:100%;min-height:90px;resize:vertical;background:#0a0a09;border:1px solid #2e2c28;border-radius:12px;padding:12px;color:var(--ink);font:14px/1.5 'IBM Plex Mono',monospace;box-sizing:border-box";
const IN=TA+";min-height:0;height:44px;padding:10px 12px";
function draw(){const el=document.getElementById('msgs');if(!el)return;const pr=st.prep,L=st.lookRes,I=st.inbox;
 el.innerHTML=`<div class="bar"><span>${st.acct?'Wallet '+short(st.acct):'Wallet not connected'}</span><span>Mailbox ${st.live==null?'…':st.live?short(MAILBOX):'not set up yet'}</span></div>
 ${!st.acct?`<button class="btn o" data-a="connect">Connect wallet</button>`:st.live===false?`<p class="swm">The Aurum Mailbox is not on chain yet. Whoever sets it up first pays one small fee; it has no owner and nobody can change it.</p><button class="btn" data-a="pdeploy" ${st.busy?'disabled':''}>Prepare mailbox setup</button>`
 :!st.key?`<button class="btn" data-a="unlock" ${st.busy?'disabled':''}>Unlock messages (sign, no fee)</button>`
 :!st.pub||!(st.pub&&st.key&&eq(st.pub,st.key.pk))?`<button class="btn" data-a="ppublish" ${st.busy?'disabled':''}>Prepare: publish my key</button>`:''}
 ${pr?`<div class="rv2"><div><span>Next step</span><b>${esc(pr.step.label)}</b></div><div><span>Simulation</span><b>passed on mainnet</b></div><div><span>Network fee (est.)</span><b>${(Number(pr.fee)/1e18).toFixed(8)} ETH</b></div></div><button class="btn" data-a="sign" ${st.busy?'disabled':''}>Sign in wallet</button>`:''}
 <label class="swm" style="font-size:12px">Lookup: does an address have an Aurum key?</label><input id="mlook" style="${IN}" placeholder="0x…" value="${esc(st.look)}" autocomplete="off"><button class="btn o" data-a="lookup">Look up</button>
 ${L?L.loading?'<p class="swm">Searching…</p>':`<p class="swm ${L.ok?'ok':''}">${L.ok?`${short(L.addr)} has a key, published in block ${L.block}.`:`${short(L.addr)} has not published a key yet.`}</p>`:''}
 ${st.key&&st.pub&&eq(st.pub,st.key.pk)?`<label class="swm" style="font-size:12px">Write to</label><input id="mto" style="${IN}" placeholder="0x…" value="${esc(st.to)}" autocomplete="off">
  <textarea id="mtext" style="${TA}" maxlength="1000" placeholder="Your message. It is sealed in this page before it leaves.">${esc(st.text)}</textarea>
  <button class="btn" data-a="psend" ${st.busy?'disabled':''}>Prepare and simulate</button>
  <div class="bar"><span>Inbox</span><span><button class="mx" data-a="inbox">Refresh</button></span></div>
  ${I?I.loading?'<p class="swm">Loading…</p>':I.items.length?`<div class="rv2" style="gap:12px">${I.items.map(m=>`<div style="display:block"><span style="display:block;font-size:12px">From <a class="tx" href="${EXP}/address/${m.from}" target="_blank" rel="noopener">${short(m.from)}</a> · ${esc(m.time)}</span><b style="display:block;text-align:left;white-space:pre-wrap;word-break:break-word;font-family:inherit">${m.text==null?'<i>Could not open (sealed for another key)</i>':esc(m.text)}</b></div>`).join('')}</div>`:'<p class="swm">No messages yet.</p>':''}`:''}
 ${st.msg?`<p class="swm ${st.kind}">${esc(st.msg)}</p>`:''}
 ${st.links.map(h=>`<p class="swm">Transaction: <a class="tx" href="${EXP}/tx/${h}" target="_blank" rel="noopener">${short(h)}</a></p>`).join('')}
 <p class="swm" style="font-size:12px">Messages are sealed in this page with ML-KEM-768 + X25519 and AES-256-GCM, then stored as events of the Aurum Mailbox contract on Robinhood Chain. Only the recipient's key opens them. Who wrote to whom, and when, is public on chain. Your messaging key comes from one wallet signature: sign that text only on useaurum.dev.</p>`;
 const b=(id,f)=>{const n=el.querySelector(id);if(n)n.oninput=()=>f(n.value)};b('#mlook',v=>{st.look=v});b('#mto',v=>{st.to=v;st.prep=null});b('#mtext',v=>{st.text=v;if(st.prep&&st.prep.step.k==='send')st.prep=null});
 el.querySelectorAll('[data-a]').forEach(x=>x.onclick=()=>({connect,unlock,sign,inbox,lookup:doLookup,pdeploy:()=>prep('deploy'),ppublish:()=>prep('publish'),psend:()=>prep('send')})[x.dataset.a]())}
window.mountMsg=()=>{if(!document.getElementById('msgs'))return;draw();if(st.live==null)status();
 if(!st.acct&&eth())eth().request({method:'eth_accounts'}).then(a=>{if(a&&a[0]){st.acct=getAddress(a[0]);status()}}).catch(()=>{})};
if(eth())eth().on?.('accountsChanged',a=>{const n=a&&a[0]?getAddress(a[0]):null;if(n===st.acct)return;st.acct=n;st.key=null;st.pub=null;st.inbox=null;st.prep=null;status()});
window.mountMsg();
