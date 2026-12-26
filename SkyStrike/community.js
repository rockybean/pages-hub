'use strict';
function displayCountry(code){return new Intl.DisplayNames([window.gameI18n?.language||'zh-CN'],{type:'region'}).of(code)}
function countryLabel(code){return code==='CN'||code==='TW'?'中国大陆':code?displayCountry(code)||code:'暂未识别国家'}
function locationLabel(p){const region=p.country==='TW'?'台湾省':p.region;return countryLabel(p.country)+(region?' · '+region:'')}
const baseRenderProfile=renderProfile;renderProfile=function(){baseRenderProfile();if(account)$('automaticLocation').textContent=account.locationVerified?locationLabel(account):'尚未授权设备定位'};
let viewingPlayer=null,rankScope='global',rankRequest=0,profileRequest=0;
async function showPlayer(id){if(account&&account.id===String(id).padStart(12,'0')){renderProfile();if(!profileDialog.open)profileDialog.showModal();if(!deviceLocationReady)requestDeviceLocation();return}const request=++profileRequest;$('visitorDialog').showModal();$('visitorName').textContent='正在读取…';$('visitorNumber').textContent='';$('visitorRecord').textContent='';$('visitorLocation').textContent='';$('visitorAvatar').replaceChildren();try{const data=await apiCall('players?id='+encodeURIComponent(id));if(request!==profileRequest)return;viewingPlayer=data.player;$('visitorName').textContent=viewingPlayer.name;setAvatar($('visitorAvatar'),viewingPlayer.avatar);$('visitorNumber').textContent='玩家编号 '+viewingPlayer.id;$('visitorRecord').textContent='最高得分 '+viewingPlayer.best;$('visitorLocation').textContent=locationLabel(viewingPlayer)}catch(error){$('visitorName').textContent=error.message}}
$('closeVisitor').onclick=()=>{$('visitorDialog').close();profileRequest++};window.showPlayer=showPlayer;
$('openRankings').onclick=()=>{$('rankingsDialog').showModal();setRankScope('global');if(account&&!deviceLocationReady)requestDeviceLocation()};$('closeRankings').onclick=()=>{$('rankingsDialog').close();rankRequest++};
function setRankScope(scope){rankScope=scope;for(const key of ['global','country','region'])$('rankTab'+key).setAttribute('aria-selected',key===scope);$('rankLocation').textContent=account?.locationVerified?locationLabel(account):'请授权设备定位';if(scope!=='global'&&!deviceLocationReady){$('rankingRows').replaceChildren();$('rankError').textContent='请先授权设备位置，再查看国家或地区排行榜';requestDeviceLocation().then(ok=>{if(ok)loadRankings()});return}loadRankings()}
for(const scope of ['global','country','region'])$('rankTab'+scope).onclick=()=>setRankScope(scope);
$('rankRefresh').onclick=()=>{if(rankScope!=='global'&&!deviceLocationReady)requestDeviceLocation().then(ok=>{if(ok)loadRankings()});else loadRankings()};
async function loadRankings(){const request=++rankRequest;$('rankError').textContent='正在读取排行榜…';try{const data=await apiCall('rankings?scope='+rankScope);if(request!==rankRequest)return;$('rankingRows').replaceChildren();for(const player of data.players){const row=document.createElement('button');row.className='rank-row';const rank=document.createElement('span');rank.className='rank-number';rank.textContent=player.rank;const avatar=document.createElement('span');avatar.className='avatar';setAvatar(avatar,player.avatar);const info=document.createElement('span');info.className='rank-info';const name=document.createElement('b');name.textContent=player.name;const place=document.createElement('small');place.textContent=locationLabel(player);info.append(name,place);if(player.isOfficial){const badge=document.createElement('span');badge.className='official-badge';badge.textContent='官方账号';info.append(badge)}const score=document.createElement('strong');score.textContent=player.best;row.append(rank,avatar,info,score);row.onclick=()=>showPlayer(player.id);$('rankingRows').append(row)}$('rankError').textContent=data.players.length?'':'这个范围还没有玩家';$('myRanking').textContent=account?'我的排名：'+(data.myRank?'第 '+data.myRank+' 名':'当前范围未上榜'):'登录后查看自己的排名'}catch(error){if(request===rankRequest){$('rankingRows').replaceChildren();$('rankError').textContent=error.message}}}

let deviceLocationReady=false,deviceLocationPending=false,locatedAccount=null;
async function inspectLocationEnvironment(){let permission='unknown';try{permission=(await navigator.permissions?.query({name:'geolocation'}))?.state||'unknown'}catch{}let policyAllowed=null;try{const policy=document.permissionsPolicy||document.featurePolicy;if(policy?.allowsFeature)policyAllowed=policy.allowsFeature('geolocation')}catch{}return{secure:window.isSecureContext!==false,embedded:window.self!==window.top,permission,policyAllowed}}
function showLocationDiagnostics(info,error){const text=['HTTPS: '+(info.secure?'yes':'no'),'Embedded: '+(info.embedded?'yes':'no'),'Browser permission: '+info.permission,'Page policy: '+(info.policyAllowed===null?'unknown':info.policyAllowed?'allowed':'blocked'),...(error?['Error: '+(error.code??'service'),'Detail: '+String(error.message||'').slice(0,180)]:[])].join('\n');for(const node of document.querySelectorAll('.location-diagnostics'))node.textContent=text}
function geoMessage(error,info={}){
 if(!info.secure)return '当前页面不是安全的 HTTPS 页面，浏览器无法提供设备位置。';
 if(info.policyAllowed===false)return '当前内嵌页面的宿主禁止定位。给 App 授权不能解除网页限制，请在系统浏览器打开游戏链接后重试。';
 if(error.code===1&&info.permission==='granted')return '浏览器显示位置已授权，但 App 宿主或系统仍拒绝提供位置。请确认系统定位服务开启，或在 Safari / Chrome 打开游戏后重试。';
 if(error.code===1)return info.embedded?'App 内的网页未获得定位能力，即使 App 已获授权也可能发生。请在 Safari 或 Chrome 中打开同一游戏链接，再允许该网站使用位置。':'浏览器尚未允许此网页读取位置。若已给 App 授权，请检查当前浏览器的站点位置权限；App 授权与网站授权是两层权限。';
 if(error.code===3)return '设备定位超时，请确认系统定位服务开启后重试。';
 return '设备暂时无法提供位置，请检查系统定位服务，或在 Safari / Chrome 中打开游戏重试。';
}
async function requestDeviceLocation(){
 if(deviceLocationPending)return false;if(!account){$('rankError').textContent='请先登录账号';return false}
 if(!navigator.geolocation){$('locationStatus').textContent='当前 App 或浏览器未提供网页定位，请使用系统浏览器打开游戏。';$('rankError').textContent=$('locationStatus').textContent;return false}
 deviceLocationPending=true;$('authorizeLocation').disabled=true;$('rankAuthorizeLocation').disabled=true;$('locationStatus').textContent='正在请求设备位置权限…';let info={};
 try{
  info=await inspectLocationEnvironment();showLocationDiagnostics(info);
  if(!info.secure||info.policyAllowed===false)throw {code:1,message:'Location blocked by page environment'};
  const readPosition=high=>new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:high,timeout:20000,maximumAge:high?0:60000}));
  let position=await readPosition(false);if(position.coords.accuracy>50000)position=await readPosition(true);
  const data=await apiCall('location',{latitude:position.coords.latitude,longitude:position.coords.longitude,accuracy:position.coords.accuracy,timestamp:position.timestamp});
  account=data.user;deviceLocationReady=true;locatedAccount=account.id;renderAccount();if(profileDialog.open)renderProfile();$('rankLocation').textContent=locationLabel(account);$('locationStatus').textContent='已通过设备授权定位';$('rankError').textContent='';if($('rankingsDialog').open)loadRankings();showLocationDiagnostics({...info,permission:'granted'});return true;
 }catch(error){deviceLocationReady=false;const message=typeof error.code==='number'?geoMessage(error,info):error.message;$('locationStatus').textContent=message;$('rankError').textContent=message;showLocationDiagnostics(info,error);return false}
 finally{deviceLocationPending=false;$('authorizeLocation').disabled=false;$('rankAuthorizeLocation').disabled=false}
}
$('authorizeLocation').onclick=requestDeviceLocation;$('rankAuthorizeLocation').onclick=()=>requestDeviceLocation().then(ok=>{if(ok)loadRankings()});
const originalRenderAccount=renderAccount;renderAccount=function(){if(!account){deviceLocationReady=false;locatedAccount=null}originalRenderAccount()};
const originalShowAccountProfile=$('profileTile').onclick;$('profileTile').onclick=()=>{originalShowAccountProfile();if(!deviceLocationReady)requestDeviceLocation()};
