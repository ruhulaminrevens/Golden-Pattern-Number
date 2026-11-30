"use strict";
globalThis.GPNLiveCore={
 signature(rows){return [...new Set(rows.map(r=>r.n))].sort().join("|");},
 merge(history,rows,now,limit=500){for(const r of rows){const old=history.get(r.n);history.delete(r.n);history.set(r.n,{...r,firstSeen:old?.firstSeen??now,lastSeen:now});}while(history.size>limit)history.delete(history.keys().next().value);return history;},
 rank(rows,exact){return [...rows].sort((a,b)=>Number(exact(b))-Number(exact(a))||b.score-a.score||a.n.localeCompare(b.n));}
};