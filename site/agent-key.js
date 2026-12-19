/* Aurum · Agent key. A separate small wallet for an agent, made in this tab from one wallet signature (no server).
   Its limit is what you put on it: your main wallet is never exposed. Sweep it back to your main wallet at any time. */
import {createPublicClient,createWalletClient,http,defineChain,getAddress,isAddress,parseEther,parseUnits,formatEther,formatUnits,encodeFunctionData,parseAbi,keccak256,concat,toHex,hexToBytes} from 'https://cdn.jsdelivr.net/npm/viem@2.21.54/+esm';
import {privateKeyToAccount} from 'https://cdn.jsdelivr.net/npm/viem@2.21.54/accounts/+esm';
const RPC='https://rpc.mainnet.chain.robinhood.com',EXP='https://robinhoodchain.blockscout.com';
const chain=defineChain({id:4663,name:'Robinhood Chain',nativeCurrency:{name:'Ether',symbol:'ETH',decimals:18},rpcUrls:{default:{http:[RPC]}}});
const pc=createPublicClient({chain,transport:http(RPC,{timeout:20000,retryCount:2})});
const USDG='0x5fc5360d0400a0fd4f2af552add042d716f1d168',erc=parseAbi(['function balanceOf(address) view returns (uint256)','function transfer(address,uint256) returns (bool)']);
const MAXETH=parseEther('0.05'),MAXUSD=parseUnits('100',6);
const te=new TextEncoder();
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const short=a=>a.slice(0,6)+'…'+a.slice(-4);
const nice=e=>{const m=(e&&(e.shortMessage||e.message))||String(e);if(/user rejected|denied/i.test(m))return'You declined in the wallet. Nothing was sent.';if(/insufficient funds/i.test(m))return'Not enough ETH for this and the network fee.';return m.split('\n')[0].slice(0,200)};
const P=[];addEventListener('eip6963:announceProvider',e=>{if(e.detail&&e.detail.provider&&!P.find(x=>x.provider===e.detail.provider))P.push(e.detail)});dispatchEvent(new Event('eip6963:requestProvider'));
const eth=()=>{try{const o=P.find(x=>/okx/i.test(x.info&&(x.info.rdns+' '+x.info.name)));return (o&&o.provider)||window.okxwallet||window.ethereum||(P[0]&&P[0].provider)||null}catch{return null}};
const SIGN=n=>`Aurum agent key\n\nSign this only on useaurum.dev. It creates agent key #${n} inside this browser tab. It is not a transaction and costs nothing.\n\nKey #${n}`;
const st={acct:null,n:1,ag:null,pk:null,bal:null,fund:{eth:'',usd:''},prep:null,busy:false,ack:false,file:null,msg:'',kind:'',links:[]};window.__ag=st;
const IK=()=>'aurum-agent-n:'+(st.acct||'').toLowerCase();
const getN=()=>{try{return Math.max(1,parseInt(localStorage.getItem(IK())||'1',10)||1)}catch{return 1}};
const setN=n=>{try{localStorage.setItem(IK(),String(n))}catch{}};
function say(m,k=''){st.msg=m;st.kind=k;draw()}
async function ensureChain(){const id=await eth().request({method:'eth_chainId'});if(parseInt(id,16)===4663)return;
 try{await eth().request({method:'wallet_switchEthereumChain',params:[{chainId:'0x1237'}]})}catch(e){if(e.code===4902||/unrecognized|not added/i.test(e.message||''))await eth().request({method:'wallet_addEthereumChain',params:[{chainId:'0x1237',chainName:'Robinhood Chain',nativeCurrency:{name:'Ether',symbol:'ETH',decimals:18},rpcUrls:[RPC],blockExplorerUrls:[EXP]}]});else throw e}}
async function connect(){if(!eth())return say('No browser wallet found. Install a wallet extension, then reload.','err');try{const [a]=await eth().request({method:'eth_requestAccounts'});st.acct=getAddress(a);st.n=getN();say('')}catch(e){say(nice(e),'err')}}
async function unlock(){if(!st.acct)return connect();st.busy=true;say('Sign the message in your wallet. It is not a transaction.');
 try{const sig=await eth().request({method:'personal_sign',params:[toHex(te.encode(SIGN(st.n))),st.acct]});
  const pk=keccak256(concat([sig,toHex(te.encode('aurum-agent-v1|'+st.acct.toLowerCase()+'|'+st.n))]));const a=privateKeyToAccount(pk);
  st.pk=pk;st.ag=a;st.busy=false;say(`Agent key #${st.n} ready.`,'ok');bal()}catch(e){st.busy=false;say(nice(e),'err')}}
async function bal(){if(!st.ag)return;try{const [e,u,me,mu]=await Promise.all([pc.getBalance({address:st.ag.address}),pc.readContract({address:USDG,abi:erc,functionName:'balanceOf',args:[st.ag.address]}),pc.getBalance({address:st.acct}),pc.readContract({address:USDG,abi:erc,functionName:'balanceOf',args:[st.acct]})]);st.bal={e,u,me,mu};draw()}catch(e){say('Could not read balances: '+nice(e),'err')}}
async function prepFund(){const fe=st.fund.eth.trim(),fu=st.fund.usd.trim();st.prep=null;
 try{const ve=fe?parseEther(fe):0n,vu=fu?parseUnits(fu,6):0n;if(ve<0n||vu<0n||(!ve&&!vu))throw new Error('Type an amount of ETH, USDG or both.');
  if(ve>MAXETH)throw new Error('Keep an agent key small: at most 0.05 ETH here.');if(vu>MAXUSD)throw new Error('Keep an agent key small: at most 100 USDG here.');
  if(st.bal&&ve>st.bal.me)throw new Error('Your main wallet has less ETH than that.');if(st.bal&&vu>st.bal.mu)throw new Error('Your main wallet has less USDG than that.');
  st.busy=true;say('Preparing, then simulating on mainnet…');const steps=[];
  if(vu)steps.push({label:`Send ${fu} USDG to agent key #${st.n}`,to:USDG,data:encodeFunctionData({abi:erc,functionName:'transfer',args:[st.ag.address,vu]}),value:0n});
  if(ve)steps.push({label:`Send ${fe} ETH to agent key #${st.n}`,to:st.ag.address,data:'0x',value:ve});
  const gp=await pc.getGasPrice();let fee=0n;for(const s of steps){await pc.call({account:st.acct,to:s.to,data:s.data,value:s.value});fee+=(await pc.estimateGas({account:st.acct,to:s.to,data:s.data,value:s.value}))*gp}
  st.prep={steps,i:0,fee,at:Date.now()};st.busy=false;say('Simulated on mainnet. Review, then sign each step in your wallet.','ok')}
 catch(e){st.busy=false;say('Nothing was prepared: '+(e.message&&e.message.length<160?e.message:nice(e)),'err')}}
async function signFund(){const pr=st.prep;if(!pr)return;if(Date.now()-pr.at>300000){st.prep=null;return say('This step expired. Prepare it again.','err')}st.busy=true;draw();
 try{await ensureChain();while(pr.i<pr.steps.length){const s=pr.steps[pr.i];say(`Confirm in your wallet: ${s.label}`);
   const h=await eth().request({method:'eth_sendTransaction',params:[{from:st.acct,to:s.to,data:s.data,value:'0x'+s.value.toString(16)}]});st.links.push(h);window.aurRc&&aurRc('agent',4663,h);draw();
   const r=await pc.waitForTransactionReceipt({hash:h,timeout:120000});if(r.status!=='success')throw new Error('The transaction reverted on chain.');pr.i++}
  st.prep=null;st.fund={eth:'',usd:''};st.busy=false;say('Agent key funded.','ok');bal();setTimeout(bal,10000)}
 catch(e){st.busy=false;say(nice(e),'err')}}
async function sweep(){if(!st.ag||!st.bal)return;st.busy=true;say('Sweeping back to your main wallet, signed by the agent key in this tab…');
 try{const w=createWalletClient({account:st.ag,chain,transport:http(RPC)});
  const u=await pc.readContract({address:USDG,abi:erc,functionName:'balanceOf',args:[st.ag.address]});
  if(u>0n){const data=encodeFunctionData({abi:erc,functionName:'transfer',args:[st.acct,u]});await pc.call({account:st.ag.address,to:USDG,data});
   const h=await w.sendTransaction({to:USDG,data});st.links.push(h);window.aurRc&&aurRc('agent',4663,h);draw();const r=await pc.waitForTransactionReceipt({hash:h,timeout:120000});if(r.status!=='success')throw new Error('USDG sweep reverted.')}
  const e=await pc.getBalance({address:st.ag.address});let v=0n,gas=0n,gp=0n;if(e>0n){gp=(await pc.getGasPrice())*13n/10n;gas=(await pc.estimateGas({account:st.ag.address,to:st.acct,value:1n}))*12n/10n;v=e-gas*gp}
 if(v>0n){const h=await w.sendTransaction({to:st.acct,value:v,gas,gasPrice:gp});st.links.push(h);window.aurRc&&aurRc('agent',4663,h);draw();await pc.waitForTransactionReceipt({hash:h,timeout:120000})}
  st.busy=false;say(v>0n||u>0n?'Swept back to your main wallet. A tiny amount of ETH may stay behind for the fee.':'Nothing to sweep.','ok');bal();setTimeout(bal,10000)}
 catch(e){st.busy=false;say('Sweep stopped: '+nice(e),'err')}}
function saveFile(){if(!st.ack){st.ack=true;return say('Anyone with this file can spend what is on agent key #'+st.n+'. Press "Save key file" again to continue.','err')}
 st.ack=false;st.file&&URL.revokeObjectURL(st.file);
 const txt=`Aurum agent key #${st.n}\nNetwork: Robinhood Chain (chain id 4663)\nRPC: ${RPC}\nAddress: ${st.ag.address}\nPrivate key: ${st.pk}\n\nAnyone with this file can spend what is on this address. Keep only a small amount on it.\nTo empty it, open useaurum.dev/quantum, Agent key, and press Sweep back.\n`;
 st.file=URL.createObjectURL(new Blob([txt],{type:'text/plain'}));say('Click the file name below to save it, then give it only to your agent.','ok')}
async function retire(){if(st.bal&&(st.bal.e>parseEther('0.00002')||st.bal.u>0n))return say('Sweep this key back first, then make a new one.','err');
 if(!st.retireAsk){st.retireAsk=true;return say(`Press "New agent key" again. Key #${st.n} will be left empty and a new key #${st.n+1} is made.`,'err')}
 st.retireAsk=false;st.n++;setN(st.n);st.ag=null;st.pk=null;st.bal=null;st.file&&URL.revokeObjectURL(st.file);st.file=null;unlock()}
const IN="width:100%;height:50px;background:#0a0a09;border:1px solid #2e2c28;border-radius:12px;padding:10px 14px;color:var(--ink);font:18px 'IBM Plex Mono',monospace;box-sizing:border-box";
const fe=v=>Number(formatEther(v)).toFixed(6),fu=v=>Number(formatUnits(v,6)).toFixed(2);
function draw(){const el=document.getElementById('agk');if(!el)return;const b=st.bal,pr=st.prep;
 el.innerHTML=`<div class="bar"><span>${st.acct?'Wallet '+short(st.acct):'Wallet not connected'}</span><span>${st.ag?'Agent '+short(st.ag.address):'Agent key #'+st.n}</span></div>
 ${!st.acct?'<button class="btn o" data-a="connect">Connect wallet</button>':!st.ag?`<button class="btn" data-a="unlock" ${st.busy?'disabled':''}>Make agent key #${st.n} (sign, no fee)</button>`:`
 <div class="rv2"><div><span>Agent address</span><b><a class="tx" href="${EXP}/address/${st.ag.address}" target="_blank" rel="noopener">${short(st.ag.address)}</a> <button class="mx" data-a="copy">${st.copied?'Copied':'Copy'}</button></b></div>
 <div><span>On the agent key</span><b>${b?fe(b.e)+' ETH · '+fu(b.u)+' USDG':'…'}</b></div><div><span>Its limit</span><b>what you put on it</b></div></div>
 <label class="swm" style="font-size:12px;text-transform:none;letter-spacing:0">Put on the agent key (small amounts, at most 0.05 ETH and 100 USDG)</label>
 <div style="display:flex;gap:8px"><input id="ae" style="${IN}" inputmode="decimal" placeholder="ETH, e.g. 0.001" value="${esc(st.fund.eth)}" autocomplete="off"><input id="au" style="${IN}" inputmode="decimal" placeholder="USDG, e.g. 1" value="${esc(st.fund.usd)}" autocomplete="off"></div>
 <button class="btn" data-a="pfund" ${st.busy?'disabled':''}>Prepare and simulate</button>
 ${pr?`<div class="rv2">${pr.steps.map((s,i)=>`<div><span>Step ${i+1}${i<pr.i?' · done':''}</span><b>${esc(s.label)}</b></div>`).join('')}<div><span>Simulation</span><b>passed on mainnet</b></div><div><span>Network fee (est.)</span><b>${fe(pr.fee)} ETH</b></div></div><button class="btn" data-a="sfund" ${st.busy?'disabled':''}>Sign in wallet</button>`:''}
 <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn o" data-a="sweep" style="flex:1 1 140px" ${st.busy?'disabled':''}>Sweep back</button><button class="btn o" data-a="save" style="flex:1 1 140px">Save key file</button><button class="btn o" data-a="retire" style="flex:1 1 140px">New agent key</button><button class="mx" data-a="bal" style="flex:0 0 auto">Refresh</button></div>
 ${st.file?`<p class="swm"><a class="tx" href="${st.file}" download="aurum-agent-key-${st.n}.txt">aurum-agent-key-${st.n}.txt</a></p>`:''}`}
 ${st.msg?`<p class="swm ${st.kind}">${esc(st.msg)}</p>`:''}
 ${st.links.map(h=>`<p class="swm">Transaction: <a class="tx" href="${EXP}/tx/${h}" target="_blank" rel="noopener">${short(h)}</a></p>`).join('')}
 <p class="swm" style="font-size:12px">The agent key is a separate wallet made in this tab from one signature; the same signature makes the same key again, so you can always sweep it back here. Your agent can only spend what you put on it. Give the key file only to an agent you run yourself. Sign the agent text only on useaurum.dev.</p>`;
 const on=(id,f)=>{const n=el.querySelector(id);if(n)n.oninput=()=>f(n.value)};on('#ae',v=>{st.fund.eth=v;st.prep=null});on('#au',v=>{st.fund.usd=v;st.prep=null});
 el.querySelectorAll('[data-a]').forEach(x=>x.onclick=()=>({connect,unlock,pfund:prepFund,sfund:signFund,sweep,save:saveFile,retire,bal,copy:async()=>{try{await navigator.clipboard.writeText(st.ag.address);st.copied=true;draw();setTimeout(()=>{st.copied=false;draw()},2000)}catch{say('Copy was blocked. Right-click the address link and copy it.','err')}}})[x.dataset.a]())}
window.mountAgk=()=>{if(!document.getElementById('agk'))return;draw();if(!st.acct&&eth())eth().request({method:'eth_accounts'}).then(a=>{if(a&&a[0]){st.acct=getAddress(a[0]);st.n=getN();draw()}}).catch(()=>{})};
if(eth())eth().on?.('accountsChanged',a=>{const n=a&&a[0]?getAddress(a[0]):null;if(n===st.acct)return;st.acct=n;st.ag=null;st.pk=null;st.bal=null;st.prep=null;st.n=getN();draw()});
window.mountAgk();
