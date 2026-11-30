"use strict";
(()=>{
 if(globalThis.__gpnLive)return;globalThis.__gpnLive=true;
 const E=globalThis.GPN;
 const defaults={enabled:true,brand:"NABIAD",contains:"",prefixes:["013","014","015","016","017","018","019"],ps:E.patterns};
 let prefs={...defaults},host=null,shadow=null,observer=null,timer=null,last="",collapsed=false,onlyExact=false,marked=new Map();
 const C=globalThis.GPNLiveCore,history=new Map();
 let current=[],sig="",batches=0,historyMode=false,auto=false,attempts=0,waiting=null,nextAt=0,lastRequest=0,notice="Watching visible list",lastScan="",renderKey="",poll=null;
 const MAX=10,INTERVAL=20000,WAIT=12000;
 const A=globalThis.GPNShops,shop=A.identify(location.hostname,location.pathname);
 if(!shop)return;
 let learned=null,learning=false,showAll=false,scopeMode="";
 function refreshControl(){if(!A.ready(shop,document))return null;const named=A.refreshControl(document,shop);if(named)return named;if(learned&&A.iconControl(learned.element)&&A.fingerprint(learned.element)===learned.key)return learned.element;return null;}
 function pickIcon(e){const path=e.composedPath();for(const item of path){if(!(item instanceof Element)||item===document.body)continue;if(item===host)return null;if(item.matches("button,[role=button]")&&A.iconControl(item))return item;}return null;}
 document.addEventListener("click",e=>{if(!learning||!e.isTrusted||e.composedPath().includes(host))return;learning=false;const t=pickIcon(e);if(!t){notice="Not a recognized icon button; use manual refresh.";paint();return;}learned={element:t,key:A.fingerprint(t)};notice="Refresh icon linked for this page. Click Start auto to use it.";paint();},true);
 function stop(t){auto=false;waiting=null;notice=t;}
 function request(){if(document.hidden||!prefs.enabled||!current.length||waiting||!A.ready(shop,document))return false;if(Date.now()-lastRequest<INTERVAL){notice="Wait 20 seconds between refreshes.";return false;}const t=refreshControl();if(!t){stop("Stopped: refresh control unavailable.");return false;}lastRequest=Date.now();nextAt=lastRequest+INTERVAL;waiting={sig,deadline:lastRequest+WAIT};notice="Waiting for changed list…";try{t.click();}catch{stop("Stopped: refresh failed.");return false;}schedule();return true;}
 function tick(){if(document.hidden){if(auto||waiting)stop("Stopped: tab hidden.");return;}const now=Date.now();if(waiting&&now>=waiting.deadline)stop("Stopped: no changed list within 12s.");if(auto&&!waiting&&now>=nextAt){if(!current.length||!A.ready(shop,document)){stop("Stopped: no number-selection list.");return;}if(attempts>=MAX)stop("Completed 10 refresh attempts.");else if(current.some(exact))stop("Exact / brand match found.");else if(request())attempts++;}}

 const el=(tag,t,cls)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=t;if(cls)e.className=cls;return e;};
 const fmt=n=>n.slice(0,3)+" "+n.slice(3,5)+" "+n.slice(5,8)+" "+n.slice(8);
 const exact=a=>a.hits.length>0||a.tags.some(t=>t.includes("brand"));
 const golden=a=>a.tags.some(t=>["Repeated triple","Palindrome","Three pairs","4+ repeat","Sequence","Phi digit motif"].includes(t));
 const badge=count=>chrome.runtime.sendMessage({type:"GPN_LIVE_BADGE",count}).catch(()=>{});
 function clearMarks(){for(const [e,s] of marked){e.style.outline=s.outline;e.style.outlineOffset=s.offset;}marked.clear();}
 function mark(e,isExact){if(!e||marked.has(e))return;marked.set(e,{outline:e.style.outline,offset:e.style.outlineOffset});e.style.outline="2px solid "+(isExact?"#0a9a61":"#d79b25");e.style.outlineOffset="3px";}
 function makePanel(){if(host?.isConnected)return;host=el("div");host.id="gpn-live-panel";host.style.cssText="position:fixed!important;right:16px!important;bottom:16px!important;z-index:2147483646!important;width:min(390px,calc(100vw - 32px))!important;display:block!important;";shadow=host.attachShadow({mode:"closed"});const style=el("style");style.textContent=`
 :host{all:initial}*{box-sizing:border-box}.panel{background:#101e32;color:#f5f8ff;font:13px/1.45 system-ui,sans-serif;border:1px solid #38506c;border-radius:14px;box-shadow:0 12px 36px #0005;overflow:hidden}.head{padding:12px 14px;display:flex;align-items:center;gap:8px;background:#192d45}.head strong{flex:1;font-size:14px;color:#f4cd78}.head small{display:block;color:#b6c4d5;font-size:10px}.body{padding:12px;max-height:min(540px,65vh);overflow:auto}.stats{display:flex;gap:7px;margin-bottom:9px}.stats div{flex:1;background:#20344d;padding:8px;border-radius:7px;font-size:11px;color:#b9c8d9}.stats b{display:block;font-size:20px;color:white}.row{border-top:1px solid #32455c;padding:8px 0;display:flex;gap:5px;align-items:center}.info{flex:1;min-width:0}.number{font-weight:750;font-size:16px;letter-spacing:.2px;color:#f4cd78}.exact .number{color:#70edb5}.meta{font-size:10px;color:#b6c4d5;overflow-wrap:anywhere}.tag{font-size:10px;font-weight:700;color:#70edb5}button{background:#273d58;border:1px solid #47617e;color:#fff;padding:5px 8px;border-radius:6px;cursor:pointer;font:inherit;font-size:11px}button:focus-visible,input:focus-visible{outline:2px solid #f4cd78}button:hover{background:#395675}.foot{font-size:10px;color:#b6c4d5;margin:9px 0 0}.actions{display:flex;gap:5px;flex-wrap:wrap;margin:8px 0}.notice{font-size:11px;color:#f4cd78;padding:5px 0}.empty{color:#c6d2e0;padding:10px 0}label{font-size:11px;color:#c6d2e0;display:block;margin:7px 0}[hidden]{display:none!important}`;
 shadow.append(style);document.documentElement.append(host);}
 function btn(t,f){const b=el("button",t);b.type="button";b.addEventListener("click",f);return b;}
 function paint(){makePanel();const scroll=shadow.querySelector(".body")?.scrollTop||0,style=shadow.querySelector("style");shadow.replaceChildren(style);const panel=el("div",undefined,"panel"),head=el("div",undefined,"head"),title=el("strong","Golden Pattern · LIVE");title.append(el("small",A.definitions[shop].name+" · "+(scopeMode||"waiting for SIM options")));head.append(title,btn(collapsed?"Expand":"Minimize",()=>{collapsed=!collapsed;paint();}));panel.append(head);const body=el("div",undefined,"body");body.hidden=collapsed;
 const stats=el("div",undefined,"stats");for(const [label,count] of [["Current",current.length],["Exact / brand",current.filter(exact).length],["Unique seen",history.size],["Batches",batches]]){const d=el("div",label);d.append(el("b",String(count)));stats.append(d);}body.append(stats);
 body.append(el("div","Last scan: "+lastScan+" · "+notice,"notice"));const actions=el("div",undefined,"actions");
 actions.append(btn("Rescan",()=>{notice="Manual rescan";safeScan(true);}),btn(historyMode?"Current list":"History",()=>{historyMode=!historyMode;paint();}));
 if(A.ready(shop,document)&&current.length){actions.append(btn("New numbers",()=>{if(!auto&&!waiting)request();paint();}),btn(auto?"Stop auto":"Start auto",()=>{if(auto){stop("Stopped by user.");paint();return;}if(!current.length||current.some(exact)){notice=current.length?"Exact match already visible.":"Select a district first.";paint();return;}if(!refreshControl()){notice="Refresh button not identified. Use Link refresh icon or refresh manually.";paint();return;}attempts=0;auto=true;nextAt=Math.max(Date.now(),lastRequest+INTERVAL);notice="Auto: max 10, 20s apart.";tick();paint();}));}
 if(A.ready(shop,document)&&current.length&&!refreshControl())actions.append(btn(learning?"Cancel link":"Link refresh icon",()=>{learning=!learning;notice=learning?"Click the shop’s refresh ICON once. Only an icon button can be linked.":"Link cancelled.";paint();}));
 body.append(actions);const allLabel=el("label"),allCheck=el("input");allCheck.type="checkbox";allCheck.checked=showAll;allCheck.onchange=()=>{showAll=allCheck.checked;if(showAll)onlyExact=false;paint();};allLabel.append(allCheck,document.createTextNode(" Show all detected SIM numbers"));body.append(allLabel);if(auto)body.append(el("div","Auto search: "+attempts+"/"+MAX+" requests","tag"));
 const label=el("label"),check=el("input");check.type="checkbox";check.checked=onlyExact;check.onchange=()=>{onlyExact=check.checked;if(onlyExact)showAll=false;paint();};label.append(check,document.createTextNode(" Exact template / brand only"));body.append(label);
 const rows=historyMode?C.rank([...history.values()],exact):current,show=onlyExact?rows.filter(exact):showAll?rows:rows.filter(a=>exact(a)||golden(a)),liveSet=new Set(current.map(r=>r.n));
 body.append(el("div",historyMode?"History — not current stock":"Current visible list","meta"));if(!show.length)body.append(el("div",rows.length?"No matching golden pattern.":"No number detected yet.","empty"));
 for(const a of show.slice(0,100)){const row=el("div",undefined,"row"+(exact(a)?" exact":"")),info=el("div",undefined,"info");info.append(el("div",fmt(a.n),"number"),el("div",(exact(a)?"EXACT / BRAND MATCH":(golden(a)?"OTHER GOLDEN PATTERN":"NO SPECIAL PATTERN"))+(historyMode?(liveSet.has(a.n)?" · CURRENT":" · SEEN EARLIER"):""),"tag"),el("div",[...a.hits,...a.tags].join(" · ")+" · "+a.score+" pts","meta"));if(historyMode)info.append(el("div","Last seen "+new Date(a.lastSeen).toLocaleTimeString(),"meta"));const copy=btn("Copy",async()=>{try{await navigator.clipboard.writeText(a.n);copy.textContent="Copied";}catch{copy.textContent="Failed";}});row.append(info,copy);body.append(row);}
 if(show.length>100)body.append(el("div","Showing top 100 of "+show.length,"foot"));if(historyMode){body.append(btn("Copy all matches",async()=>{try{await navigator.clipboard.writeText(show.map(a=>a.n).join("\n"));notice="Copied "+show.length+" numbers";}catch{notice="Copy failed";}paint();}),btn("Clear history",()=>{history.clear();C.merge(history,current,Date.now());batches=current.length?1:0;paint();}));}
 body.append(el("p","Local rescan every 2s. History holds up to 500 distinct numbers until page reload. Auto search is opt-in on supported shops; max 10 clicks, 20s apart. No booking. Confirm stock with seller.","foot"));panel.append(body);shadow.append(panel);body.scrollTop=scroll;}
 function scan(force=false){timer=null;if(!prefs.enabled){stop("Disabled");clearMarks();host?.remove();last="";renderKey="";badge(0);return;}if(!document.body)return;
 const rows=[];let locations=new Map();
 if(A.ready(shop,document)){const detected=A.candidates(document,shop,E);locations=detected.nums;scopeMode=detected.mode;}else{scopeMode="Waiting for number selection";stop("Complete delivery selection manually.");}
 const seen=locations.keys();
 const ps=Array.isArray(prefs.ps)?prefs.ps.filter(p=>{try{E.clean(p);return true;}catch{return false;}}):E.patterns;
 for(const n of seen){if(!prefs.prefixes.includes(n.slice(0,3))||!n.includes(prefs.contains||""))continue;rows.push(E.analyze(n,ps,prefs.brand));}
 rows.sort((a,b)=>Number(exact(b))-Number(exact(a))||b.score-a.score||a.n.localeCompare(b.n));
 const key=JSON.stringify(rows),newSig=C.signature(rows),now=Date.now();
 if(rows.length&&newSig!==sig){sig=newSig;batches++;C.merge(history,rows,now);if(waiting&&sig!==waiting.sig){waiting=null;notice="New batch received.";}else if(!auto)notice="Visible list updated.";}
 current=rows;lastScan=new Date(now).toLocaleTimeString();if(auto&&rows.some(exact))stop("Exact / brand match found.");
 clearMarks();for(const a of rows){if(exact(a)||golden(a))for(const p of locations.get(a.n)||[])mark(p,exact(a));}last=key;
 tick();const rk=JSON.stringify([key,history.size,batches,notice,auto,attempts,!!waiting]);if(rk!==renderKey||force||!host?.isConnected){renderKey=rk;paint();badge(rows.filter(exact).length);}else{const status=shadow?.querySelector(".notice");if(status)status.textContent="Last scan: "+lastScan+" · "+notice;}}

 function safeScan(force=false){try{scan(force);}catch(e){stop("Scan error — try Rescan.");console.warn("Golden Pattern live scan:",e);}}
 function schedule(){clearTimeout(timer);timer=setTimeout(safeScan,250);}
 poll=setInterval(()=>{if(!document.hidden&&prefs.enabled){clearTimeout(timer);safeScan();}},2000);
 document.addEventListener("visibilitychange",()=>{if(document.hidden){if(auto||waiting)stop("Stopped: tab hidden.");}else schedule();});
 document.addEventListener("click",e=>{if(!e.isTrusted)return;const t=refreshControl();if(t&&(e.target===t||t.contains(e.target))){lastRequest=Date.now();if(auto||waiting)stop("Manual refresh detected.");notice="Waiting for manual refresh…";schedule();}},true);
 chrome.storage.local.get("livePrefs").then(x=>{prefs={...defaults,...x.livePrefs};schedule();}).catch(schedule);
 chrome.storage.onChanged.addListener((c,area)=>{if(area==="local"&&c.livePrefs){prefs={...defaults,...c.livePrefs.newValue};stop("Preferences updated.");history.clear();sig="";batches=0;renderKey="";last="";schedule();}});
 observer=new MutationObserver(records=>{if(records.some(r=>r.type==="attributes"||r.type==="characterData"||[...r.addedNodes,...r.removedNodes].some(n=>n!==host)))schedule();});observer.observe(document.body,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:["class","hidden","aria-hidden","value"]});
 window.addEventListener("pagehide",()=>{stop("Page closed");clearTimeout(timer);clearInterval(poll);observer.disconnect();clearMarks();});
})();
