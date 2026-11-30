"use strict";
(()=>{
 const definitions={
 gp:{name:"Grameenphone",prefixes:["013","017"],labels:["get new numbers","নতুন নম্বর পান","নতুন নম্বর নিন"]},
 bl:{name:"Banglalink",prefixes:["014","019"],labels:["load more number","load more numbers","get new numbers","আরও নম্বর"]},
 robi:{name:"Robi",prefixes:["018"],labels:["refresh","refresh numbers","get new numbers","reload","reload numbers","নতুন নম্বর"]},
 cirkle:{name:"Cirkle / Airtel",prefixes:["016"],labels:["refresh","refresh numbers","get new numbers","reload","reload numbers","রিফ্রেশ","নতুন নম্বর"]},
 tt:{name:"Teletalk",prefixes:["015"],labels:["refresh","refresh numbers","get new numbers","reload","reload numbers","রিফ্রেশ","নতুন নম্বর"]}
 };
 function identify(host,path){host=host.toLowerCase().replace(/^www\./,"");if(host==="grameenphone.com"&&/^(\/bn)?\/shop\/devices\/sim\/buy[nN]ow\//.test(path))return "gp";if(host==="d2c.banglalink.net"&&path.startsWith("/order-new-sim"))return "bl";if(host==="robi.com.bd"&&/^\/(en|bn)\/sim-services/.test(path))return "robi";if(["cirkle.digital","bd.airtel.com"].includes(host)&&/^\/(en|bn)\/sim-services/.test(path))return "cirkle";if(host==="sim.teletalk.com.bd"&&path.startsWith("/order-now/"))return "tt";return null;}
 const normalize=s=>String(s||"").trim().replace(/\s+/g," ").toLowerCase();
 function allowedText(text,key){return !!definitions[key]?.labels.includes(normalize(text));}
 function visible(e){return !!(e?.isConnected&&e.getClientRects().length&&getComputedStyle(e).visibility!=="hidden"&&getComputedStyle(e).display!=="none"&&!e.closest("[hidden],[aria-hidden=true],footer,nav,header"));}
 function ready(key,doc){return key!=="tt"||[...doc.querySelectorAll("h1,h2,h3,h4")].some(e=>visible(e)&&/^(choose sim number|suggested numbers|সিম নম্বর নির্বাচন করুন)$/i.test(normalize(e.textContent)));}
 function candidates(doc,key,E){const nums=new Map(),controls=[...doc.querySelectorAll('input[type=radio],input[type=checkbox],[role=radio],[role=checkbox]')];
 const add=(n,e)=>{if(!definitions[key].prefixes.includes(n.slice(0,3)))return;if(!nums.has(n))nums.set(n,new Set());if(e)nums.get(n).add(e);};
 for(const c of controls){if(!c.isConnected||c.disabled||c.getAttribute("aria-disabled")==="true"||c.closest("footer,header,nav,[hidden],[aria-hidden=true]"))continue;const associated=[...Array.from(c.labels||[]),c.closest("label"),c,c.parentElement,c.parentElement?.parentElement].filter(Boolean);for(const e of associated){if(!visible(e))continue;const found=E.extract(e.innerText||e.textContent||"");if(found.length===1){add(found[0],e);break;}}}
 if(nums.size)return {nums,mode:"SIM options"};
 // Only compact number-only elements; no full-body text or contact links.
 for(const e of doc.querySelectorAll("label,span,div,p,li")){if(e.children.length||!visible(e)||e.closest("a,footer,nav,header,aside,[role=contentinfo]"))continue;const t=(e.innerText||e.textContent||"").trim();const n=E.extract(t);if(n.length===1&&/^[+০-৯\d\s-]+$/.test(t))add(n[0],e);}
 return {nums,mode:"Visible number text"};
 }
 function refreshControl(doc,key){if(!key||!ready(key,doc))return null;const matches=new Set();for(const e of doc.querySelectorAll("button,a,[role=button],span,div")){if(!visible(e)||e.disabled||e.getAttribute("aria-disabled")==="true"||e.closest("footer,header,nav,aside"))continue;const text=(e.innerText||"").trim();const named=[text,e.getAttribute("aria-label"),e.getAttribute("title")].some(t=>allowedText(t,key));if(!named)continue;const t=e.closest("button,a,[role=button]")||e;if(!visible(t)||t.disabled||t.getAttribute("aria-disabled")==="true"||t.matches('input, [type=submit]')||t.closest("footer,header,nav"))continue;const tText=normalize(t.innerText);if(tText&&!allowedText(tText,key))continue;if(t.matches("a")&&t.hasAttribute("href")&&!/^(#|javascript:void\(0\);?)$/i.test(t.getAttribute("href")))continue;if(!t.matches("button,a,[role=button]")&&(!["gp","bl"].includes(key)||t.children.length>3))continue;matches.add(t);}
 // Avoid selecting an ancestor plus its child, and never choose between ambiguous controls.
 const unique=[...matches].filter(e=>![...matches].some(other=>other!==e&&e.contains(other)));return unique.length===1?unique[0]:null;
 }
 function iconControl(e){if(!e||!visible(e)||e.disabled||e.getAttribute("aria-disabled")==="true"||e.closest("footer,header,nav,aside")||e.matches('input,[type=submit],a[href]'))return false;const label=normalize([e.innerText,e.getAttribute("aria-label"),e.getAttribute("title")].filter(Boolean).join(" "));if(label&&!/^(refresh|reload|get new numbers|refresh numbers|reload numbers|রিফ্রেশ|নতুন নম্বর)(\s+(refresh|reload|refresh numbers))*$/.test(label))return false;return !!e.querySelector("svg,i,img")||!!e.matches("svg,i,img");}
 function fingerprint(e){return [e.tagName,e.id||"",e.getAttribute("role")||"",e.getAttribute("aria-label")||"",e.getAttribute("title")||"",e.getAttribute("data-testid")||"",e.getAttribute("class")||"",e.querySelector("svg")?.getAttribute("class")||""].join("|");}
 globalThis.GPNShops={definitions,identify,allowedText,ready,candidates,refreshControl,iconControl,fingerprint,visible};
})();
