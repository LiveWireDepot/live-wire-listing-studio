import assert from "node:assert/strict";
import {createSign,generateKeyPairSync} from "node:crypto";
import test,{beforeEach} from "node:test";
import {clearNotificationKeyCache,derToRaw,namesSeller,verifyNotification} from "../lib/ebay-notification.ts";

const config={apiBase:"https://api.example.test",tokenUrl:"https://api.example.test/token",clientId:"id",clientSecret:"secret"};
const kid="9936261a-7d7b-4621-a0f1-96ccb428af48",{publicKey,privateKey}=generateKeyPairSync("ec",{namedCurve:"P-256"});
const pem=publicKey.export({type:"spki",format:"pem"}).replace(/\n/g,"");
const body=JSON.stringify({metadata:{topic:"MARKETPLACE_ACCOUNT_DELETION"},notification:{notificationId:"n1",data:{username:"someone",userId:"abc"}}});
const header=(text,key=privateKey,id=kid)=>Buffer.from(JSON.stringify({alg:"ecdsa",kid:id,signature:createSign("sha1").update(text).sign(key,"base64"),digest:"SHA1"})).toString("base64");
const ebay=(status=200)=>{const calls=[];return{calls,fetcher:async url=>{calls.push(url);return url.endsWith("/token")?Response.json({access_token:"t"}):Response.json({key:pem},{status})}}};
beforeEach(()=>clearNotificationKeyCache());

test("accepts notices eBay signed, whatever the signature's DER length",async()=>{
  const {calls,fetcher}=ebay();
  for(let index=0;index<200;index++){const text=body+" ".repeat(index);assert.equal(await verifyNotification(text,header(text),config,fetcher),true)}
  assert.equal(calls.length,2,"the public key is cached");
});
test("rejects forged and altered notices",async()=>{
  const {fetcher}=ebay(),attacker=generateKeyPairSync("ec",{namedCurve:"P-256"}).privateKey;
  assert.equal(await verifyNotification(body,header(body,attacker),config,fetcher),false);
  assert.equal(await verifyNotification(body.replace("someone","seller"),header(body),config,fetcher),false);
});
test("rejects malformed signatures without calling eBay",async()=>{
  const {calls,fetcher}=ebay();
  for(const value of [null,"","anything","e30=",header(body,privateKey,"../../token"),"A".repeat(5000)])assert.equal(await verifyNotification(body,value,config,fetcher),false);
  assert.equal(calls.length,0);
  assert.equal(derToRaw(new Uint8Array([0x30,6,2,1,1,2,9,1])),null);
});
test("rejects unknown keys but asks eBay to retry when it is unavailable",async()=>{
  assert.equal(await verifyNotification(body,header(body),config,ebay(404).fetcher),false);
  await assert.rejects(verifyNotification(body,header(body),config,ebay(503).fetcher));
});
test("matches only the connected seller",()=>{
  assert.equal(namesSeller({username:"Seller",userId:"x"},"seller"),true);
  assert.equal(namesSeller({username:"other",userId:"ID9"},"seller, id9"),true);
  assert.equal(namesSeller({username:"other",userId:"x"},"seller"),false);
  assert.equal(namesSeller({},undefined),false);assert.equal(namesSeller({username:""},""),false);
});
