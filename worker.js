"use strict";
chrome.runtime.onMessage.addListener((m,s)=>{if(m?.type!=="GPN_LIVE_BADGE"||!s.tab?.id)return;const n=Number(m.count);if(!Number.isInteger(n)||n<0)return;chrome.action.setBadgeText({tabId:s.tab.id,text:n?String(Math.min(99,n))+(n>99?"+":""):""}).catch(()=>{});chrome.action.setBadgeBackgroundColor({tabId:s.tab.id,color:"#087c53"}).catch(()=>{});});
chrome.tabs.onUpdated.addListener((id,change)=>{if(change.status==="loading"||change.url)chrome.action.setBadgeText({tabId:id,text:""}).catch(()=>{});});
