// Verifies eBay push notifications. eBay signs the raw body with ECDSA P-256 / SHA-1 and puts
// base64 JSON {alg, kid, signature, digest} in x-ebay-signature. The public key is fetched by kid.
const KEY_TTL_MS=60*60*1000,MAX_CACHED_KEYS=20;
export type NotificationConfig={apiBase:string;tokenUrl:string;clientId:string;clientSecret:string};
type Fetcher=(url:string,init?:RequestInit)=>Promise<Response>;

function decodeBase64(value:string){return Uint8Array.from(atob(value),character=>character.charCodeAt(0))}

export function parseSignatureHeader(header:string|null){
  if(!header||header.length>4096)return null;
  try{
    const parsed=JSON.parse(atob(header));
    if(typeof parsed?.kid!=="string"||!/^[A-Za-z0-9-]{8,128}$/.test(parsed.kid)||typeof parsed.signature!=="string")return null;
    return{kid:parsed.kid as string,signature:decodeBase64(parsed.signature)};
  }catch{return null}
}

// eBay sends a DER signature; Web Crypto expects the two 32-byte integers joined together.
export function derToRaw(der:Uint8Array){
  if(der.length<8||der[0]!==0x30||der[1]!==der.length-2)return null;
  const raw=new Uint8Array(64);let offset=2;
  for(const end of [32,64]){
    if(der[offset]!==0x02)return null;
    const length=der[offset+1],start=offset+2;offset=start+length;
    if(!length||offset>der.length)return null;
    let integer=der.subarray(start,offset);
    while(integer.length>32&&integer[0]===0)integer=integer.subarray(1);
    if(integer.length>32)return null;
    raw.set(integer,end-integer.length);
  }
  return offset===der.length?raw:null;
}

const keyCache=new Map<string,{key:CryptoKey;expiresAt:number}>();
export function clearNotificationKeyCache(){keyCache.clear()}

async function publicKey(kid:string,config:NotificationConfig,fetcher:Fetcher){
  const cacheKey=`${config.apiBase}|${kid}`,cached=keyCache.get(cacheKey);
  if(cached&&cached.expiresAt>Date.now())return cached.key;
  const tokenResponse=await fetcher(config.tokenUrl,{method:"POST",headers:{authorization:`Basic ${btoa(`${config.clientId}:${config.clientSecret}`)}`,"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"client_credentials",scope:"https://api.ebay.com/oauth/api_scope"})});
  const token:any=await tokenResponse.json();
  if(!tokenResponse.ok||!token.access_token)throw new Error("eBay did not issue a token to look up the notification key.");
  const response=await fetcher(`${config.apiBase}/commerce/notification/v1/public_key/${encodeURIComponent(kid)}`,{headers:{authorization:`Bearer ${token.access_token}`}});
  if(response.status===400||response.status===404)return null;
  if(!response.ok)throw new Error("eBay's notification key could not be retrieved.");
  const data:any=await response.json(),spki=decodeBase64(String(data.key||"").replace(/-----(BEGIN|END) PUBLIC KEY-----/g,"").replace(/\s+/g,""));
  const key=await crypto.subtle.importKey("spki",spki,{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
  if(keyCache.size>=MAX_CACHED_KEYS)keyCache.delete(keyCache.keys().next().value!);
  keyCache.set(cacheKey,{key,expiresAt:Date.now()+KEY_TTL_MS});
  return key;
}

/** False means the notice is not from eBay. A throw means eBay could not be reached, so it should retry. */
export async function verifyNotification(body:string,header:string|null,config:NotificationConfig,fetcher:Fetcher=fetch){
  const parsed=parseSignatureHeader(header),raw=parsed&&derToRaw(parsed.signature);
  if(!parsed||!raw)return false;
  const key=await publicKey(parsed.kid,config,fetcher);
  return key?crypto.subtle.verify({name:"ECDSA",hash:"SHA-1"},key,raw,new TextEncoder().encode(body)):false;
}

/** eBay sends a notice for every closed account, so act only when it names the connected seller. */
export function namesSeller(data:any,configured:string|undefined){
  const sellers=String(configured||"").split(",").map(value=>value.trim().toLowerCase()).filter(Boolean);
  return[data?.username,data?.userId].some(value=>typeof value==="string"&&sellers.includes(value.trim().toLowerCase()));
}
