function makeEngine(){
 const patterns=["AA ABC ABC","BB ABC ABC","CC ABC ABC","AA ABC CBA","BB ABC CBA","CC ABC CBA","AA AAB BAA","AA AAB AAB","BB AAB BAA","BB AAB AAB","CB AAC AAB","BC AAB AAC","AA ABB ABB","BB ABB ABB"];
 const operators={"011":"Legacy / inactive","012":"Reserved / unconfirmed","013":"Grameenphone","014":"Banglalink","015":"Teletalk","016":"Airtel / Robi","017":"Grameenphone","018":"Robi","019":"Banglalink"};
 function extract(s){return [...new Set([...String(s).replace(/[০-৯]/g,c=>String("০১২৩৪৫৬৭৮৯".indexOf(c))).matchAll(/(?<![\d+])(?:\+?88[ \t-]?)?0[ \t-]?1[ \t-]?[1-9](?:[ \t-]?\d){8}(?!\d)/g)].map(m=>m[0].replace(/\D/g,"").slice(-11)))];}
 function clean(p){const s=String(p).toUpperCase().replace(/[\s-]/g,"");if(!/^[A-D0-9]{8}$/.test(s))throw Error("Template must have 8 positions: A–D or digits.");return s;}
 function match(n,p){const s=clean(p),v=n.slice(3);if(!/^01[1-9]\d{8}$/.test(n))return false;const map={};for(let i=0;i<8;i++){const c=s[i],d=v[i];if(/\d/.test(c)){if(c!==d)return false;}else if(c in map){if(map[c]!==d)return false;}else{if(Object.values(map).includes(d))return false;map[c]=d;}}return true;}
 function generate(prefixes,ps){const out=new Set();for(const p of ps){const s=clean(p),vars=[...new Set(s.match(/[A-D]/g)||[])];function walk(m,used){if(Object.keys(m).length===vars.length){const x=s.replace(/[A-D]/g,c=>m[c]);for(const pre of prefixes)if(operators[pre])out.add(pre+x);return;}for(const d of "0123456789")if(!used.includes(d))walk({...m,[vars[Object.keys(m).length]]:d},used+d);}walk({},"");}return [...out];}
 function phoneword(s){return String(s).toUpperCase().replace(/[^A-Z]/g,"").replace(/[A-Z]/g,c=>String(["ABC","DEF","GHI","JKL","MNO","PQRS","TUV","WXYZ"].findIndex(x=>x.includes(c))+2));}
 function analyze(n,ps=patterns,brand="NABIAD"){const tail=n.slice(-6),x=n.slice(3),hits=ps.filter(p=>match(n,p)),tags=[];let score=0;function add(t,v){tags.push(t);score+=v;}
 if(hits.length)add("Exact template",40);if(tail.slice(0,3)===tail.slice(3))add("Repeated triple",25);if(tail===[...tail].reverse().join(""))add("Palindrome",25);if(/^(.)\1(.)\2(.)\3$/.test(tail))add("Three pairs",20);if(x[0]===x[1])add("Double prefix",10);if(new Set(tail).size<=2)add("Two or fewer digits",10);if(/(\d)\1{3,}/.test(x))add("4+ repeat",15);if(["012345","123456","234567","345678","456789","987654","876543","765432","654321","543210"].includes(tail))add("Sequence",25);
 const code=phoneword(brand);if(code&&x.endsWith(code))add("Exact brand code",100);else if(code.length===6&&(tail===code.slice(0,3).repeat(2)||tail===code.slice(3).repeat(2)))add("Repeated brand block",35);if(x.includes("161803"))add("Phi digit motif",5);
 return {n,hits,tags,score,operator:operators[n.slice(0,3)]||"Unknown"};}
 return {patterns,operators,extract,clean,match,generate,phoneword,analyze};
}
globalThis.GPN=makeEngine();
