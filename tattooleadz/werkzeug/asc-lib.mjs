import { readFileSync } from "node:fs"; import { createSign } from "node:crypto";
const KEY = readFileSync(process.env.HOME + "/.config/tattooleadz/AuthKey_9H796DG9UH.p8", "utf8");
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
function tok(){ const now=Math.floor(Date.now()/1000); const u=b64({alg:"ES256",kid:"9H796DG9UH",typ:"JWT"})+"."+b64({iss:"a41af829-810f-4714-8da3-a80d16014147",iat:now,exp:now+1100,aud:"appstoreconnect-v1"}); return u+"."+createSign("SHA256").update(u).sign({key:KEY,dsaEncoding:"ieee-p1363"}).toString("base64url"); }
export async function api(method, path, body){ const r=await fetch("https://api.appstoreconnect.apple.com"+path,{method,headers:{Authorization:"Bearer "+tok(),"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined}); const t=await r.text(); let j={}; try{j=JSON.parse(t)}catch{}; if(r.status>=300) { console.error(method,path,r.status,t.slice(0,800)); } return {status:r.status, json:j}; }
