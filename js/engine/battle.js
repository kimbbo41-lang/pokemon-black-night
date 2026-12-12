/* ─────────────────────────────────────────────────────────────────────
   배틀 엔진 — pokemon-battle-factory 에서 이식.

   규칙 코드(데미지 계산·기술 처리·특성·도구·상태이상·AI·연출)는 원본을
   그대로 사용한다. 어드벤처용으로 바꾼 것은 다음 두 가지뿐이다.

     1. 전역 LEVEL 제거 → 개체별 mon.lv
        배틀 팩토리는 양측이 같은 레벨이라 전역 변수로 충분했지만,
        어드벤처에서는 내 포켓몬과 야생 포켓몬의 레벨이 다르다.
     2. 개체값 1개 → 능력치별 6개

   바꾼 자리에는 모두 '[어드벤처 패치]' 주석을 달아두었다.
   원본: C:/kbg/pokemon-battle-factory/index.html
   ───────────────────────────────────────────────────────────────────── */

/* 이 파일이 밖에서 공급받는 것 (의존성 전수 검사로 확인한 6개)

   DATA                 js/data/data-core.js + data-mon.js
   winRound() loseGame() 전투 종료 훅 — js/game/adventure.js 가 구현한다.
                        엔진은 한쪽이 전멸하면 이 둘 중 하나를 호출하고 멈춘다.
                        (야생/트레이너 구분, 경험치, 포획, 전멸 처리는 모두 그쪽 몫)
   onFoeFainted(mon)    상대 1마리를 쓰러뜨린 직후 호출 — 경험치 지급용.
   netChoose() netSnap() netSend()
                        온라인 대전용. 이식하지 않았고 ONLINE/NET 이 항상 falsy 라
                        호출되지 않지만, 만약을 위해 빈 함수를 둔다. */
let ONLINE_STUB_NOTE = true;
function netSend(){}
function netChoose(){}
function netSnap(){ return null; }

"use strict";
/* ===== 임베드 데이터 (빌드시 주입) ===== */
/* species[dex]={ko,types[],base{hp,atk,def,spa,spd,spe}}
   moves[eng]={ko,t,p,c('p'|'s'|'x'),ac,pr,ail,ailc,heal,drain,fl,stc,crit,st[[stat,delta]],tg('self'|'foe'),cg}
   sets[]={d,m[eng],n(nature),e[ev6],g(group)} */
/* ===== 상수 ===== */
const TYPE_KR={normal:"노멀",fire:"불꽃",water:"물",electric:"전기",grass:"풀",ice:"얼음",fighting:"격투",
  poison:"독",ground:"땅",flying:"비행",psychic:"에스퍼",bug:"벌레",rock:"바위",ghost:"고스트",
  dragon:"드래곤",dark:"악",steel:"강철",fairy:"페어리"};
const TYPE_COLOR={normal:"#9099a1",fire:"#ff9c54",water:"#4d90d5",electric:"#f4d23c",grass:"#63bc5a",
  ice:"#74cec0",fighting:"#ce4265",poison:"#ab6ac8",ground:"#d97746",flying:"#8fa8dd",psychic:"#f97176",
  bug:"#90c12c",rock:"#c7b78b",ghost:"#5269ac",dragon:"#0b6dc3",dark:"#5a5366",steel:"#5a8ea1",fairy:"#ec8fe6"};
const CHART={
  normal:{rock:.5,ghost:0,steel:.5},fire:{fire:.5,water:.5,grass:2,ice:2,bug:2,rock:.5,dragon:.5,steel:2},
  water:{fire:2,water:.5,grass:.5,ground:2,rock:2,dragon:.5},electric:{water:2,electric:.5,grass:.5,ground:0,flying:2,dragon:.5},
  grass:{fire:.5,water:2,grass:.5,poison:.5,ground:2,flying:.5,bug:.5,rock:2,dragon:.5,steel:.5},
  ice:{fire:.5,water:.5,grass:2,ice:.5,ground:2,flying:2,dragon:2,steel:.5},
  fighting:{normal:2,ice:2,poison:.5,flying:.5,psychic:.5,bug:.5,rock:2,ghost:0,dark:2,steel:2,fairy:.5},
  poison:{grass:2,poison:.5,ground:.5,rock:.5,ghost:.5,steel:0,fairy:2},
  ground:{fire:2,electric:2,grass:.5,poison:2,flying:0,bug:.5,rock:2,steel:2},
  flying:{electric:.5,grass:2,fighting:2,bug:2,rock:.5,steel:.5},
  psychic:{fighting:2,poison:2,psychic:.5,dark:0,steel:.5},
  bug:{fire:.5,grass:2,fighting:.5,poison:.5,flying:.5,psychic:2,ghost:.5,dark:2,steel:.5,fairy:.5},
  rock:{fire:2,ice:2,fighting:.5,ground:.5,flying:2,bug:2,steel:.5},
  ghost:{normal:0,psychic:2,ghost:2,dark:.5},dragon:{dragon:2,steel:.5,fairy:0},
  dark:{fighting:.5,psychic:2,ghost:2,dark:.5,fairy:.5},
  steel:{fire:.5,water:.5,electric:.5,ice:2,rock:2,steel:.5,fairy:2},
  fairy:{fire:.5,fighting:2,poison:.5,dragon:2,dark:2,steel:.5}
};
const NATURE={Lonely:['atk','def'],Brave:['atk','spe'],Adamant:['atk','spa'],Naughty:['atk','spd'],
  Bold:['def','atk'],Relaxed:['def','spe'],Impish:['def','spa'],Lax:['def','spd'],
  Timid:['spe','atk'],Hasty:['spe','def'],Jolly:['spe','spa'],Naive:['spe','spd'],
  Modest:['spa','atk'],Mild:['spa','def'],Quiet:['spa','spe'],Rash:['spa','spd'],
  Calm:['spd','atk'],Gentle:['spd','def'],Sassy:['spd','spe'],Careful:['spd','spa']};
const NATURE_KR={Hardy:"노력",Lonely:"외로움",Brave:"용감",Adamant:"고집",Naughty:"장난꾸러기",
  Bold:"대담",Docile:"온순",Relaxed:"무사태평",Impish:"장난꾸러기",Lax:"촐랑",
  Timid:"겁쟁이",Hasty:"성급",Serious:"성실",Jolly:"명랑",Naive:"천진난만",
  Modest:"조심",Mild:"의젓",Quiet:"냉정",Bashful:"수줍음",Rash:"덜렁",
  Calm:"차분",Gentle:"얌전",Sassy:"건방",Careful:"신중",Quirky:"변덕"};
// 데미지 기술이면서 자신 능력이 내려가는 기술(한글명)
const SELF_LOWER=new Set(["용성군","오버히트","리프스톰","인파이트","엄청난힘","암해머","사이코부스트"]);
const RECHARGE=new Set(["파괴광선","기가임팩트","블라스트번","하이드로캐논","하드플랜트","시간의포효","암석포"]);
// 고정/특수 데미지기
const FIXED_MOVES=new Set(["나이트헤드","지구던지기","용의분노","소닉붐","분노의앞니","목숨걸기","사이코웨이브","카운터","미러코트","죽기살기","메탈버스트"]);
function fixedDamage(att,def,mo){
  switch(mo.ko){
    case "나이트헤드": case "지구던지기": return att.lv;
    case "용의분노": return 40;
    case "소닉붐": return 20;
    case "분노의앞니": return Math.max(1,Math.floor(def.hp/2));
    case "목숨걸기": case "죽기살기": return Math.max(0,def.hp-att.hp);
    case "메탈버스트": {const t=(att._tookPhys||0)+(att._tookSpec||0);return t>0?Math.floor(t*1.5):0;}
    case "사이코웨이브": return Math.max(1,Math.floor(att.lv*(0.5+Math.random())));
    case "카운터": return (att._tookPhys>0)?att._tookPhys*2:0;
    case "미러코트": return (att._tookSpec>0)?att._tookSpec*2:0;
  }
  return null;
}
const WEIGHT={"1":69,"2":130,"3":1000,"4":85,"5":190,"6":905,"7":90,"8":225,"9":855,"12":320,"15":295,"17":300,"18":395,"20":185,"22":380,"24":650,"25":60,"26":300,"27":120,"28":295,"30":200,"31":600,"33":195,"34":620,"35":75,"36":400,"37":99,"38":199,"40":120,"42":550,"43":54,"44":86,"45":186,"47":295,"48":300,"49":125,"51":333,"53":320,"54":196,"55":766,"57":320,"58":190,"59":1550,"61":200,"62":540,"64":565,"65":480,"66":195,"67":705,"68":1300,"70":64,"71":155,"72":455,"73":550,"74":200,"75":1050,"76":3000,"77":300,"78":950,"79":360,"80":785,"81":60,"82":600,"83":150,"84":392,"85":852,"86":900,"87":1200,"88":300,"89":300,"91":1325,"93":1,"94":405,"95":2100,"96":324,"97":756,"98":65,"99":600,"100":104,"101":666,"102":25,"103":1200,"104":65,"105":450,"106":498,"107":502,"108":655,"109":10,"110":95,"111":1150,"112":1200,"113":346,"114":350,"115":800,"117":250,"118":150,"119":390,"120":345,"121":800,"122":545,"123":560,"124":406,"125":300,"126":445,"127":550,"128":884,"130":2350,"131":2200,"133":65,"134":290,"135":245,"136":250,"137":365,"138":75,"139":350,"140":115,"141":405,"142":590,"143":4600,"144":554,"145":526,"146":600,"147":33,"148":165,"149":2100,"152":64,"153":158,"154":1005,"155":79,"156":190,"157":795,"158":95,"159":250,"160":888,"162":325,"164":408,"166":356,"168":335,"169":750,"170":120,"171":225,"176":32,"177":20,"178":150,"180":133,"181":615,"182":58,"184":285,"185":380,"186":339,"188":10,"189":30,"190":115,"192":85,"193":380,"195":750,"196":265,"197":270,"198":21,"199":795,"200":10,"202":285,"203":415,"205":1258,"206":140,"207":648,"208":4000,"209":78,"210":487,"211":39,"212":1180,"213":205,"214":540,"215":280,"216":88,"217":1258,"219":550,"221":558,"222":50,"223":120,"224":285,"225":160,"226":2200,"227":505,"228":108,"229":350,"230":1520,"231":335,"232":1200,"233":325,"234":712,"237":480,"238":60,"239":235,"240":214,"241":755,"242":468,"243":1780,"244":1980,"245":1870,"246":720,"247":1520,"248":2020,"252":50,"253":216,"254":522,"255":25,"256":195,"257":520,"258":76,"259":280,"260":819,"262":370,"264":325,"267":284,"269":316,"271":325,"272":550,"274":280,"275":596,"277":198,"279":280,"282":484,"284":36,"286":392,"288":465,"289":1305,"291":120,"292":12,"294":405,"295":840,"297":2538,"299":970,"301":326,"302":110,"303":115,"304":600,"305":1200,"306":3600,"308":315,"310":402,"311":42,"312":42,"313":177,"314":177,"315":20,"317":800,"318":208,"319":888,"320":1300,"321":3980,"322":240,"323":2200,"324":804,"325":306,"326":715,"327":50,"329":153,"330":820,"331":513,"332":774,"333":12,"334":206,"335":403,"336":525,"337":1680,"338":1540,"340":236,"341":115,"342":328,"343":215,"344":1080,"345":238,"346":604,"347":125,"348":682,"350":1620,"351":8,"352":220,"353":23,"354":125,"355":150,"356":306,"357":1000,"358":10,"359":470,"361":168,"362":2565,"364":876,"365":1506,"366":525,"367":270,"368":226,"369":234,"370":87,"371":421,"372":1105,"373":1026,"375":2025,"376":5500,"377":2300,"378":1750,"379":2050,"380":400,"381":600,"387":102,"388":970,"389":3100,"390":62,"391":220,"392":550,"393":52,"394":230,"395":845,"396":20,"397":155,"398":249,"399":200,"400":315,"401":22,"402":255,"403":95,"404":305,"405":420,"406":12,"407":145,"408":315,"409":1025,"410":570,"411":1495,"412":34,"413":65,"414":233,"415":55,"416":385,"417":39,"418":295,"419":335,"420":33,"421":93,"422":63,"423":299,"424":203,"425":12,"426":150,"427":55,"428":333,"429":44,"430":273,"431":39,"432":438,"433":6,"434":192,"435":380,"436":605,"437":1870,"438":150,"439":130,"440":244,"441":19,"443":205,"444":560,"445":950,"446":1050,"447":202,"448":540,"449":495,"450":3000,"451":120,"452":615,"453":230,"454":444,"455":270,"456":70,"457":240,"458":650,"459":505,"460":1355,"461":340,"462":1800,"463":1400,"464":2828,"465":1286,"466":1386,"467":680,"468":380,"469":515,"470":255,"471":259,"472":425,"473":2910,"474":340,"475":520,"476":3400,"477":1066,"478":266,"479":3,"485":4300,"486":4200,"488":856,"815":330,"861":610,"888":1100}; // 몸무게(0.1kg, PokeAPI) — 안다리걸기/풀묶기
// 조건에 따라 위력·타입이 바뀌는 기술 → 이번 사용에 쓸 기술 사본 (실패 시 {fail}, 별도 처리 완료 시 {done})
function dynMove(att,def,mo,baseName,dry){ // dry=true: AI 예측용(상태 변경 없음)
  const k=mo.ko;let p=mo.p,t=mo.t,x={};
  const dc=def&&def._charging?M(def._charging).ko:null;
  switch(k){
    case '객기': if(['brn','psn','tox','par'].includes(att.status))p*=2;break;
    case '눈사태': case '리벤지': if((att._tookPhys||0)+(att._tookSpec||0)>0)p*=2;break;
    case '보복': if(def._acted)p*=2;break;
    case '승부굳히기': if((def._tookPhys||0)+(def._tookSpec||0)>0)p*=2;break;
    case '자이로볼': p=Math.min(150,Math.floor(25*speedOf(def)/Math.max(1,speedOf(att)))+1);break;
    case '기사회생': case '바둥바둥': {const r=Math.floor(48*att.hp/att.maxHp);p=r<=1?200:r<=4?150:r<=9?100:r<=16?80:r<=32?40:20;break;}
    case '분화': p=Math.max(1,Math.floor(150*att.hp/att.maxHp));break;
    case '쥐어짜기': case '묵사발': p=1+Math.floor(120*def.hp/def.maxHp);break;
    case '소금물': if(def.hp<=def.maxHp/2)p*=2;break;
    case '혼내기': p=Math.min(200,60+20*Object.values(def.stage).reduce((a,b)=>a+Math.max(0,b),0));break;
    case '마지막수단': {const i=att.moves.indexOf(baseName);const left=i>=0?att.pp[i]-(dry?1:0):5;p=[200,80,60,50][left]||40;break;}
    case '웨더볼': if(S.weather){t={sun:'fire',rain:'water',sand:'rock',hail:'ice'}[S.weather];p=100;}break;
    case '잠깨움뺨치기': if(def.status==='slp')p*=2;break;
    case '안다리걸기': case '풀묶기': {const w=(WEIGHT[def.dex]||500)/10;p=w<10?20:w<25?40:w<50?60:w<100?80:w<200?100:120;break;}
    case '짓밟기': if(def._minimized)p*=2;break;
    case '연속자르기': {const c=att._lastExec==='연속자르기'?Math.min(2,(att._furyN||0)+1):0;if(!dry)att._furyN=c;p=40*2**c;break;}
    case '구르기': case '아이스볼': {const c=att._rollN||0;p=30*2**c*(att._curled?2:1);if(dry)break;att._rollN=c+1;
      if(att._rollN>=5){att._rollN=0;att._locked=null;}else att._locked=baseName;break;}
    case '토해내기': {const c=att._stock||0;if(!c)return {fail:'하지만 비축한 힘이 없어 실패했다!'};p=100*c;if(dry)break;att._stock=0;
      att.stage.def=Math.max(-6,att.stage.def-c);att.stage.spd=Math.max(-6,att.stage.spd-c);break;}
    case '프레젠트': {if(dry){p=52;break;}const r=Math.random();
      if(r<0.2){def.hp=Math.min(def.maxHp,def.hp+Math.floor(def.maxHp/4));sfx('heal');return {done:[`${def.ko}은(는) 선물을 받아 체력을 회복했다!`]};}
      p=r<0.6?40:r<0.9?80:120;break;}
    case '비밀의힘': x={ail:'par',ailc:30};break;
    case '바람일으키기': case '회오리': if(dc==='공중날기'||dc==='뛰어오르기')p*=2;break;
    case '지진': if(dc==='구멍파기')p*=2;break;
    case '파도타기': case '바다회오리': if(dc==='다이빙')p*=2;break;
    case '따라가때리기': if(S._pursuit)p*=2;break;
  }
  if(att._charged&&t==='electric'&&mo.c!=='x'){p*=2;if(!dry)att._charged=false;} // 충전
  if(!dry)att._lastExec=k;
  return {mo:(p!==mo.p||t!==mo.t||x.ail)?{...mo,p,t,...x}:mo};
}
// 공중날기·구멍파기·다이빙 중에도 맞힐 수 있는 기술
function hitsInvuln(chargeKo,moveKo){
  return (({'공중날기':['바람일으키기','회오리','번개','스카이어퍼'],'뛰어오르기':['바람일으키기','회오리','번개','스카이어퍼'],'구멍파기':['지진','땅가르기'],'다이빙':['파도타기','바다회오리']})[chargeKo]||[]).includes(moveKo);
}
function eatBerry(m,it,logs){
  if(it==='Sitrus Berry'){m.hp=Math.min(m.maxHp,m.hp+Math.floor(m.maxHp/4));logs.push(`${m.ko}은(는) 체력을 회복했다!`);return;}
  if(it==='Oran Berry'){m.hp=Math.min(m.maxHp,m.hp+10);logs.push(`${m.ko}은(는) 체력을 회복했다!`);return;}
  if(it==='Lansat Berry'){m._focus=true;logs.push(`${m.ko}의 급소율이 올라갔다!`);return;}
  if(it==='Lum Berry'){if(m.status||m.cnfN>0){m.status=null;m.toxN=0;m.cnfN=0;logs.push(`${m.ko}의 상태이상이 나았다!`);}return;}
  if(PINCH_BERRY[it]){const [st,dl]=PINCH_BERRY[it];changeStage(m,st,dl,logs,true);return;}
  const cure={'Cheri Berry':'par','Chesto Berry':'slp','Pecha Berry':'psn','Rawst Berry':'brn','Aspear Berry':'frz'}[it];
  if(cure&&(m.status===cure||(cure==='psn'&&m.status==='tox'))){m.status=null;m.toxN=0;logs.push(`${m.ko}의 상태이상이 나았다!`);}
  if(it==='Persim Berry'&&m.cnfN>0){m.cnfN=0;logs.push(`${m.ko}의 혼란이 풀렸다!`);}
}
// 맞힌 뒤 효과 (도구 떨구기/빼앗기/열매 먹기, 고속스핀, 잠깨움뺨치기, 변색)
function postHitEffects(att,def,mo,logs){
  const k=mo.ko;
  if(k==='탁쳐서떨구기'&&def.item&&!hasAbil(def,'sticky-hold')){logs.push(`${att.ko}은(는) ${def.ko}의 ${def.itemKo}을(를) 탁 쳐서 떨어뜨렸다!`);def.item='';def.itemKo='';def._noRecycle=true;}
  if((k==='탐내다'||k==='도둑질')&&!att.item&&def.item&&!hasAbil(def,'sticky-hold')){att.item=def.item;att.itemKo=def.itemKo;def.item='';def.itemKo='';def._noRecycle=true;logs.push(`${att.ko}은(는) ${def.ko}의 ${att.itemKo}을(를) 빼앗았다!`);}
  if((k==='벌레먹기'||k==='쪼아대기')&&/Berry$/.test(def.item||'')&&!hasAbil(def,'sticky-hold')){const it=def.item,ik=def.itemKo;def.item='';def.itemKo='';def._noRecycle=true;logs.push(`${att.ko}은(는) ${def.ko}의 ${ik}을(를) 먹어치웠다!`);eatBerry(att,it,logs);}
  if(k==='고속스핀'&&!att.fainted&&att.hp>0){const h=att===active()?S.pHaz:S.eHaz;
    if(h.sr||h.spikes||h.tspikes||att.trapped>0||att.seeded){h.sr=false;h.spikes=0;h.tspikes=0;att.trapped=0;att.seeded=false;logs.push(`${att.ko}은(는) 고속스핀으로 주변을 깨끗이 날려버렸다!`);}}
  if(k==='잠깨움뺨치기'&&def.status==='slp'&&def.hp>0){def.status=null;def.slpN=0;logs.push(`${def.ko}은(는) 잠에서 깼다!`);}
  if(hasAbil(def,'color-change')&&def.hp>0&&!mo.struggle&&!(def.types.length===1&&def.types[0]===mo.t)){def.types=[mo.t];logs.push(`${def.ko}은(는) 변색으로 ${TYPE_KR[mo.t]} 타입이 되었다!`);}
}
// 기분파: 날씨에 따라 타입·모습 변화
function syncForecast(){
  for(const m of [active(),eActive()]){if(!m||!hasAbil(m,'forecast'))continue;
    const t={sun:'fire',rain:'water',hail:'ice'}[S.weather]||'normal';
    if(m.types.length!==1||m.types[0]!==t){m.types=[t];m.spriteId={fire:10013,water:10014,ice:10015}[t]||m.dex;}}
}
// 흉내내기 원상복구
function unMimic(m){if(m&&m._mimicOrig){const o=m._mimicOrig;m.moves[o.i]=o.name;m.pp[o.i]=o.pp;m.maxpp[o.i]=o.maxpp;m._mimicOrig=null;}}
// 연속기 타수: 데이터(mo.mh=[min,max])에서 직접 결정 — 모든 연속기 커버
function multiHitCount(mo){const r=mo&&mo.mh;if(!r)return 1;if(r[0]===r[1])return r[0];const x=Math.random();return x<0.35?2:x<0.60?3:x<0.80?4:5;}
// 헛발질(크래시) 기술
const CRASH_MOVES=new Set(["무릎차기","점프킥","니킥"]);
// 공격 후 교체(피벗) 기술
const PIVOT_MOVES=new Set(["유턴","볼트체인지","퀵턴"]);
// 2턴 충전기 (솔라빔=쾌청시 즉발, 공중날기류=무적)
const CHARGE_MOVES=new Set(["솔라빔","공중날기","구멍파기","다이빙","갓버드","로켓해머","칼바람","프리즈볼트","미티어빔","불새","뛰어오르기"]);
const CHARGE_INVULN=new Set(["공중날기","구멍파기","다이빙","바운스","섀도다이브","뛰어오르기"]);
const CHARGE_MSG={"솔라빔":"빛을 모으기 시작했다!","불새":"격렬한 빛에 휩싸였다!","뛰어오르기":"높이 뛰어올랐다!","공중날기":"하늘 높이 날아올랐다!","구멍파기":"땅속으로 파고들었다!","다이빙":"물속으로 숨어들었다!","갓버드":"몸에 힘을 모으고 있다!","로켓해머":"머리를 낮췄다!","칼바람":"바람을 일으키고 있다!","프리즈볼트":"냉기를 모으고 있다!","미티어빔":"우주의 힘을 모으고 있다!"};
// 난동(2~3턴 고정 후 혼란)
const LOCK_MOVES=new Set(["역린","날뛰기","꽃잎댄스","난동부리기"]);
// 지연 공격 (2턴 뒤 착탄)
const FUTURE_MOVES=new Set(["미래예지","파멸의소원"]);
const STATUS_KR={par:"마비",slp:"잠듦",frz:"얼음",brn:"화상",psn:"독",tox:"맹독",cnf:"혼란"};
const STATUS_COLOR={par:"#c9a227",slp:"#7a6cae",frz:"#4bb3d8",brn:"#e0603a",psn:"#a45bc4",tox:"#8e2fb0",cnf:"#c77"};
// [어드벤처 패치] 전역 LEVEL 제거 — 레벨은 개체마다 다르므로 mon.lv 를 쓴다.
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const $=id=>document.getElementById(id);
const rnd=(a,b)=>Math.random()*(b-a)+a;
const chance=p=>Math.random()*100<p;
function shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function spriteURL(dex,back){return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${back?'back/':''}${dex}.png`;}
const M=eng=>DATA.moves[eng];
DATA.moves['__struggle__']={ko:'발버둥',t:'normal',p:50,c:'p',ac:100,drain:-25,struggle:1};
const METRONOME_POOL=["Earthquake","Flamethrower","Thunderbolt","Ice Beam","Close Combat","Shadow Ball","Surf","Energy Ball","Psychic","Air Slash","Stone Edge","Sludge Bomb","Dark Pulse","Focus Blast","Fire Blast","Hydro Pump","Flash Cannon","Rock Slide","Iron Head","Dragon Pulse","Bug Buzz","Aura Sphere"].filter(x=>DATA.moves[x]);
let sfx=()=>{},bgmStart=()=>{},bgmStop=()=>{};  // 오디오(하단에서 실제 구현으로 교체)
let NET=null, ONLINE=false;                      // 온라인 대전 (하단 모듈에서 초기화)
/* ===== 능력치/개체 생성 ===== */
function stageMul(st){return st>=0?(2+st)/2:2/(2-st);}
// 원작 렌탈 구간: [시작,끝(세트 번호 순서), 상대 개체값, 이름, 내 렌탈 개체값(난이도 완화: 22부터)]
// 오픈레벨 풀 = 세트 351~950 (완전진화체 150종 × 4세트) · 1단계부터 강한 완전진화체, 5라운드부터 전설 포함 전체
// Lv.50 풀 = 세트 1~350 (250종, 미진화체 포함) · 세트 번호가 커질수록 강해짐
// 세트 1~150은 150종 각 1세트, 세트 151~350은 같은 100종의 2세트씩(종족값 순) →
// 3·4단계는 그 100종을 종족값 하위/상위로 갈라 쓰고, 5라운드부터 상위 풀 전체
function buildStat(base,iv,ev,natMod,isHp,lv){
  const x=Math.floor((2*base+iv+Math.floor(ev/4))*lv/100);
  if(isHp) return x+lv+10;
  return Math.floor((x+5)*natMod);
}
function makeMon(set,iv,itemOverride){
  const sp=DATA.species[set.d];
  const nat=NATURE[set.n]||null;
  const nm=st=>nat?(nat[0]===st?1.1:nat[1]===st?0.9:1):1;
  const ev=set.e||[0,0,0,0,0,0]; // hp atk def spa spd spe
  // [어드벤처 패치] 레벨은 세트가 지닌다. 개체값은 숫자 하나(균일) 또는 6개 배열.
  const lv=set.lv||100;
  const ivA=Array.isArray(iv)?iv:[iv,iv,iv,iv,iv,iv];
  const stats={
    hp:buildStat(sp.base.hp,ivA[0],ev[0],1,true,lv),
    atk:buildStat(sp.base.atk,ivA[1],ev[1],nm('atk'),false,lv),
    def:buildStat(sp.base.def,ivA[2],ev[2],nm('def'),false,lv),
    spa:buildStat(sp.base.spa,ivA[3],ev[3],nm('spa'),false,lv),
    spd:buildStat(sp.base.spd,ivA[4],ev[4],nm('spd'),false,lv),
    spe:buildStat(sp.base.spe,ivA[5],ev[5],nm('spe'),false,lv)
  };
  const pp=set.m.map(mv=>Math.floor((M(mv).pp||5)*8/5)); // 최대 PP(포인트업 적용 상당)
  const ab=set.ability||pickAbility(sp.abs||[]);
  const it=(itemOverride!==undefined)?itemOverride:(set.it||''); // 세트 고정 도구
  return {set,iv,lv,dex:set.d,spriteId:set.sprite||set.d,ko:sp.ko,types:sp.types.slice(),origTypes:sp.types.slice(),base:sp.base,
    maxHp:stats.hp,hp:stats.hp,stats,moves:set.m.slice(),nature:set.n,
    ability:ab,abilityKo:ABKO[ab]||ab,origAbility:ab,
    item:it,itemKo:(DATA.items&&DATA.items[it])||it,origItem:it,
    pp:pp.slice(),maxpp:pp.slice(),
    fainted:false,status:null,toxN:0,slpN:0,cnfN:0,
    stage:{atk:0,def:0,spa:0,spd:0,spe:0,acc:0,eva:0},
    recharge:false,sub:0,seeded:false,protectStreak:0,_flashFire:false,_slowStart:0,_choiceLock:null,_sashUsed:false,
    aquaRing:false,ingrain:false,cursed:false,drowsy:0,attract:false,_charging:null,trapped:0,trapType:null,
    _used:new Set(),_locked:null,_lockTurns:0,_acted:false,_fakeOutOK:true,
    noSwitch:false,magnetRise:0,destinyBond:false,perish:0,foresight:false,lockOn:false,torment:false,nightmare:false,abilityOff:false,disableMove:null,disableTurns:0,_wish:0,
    taunt:0,encore:0,encoreMove:null,lastMove:null};
}
function healFull(m){m.hp=m.maxHp;m.fainted=false;m.status=null;m.toxN=0;m.slpN=0;m.cnfN=0;
  m.pp=m.maxpp.slice();m.stage={atk:0,def:0,spa:0,spd:0,spe:0,acc:0,eva:0};m.recharge=false;m.sub=0;m.seeded=false;m.protectStreak=0;
  m.ability=m.origAbility;m.abilityKo=ABKO[m.origAbility]||m.origAbility;m._flashFire=false;m._slowStart=0;
  m.item=m.origItem;m.itemKo=(DATA.items&&DATA.items[m.item])||m.item;m._choiceLock=null;m._sashUsed=false;m.types=m.origTypes.slice();
  m.aquaRing=false;m.ingrain=false;m.cursed=false;m.drowsy=0;m.attract=false;m._charging=null;m.trapped=0;
  m._used=new Set();m._locked=null;m._lockTurns=0;
  m._fakeOutOK=true;m.noSwitch=false;m.magnetRise=0;m.destinyBond=false;m.perish=0;m.foresight=false;m.lockOn=false;m.torment=false;m.nightmare=false;m.abilityOff=false;m.disableMove=null;m.disableTurns=0;m._wish=0;
  m.taunt=0;m.encore=0;m.encoreMove=null;m.lastMove=null;}
function onEnter(m){m.taunt=0;m.encore=0;m.encoreMove=null;m.lastMove=null;m.protectStreak=0;m._flashFire=false;m._choiceLock=null;m.types=m.origTypes.slice();
  m.aquaRing=false;m.ingrain=false;m.cursed=false;m.drowsy=0;m.attract=false;m._charging=null;m.trapped=0;m._loafing=false;m._used=new Set();m._locked=null;m._lockTurns=0;
  m._fakeOutOK=true;m.noSwitch=false;m.magnetRise=0;m.destinyBond=false;m.perish=0;m.foresight=false;m.lockOn=false;m.torment=false;m.nightmare=false;m.abilityOff=false;m.disableMove=null;m.disableTurns=0;
  m.stage={atk:0,def:0,spa:0,spd:0,spe:0,acc:0,eva:0};m.cnfN=0;m.sub=0;m.seeded=false;m.recharge=false; // 랭크·혼란·대타·씨뿌리기 해제
  m._flinch=false;m._protect=false;m._endure=false;m._maxGuard=false;m._tookPhys=0;m._tookSpec=0;m._acted=false;
  {const foe=S.player.includes(m)?eActive():active();if(foe&&foe!==m){foe.attract=false;foe.trapped=0;foe.noSwitch=false;}} // 건 포켓몬이 물러나면 헤롱헤롱·속박·교체 봉쇄도 풀림
  m._focus=false;m._stock=0;m._rollN=0;m._bide=null;m._furyN=0;m._lastExec=null;m._minimized=false;m._curled=false;m._imprison=false;m._magicCoat=false;unMimic(m);
  m.ability=m.origAbility;m.abilityKo=ABKO[m.origAbility]||m.origAbility;} // 교체/등장 시 해제(트레이스/리베로 원복)
const hasItem=(m,x)=>!!m&&m.item===x;
const TYPE_ITEM={"SilverPowder":"bug","Twisted Spoon":"psychic","Charcoal":"fire","Mystic Water":"water","Miracle Seed":"grass","Magnet":"electric","NeverMeltIce":"ice","Black Belt":"fighting","Poison Barb":"poison","Soft Sand":"ground","Sharp Beak":"flying","TwistedSpoon":"psychic","Silver Powder":"bug","Hard Stone":"rock","Spell Tag":"ghost","Dragon Fang":"dragon","BlackGlasses":"dark","Metal Coat":"steel","Silk Scarf":"normal","Odd Incense":"psychic","Rock Incense":"rock","Rose Incense":"grass","Sea Incense":"water","Wave Incense":"water"};
const RESIST_BERRY={"Occa Berry":"fire","Passho Berry":"water","Wacan Berry":"electric","Rindo Berry":"grass","Yache Berry":"ice","Chople Berry":"fighting","Kebia Berry":"poison","Shuca Berry":"ground","Coba Berry":"flying","Payapa Berry":"psychic","Tanga Berry":"bug","Charti Berry":"rock","Kasib Berry":"ghost","Haban Berry":"dragon","Colbur Berry":"dark","Babiri Berry":"steel","Chilan Berry":"normal"};
const PINCH_BERRY={"Liechi Berry":["atk",1],"Ganlon Berry":["def",1],"Petaya Berry":["spa",1],"Apicot Berry":["spd",1],"Salac Berry":["spe",1]};
const CHOICE_ITEM=m=>hasItem(m,'Choice Band')||hasItem(m,'Choice Specs')||hasItem(m,'Choice Scarf');
// 내던지기(Fling): 도구별 위력
const FLING_POWER={"Iron Ball":130,"Hard Stone":100,"Razor Claw":80,"Poison Barb":70,
  "Life Orb":30,"King's Rock":30,"Razor Fang":30,"Toxic Orb":30,"Flame Orb":30,"Light Ball":30,"Light Clay":30,
  "Charcoal":30,"Mystic Water":30,"Magnet":30,"Miracle Seed":30,"Black Belt":30,"Soft Sand":30,"Sharp Beak":30,
  "TwistedSpoon":30,"Silver Powder":30,"Spell Tag":30,"Dragon Fang":30,"BlackGlasses":30,"Metal Coat":30,"NeverMeltIce":30,"Silk Scarf":30,
  "Choice Band":10,"Choice Specs":10,"Choice Scarf":10,"Leftovers":10,"Focus Sash":10,"Expert Belt":10,
  "Muscle Band":10,"Wise Glasses":10,"Scope Lens":10,"Wide Lens":10,"BrightPowder":10,"Black Sludge":30};
function flingPower(item){ if(FLING_POWER[item]!=null)return FLING_POWER[item]; if(/Berry$/.test(item))return 10; return 30; }
// 내던지기 부가효과: 상대가 도구를 맞음/먹음
function applyFlingEffect(def,item,logs){
  if(item==='Flame Orb'){if(applyStatus(def,'brn'))logs.push(`${def.ko}은(는) 던져진 화염구슬에 화상을 입었다!`);return;}
  if(item==='Toxic Orb'){if(applyStatus(def,'tox'))logs.push(`${def.ko}은(는) 던져진 맹독구슬에 맹독 상태가 되었다!`);return;}
  if(item==='Light Ball'){if(applyStatus(def,'par'))logs.push(`${def.ko}은(는) 던져진 라이트볼에 마비되었다!`);return;}
  if(item==='Poison Barb'){if(applyStatus(def,'psn'))logs.push(`${def.ko}은(는) 던져진 독바늘에 중독되었다!`);return;}
  if(item==="King's Rock"||item==='Razor Fang'){if(!hasAbil(def,'inner-focus'))def._flinch=true;logs.push(`${def.ko}은(는) 풀이 죽었다!`);return;}
  if(item==='Sitrus Berry'){if(def.hp<def.maxHp){def.hp=Math.min(def.maxHp,def.hp+Math.floor(def.maxHp/4));logs.push(`${def.ko}은(는) 던져진 자뭉열매를 먹고 회복했다!`);}return;}
  if(item==='Lum Berry'){if(def.status||def.cnfN>0){def.status=null;def.toxN=0;def.cnfN=0;logs.push(`${def.ko}은(는) 던져진 리샘열매로 상태이상이 나았다!`);}return;}
  if(PINCH_BERRY[item]){const [st,dl]=PINCH_BERRY[item];changeStage(def,st,dl,logs,true);return;}
  if(item==='Black Sludge'&&!def.types.includes('poison')&&!hasAbil(def,'magic-guard')){def.hp=Math.max(0,def.hp-Math.floor(def.maxHp/8));logs.push(`${def.ko}은(는) 던져진 검은해감에 데미지를 입었다!`);return;}
}
// 피격/턴 종료 후 나무열매 발동
function checkBerries(m,logs){
  if(!m||m.fainted||m.hp<=0||!m.item)return;
  if(m.item==='White Herb'&&Object.values(m.stage).some(v=>v<0)){for(const k in m.stage)if(m.stage[k]<0)m.stage[k]=0;logs.push(`${m.ko}은(는) 하양허브로 떨어진 능력을 되돌렸다!`);m.item='';return;}
  if(m.item==='Mental Herb'&&m.attract){m.attract=false;logs.push(`${m.ko}은(는) 멘탈허브로 헤롱헤롱에서 벗어났다!`);m.item='';return;}
  if(m.item==='Lansat Berry'&&m.hp<=m.maxHp/4&&!m._focus){m._focus=true;logs.push(`${m.ko}은(는) 랑사열매로 급소율이 올라갔다!`);m.item='';return;}
  if(m.item==='Sitrus Berry'&&m.hp<=m.maxHp/2){m.hp=Math.min(m.maxHp,m.hp+Math.floor(m.maxHp/4));logs.push(`${m.ko}은(는) 자뭉열매로 체력을 회복했다!`);m.item='';return;}
  if(m.item==='Lum Berry'&&(m.status||m.cnfN>0)){m.status=null;m.toxN=0;m.cnfN=0;logs.push(`${m.ko}은(는) 리샘열매로 상태이상이 나았다!`);m.item='';return;}
  if(PINCH_BERRY[m.item]&&m.hp<=m.maxHp/4){const [st,dl]=PINCH_BERRY[m.item];changeStage(m,st,dl,logs,true);m.item='';return;}
}
function legalMoves(m){
  if(m._charging){const i=m.moves.indexOf(m._charging);if(i>=0)return [i];} // 충전기 발사 고정
  if(m._locked){const i=m.moves.indexOf(m._locked);if(i>=0)return [i];}     // 난동 중 고정
  return m.moves.map((mv,i)=>i).filter(i=>{
    if(m.pp[i]<=0)return false;
    const mo=M(m.moves[i]);
    if(m.taunt>0&&mo.c==='x')return false;
    if(m.encore>0&&m.encoreMove&&m.moves[i]!==m.encoreMove)return false;
    if(m._choiceLock&&CHOICE_ITEM(m)&&!m.dmax&&m.moves[i]!==m._choiceLock)return false;
    if(m.disableTurns>0&&m.disableMove===m.moves[i])return false;           // 사슬묶기
    if(m.torment&&m.lastMove===m.moves[i])return false;                     // 트집
    {const foe=(m===active())?eActive():(m===eActive()?active():null);if(foe&&foe._imprison&&foe.moves.includes(m.moves[i]))return false;} // 봉인
    return true;
  });
}
/* ===== 상태 ===== */
let S={round:1,player:[],enemy:[],pIdx:0,eIdx:0,busy:false,weather:null,weatherN:0,pHaz:{},eHaz:{}};
const active=()=>S.player[S.pIdx];
const eActive=()=>S.enemy[S.eIdx];
/* ===== 풀 구성 ===== */
// 오픈레벨: 완전진화체만 사용 (미진화체 제외) · 온라인 대전도 이 풀을 씀
// Lv.50: 세트 1~350 풀 — 렌탈 후보엔 미진화체도 나오지만 '정예/상점' 풀은 완전진화체만
// 강력한 포켓몬: 각 모드 풀의 종족값 상위 18% (강적 트레이너·BP 상점과 같은 풀)
// 오픈레벨 풀은 애초에 강한 150종이라 상위 18%, Lv.50 풀은 약한 종까지 섞여 있어 상위 30%
// ===== 모드 (오픈레벨 Lv.100 / Lv.50) =====
// 다음 상대 생성: 1~6번째는 현재/이전 구간, 7번째는 다음 구간, 21전은 팩토리헤드
// 원작 시설 직원의 상대 정보 예고
/* ===== 드래프트 ===== */
/* ===== 라운드 시작 ===== */
/* ===== 렌더 ===== */
function hpColor(r){return r>.5?"var(--hp-green)":r>.2?"var(--hp-yellow)":"var(--hp-red)";}
function balls(t){return t.map(m=>m.fainted?"○":"●").join(" ");}
function stageStr(m){
  const a=[];for(const k of ['atk','def','spa','spd','spe']){const v=m.stage[k];if(v)a.push(`${({atk:'공',def:'방',spa:'특공',spd:'특방',spe:'속'})[k]}${v>0?'+'+v:v}`);}
  return a.join(" ");
}
function renderInfo(el,m,team){
  const r=m.hp/m.maxHp;
  const badges=(m.status?`<span class="stat-badge" style="background:${STATUS_COLOR[m.status]}">${STATUS_KR[m.status]}</span>`:"")
    +(m.cnfN>0?`<span class="stat-badge" style="background:${STATUS_COLOR.cnf}">혼란</span>`:"")
    +(m.taunt>0?`<span class="stat-badge" style="background:#b23">도발</span>`:"")
    +(m.encore>0?`<span class="stat-badge" style="background:#b63">앙코르</span>`:"")
    +(m.dmax>0?`<span class="stat-badge" style="background:#d22">다이맥스 ${m.dmax}</span>`:"")
    +(m.tera?`<span class="stat-badge" style="background:#29b">테라스탈</span>`:"");
  el.innerHTML=`<div class="nm"><span>${m.ko} ${badges}</span><span>Lv.${m.lv}</span></div>
    <div class="types" style="justify-content:flex-start;margin-top:3px;">${m.types.map(t=>`<span class="tb" style="background:${TYPE_COLOR[t]}">${TYPE_KR[t]}</span>`).join("")}</div>
    <div style="font-size:10px;color:#2a4a63;margin-top:2px;font-weight:bold;">특성: ${m.abilityKo||'-'}${m.item?` · 도구: ${m.itemKo}`:''}</div>
    <div class="hpbar"><div style="width:${r*100}%;background:${hpColor(r)}"></div></div>
    <div class="hp-text">${Math.max(0,Math.ceil(m.hp))} / ${m.maxHp}</div>
    <div class="stages">${stageStr(m)}${m.sub?` 🛡대타(${m.sub})`:''}${m.seeded?' 🌱':''}</div>
    <div class="balls">${balls(team)}</div>`;
}
function catIco(c){return c==='p'?'🥊물리':c==='s'?'✨특수':'🔄변화';}
function effLabel(mo){
  if(mo.c==='x'||!mo.p||mo.struggle)return '';
  const foe=eActive();if(!foe)return '';
  const e=typeMult(mo.t,foe.types);
  if(e===0)return `<span style="color:#c9c9c9;font-weight:bold;font-size:11px"> ⛔무효</span>`;
  if(e>=4)return `<span style="color:#7dfc7d;font-weight:bold;font-size:11px"> 🔺효과굉장(4×)</span>`;
  if(e>1)return `<span style="color:#7dfc7d;font-weight:bold;font-size:11px"> 🔺효과굉장(2×)</span>`;
  if(e<=0.25)return `<span style="color:#ff8a8a;font-weight:bold;font-size:11px"> 🔻반감(¼×)</span>`;
  if(e<1)return `<span style="color:#ff8a8a;font-weight:bold;font-size:11px"> 🔻반감(½×)</span>`;
  return '';
}
function renderBattle(){
  syncForecast();
  const p=active(),e=eActive();
  renderInfo($("enemy-info"),e,S.enemy);renderInfo($("player-info"),p,S.player);
  const es=$("enemy-sprite"),ps=$("player-sprite");
  es.src=spriteURL(e.spriteId);es.onerror=()=>es.style.opacity=.3;es.style.opacity=e.fainted?.5:1;
  ps.onerror=()=>{ps.onerror=null;ps.src=spriteURL(p.spriteId);};ps.src=spriteURL(p.spriteId,true);ps.style.opacity=p.fainted?.5:1;
  es.classList.toggle("fainted",e.fainted);ps.classList.toggle("fainted",p.fainted);
  ps.classList.toggle("dmax",p.dmax>0);ps.classList.toggle("tera",!!p.tera);ps.classList.toggle("mega",!!p._megaBase);
  const wt=$("weather-tag");
  if(S.weather){wt.classList.remove("hidden");wt.textContent=({sun:"☀️ 쾌청",rain:"🌧️ 비",sand:"🌪️ 모래바람",hail:"❄️ 싸라기눈"})[S.weather];}
  else wt.classList.add("hidden");
  const mv=$("moves");mv.innerHTML="";
  const legal=legalMoves(p);
  if(legal.length===0){
    const b=document.createElement("button");b.className="move-btn";b.style.background=TYPE_COLOR.normal;b.style.gridColumn="1 / -1";
    const why=p.taunt>0?'도발 중이라 쓸 기술이 없다!':'모든 기술의 PP가 없다!';
    b.innerHTML=`<div class="mt"><span>발버둥</span><span class="cat-ico">🥊물리</span></div><small>${why} (반동 있음)</small>`;
    b.onclick=()=>ONLINE?netChoose(-1):doPlayerTurn(-1);mv.appendChild(b);return;
  }
  const legalSet=new Set(legal);
  p.moves.forEach((name,i)=>{
    const mo=M(shownMove(p,name));const b=document.createElement("button");
    b.className="move-btn";
    // 현재 상황 기준 위력·타입 (객기·기사회생·웨더볼·안다리걸기 등)
    let dmo=mo;if(!mo.base&&mo.c!=='x'&&e&&!e.fainted){try{const r=dynMove(p,e,mo,name,true);dmo=r.mo||{...mo,p:0};}catch(x){}}
    b.style.background=TYPE_COLOR[dmo.t];
    const zBad=S.gArmed&&S.gimmick==='z'&&M(name).c==='x'; // Z기술은 공격기만
    const ok=legalSet.has(i)&&!zBad;if(!ok){b.disabled=true;b.dataset.off='1';}b.style.opacity=ok?1:.4;
    let reason=zBad?" · Z기술 불가":(S.gArmed&&S.gimmick==='tera'?` · 🔷테라스탈: ${TYPE_KR[mo.t]}`:"");
    if(p.pp[i]<=0)reason=" · PP없음";
    else if(p.taunt>0&&mo.c==='x')reason=" · 도발로 봉인";
    else if(p.encore>0&&p.encoreMove&&name!==p.encoreMove)reason=" · 앙코르";
    const pwTxt=mo.c==='x'?'변화':(dmo.p!==mo.p?`위력 ${mo.p}→<b style="color:#fff36b">${dmo.p}</b>`:'위력 '+mo.p);
    b.innerHTML=`<div class="mt"><span>${mo.ko}${effLabel(dmo)}</span><span class="cat-ico">${catIco(mo.c)}</span></div>
      <small>${TYPE_KR[dmo.t]} · ${pwTxt} · 명중 ${mo.ac?mo.ac:'—'} · PP ${p.pp[i]}/${p.maxpp[i]}${reason}</small>`;
    b.onclick=()=>ONLINE?netChoose(i):doPlayerTurn(i);
    mv.appendChild(b);
  });
  if(NET&&NET.rec)NET.frames.push({s:netSnap()});
}
function msg(t){$("msg").innerHTML=t;if(NET&&NET.rec)NET.frames.push({m:t});}
function enableMenu(on){
  $("menu-switch").classList.add("hidden");$("menu-main").classList.remove("hidden");
  $("moves").querySelectorAll("button").forEach(b=>b.disabled=!on||b.dataset.off==='1');
  updateGimmickBtn(on);
  $("btn-switch").disabled=!on||S.player.filter(m=>!m.fainted).length<=1||(active()&&(active().trapped>0||active().noSwitch||hasAbil(eActive(),'shadow-tag')));
}
/* ===== 특성 ===== */
const ABKO=DATA.abilities||{};
const hasAbil=(m,a)=>!!m&&m.ability===a;
const IMPL_ABIL=new Set(["intimidate","levitate","sturdy","huge-power","pure-power","guts","blaze","torrent","overgrow","swarm","thick-fat","water-absorb","volt-absorb","flash-fire","sand-stream","drizzle","drought","snow-warning","chlorophyll","swift-swim","speed-boost","static","poison-point","flame-body","rough-skin","immunity","limber","insomnia","vital-spirit","water-veil","magma-armor","own-tempo","inner-focus","clear-body","white-smoke","hyper-cutter","keen-eye","marvel-scale","quick-feet","natural-cure","poison-heal","magic-guard","solid-rock","filter","technician","adaptability","iron-fist","reckless","tinted-lens","sand-veil","snow-cloak","motor-drive","dry-skin","heatproof","solar-power","leaf-guard","shield-dust","effect-spore","download","trace","hustle","sniper","wonder-guard","slow-start","shed-skin","hydration","rain-dish","ice-body","aftermath",
  "pressure","cute-charm","synchronize","rock-head","oblivious","serene-grace","compound-eyes","shadow-tag","simple","flower-gift","liquid-ooze","shell-armor","battle-armor","soundproof","early-bird","suction-cups","damp","steadfast","truant"]);
const SOUND_MOVES=new Set(["하이퍼보이스","폭음파","음파","초음파","울음소리","싫은소리","노래","미청","금속음","풀피리","벌레의야단법석","수다","우렁찬울음","자장가","멸망의노래","치료방울","아로마테라피","노래하기","코골기"]);
function pickAbility(abs){ if(!abs||!abs.length)return null; return abs.find(a=>IMPL_ABIL.has(a))||abs[0]; }
const PUNCH=new Set(["불꽃펀치","냉동펀치","번개펀치","기합펀치","마하펀치","드레인펀치","코멧펀치","불릿펀치","혼란펀치","승천펀치","메가톤펀치","연타펀치","잼잼펀치","폭발펀치","섀도펀치","스카이어퍼"]);
const NONCONTACT=new Set(["지진","땅고르기","스톤에지","스톤샤워","암석봉인","록블레스트","원시의힘","본래머랭","매그니튜드","대지의힘","록블라스트"]);
function isContact(mo){ return !!mo && (mo.struggle || (mo.c==='p' && !NONCONTACT.has(mo.ko))); }
function statusBlockedByAbil(m,st){
  if(hasAbil(m,'leaf-guard')&&S.weather==='sun')return true;
  if((st==='psn'||st==='tox')&&hasAbil(m,'immunity'))return true;
  if(st==='par'&&hasAbil(m,'limber'))return true;
  if(st==='slp'&&(hasAbil(m,'insomnia')||hasAbil(m,'vital-spirit')))return true;
  if(st==='brn'&&hasAbil(m,'water-veil'))return true;
  if(st==='frz'&&hasAbil(m,'magma-armor'))return true;
  if(st==='cnf'&&hasAbil(m,'own-tempo'))return true;
  return false;
}
// 흡수/무효 특성 (데미지기 직전). 처리했으면 {msg,heal} 반환
function absorbCheck(att,def,mo){
  if(!mo||mo.struggle||mo.c==='x')return null; // 일격기·고정뎀(위력0)도 흡수/무효 특성 적용
  const t=mo.t;
  if(t==='ground'&&(hasAbil(def,'levitate')||def.magnetRise>0))return {msg:`${def.ko}은(는) 공중에 떠 있어 땅 타입 기술을 받지 않는다!`};
  if(t==='water'&&(hasAbil(def,'water-absorb')||hasAbil(def,'dry-skin'))){def.hp=Math.min(def.maxHp,def.hp+Math.floor(def.maxHp/4));return {msg:`${def.ko}은(는) ${def.abilityKo}(으)로 물 기술을 흡수해 회복했다!`,heal:true};}
  if(t==='electric'&&hasAbil(def,'volt-absorb')){def.hp=Math.min(def.maxHp,def.hp+Math.floor(def.maxHp/4));return {msg:`${def.ko}은(는) 축전으로 전기 기술을 흡수해 회복했다!`,heal:true};}
  if(t==='electric'&&hasAbil(def,'lightning-rod')&&def._megaBase){def.stage.spa=Math.min(6,def.stage.spa+1);return {msg:`${def.ko}은(는) 피뢰침으로 전기 기술을 받아내 특수공격이 올랐다!`,heal:true};}
  if(t==='electric'&&hasAbil(def,'motor-drive')){def.stage.spe=Math.min(6,def.stage.spe+1);return {msg:`${def.ko}은(는) 전기엔진으로 스피드가 올랐다!`,heal:true};}
  if(t==='fire'&&hasAbil(def,'flash-fire')){def._flashFire=true;return {msg:`${def.ko}은(는) 타오르는불꽃으로 불꽃 기술을 무효화했다!`,heal:true};}
  if(hasAbil(def,'wonder-guard')&&typeMult(t,def.types)<2)return {msg:`${def.ko}은(는) 불가사의부적으로 데미지를 받지 않는다!`};
  return null;
}
// 접촉 시 방어측 특성 → 공격측에 발동
function contactAbility(att,def,logs){
  if(hasAbil(att,'magic-guard')&&false){} // 접촉 상태이상은 magic-guard로 막히지 않음
  const roll=()=>Math.random()<0.3;
  if(hasAbil(def,'static')&&roll()){if(applyStatus(att,'par'))logs.push(`${att.ko}은(는) 정전기로 마비되었다!`);}
  else if(hasAbil(def,'poison-point')&&roll()){if(applyStatus(att,'psn'))logs.push(`${att.ko}은(는) 독가시에 중독되었다!`);}
  else if(hasAbil(def,'flame-body')&&roll()){if(applyStatus(att,'brn'))logs.push(`${att.ko}은(는) 불꽃몸으로 화상을 입었다!`);}
  else if(hasAbil(def,'effect-spore')&&roll()){const s=['par','psn','slp'][Math.floor(Math.random()*3)];if(applyStatus(att,s))logs.push(`${att.ko}은(는) 포자로 ${STATUS_KR[s]} 상태가 되었다!`);}
  else if(hasAbil(def,'cute-charm')&&roll()){if(!att.attract&&!hasAbil(att,'oblivious')){att.attract=true;logs.push(`${att.ko}은(는) 헤롱헤롱바디에 매료되었다!`);}}
  if(hasAbil(def,'rough-skin')&&!hasAbil(att,'magic-guard')){att.hp=Math.max(0,att.hp-Math.max(1,Math.floor(att.maxHp/16)));logs.push(`${att.ko}은(는) 까칠한피부에 상처를 입었다!`);}
}
/* ===== 데미지 ===== */
function effStat(m,key){
  let v=m.stats[key]*stageMul(m.stage[key]);
  const st=m.status;
  if(key==='atk'){
    if(st==='brn'&&!hasAbil(m,'guts')) v*=0.5;
    if(hasAbil(m,'huge-power')||hasAbil(m,'pure-power')) v*=2;
    if(hasAbil(m,'guts')&&st) v*=1.5;
    if(hasAbil(m,'hustle')) v*=1.5;
    if(hasAbil(m,'flower-gift')&&S.weather==='sun') v*=1.5;
    if(hasAbil(m,'slow-start')&&m._slowStart>0) v*=0.5;
  }
  if(key==='spa'&&hasAbil(m,'solar-power')&&S.weather==='sun') v*=1.5;
  if(key==='def'&&hasAbil(m,'marvel-scale')&&st) v*=1.5;
  if(key==='spd'&&hasAbil(m,'flower-gift')&&S.weather==='sun') v*=1.5;
  if(key==='spe'){
    if(st==='par'&&!hasAbil(m,'quick-feet')) v*=0.5;
    if(hasAbil(m,'chlorophyll')&&S.weather==='sun') v*=2;
    if(hasAbil(m,'swift-swim')&&S.weather==='rain') v*=2;
    if(hasAbil(m,'quick-feet')&&st) v*=1.5;
    if(hasAbil(m,'slow-start')&&m._slowStart>0) v*=0.5;
    const _sd=(m===active())?S.pSide:(m===eActive())?S.eSide:null; if(_sd&&_sd.tailwind>0) v*=2;
  }
  if(key==='atk'&&hasItem(m,'Thick Club')&&(m.dex===104||m.dex===105)) v*=2; // 굵은뼈
  if(key==='spd'&&hasItem(m,'DeepSeaScale')&&m.dex===366) v*=2;             // 심해의비늘
  if(key==='atk'&&hasItem(m,'Choice Band')) v*=1.5;
  if(key==='spa'&&hasItem(m,'Choice Specs')) v*=1.5;
  if(key==='spe'&&hasItem(m,'Choice Scarf')) v*=1.5;
  return v;
}
function typeMult(t,defTypes){let x=1;for(const d of defTypes){const c=CHART[t];if(c&&c[d]!==undefined)x*=c[d];}return x;}
// 꿰뚫어보기: 노멀/격투가 고스트에게 통함
function effVs(t,def,mo){let e=typeMult(t,def.types);if((def.foresight||(mo&&mo._scrappy))&&(t==='normal'||t==='fighting')&&def.types.includes('ghost')&&e===0)e=typeMult(t,def.types.filter(x=>x!=='ghost'));return e;}
function calcDamage(att,def,mo){
  const cat=mo.c;
  const A=cat==='p'?effStat(att,'atk'):effStat(att,'spa');
  const D=cat==='p'?effStat(def,'def'):effStat(def,'spd');
  let pw=mo.p; if(att.tera&&mo.t===att.tera&&pw<60&&!mo.mh&&!(mo.pr>0)&&!mo.gx)pw=60; // 테라스탈: 약한 기술 위력 60 보정
  let dmg=Math.floor(Math.floor(Math.floor(2*att.lv/5+2)*pw*A/D)/50)+2;
  let stab=(!mo.struggle&&att.types.includes(mo.t))?(hasAbil(att,'adaptability')?2:1.5):1;
  if(att.tera&&!mo.struggle){const o=att._teraOrig||[];stab=mo.t===att.tera?(o.includes(mo.t)?2:1.5):(o.includes(mo.t)?1.5:1);} // 테라스탈 자속
  const eff=mo.struggle?1:effVs(mo.t,def,mo);
  const critStage=(mo.crit?1:0)+((hasItem(att,'Scope Lens')||hasItem(att,'Razor Claw'))?1:0)+(att._focus?2:0)+(((hasItem(att,'Stick')&&att.dex===83)||(hasItem(att,'Lucky Punch')&&att.dex===113))?2:0);
  let critRate=[1/16,1/8,1/4,1/3,1/2][Math.min(4,critStage)];
  if(hasAbil(def,'shell-armor')||hasAbil(def,'battle-armor'))critRate=0; // 조가비갑옷/전투무장: 급소 무효
  const crit=Math.random()<critRate?(hasAbil(att,'sniper')?2.25:1.5):1; const isCrit=crit>1;
  let wmod=1;
  if(S.weather==='sun'){if(mo.t==='fire')wmod=1.5;if(mo.t==='water')wmod=.5;}
  if(S.weather==='rain'){if(mo.t==='water')wmod=1.5;if(mo.t==='fire')wmod=.5;}
  let am=1;
  if(S.waterSport&&mo.t==='fire')am*=0.5;   // 물놀이
  if(S.mudSport&&mo.t==='electric')am*=0.5; // 흙놀이
  if(mo.p<=60&&hasAbil(att,'technician'))am*=1.5;
  if(hasAbil(att,'iron-fist')&&PUNCH.has(mo.ko))am*=1.2;
  if(hasAbil(att,'reckless')&&mo.drain<0)am*=1.2;
  if(hasAbil(att,'tinted-lens')&&eff>0&&eff<1)am*=2;
  if(att._flashFire&&mo.t==='fire')am*=1.5;
  // 메가진화 특성
  if(hasAbil(att,'tough-claws')&&isContact(mo))am*=1.3;
  if(hasAbil(att,'strong-jaw')&&BITE.has(mo.ko))am*=1.5;
  if(hasAbil(att,'mega-launcher')&&PULSE.has(mo.ko))am*=1.5;
  if(mo._ate)am*=1.2;
  if(hasAbil(att,'sand-force')&&S.weather==='sand'&&['rock','ground','steel'].includes(mo.t))am*=1.3;
  if(isSheer(att,mo))am*=1.3;
  if(hasAbil(att,'parental-bond')&&!mo.mh&&!mo.gx)am*=1.25; // 부자유친(근사): 2타 합산 1.25배
  if(mo.gx&&def._protect)am*=0.25; // Z기술·다이맥스기술: 방어 관통 ¼
  if(att.hp<=att.maxHp/3){if((hasAbil(att,'overgrow')&&mo.t==='grass')||(hasAbil(att,'blaze')&&mo.t==='fire')||(hasAbil(att,'torrent')&&mo.t==='water')||(hasAbil(att,'swarm')&&mo.t==='bug'))am*=1.5;}
  if(eff>1&&(hasAbil(def,'solid-rock')||hasAbil(def,'filter')))am*=0.75;
  if(hasAbil(def,'thick-fat')&&(mo.t==='fire'||mo.t==='ice'))am*=0.5;
  if(hasAbil(def,'heatproof')&&mo.t==='fire')am*=0.5;
  if(hasAbil(def,'dry-skin')&&mo.t==='fire')am*=1.25;
  // 도구
  if(hasItem(att,'Life Orb'))am*=1.3;
  if(eff>1&&hasItem(att,'Expert Belt'))am*=1.2;
  if(mo.c==='p'&&hasItem(att,'Muscle Band'))am*=1.1;
  if(mo.c==='s'&&hasItem(att,'Wise Glasses'))am*=1.1;
  if(TYPE_ITEM[att.item]===mo.t)am*=1.2;
  // 화면(리플렉터/빛의장막): 급소엔 무효
  const dS=(def===active())?S.pScreen:(def===eActive()?S.eScreen:null);
  if(dS&&!isCrit){ if(mo.c==='p'&&dS.reflect>0)am*=0.5; else if(mo.c==='s'&&dS.light>0)am*=0.5; }
  dmg=Math.floor(dmg*stab*eff*crit*wmod*am*rnd(.85,1));
  return {dmg:eff===0?0:Math.max(1,dmg),eff,crit:isCrit};
}
const effTxt=e=>e===0?"효과가 없는 것 같다…":e>=2?"효과가 굉장했다!":(e>0&&e<1)?"효과가 별로인 듯하다…":"";
/* ===== 상태이상 적용 ===== */
function applyStatus(m,st){
  if(m.fainted)return false;
  {const _sd=(m===active())?S.pSide:(m===eActive())?S.eSide:null; if(_sd&&_sd.safeguard>0)return false;} // 신비의부적
  if(statusBlockedByAbil(m,st))return false; // 특성 상태이상 방지
  if(st==='cnf'){if(m.cnfN>0)return false;m.cnfN=2+Math.floor(Math.random()*4);return true;} // 혼란은 별도(휘발성)
  if(m.status)return false;
  // 타입 면역
  if((st==='psn'||st==='tox')&&(m.types.includes('poison')||m.types.includes('steel')))return false;
  if(st==='brn'&&m.types.includes('fire'))return false;
  if(st==='par'&&m.types.includes('electric')&&false)return false;
  if(st==='frz'&&m.types.includes('ice'))return false;
  m.status=st;if(st==='tox')m.toxN=0;if(st==='slp')m.slpN=1+Math.floor(Math.random()*3);
  return true;
}
function changeStage(m,stat,delta,logArr,bySelf){
  if(hasAbil(m,'simple'))delta*=2; // 단순: 랭크 변화 2배
  if(delta<0&&!bySelf){ // 상대에 의한 능력 하락 방지 특성
    if(hasAbil(m,'clear-body')||hasAbil(m,'white-smoke')){logArr.push(`${m.ko}은(는) ${m.abilityKo}(으)로 능력이 떨어지지 않는다!`);return;}
    if(stat==='atk'&&hasAbil(m,'hyper-cutter')){logArr.push(`${m.ko}은(는) 괴력집게로 공격이 떨어지지 않는다!`);return;}
    if(stat==='acc'&&hasAbil(m,'keen-eye')){logArr.push(`${m.ko}은(는) 날카로운눈으로 명중률이 떨어지지 않는다!`);return;}
  }
  const before=m.stage[stat];
  m.stage[stat]=Math.max(-6,Math.min(6,before+delta));
  const d=m.stage[stat]-before;
  const nm={atk:'공격',def:'방어',spa:'특수공격',spd:'특수방어',spe:'스피드',acc:'명중률',eva:'회피율'}[stat];
  if(d===0){logArr.push(`${m.ko}의 ${nm}은(는) 더 이상 ${delta>0?'오르지':'내려가지'} 않는다!`);}
  else {sfx('stat');logArr.push(`${m.ko}의 ${nm}${Math.abs(d)>=2?'이(가) 크게':'이(가)'} ${d>0?'올라갔다':'떨어졌다'}!`);}
}
/* ===== 기술 실행 ===== */
async function useMove(att,def,moveName,side){
  // 상태로 인한 행동 불가
  const pre=await beforeMove(att,side,moveName);
  if(pre==='skip'){renderBattle();return;}
  if(pre==='cnf-hit'){await sleep(650);renderBattle();return;}

  let mo=M(moveName); let flungItem=null;
  if(['손가락흔들기','조수','흉내쟁이','따라하기','잠꼬대'].includes(mo.ko))playMoveFx(side,mo,moveName);
  // 손가락흔들기: 랜덤 기술 발동
  if(mo.ko==='손가락흔들기'){
    const mi=att.moves.indexOf(moveName);if(mi>=0)att.pp[mi]=Math.max(0,att.pp[mi]-1);
    msg(`${att.ko}의 손가락흔들기!`);sfx('select');await sleep(650);
    moveName=METRONOME_POOL[Math.floor(Math.random()*METRONOME_POOL.length)];mo=M(moveName);
    msg(`손가락을 흔들자… ${mo.ko}이(가) 나왔다!`);await sleep(750);
  }
  // 조수: 동료의 기술 중 하나를 사용
  if(mo.ko==='조수'){const mi=att.moves.indexOf(moveName);if(mi>=0)att.pp[mi]=Math.max(0,att.pp[mi]-1);
    const team=(side==='p')?S.player:S.enemy;
    const ban=new Set(['조수','손가락흔들기','흉내쟁이','따라하기','잠꼬대','방어','판별','버티기','길동무','도우미','날따름','트릭','바꿔치기','추억의선물','흉내내기']);
    const pool=[];team.forEach(m=>{if(m!==att)m.moves.forEach(x=>{const o=M(x);if(o&&!ban.has(o.ko)&&!CHARGE_MOVES.has(o.ko))pool.push(x);});});
    if(!pool.length){msg(`${att.ko}의 조수는 실패했다!`);await sleep(700);return;}
    moveName=pool[Math.floor(Math.random()*pool.length)];mo=M(moveName);msg(`${att.ko}의 조수! 동료의 ${mo.ko}을(를) 빌려 썼다!`);await sleep(750);}
  // 흉내쟁이: 마지막으로 나온 기술 사용
  if(mo.ko==='흉내쟁이'){const mi=att.moves.indexOf(moveName);if(mi>=0)att.pp[mi]=Math.max(0,att.pp[mi]-1);const last=S.lastGlobalMove;
    if(last&&last!=='__struggle__'&&M(last)){moveName=last;mo=M(moveName);msg(`${att.ko}의 흉내쟁이! ${mo.ko}!`);await sleep(650);}else{msg(`${att.ko}의 흉내쟁이는 실패했다!`);await sleep(700);return;}}
  // 따라하기: 상대의 마지막 기술 사용
  if(mo.ko==='따라하기'){const mi=att.moves.indexOf(moveName);if(mi>=0)att.pp[mi]=Math.max(0,att.pp[mi]-1);const last=def.lastMove;
    if(last&&last!=='__struggle__'&&M(last)&&M(last).c!=='x'){moveName=last;mo=M(moveName);msg(`${att.ko}의 따라하기! ${mo.ko}!`);await sleep(650);}else{msg(`${att.ko}의 따라하기는 실패했다!`);await sleep(700);return;}}
  // 잠꼬대: 자는 중 랜덤 기술
  if(mo.ko==='잠꼬대'){const cand=att.moves.filter(x=>x!==moveName&&M(x).c!=='x');
    if(att.status==='slp'&&cand.length){const mi=att.moves.indexOf(moveName);if(mi>=0)att.pp[mi]=Math.max(0,att.pp[mi]-1);moveName=cand[Math.floor(Math.random()*cand.length)];mo=M(moveName);msg(`${att.ko}은(는) 잠꼬대로 ${mo.ko}을(를) 썼다!`);await sleep(700);}else{msg(`${att.ko}의 잠꼬대는 실패했다!`);await sleep(700);return;}}
  // 도발 중 변화기 사용 불가 (안전장치; UI/AI가 이미 제한)
  if(moveName!=='__struggle__'&&att.taunt>0&&mo.c==='x'){msg(`${att.ko}은(는) 도발 때문에 ${mo.ko}을(를) 쓸 수 없다!`);await sleep(750);return;}
  // 솔라빔: 2턴 충전 (쾌청이면 즉시 발사)
  let skipPP=!!(att._bide&&mo.ko==='참기'); // 참기 2·3턴째는 PP 소비 없음
  if(CHARGE_MOVES.has(mo.ko)){
    if(att._charging===moveName){att._charging=null;skipPP=true;}      // 2턴째: 발사(PP는 1턴에 소비)
    else if(att.item==='Power Herb'&&!(mo.ko==='솔라빔'&&S.weather==='sun')){att.item='';att.itemKo='';msg(`${att.ko}은(는) 파워풀허브로 힘을 한순간에 모았다!`);await sleep(750);} // 충전 생략
    else if(!(mo.ko==='솔라빔'&&S.weather==='sun')){                    // 쾌청 솔라빔만 즉발
      const mi=att.moves.indexOf(moveName);if(mi>=0)att.pp[mi]=Math.max(0,att.pp[mi]-1);
      att._charging=moveName;att.lastMove=moveName;fxCharge(side,mo);
      msg(`${att.ko}은(는) ${CHARGE_MSG[mo.ko]||'힘을 모으고 있다!'}`);sfx('select');renderBattle();await sleep(950);return;
    }
  }
  // 습기: 자폭/대폭발 불발
  if((mo.ko==='자폭'||mo.ko==='대폭발')&&(hasAbil(def,'damp')||hasAbil(att,'damp'))){msg(`${att.ko}은(는) ${mo.ko}을(를) 쓰려 했지만 습기로 불발됐다!`);await sleep(800);return;}
  // PP 소모(+프레셔) + 마지막 기술 기록
  const baseName=mo.base||moveName; // Z기술·다이맥스기술은 원래 기술의 PP 사용
  if(!skipPP&&moveName!=='__struggle__'){const mi=att.moves.indexOf(baseName);if(mi>=0){att.pp[mi]=Math.max(0,att.pp[mi]-1);if(def&&hasAbil(def,'pressure')&&(mo.c!=='x'||mo.tg==='foe'))att.pp[mi]=Math.max(0,att.pp[mi]-1);}att.lastMove=baseName;if(att._used)att._used.add(baseName);S.lastGlobalMove=baseName;}
  att._acted=true;
  if(!['방어','판별','가드','니들가드','버티기'].includes(mo.ko))att.protectStreak=0; // 다른 기술을 쓰면 연속 기록 초기화
  // 참기: 2턴 동안 받은 데미지를 2배로 돌려줌
  if(mo.ko==='참기'){
    if(!att._bide){att._bide={n:2,dmg:0};att._locked=baseName;msg(`${att.ko}은(는) 참기 시작했다!`);sfx('select');await sleep(800);return;}
    if(--att._bide.n>0){msg(`${att.ko}은(는) 공격을 참고 있다!`);await sleep(700);return;}
    const bd=att._bide.dmg*2;att._bide=null;att._locked=null;
    playMoveFx(side,mo,moveName);msg(`${att.ko}은(는) 참았던 힘을 해방했다!`);await sleep(700);
    if(bd<=0||def.fainted||def.hp<=0){msg("하지만 실패했다!");await sleep(700);return;}
    if(def.sub>0)def.sub=Math.max(0,def.sub-bd);else def.hp=Math.max(0,def.hp-bd);
    sfx('super');screenShake();renderBattle();await sleep(600);return;
  }
  // 조건에 따라 위력·타입이 바뀌는 기술
  {const r=dynMove(att,def,mo,baseName);
   if(r.fail){msg(`${att.ko}의 ${mo.ko}! ${r.fail}`);await sleep(850);return;}
   if(r.done){msg(`${att.ko}의 ${mo.ko}!`);await sleep(600);renderBattle();for(const l of r.done){msg(l);await sleep(750);}return;}
   mo=r.mo;}
  // 특수 조건 기술
  if(mo.ko==='비장의무기'){const others=att.moves.filter(m=>m!==moveName);if(others.length&&!(att._used&&others.every(m=>att._used.has(m)))){msg(`${att.ko}은(는) 다른 기술을 다 쓰지 않아 비장의무기를 쓸 수 없다!`);await sleep(900);return;}}
  if(mo.ko==='힘껏펀치'&&((att._tookPhys||0)>0||(att._tookSpec||0)>0)){msg(`${att.ko}은(는) 공격을 받아 힘을 모으지 못했다!`);await sleep(900);return;}
  if(mo.ko==='기습'){const oppMove=(side==='p')?(S._queued&&S._queued.e):(S._queued&&S._queued.p);const opp=(side==='p')?eActive():active();if(!oppMove||opp._acted||M(oppMove).c==='x'){msg(`${att.ko}의 기습은 실패했다!`);await sleep(800);return;}}
  // 속이기: 등장 첫 턴에만 성공
  if(mo.ko==='속이기'&&!att._fakeOutOK){msg(`${att.ko}의 속이기는 실패했다!`);await sleep(800);att._fakeOutOK=false;return;}
  att._fakeOutOK=false; // 이번 행동으로 첫 턴 종료
  // 꿈먹기: 상대가 자고 있어야 함
  if(mo.ko==='꿈먹기'&&def.status!=='slp'){msg(`${def.ko}은(는) 자고 있지 않다! 꿈먹기는 실패했다!`);await sleep(850);return;}
  // 코골기: 자신이 자고 있어야 함
  if(mo.ko==='코골기'&&att.status!=='slp'){msg(`${att.ko}은(는) 자고 있지 않아 코골기에 실패했다!`);await sleep(850);return;}
  // 내던지기: 도구가 있어야 함 → 도구별 위력·효과
  if(mo.ko==='내던지기'){if(!att.item){msg(`${att.ko}은(는) 던질 도구가 없어 실패했다!`);await sleep(850);return;}flungItem=att.item;att.item='';att.itemKo='';mo={...mo,p:flingPower(flungItem)};}
  // 미래예지/파멸의소원: 2턴 뒤 착탄 (즉시 데미지 없음)
  if(FUTURE_MOVES.has(mo.ko)){
    const slot=(def===active())?'pFuture':'eFuture';
    if(S[slot]){msg("하지만 실패했다!");await sleep(750);return;}
    S[slot]={turns:2,power:mo.p,spa:effStat(att,'spa'),type:mo.t,ko:mo.ko,srcKo:att.ko,lv:att.lv};
    playMoveFx(side,mo,moveName);msg(`${att.ko}은(는) 앞일을 내다보고 ${mo.ko}을(를) 걸었다!`);sfx('select');await sleep(900);return;
  }
  // 스카이스킨·페어리스킨·프리즈스킨 / 배짱
  {const ATE={aerilate:'flying',pixilate:'fairy',refrigerate:'ice'}[att.ability];
   if(ATE&&mo.t==='normal'&&mo.c!=='x'&&!mo.struggle)mo={...mo,t:ATE,_ate:true};
   if(hasAbil(att,'scrappy')&&(mo.t==='normal'||mo.t==='fighting'))mo={...mo,_scrappy:true};}
  const sheer=isSheer(att,mo);
  // 리베로: 사용 기술 타입으로 변신
  if(hasAbil(att,'libero')&&!mo.struggle&&!(att.types.length===1&&att.types[0]===mo.t)){att.types=[mo.t];}
  // 구애도구: 첫 기술로 고정
  if(moveName!=='__struggle__'&&CHOICE_ITEM(att)&&!att.dmax)att._choiceLock=baseName;
  msg(`${att.ko}의 ${mo.ko}!`);sfx('select');
  const sprS=side==='p'?$("player-sprite"):$("enemy-sprite");
  const sprT=side==='p'?$("enemy-sprite"):$("player-sprite");
  await sleep(animateAttack(side,mo,moveName));

  // 방어
  if(def._protect&&(mo.c!=='x'||mo.tg==='foe')&&(!mo.gx||def._maxGuard)){msg(`${def.ko}은(는) 공격을 막아냈다!`);await sleep(650);return;}
  if(def._protect&&mo.gx){msg(`${def.ko}은(는) 공격을 완전히 막지 못했다!`);await sleep(600);}
  // 공중날기·구멍파기·다이빙 등: 무적 상태 회피
  if(def._charging&&CHARGE_INVULN.has(M(def._charging).ko)&&mo.tg==='foe'&&!hitsInvuln(M(def._charging).ko,mo.ko)){msg(`${att.ko}의 공격은 ${def.ko}에게 닿지 않았다!`);sfx('miss');await sleep(700);return;}
  // 방음: 소리 기술 무효
  if(hasAbil(def,'soundproof')&&SOUND_MOVES.has(mo.ko)){msg(`${def.ko}은(는) 방음으로 ${mo.ko}을(를) 막아냈다!`);await sleep(750);return;}
  // 매직미러: 상대를 노린 변화기를 튕겨냄
  if((hasAbil(def,'magic-bounce')||def._magicCoat)&&mo.c==='x'&&mo.tg==='foe'&&mo.ko!=='추억의선물'){
    msg(`${def.ko}은(는) ${def._magicCoat?'매직코트':'매직미러'}로 ${mo.ko}을(를) 튕겨냈다!`);await sleep(800);
    const bl=[];if(mo.cg==='force-switch')forceSwitch(side,bl);else await applyStatusMove(def,att,mo,bl);
    renderBattle();for(const l of bl){msg(l);await sleep(720);}await settleDrag();return;}
  // 명중 (자기대상·필중기는 명중판정 없음 → 상대 회피율 영향 안 받음)
  const neverMiss=(mo.ac==null)||(mo.tg==='self')||mo.struggle||hasAbil(att,'no-guard')||hasAbil(def,'no-guard');
  let acc=mo.ac||100;
  if(hasItem(att,'Wide Lens'))acc*=1.1;
  if(hasAbil(att,'compound-eyes'))acc*=1.3;
  if(hasItem(att,'Zoom Lens')&&def._acted)acc*=1.2;  // 포커스렌즈: 상대보다 늦게 행동
  if(hasItem(def,'BrightPowder')||hasItem(def,'Lax Incense'))acc*=0.9;
  if(hasAbil(def,'sand-veil')&&S.weather==='sand')acc*=0.8;   // 모래숨기: 모래바람 회피↑
  if(hasAbil(def,'snow-cloak')&&S.weather==='hail')acc*=0.8;  // 눈숨기: 싸라기눈 회피↑
  const lockedOn=att.lockOn; att.lockOn=false; // 마음의눈: 이번 공격 필중
  const evaMul=def.foresight?1:stageMul(def.stage.eva); // 꿰뚫어보기: 회피 무시
  const accMod=stageMul(att.stage.acc)/evaMul;
  if(!neverMiss && !lockedOn && Math.random()*100>acc*accMod){msg(`${att.ko}의 공격은 빗나갔다!`);sfx('miss');await sleep(650);
    if(mo.ko==='구르기'||mo.ko==='아이스볼'){att._locked=null;att._rollN=0;} att._lastExec=null; // 빗나가면 연속 효과 끊김
    if(CRASH_MOVES.has(mo.ko)&&!hasAbil(att,'magic-guard')){att.hp=Math.max(0,att.hp-Math.floor(att.maxHp/2));renderBattle();msg(`${att.ko}은(는) 착지에 실패해 데미지를 입었다!`);await sleep(700);}
    return;}

  const logs=[];let dealt=0;
  // 깨뜨리다: 리플렉터·빛의장막 파괴
  if(mo.ko==='깨뜨리다'&&effVs(mo.t,def,mo)>0){const dS=(def===active())?S.pScreen:S.eScreen;if(dS&&(dS.reflect>0||dS.light>0)){dS.reflect=0;dS.light=0;msg("벽을 깨뜨렸다!");await sleep(650);}}
  if((mo.c!=='x'&&mo.p>0)||FIXED_MOVES.has(mo.ko)||mo.cg==='ohko'){
    // 타입 면역(0배): 데미지·부가효과 전부 무효
    if(!mo.struggle&&effVs(mo.t,def,mo)===0){msg(`${def.ko}에게는 효과가 없는 것 같다…`);await sleep(750);return;}
    // 흡수/무효 특성 (부유·저수·축전·타오르는불꽃·불가사의부적 등)
    const ab=hasAbil(att,'mold-breaker')?null:absorbCheck(att,def,mo); // 틀깨기: 흡수·무효 특성 무시
    if(ab){renderBattle();msg(ab.msg);if(ab.heal)sfx('heal');await sleep(850);return;}
    // 고정 데미지기 (나이트헤드/용의분노/분노의앞니/사이코웨이브/카운터/미러코트 등)
    if(FIXED_MOVES.has(mo.ko)){
      const fd=fixedDamage(att,def,mo);
      if(!fd||fd<=0){msg("하지만 실패했다!");await sleep(700);return;}
      let dmg=fd;
      if(def.sub>0){def.sub-=dmg;if(def.sub<0)def.sub=0;}
      else{
        if(dmg>=def.hp&&hasItem(def,'Focus Band')&&chance(10)){dmg=def.hp-1;logs.push(`${def.ko}은(는) 기합의머리띠로 버텨냈다!`);}
        if(def.hp===def.maxHp&&dmg>=def.hp&&hasItem(def,'Focus Sash')&&!def._sashUsed){dmg=def.hp-1;def._sashUsed=true;def.item='';logs.push(`${def.ko}은(는) 기합의띠로 버텨냈다!`);}
        if(def._endure&&dmg>=def.hp){dmg=def.hp-1;logs.push(`${def.ko}은(는) 공격을 버텨냈다!`);}
        const hb=def.hp;def.hp=Math.max(0,def.hp-dmg);const act=hb-def.hp;if(mo.c==='p')def._tookPhys=act;else if(mo.c==='s')def._tookSpec=act;
      }
      fxDamage(side,dmg,1,false);sfx('hit');hitSpark(side,TYPE_COLOR[mo.t]);sprT.classList.add("shake");renderBattle();await sleep(430);sprT.classList.remove("shake");
      checkBerries(def,logs);renderBattle();for(const l of logs){msg(l);await sleep(720);}return;
    }
    // OHKO
    if(mo.cg==='ohko'){
      if(def.dmax>0){msg(`다이맥스한 ${def.ko}에게는 일격필살이 통하지 않는다!`);await sleep(800);}
      else if(hasAbil(def,'sturdy')&&!hasAbil(att,'mold-breaker')){msg(`${def.ko}은(는) 옹골참으로 일격필살을 버텨냈다!`);await sleep(800);}
      else{ if(def.sub>0)def.sub=0; else def.hp=0;
        sfx('super');sprT.classList.add("shake");renderBattle();await sleep(430);sprT.classList.remove("shake");
        msg("일격필살! 한 방에 쓰러졌다!");await sleep(700);}
    } else {
      const hits=(hasAbil(att,'skill-link')&&mo.mh)?mo.mh[1]:multiHitCount(mo);
      const f=calcDamage(att,def,mo); const eff=f.eff, crit=f.crit;
      if(hits>1){
        // 연속기: 타수만큼 개별 명중 연출
        let total=0, landed=0;
        for(let h=0;h<hits;h++){
          if(def.fainted||def.hp<=0)break;
          if(h>0)fxImpact(side,mo,moveName);
          let hd=(h===0)?f.dmg:calcDamage(att,def,mo.ko==='트리플킥'?{...mo,p:10*(h+1)}:mo).dmg; // 트리플킥: 10→20→30
          if(h===0&&eff>1&&RESIST_BERRY[def.item]===mo.t){hd=Math.max(1,Math.floor(hd*0.5));logs.push(`${def.ko}은(는) ${def.itemKo}(으)로 데미지를 줄였다!`);def.item='';}
          if(def.sub>0){def.sub-=hd;if(def.sub<0)def.sub=0;total+=hd;}
          else{
            if(hd>=def.hp&&hasItem(def,'Focus Band')&&chance(10)){hd=def.hp-1;logs.push(`${def.ko}은(는) 기합의머리띠로 버텨냈다!`);}
            if(def.hp===def.maxHp&&hd>=def.hp&&hasItem(def,'Focus Sash')&&!def._sashUsed){hd=def.hp-1;def._sashUsed=true;def.item='';logs.push(`${def.ko}은(는) 기합의띠로 버텨냈다!`);}
            if(def._endure&&hd>=def.hp)hd=def.hp-1;
            const hb=def.hp;def.hp=Math.max(0,def.hp-hd);total+=(hb-def.hp);
          }
          landed++;
          fxDamage(side,hd,eff,crit&&h===0);sfx('hit');hitSpark(side,TYPE_COLOR[mo.t]);sprT.classList.add("shake");renderBattle();await sleep(190);sprT.classList.remove("shake");await sleep(70);
        }
        dealt=total;if(mo.c==='p')def._tookPhys=total;else if(mo.c==='s')def._tookSpec=total;
        if(eff>=2||crit)screenShake();
        logs.push(`${landed}번 맞았다!`);
      } else {
        let dmg=f.dmg;
        if(eff>1&&RESIST_BERRY[def.item]===mo.t){dmg=Math.max(1,Math.floor(dmg*0.5));logs.push(`${def.ko}은(는) ${def.itemKo}(으)로 데미지를 줄였다!`);def.item='';}
        if(def.sub>0){def.sub-=dmg;if(def.sub<0)def.sub=0;dealt=dmg;
          msg(`${att.ko}의 ${mo.ko}! 대타출동이 대신 맞았다${def.sub<=0?" — 대타출동이 사라졌다!":""}`);
        }else{
          if(dmg>=def.hp&&hasItem(def,'Focus Band')&&chance(10)){dmg=def.hp-1;logs.push(`${def.ko}은(는) 기합의머리띠로 버텨냈다!`);}
        if(def.hp===def.maxHp&&dmg>=def.hp&&hasItem(def,'Focus Sash')&&!def._sashUsed){dmg=def.hp-1;def._sashUsed=true;def.item='';logs.push(`${def.ko}은(는) 기합의띠로 버텨냈다!`);}
          if(def._endure&&dmg>=def.hp){dmg=def.hp-1;logs.push(`${def.ko}은(는) 공격을 버텨냈다!`);}
          const hpBefore=def.hp;def.hp=Math.max(0,def.hp-dmg);dealt=hpBefore-def.hp;if(mo.c==='p')def._tookPhys=dealt;else if(mo.c==='s')def._tookSpec=dealt;
        }
        fxDamage(side,dmg,eff,crit);sfx(eff>=2?'super':(eff>0&&eff<1?'weak':'hit'));hitSpark(side,TYPE_COLOR[mo.t]);if(eff>=2||crit)screenShake();
        sprT.classList.add("shake");renderBattle();await sleep(430);sprT.classList.remove("shake");
      }
      let ex="";if(crit)ex+=" 급소에 맞았다!";if(effTxt(eff))ex+=" "+effTxt(eff);
      if(ex){msg(ex.trim());await sleep(650);}
      // 반동/흡수 (돌머리=반동무효, 해감액=흡수 시 데미지)
      if(mo.drain&&dealt>0){
        if(mo.drain>0){const h=Math.max(1,Math.floor(dealt*mo.drain/100*(hasItem(att,'Big Root')?1.3:1)));
          if(hasAbil(def,'liquid-ooze')){if(!hasAbil(att,'magic-guard')){att.hp=Math.max(0,att.hp-h);logs.push(`${att.ko}은(는) 해감액을 빨아들여 데미지를 입었다!`);}}
          else{att.hp=Math.min(att.maxHp,att.hp+h);logs.push(`${att.ko}은(는) 체력을 흡수했다!`);}}
        else if(!hasAbil(att,'magic-guard')&&!hasAbil(att,'rock-head')){const rc=Math.max(1,Math.floor(dealt*(-mo.drain)/100));att.hp=Math.max(0,att.hp-rc);logs.push(`${att.ko}도 반동 데미지를 입었다!`);}
      }
      if(hasItem(att,'Shell Bell')&&dealt>0&&!sheer&&att.hp<att.maxHp){att.hp=Math.min(att.maxHp,att.hp+Math.max(1,Math.floor(dealt/8)));logs.push(`${att.ko}은(는) 조개껍질방울로 체력을 회복했다!`);}
      // 생명의구슬 반동
      if(hasItem(att,'Life Orb')&&dealt>0&&!hasAbil(att,'magic-guard')&&!sheer){att.hp=Math.max(0,att.hp-Math.floor(att.maxHp/10));logs.push(`${att.ko}은(는) 생명의구슬 반동을 입었다!`);}
      // 접촉 특성 (방어측 → 공격측): 정전기/독가시/불꽃몸/포자/까칠한피부/유폭
      if(dealt>0&&isContact(mo)&&!att.fainted&&att.hp>0){
        if(def.hp<=0&&hasAbil(def,'aftermath')&&!hasAbil(att,'magic-guard')){att.hp=Math.max(0,att.hp-Math.floor(att.maxHp/4));logs.push(`${att.ko}은(는) 유폭에 휘말렸다!`);}
        else if(def.hp>0&&def.sub<=0)contactAbility(att,def,logs);
      }
      // 자폭/대폭발: 사용자도 쓰러짐
      if(mo.ko==='자폭'||mo.ko==='대폭발'){att.hp=0;logs.push(`${att.ko}은(는) 폭발과 함께 쓰러졌다!`);}
    }
    // 부가효과 (실드더스트/정신력/대타/기절 체크) — 하늘의은총(sg)로 2배
    const sg=hasAbil(att,'serene-grace')?2:1;
    if(!sheer&&!def.fainted&&def.hp>0&&def.sub<=0&&!hasAbil(def,'shield-dust')){
      if(mo.ail&&(!mo.ailc||chance((mo.ailc||100)*sg))){
        if(applyStatus(def,mo.ail)){logs.push(`${def.ko}은(는) ${STATUS_KR[mo.ail]} 상태가 되었다!`);
          if(hasAbil(def,'synchronize')&&['par','brn','psn','tox'].includes(mo.ail)&&applyStatus(att,mo.ail==='tox'?'psn':mo.ail))logs.push(`${att.ko}에게도 싱크로로 상태이상이 옮았다!`);}
      }
      if(mo.fl&&chance(mo.fl*sg)&&!hasAbil(def,'inner-focus'))def._flinch=true;
      // 왕의징표/예리한손톱: 10% 풀죽음
      if(!mo.fl&&(hasItem(att,"King's Rock")||hasItem(att,'Razor Fang'))&&chance(10)&&!hasAbil(def,'inner-focus'))def._flinch=true;
      if(!mo.fl&&hasAbil(att,'stench')&&chance(10)&&!hasAbil(def,'inner-focus'))def._flinch=true; // 악취
    }
    // 능력변화 (데미지기)
    if(mo.st&&!(sheer&&mo.stc)&&(!mo.stc||chance(mo.stc*sg))){
      for(const [stat,delta] of mo.st){
        if(delta>0)changeStage(att,stat,delta,logs,true);
        else if(SELF_LOWER.has(mo.ko))changeStage(att,stat,delta,logs,true);
        else if(def.sub<=0&&!def.fainted&&!hasAbil(def,'shield-dust'))changeStage(def,stat,delta,logs,false);
      }
    }
    if(dealt>0)postHitEffects(att,def,mo,logs);
    // 다이맥스 기술 부가효과 (날씨 / 능력 변화)
    if(mo.maxFx&&dealt>0){const fx=mo.maxFx;
      if(fx.w&&S.weather!==fx.w){S.weather=fx.w;S.weatherN=5;logs.push(({sun:'햇살이 강해졌다!',rain:'비가 내리기 시작했다!',sand:'모래바람이 일었다!',hail:'싸라기눈이 내리기 시작했다!'})[fx.w]);}
      if(fx.self&&!att.fainted)changeStage(att,fx.self[0],fx.self[1],logs,true);
      if(fx.foe&&!def.fainted&&def.hp>0)changeStage(def,fx.foe[0],fx.foe[1],logs,false);}
    // 내던지기: 던진 도구의 부가효과가 상대에게
    if(flungItem&&dealt>0&&!def.fainted&&def.sub<=0)applyFlingEffect(def,flungItem,logs);
    // 속박(트랩): 조이기·불꽃세례·마그마스톰 등
    if(mo.trap&&dealt>0&&!def.fainted&&def.trapped<=0){def.trapped=hasItem(att,'Grip Claw')?6:4;def.trapType=mo.ko;logs.push(`${def.ko}은(는) ${mo.ko}에 붙잡혀 빠져나갈 수 없다!`);}
    // 나무열매 (피격측·공격측 반동 후)
    checkBerries(def,logs); checkBerries(att,logs);
  } else {
    // 변화기
    await applyStatusMove(att,def,mo,logs);checkBerries(def,logs);checkBerries(att,logs);
  }
  if(mo.cg==='force-switch') forceSwitch(side==='p'?'e':'p',logs);
  if(RECHARGE.has(mo.ko)) att.recharge=true;
  // 난동(역린/날뛰기/꽃잎댄스): 2~3턴 고정 후 혼란
  if(LOCK_MOVES.has(mo.ko)&&dealt>0&&!att.fainted){
    if(!att._locked){att._locked=moveName;att._lockTurns=2+Math.floor(Math.random()*2);}
    att._lockTurns--;
    if(att._lockTurns<=0){att._locked=null;if(applyStatus(att,'cnf'))logs.push(`${att.ko}은(는) 난동으로 지쳐서 혼란에 빠졌다!`);}
  }
  // 유턴 등: 공격 후 교체 예약
  if(PIVOT_MOVES.has(mo.ko)&&dealt>0&&!att.fainted&&att.hp>0){const team=(side==='p')?S.player:S.enemy;const idx=(side==='p')?S.pIdx:S.eIdx;if(team.some((m,i)=>i!==idx&&!m.fainted))S._pivotPending=side;}

  renderBattle();
  for(const l of logs){msg(l);await sleep(720);}
  await settleDrag();
}
// 방어류 성공 판정: 연속으로 쓸수록 1 → 1/2 → 1/4…
function protectOk(att,logs){if(Math.random()<1/2**att.protectStreak){att.protectStreak++;return true;}att.protectStreak=0;logs.push("하지만 실패했다!");return false;}
async function applyStatusMove(att,def,mo,logs){
  const nm=mo.ko;
  // 싱글배틀에서는 의미 없는 기술
  if(nm==="도우미"||nm==="날따름"){logs.push("하지만 실패했다!");return;}
  if(nm==="튀어오르기"){logs.push("하지만 아무 일도 일어나지 않았다!");return;}
  // 비축하기 / 꿀꺽
  if(nm==="비축하기"){if((att._stock||0)>=3){logs.push("하지만 더 이상 비축할 수 없다!");return;}
    att._stock=(att._stock||0)+1;logs.push(`${att.ko}은(는) 힘을 ${att._stock}번 비축했다!`);changeStage(att,'def',1,logs,true);changeStage(att,'spd',1,logs,true);return;}
  if(nm==="꿀꺽"){const c=att._stock||0;if(!c){logs.push("하지만 비축한 힘이 없어 실패했다!");return;}
    att.hp=Math.min(att.maxHp,att.hp+Math.floor(att.maxHp*[0,.25,.5,1][c]));att._stock=0;att.stage.def=Math.max(-6,att.stage.def-c);att.stage.spd=Math.max(-6,att.stage.spd-c);
    sfx('heal');logs.push(`${att.ko}은(는) 비축한 힘을 삼켜 체력을 회복했다!`);return;}
  // 경혈찌르기: 무작위 능력 2랭크
  if(nm==="경혈찌르기"){const ks=['atk','def','spa','spd','spe','acc','eva'].filter(k=>att.stage[k]<6);
    if(!ks.length){logs.push("하지만 실패했다!");return;}changeStage(att,ks[Math.floor(Math.random()*ks.length)],2,logs,true);return;}
  // 리사이클: 써버린 도구 되살리기
  if(nm==="리사이클"){if(!att.item&&att.origItem&&!att._noRecycle){att.item=att.origItem;att.itemKo=(DATA.items&&DATA.items[att.item])||att.item;logs.push(`${att.ko}은(는) ${att.itemKo}을(를) 되살렸다!`);}else logs.push("하지만 실패했다!");return;}
  // 봉인: 자신과 같은 기술을 상대가 못 씀
  if(nm==="봉인"){if(!att._imprison&&def.moves.some(x=>att.moves.includes(x))){att._imprison=true;logs.push(`${att.ko}은(는) 자신과 같은 기술을 봉인했다!`);}else logs.push("하지만 실패했다!");return;}
  // 매직코트: 이번 턴 변화기 반사
  if(nm==="매직코트"){att._magicCoat=true;logs.push(`${att.ko}은(는) 매직코트로 몸을 감쌌다!`);return;}
  // 흉내내기: 상대의 마지막 기술을 배틀 동안 익힘
  if(nm==="흉내내기"){const lm=def.lastMove;const i=att.moves.findIndex(x=>M(x)&&M(x).ko==='흉내내기');
    if(lm&&lm!=='__struggle__'&&M(lm)&&!M(lm).base&&i>=0&&!att.moves.includes(lm)&&!['흉내내기','손가락흔들기','발버둥'].includes(M(lm).ko)){
      att._mimicOrig={i,name:att.moves[i],pp:att.pp[i],maxpp:att.maxpp[i]};att.moves[i]=lm;att.pp[i]=att.maxpp[i]=5;logs.push(`${att.ko}은(는) ${M(lm).ko}을(를) 흉내 냈다!`);}
    else logs.push("하지만 실패했다!");return;}
  // 텍스처2: 상대 마지막 기술에 강한 타입으로
  if(nm==="텍스처2"){const lm=def.lastMove&&M(def.lastMove);if(!lm){logs.push("하지만 실패했다!");return;}
    const c=Object.keys(TYPE_KR).filter(x=>typeMult(lm.t,[x])<1&&!att.types.includes(x));if(!c.length){logs.push("하지만 실패했다!");return;}
    const nt=c[Math.floor(Math.random()*c.length)];att.types=[nt];logs.push(`${att.ko}은(는) ${TYPE_KR[nt]} 타입이 되었다!`);return;}
  // 추억의선물: 상대 공격·특공 2랭크 하락 후 기절
  if(nm==="추억의선물"){for(const [st,dl] of (mo.st||[]))changeStage(def,st,dl,logs,false);att.hp=0;logs.push(`${att.ko}은(는) 모든 힘을 쏟아냈다…`);return;}
  if(nm==="작아지기")att._minimized=true;   // → 짓밟기 2배
  if(nm==="웅크리기")att._curled=true;      // → 구르기·아이스볼 2배
  // 도발
  if(nm==="도발"){if(def.taunt<=0){def.taunt=3;logs.push(`${def.ko}은(는) 도발을 받아 변화기술을 사용할 수 없게 되었다!`);}else logs.push("하지만 실패했다!");return;}
  // 앙코르
  if(nm==="앙코르"){if(def.lastMove&&def.encore<=0&&def.moves.includes(def.lastMove)){def.encore=3;def.encoreMove=def.lastMove;logs.push(`${def.ko}은(는) 앙코르를 받았다!`);}else logs.push("하지만 실패했다!");return;}
  // 리플렉터 / 빛의장막 (빛의점토로 8턴)
  if(nm==="리플렉터"||nm==="빛의장막"){
    const scr=(att===active())?S.pScreen:S.eScreen; const dur=hasItem(att,'Light Clay')?8:5;
    if(nm==="리플렉터"){if(scr.reflect>0){logs.push("하지만 실패했다!");return;}scr.reflect=dur;logs.push(`${att===active()?'우리 편':'상대'}에 리플렉터가 펼쳐져 물리 데미지가 약해진다!`);}
    else{if(scr.light>0){logs.push("하지만 실패했다!");return;}scr.light=dur;logs.push(`${att===active()?'우리 편':'상대'}에 빛의장막이 펼쳐져 특수 데미지가 약해진다!`);}
    return;
  }
  // 방어류
  if(nm==="다이월"){att._protect=true;att._maxGuard=true;logs.push(`${att.ko}은(는) 다이월로 몸을 지켰다!`);return;}
  if(nm==="방어"||nm==="판별"||nm==="가드"||nm==="니들가드"){if(!protectOk(att,logs))return;att._protect=true;logs.push(`${att.ko}은(는) 몸을 지켜 태세를 갖췄다!`);return;}
  // 버티기
  if(nm==="버티기"){if(!protectOk(att,logs))return;att._endure=true;logs.push(`${att.ko}은(는) 공격을 버틸 준비를 했다!`);return;}
  // 배턴터치 (교체 + 랭크 계승)
  if(nm==="배턴터치"){const isP=att===active();const team=isP?S.player:S.enemy;const idx=isP?S.pIdx:S.eIdx;
    if(team.some((m,i)=>i!==idx&&!m.fainted)){att._batonPass=true;S._pivotPending=isP?'p':'e';logs.push(`${att.ko}은(는) 배턴터치로 교체를 준비했다!`);}else logs.push("하지만 실패했다!");return;}
  // 뽐내기/부추기기 (혼란 + 상대 랭크업)
  if(mo.cg==='swagger'){if(applyStatus(def,'cnf'))logs.push(`${def.ko}은(는) 혼란에 빠졌다!`);if(mo.st)for(const [s,dl] of mo.st)changeStage(def,s,dl,logs,false);return;}
  // 잠자기
  if(nm==="잠자기"){att.hp=att.maxHp;att.status='slp';att.slpN=2;logs.push(`${att.ko}은(는) 잠들어 체력을 모두 회복했다!`);return;}
  // 대타출동
  if(nm==="대타출동"){if(att.hp>att.maxHp/4&&att.sub<=0){att.hp-=Math.floor(att.maxHp/4);att.sub=Math.floor(att.maxHp/4);logs.push(`${att.ko}은(는) 분신을 만들었다!`);}else logs.push("하지만 실패했다!");return;}
  // 씨뿌리기
  if(nm==="씨뿌리기"){if(!def.types.includes('grass')&&!def.seeded){def.seeded=true;logs.push(`${def.ko}에게 씨앗을 심었다!`);}else logs.push("하지만 실패했다!");return;}
  // 스텔스록
  if(nm==="스텔스록"){const haz=(att===active())?S.eHaz:S.pHaz;if(!haz.sr){haz.sr=true;logs.push("상대의 발밑에 뾰족한 바위가 떠올랐다!");}else logs.push("하지만 실패했다!");return;}
  // 압정뿌리기 / 독압정
  if(nm==="압정뿌리기"){const h=(att===active())?S.eHaz:S.pHaz;h.spikes=Math.min(3,(h.spikes||0)+1);logs.push("상대의 발밑에 압정이 흩뿌려졌다!");return;}
  if(nm==="독압정"){const h=(att===active())?S.eHaz:S.pHaz;h.tspikes=Math.min(2,(h.tspikes||0)+1);logs.push("상대의 발밑에 독압정이 흩뿌려졌다!");return;}
  // 신비의부적 / 순풍
  if(nm==="신비의부적"){const sd=(att===active())?S.pSide:S.eSide;sd.safeguard=5;logs.push(`${att===active()?'우리 편':'상대'}이(가) 신비의부적에 둘러싸였다!`);return;}
  if(nm==="순풍"){const sd=(att===active())?S.pSide:S.eSide;if(sd.tailwind>0){logs.push("하지만 실패했다!");return;}sd.tailwind=4;logs.push(`${att===active()?'우리 편':'상대'}에 순풍이 불기 시작했다!`);return;}
  // 흰안개: 양쪽 랭크 초기화
  if(nm==="흰안개"){for(const x of [att,def]){for(const k in x.stage)x.stage[k]=0;}logs.push("모든 능력 변화가 원래대로 돌아갔다!");return;}
  // 배북
  if(nm==="배북"){if(att.hp>Math.floor(att.maxHp/2)){att.hp-=Math.floor(att.maxHp/2);att.stage.atk=6;sfx('stat');logs.push(`${att.ko}은(는) 체력을 깎아 공격을 최대까지 끌어올렸다!`);}else logs.push("하지만 실패했다!");return;}
  // 저주
  if(nm==="저주"){ if(att.types.includes('ghost')){ if(att.hp>Math.floor(att.maxHp/2)){att.hp-=Math.floor(att.maxHp/2);def.cursed=true;logs.push(`${att.ko}은(는) 체력을 깎아 ${def.ko}을(를) 저주했다!`);}else logs.push("하지만 실패했다!"); } else { changeStage(att,'atk',1,logs,true);changeStage(att,'def',1,logs,true);changeStage(att,'spe',-1,logs,true);} return;}
  // 자기암시: 상대 랭크 복사
  if(nm==="자기암시"){for(const k in def.stage)att.stage[k]=def.stage[k];logs.push(`${att.ko}은(는) 상대의 능력 변화를 복사했다!`);return;}
  // 아픔나누기
  if(nm==="아픔나누기"){const avg=Math.floor((att.hp+def.hp)/2);att.hp=Math.min(att.maxHp,avg);def.hp=Math.min(def.maxHp,avg);logs.push("서로의 체력을 반씩 나눴다!");return;}
  // 아쿠아링 / 뿌리박기
  if(nm==="아쿠아링"){if(!att.aquaRing){att.aquaRing=true;logs.push(`${att.ko}은(는) 아쿠아링을 둘렀다!`);}else logs.push("하지만 실패했다!");return;}
  if(nm==="뿌리박기"){if(!att.ingrain){att.ingrain=true;logs.push(`${att.ko}은(는) 뿌리를 내렸다!`);}else logs.push("하지만 실패했다!");return;}
  // 하품
  if(nm==="하품"){if(!def.status&&def.drowsy<=0&&!statusBlockedByAbil(def,'slp')){def.drowsy=2;logs.push(`${def.ko}은(는) 졸음이 몰려온다…`);}else logs.push("하지만 실패했다!");return;}
  // 헤롱헤롱
  if(nm==="헤롱헤롱"){if(!def.attract&&!hasAbil(def,'oblivious')){def.attract=true;logs.push(`${def.ko}은(는) 헤롱헤롱 상태가 되었다!`);}else logs.push("하지만 실패했다!");return;}
  // 치료방울 / 아로마테라피
  if(nm==="치료방울"||nm==="아로마테라피"){const team=(att===active())?S.player:S.enemy;team.forEach(x=>{x.status=null;x.toxN=0;});sfx('heal');logs.push("팀 전체의 상태이상이 나았다!");return;}
  // 리프레시: 자신의 상태이상 치유
  if(nm==="리프레시"){if(att.status){att.status=null;att.toxN=0;sfx('heal');logs.push(`${att.ko}은(는) 상태이상이 나았다!`);}else logs.push("하지만 실패했다!");return;}
  // 트릭 / 바꿔치기: 도구 교환
  if(nm==="트릭"||nm==="바꿔치기"){
    if(hasAbil(def,'sticky-hold')){logs.push(`${def.ko}은(는) 점착으로 도구를 지켰다!`);return;}
    if(!att.item&&!def.item){logs.push("하지만 실패했다!");return;}
    const ai=att.item,ak=att.itemKo; att.item=def.item;att.itemKo=def.itemKo; def.item=ai;def.itemKo=ak;
    att._choiceLock=null;def._choiceLock=null;
    logs.push(`${att.ko}은(는) 서로의 도구를 바꿨다! (${att.ko}: ${att.itemKo||'없음'} / ${def.ko}: ${def.itemKo||'없음'})`);
    return;
  }
  // 회복류
  if(mo.heal){if(att.hp>=att.maxHp){logs.push("하지만 체력이 가득 차 있다!");return;}att.hp=Math.min(att.maxHp,att.hp+Math.floor(att.maxHp*mo.heal/100));sfx('heal');logs.push(`${att.ko}은(는) 체력을 회복했다!`);return;}
  // 날씨
  const W={"쾌청":'sun',"화창한날씨":'sun',"비바라기":'rain',"모래바람":'sand',"싸라기눈":'hail'};
  if(W[nm]){S.weather=W[nm];S.weatherN=hasItem(att,{sun:'Heat Rock',rain:'Damp Rock',sand:'Smooth Rock',hail:'Icy Rock'}[W[nm]])?8:5;logs.push(({sun:"햇살이 강해졌다!",rain:"비가 내리기 시작했다!",sand:"모래바람이 몰아치기 시작했다!",hail:"싸라기눈이 내리기 시작했다!"})[W[nm]]);return;}
  // 상태이상 부여
  if(mo.ail){
    if(mo.t==='electric'&&def.types.includes('ground')){logs.push(`${def.ko}에게는 효과가 없는 것 같다…`);return;}
    if(applyStatus(def,mo.ail)){logs.push(`${def.ko}은(는) ${STATUS_KR[mo.ail]} 상태가 되었다!`);
      if(hasAbil(def,'synchronize')&&['par','brn','psn','tox'].includes(mo.ail)&&applyStatus(att,mo.ail==='tox'?'psn':mo.ail))logs.push(`${att.ko}에게도 싱크로로 상태이상이 옮았다!`);}
    else logs.push("하지만 효과가 없었다…");return;}
  // ===== 추가 변화기들 =====
  const isP=att===active();
  // 희망사항: 다음 턴 회복
  if(nm==="희망사항"){const slot=isP?'pWish':'eWish';if(S[slot]){logs.push("하지만 실패했다!");return;}S[slot]={turns:1,hp:Math.floor(att.maxHp/2)};logs.push(`${att.ko}은(는) 소원을 빌었다!`);return;}
  // 검은눈빛/거미집/블록: 교체 봉쇄
  if(nm==="검은눈빛"||nm==="거미집"||nm==="블록"){if(!def.noSwitch){def.noSwitch=true;logs.push(`${def.ko}은(는) 도망칠 수 없게 되었다!`);}else logs.push("하지만 실패했다!");return;}
  // 전자부유: 5턴 땅 무효
  if(nm==="전자부유"){if(att.magnetRise<=0){att.magnetRise=5;logs.push(`${att.ko}은(는) 전자기의 힘으로 떠올랐다!`);}else logs.push("하지만 실패했다!");return;}
  // 길동무
  if(nm==="길동무"){att.destinyBond=true;logs.push(`${att.ko}은(는) 상대를 길동무로 삼으려 한다!`);return;}
  // 멸망의노래
  if(nm==="멸망의노래"){for(const m of [att,def]){if(m.perish<=0)m.perish=3;}logs.push("모든 포켓몬이 멸망의노래를 들었다! (3턴 후 쓰러진다)");return;}
  // 악몽
  if(nm==="악몽"){if(def.status==='slp'&&!def.nightmare){def.nightmare=true;logs.push(`${def.ko}은(는) 악몽에 시달리기 시작했다!`);}else logs.push("하지만 실패했다!");return;}
  // 기충전
  if(nm==="기충전"){if(att._focus){logs.push("하지만 실패했다!");return;}att._focus=true;logs.push(`${att.ko}은(는) 기합을 넣었다! (급소율 상승)`);return;}
  if(nm==="충전"){changeStage(att,'spd',1,logs,true);att._charged=true;logs.push(`${att.ko}은(는) 전기를 모았다!`);return;}
  // 트릭룸
  if(nm==="트릭룸"){if(S.trickRoom>0){S.trickRoom=0;logs.push("뒤틀린 공간이 원래대로 돌아갔다!");}else{S.trickRoom=5;logs.push("사방이 뒤틀려 느린 포켓몬이 먼저 움직이게 되었다!");}return;}
  // 물놀이/흙놀이
  if(nm==="물놀이"){S.waterSport=5;logs.push("물놀이로 불꽃 기술이 약해진다!");return;}
  if(nm==="흙놀이"){S.mudSport=5;logs.push("흙놀이로 전기 기술이 약해진다!");return;}
  // 고민씨
  if(nm==="고민씨"){def.ability='insomnia';def.abilityKo=ABKO['insomnia']||'불면';if(def.status==='slp'){def.status=null;def.slpN=0;}logs.push(`${def.ko}의 특성이 불면이 되었다!`);return;}
  // 역할
  if(nm==="역할"){if(def.ability&&def.ability!=='__off__'){att.ability=def.ability;att.abilityKo=def.abilityKo;logs.push(`${att.ko}은(는) ${def.ko}의 ${att.abilityKo} 특성을 복사했다!`);}else logs.push("하지만 실패했다!");return;}
  // 위액: 특성 무효화
  if(nm==="위액"){def.ability='__off__';def.abilityKo='(무효화됨)';def.abilityOff=true;logs.push(`${def.ko}의 특성이 무효화되었다!`);return;}
  // 파워트릭: 공↔방 교환
  if(nm==="파워트릭"){const t=att.stats.atk;att.stats.atk=att.stats.def;att.stats.def=t;logs.push(`${att.ko}은(는) 공격과 방어를 바꿨다!`);return;}
  // 꿰뚫어보기/판별: 고스트도 노멀/격투로 맞힘 + 회피 무시
  if(nm==="꿰뚫어보기"){def.foresight=true;logs.push(`${att.ko}은(는) ${def.ko}을(를) 꿰뚫어봤다!`);return;}
  // 마음의눈: 다음 공격 필중
  if(nm==="마음의눈"){att.lockOn=true;logs.push(`${att.ko}은(는) 조준을 맞췄다!`);return;}
  // 사슬묶기: 마지막 기술 봉인
  if(nm==="사슬묶기"){if(def.lastMove&&def.disableTurns<=0){def.disableMove=def.lastMove;def.disableTurns=4;logs.push(`${def.ko}의 ${M(def.lastMove).ko}이(가) 사슬묶기 당했다!`);}else logs.push("하지만 실패했다!");return;}
  // 트집: 같은 기술 연속 금지
  if(nm==="트집"){if(!def.torment){def.torment=true;logs.push(`${def.ko}은(는) 트집을 잡혔다!`);}else logs.push("하지만 실패했다!");return;}
  // 원한: 마지막 기술 PP 감소
  if(nm==="원한"){if(def.lastMove){const i=def.moves.indexOf(def.lastMove);if(i>=0){def.pp[i]=Math.max(0,def.pp[i]-4);logs.push(`${def.ko}의 ${M(def.lastMove).ko} PP가 줄었다!`);return;}}logs.push("하지만 실패했다!");return;}
  // 원념: 이 포켓몬이 쓰러지면 상대 기술 PP 소진 (간이)
  if(nm==="원념"){att._grudge=true;logs.push(`${att.ko}은(는) 원념을 걸었다!`);return;}
  // 능력변화
  if(mo.st){const self=mo.tg==='self';const tgt=self?att:def;for(const [stat,delta] of mo.st)changeStage(tgt,stat,delta,logs,self);return;}
  // 그 외(더블 전용·복잡 기술): 효과 없음 안내
  logs.push(`${att.ko}은(는) ${nm}을(를) 썼지만 큰 효과는 없었다…`);
}
/* 행동 전 상태 처리 → 'ok'|'skip'|'cnf-hit' */
async function beforeMove(m,side,moveName){
  m._protect=false;m._endure=false;m._maxGuard=false;
  if(m.dmax>0)m._flinch=false; // 다이맥스: 풀죽음 무효
  const isSleepTalk = moveName&&M(moveName)&&(M(moveName).ko==='잠꼬대'||M(moveName).ko==='코골기');
  if(hasAbil(m,'truant')){if(m._loafing){m._loafing=false;msg(`${m.ko}은(는) 게으름을 피우고 있다!`);await sleep(700);return 'skip';}else m._loafing=true;}
  if(m.recharge){m.recharge=false;msg(`${m.ko}은(는) 공격의 반동으로 움직일 수 없다!`);await sleep(720);return 'skip';}
  if(m.status==='frz'){if(Math.random()<0.2){m.status=null;}else{msg(`${m.ko}은(는) 얼어서 움직일 수 없다!`);await sleep(650);return 'skip';}}
  if(m.status==='slp'){if(m.slpN>0){m.slpN-=hasAbil(m,'early-bird')?2:1;if(m.slpN<=0){m.slpN=0;m.status=null;msg(`${m.ko}은(는) 잠에서 깼다!`);await sleep(600);}else if(!isSleepTalk){msg(`${m.ko}은(는) 쿨쿨 잠들어 있다.`);await sleep(650);return 'skip';}}}
  if(m._flinch){m._flinch=false;if(hasAbil(m,'steadfast')&&m.stage.spe<6){m.stage.spe++;msg(`${m.ko}은(는) 풀이 죽었지만 불굴의마음으로 스피드가 올랐다!`);}else msg(`${m.ko}은(는) 풀이 죽어 움직이지 못했다!`);await sleep(650);return 'skip';}
  if(m.status==='par'&&Math.random()<0.25){msg(`${m.ko}은(는) 몸이 저려 움직일 수 없다!`);await sleep(650);return 'skip';}
  if(m.status==='cnf'||m.cnfN>0){/* 혼란은 cnfN로 관리 */}
  if(m.cnfN>0){m.cnfN--;if(m.cnfN<=0){msg(`${m.ko}의 혼란이 풀렸다!`);await sleep(600);}
    else{msg(`${m.ko}은(는) 혼란에 빠져있다…`);await sleep(600);
      if(Math.random()<1/3){const dm=Math.floor(((2*m.lv/5+2)*40*m.stats.atk/m.stats.def)/50)+2;m.hp=Math.max(0,m.hp-dm);msg(`${m.ko}은(는) 영문도 모른채 자신을 공격했다!`);await sleep(650);return 'cnf-hit';}}}
  if(m.attract&&Math.random()<0.5){msg(`${m.ko}은(는) 헤롱헤롱해서 움직일 수 없다!`);await sleep(650);return 'skip';}
  return 'ok';
}
/* 턴 종료 데미지 (독/화상/날씨/씨앗) */
async function endTurn(m,side){
  if(m.fainted||m.hp<=0)return;
  const logs=[]; const mg=hasAbil(m,'magic-guard');
  // 화상/독/맹독 (포이즌힐·매직가드 반영)
  if(m.status==='brn'&&!mg){m.hp=Math.max(0,m.hp-Math.max(1,Math.floor(m.maxHp/16)));logs.push(`${m.ko}은(는) 화상 데미지를 입었다!`);}
  if(m.status==='psn'){ if(hasAbil(m,'poison-heal')){if(m.hp<m.maxHp){m.hp=Math.min(m.maxHp,m.hp+Math.floor(m.maxHp/8));logs.push(`${m.ko}은(는) 포이즌힐로 회복했다!`);}} else if(!mg){m.hp=Math.max(0,m.hp-Math.max(1,Math.floor(m.maxHp/8)));logs.push(`${m.ko}은(는) 독 데미지를 입었다!`);}}
  if(m.status==='tox'){ if(hasAbil(m,'poison-heal')){if(m.hp<m.maxHp){m.hp=Math.min(m.maxHp,m.hp+Math.floor(m.maxHp/8));logs.push(`${m.ko}은(는) 포이즌힐로 회복했다!`);}} else if(!mg){m.toxN++;m.hp=Math.max(0,m.hp-Math.max(1,Math.floor(m.maxHp*m.toxN/16)));logs.push(`${m.ko}은(는) 맹독 데미지를 입었다!`);}}
  // 날씨 데미지 (면역 특성 반영)
  if(S.weather==='sand'&&!mg&&!m.types.some(t=>['rock','ground','steel'].includes(t))&&!hasAbil(m,'sand-veil')&&!hasAbil(m,'sand-force')){m.hp=Math.max(0,m.hp-Math.floor(m.maxHp/16));logs.push(`${m.ko}은(는) 모래바람에 시달렸다!`);}
  if(S.weather==='hail'&&!mg&&!m.types.includes('ice')&&!hasAbil(m,'snow-cloak')&&!hasAbil(m,'ice-body')){m.hp=Math.max(0,m.hp-Math.floor(m.maxHp/16));logs.push(`${m.ko}은(는) 싸라기눈에 시달렸다!`);}
  // 씨뿌리기
  if(m.seeded&&m.hp>0&&!mg){const d=Math.max(1,Math.floor(m.maxHp/8));m.hp=Math.max(0,m.hp-d);
    const other=side==='p'?eActive():active();if(other&&!other.fainted)other.hp=Math.min(other.maxHp,other.hp+d);
    logs.push(`${m.ko}은(는) 씨앗에 체력을 빼앗겼다!`);}
  // 아쿠아링/뿌리박기 회복
  if(m.hp>0&&(m.aquaRing||m.ingrain)&&m.hp<m.maxHp){let h=0;if(m.aquaRing)h+=Math.floor(m.maxHp/16);if(m.ingrain)h+=Math.floor(m.maxHp/16);if(hasItem(m,'Big Root'))h=Math.floor(h*1.3);m.hp=Math.min(m.maxHp,m.hp+h);logs.push(`${m.ko}은(는) 체력을 조금 회복했다!`);}
  // 저주 데미지
  if(m.hp>0&&m.cursed&&!mg){m.hp=Math.max(0,m.hp-Math.floor(m.maxHp/4));logs.push(`${m.ko}은(는) 저주에 시달렸다!`);}
  // 하품 → 잠듦
  if(m.hp>0&&m.drowsy>0){m.drowsy--;if(m.drowsy<=0&&!m.status){if(applyStatus(m,'slp'))logs.push(`${m.ko}은(는) 졸음을 참지 못하고 잠들었다!`);}}
  // 속박 데미지
  if(m.hp>0&&m.trapped>0){if(!mg){m.hp=Math.max(0,m.hp-Math.max(1,Math.floor(m.maxHp/8)));logs.push(`${m.ko}은(는) ${m.trapType||'속박'}에서 벗어나지 못해 데미지를 입었다!`);}m.trapped--;if(m.trapped<=0){m.trapType=null;logs.push(`${m.ko}은(는) 속박에서 풀려났다!`);}}
  // 날씨 회복/반동 특성
  if(m.hp>0){
    if(S.weather==='rain'&&hasAbil(m,'rain-dish')&&m.hp<m.maxHp){m.hp=Math.min(m.maxHp,m.hp+Math.floor(m.maxHp/16));logs.push(`${m.ko}은(는) 젖은접시로 회복했다!`);}
    if(S.weather==='rain'&&hasAbil(m,'dry-skin')&&m.hp<m.maxHp){m.hp=Math.min(m.maxHp,m.hp+Math.floor(m.maxHp/8));logs.push(`${m.ko}은(는) 건조피부로 회복했다!`);}
    if(S.weather==='hail'&&hasAbil(m,'ice-body')&&m.hp<m.maxHp){m.hp=Math.min(m.maxHp,m.hp+Math.floor(m.maxHp/16));logs.push(`${m.ko}은(는) 아이스바디로 회복했다!`);}
    if(S.weather==='sun'&&hasAbil(m,'dry-skin')&&!mg){m.hp=Math.max(0,m.hp-Math.floor(m.maxHp/8));logs.push(`${m.ko}은(는) 건조피부로 햇살에 데미지를 입었다!`);}
    if(S.weather==='sun'&&hasAbil(m,'solar-power')&&!mg){m.hp=Math.max(0,m.hp-Math.floor(m.maxHp/8));logs.push(`${m.ko}은(는) 솔라파워의 반동을 입었다!`);}
  }
  // 도구: 먹다남은음식/검은해감/구슬
  if(m.hp>0){
    if(hasItem(m,'Leftovers')&&m.hp<m.maxHp){m.hp=Math.min(m.maxHp,m.hp+Math.floor(m.maxHp/16));logs.push(`${m.ko}은(는) 먹다남은음식으로 회복했다!`);}
    if(hasItem(m,'Black Sludge')){ if(m.types.includes('poison')){if(m.hp<m.maxHp){m.hp=Math.min(m.maxHp,m.hp+Math.floor(m.maxHp/16));logs.push(`${m.ko}은(는) 검은해감으로 회복했다!`);}} else if(!hasAbil(m,'magic-guard')){m.hp=Math.max(0,m.hp-Math.floor(m.maxHp/8));logs.push(`${m.ko}은(는) 검은해감에 데미지를 입었다!`);} }
    if(hasItem(m,'Toxic Orb')&&!m.status){if(applyStatus(m,'tox'))logs.push(`${m.ko}은(는) 맹독구슬로 맹독 상태가 되었다!`);}
    if(hasItem(m,'Flame Orb')&&!m.status){if(applyStatus(m,'brn'))logs.push(`${m.ko}은(는) 화염구슬로 화상을 입었다!`);}
  }
  checkBerries(m,logs);
  // 가속
  if(m.hp>0&&hasAbil(m,'speed-boost')&&m.stage.spe<6){m.stage.spe++;logs.push(`${m.ko}은(는) 가속으로 스피드가 올랐다!`);}
  // 탈피/촉촉바디
  if(m.hp>0&&m.status){ if(hasAbil(m,'shed-skin')&&Math.random()<1/3){m.status=null;m.toxN=0;logs.push(`${m.ko}은(는) 탈피로 상태이상이 나았다!`);}
    else if(hasAbil(m,'hydration')&&S.weather==='rain'){m.status=null;m.toxN=0;logs.push(`${m.ko}은(는) 촉촉바디로 상태이상이 나았다!`);} }
  if(m._slowStart>0)m._slowStart--;
  // 위시: 다음 턴 회복
  const wishSlot=side==='p'?'pWish':'eWish';
  if(S[wishSlot]){S[wishSlot].turns--;if(S[wishSlot].turns<=0){const h=S[wishSlot].hp;S[wishSlot]=null;if(m.hp>0&&m.hp<m.maxHp){m.hp=Math.min(m.maxHp,m.hp+h);logs.push(`${m.ko}은(는) 소원의 힘으로 회복했다!`);}}}
  // 악몽
  if(m.hp>0&&m.nightmare){if(m.status==='slp'){if(!mg){m.hp=Math.max(0,m.hp-Math.floor(m.maxHp/4));logs.push(`${m.ko}은(는) 악몽에 시달렸다!`);}}else m.nightmare=false;}
  // 전자부유/사슬묶기 카운트다운
  if(m.magnetRise>0){m.magnetRise--;if(m.magnetRise<=0)logs.push(`${m.ko}은(는) 전자부유가 풀렸다.`);}
  if(m.disableTurns>0){m.disableTurns--;if(m.disableTurns<=0){m.disableMove=null;logs.push(`${m.ko}의 사슬묶기가 풀렸다.`);}}
  // 멸망의노래
  if(m.hp>0&&m.perish>0){m.perish--;logs.push(`${m.ko}의 멸망 카운트… ${m.perish}`);if(m.perish<=0){m.hp=0;logs.push(`${m.ko}은(는) 멸망의노래로 쓰러졌다!`);}}
  if(logs.length){renderBattle();for(const l of logs){msg(l);await sleep(650);}}
}
// 미래예지 착탄 처리
async function resolveFuture(side){
  const slot=side==='p'?'pFuture':'eFuture'; const f=S[slot]; if(!f)return;
  f.turns--; if(f.turns>0)return; S[slot]=null;
  const tgt=side==='p'?active():eActive(); if(!tgt||tgt.fainted)return;
  msg(`${f.srcKo}이(가) 걸어둔 ${f.ko}이(가) ${tgt.ko}을(를) 덮쳤다!`);sfx('select');await sleep(800);
  const eff=typeMult(f.type,tgt.types);
  if(eff===0){msg(`${tgt.ko}에게는 효과가 없는 것 같다…`);await sleep(700);return;}
  const D=effStat(tgt,'spd');
  let dmg=Math.max(1,Math.floor(Math.floor(Math.floor(2*(f.lv||100)/5+2)*f.power*f.spa/D)/50)+2);
  dmg=Math.max(1,Math.floor(dmg*eff*rnd(.85,1)));
  if(tgt.sub>0){tgt.sub-=dmg;if(tgt.sub<0)tgt.sub=0;}else tgt.hp=Math.max(0,tgt.hp-dmg);
  sfx(eff>=2?'super':'hit');hitSpark(side==='p'?'e':'p',TYPE_COLOR[f.type]);renderBattle();await sleep(750);
  if(effTxt(eff)){msg(effTxt(eff));await sleep(600);}
}
function forceSwitch(targetSide,logs){
  const team=targetSide==='p'?S.player:S.enemy;
  const idx=targetSide==='p'?S.pIdx:S.eIdx;
  const cur=team[idx]; if(cur&&cur.dmax>0){logs.push(`${cur.ko}은(는) 다이맥스 중이라 끌려나가지 않는다!`);return;}
  if(cur&&(hasAbil(cur,'suction-cups')||cur.ingrain)){logs.push(`${cur.ko}은(는) ${cur.ingrain?'뿌리를 내려':'흡반으로'} 버텨냈다!`);return;}
  const alive=team.map((m,i)=>i).filter(i=>i!==idx&&!team[i].fainted);
  if(alive.length){const ni=alive[Math.floor(Math.random()*alive.length)];
    if(targetSide==='p')S.pIdx=ni;else S.eIdx=ni;
    onEnter(team[ni]);S._dragged={m:team[ni],side:targetSide};logs.push(`${team[ni].ko}이(가) 끌려나왔다!`);}
}
// 끌려나온 포켓몬의 등장 처리 (특성·스텔스록·압정)
async function settleDrag(){const d=S._dragged;if(!d)return;S._dragged=null;await onSwitchIn(d.m,d.side);}
// ===== 유턴/배턴터치 교체 =====
async function handlePivot(side){
  if(S._pivotPending!==side)return;
  S._pivotPending=null;
  const isP=side==='p'; const team=isP?S.player:S.enemy; const idx=isP?S.pIdx:S.eIdx; const cur=team[idx];
  if(!cur||cur.fainted){if(cur)cur._batonPass=false;return;}
  const alive=team.map((m,i)=>i).filter(i=>i!==idx&&!team[i].fainted);
  const pass=cur._batonPass?{stage:Object.assign({},cur.stage),cnfN:cur.cnfN,sub:cur.sub,seeded:cur.seeded,_focus:cur._focus}:null; cur._batonPass=false;
  if(!alive.length)return;
  if(isP&&!AUTO){ await new Promise(res=>openPivotMenu(res,pass)); }
  else{ let cand=alive[0],best=1e9;const foe=isP?eActive():active();
    for(const i of alive){const fr=maxThreat(foe,team[i]);if(fr<best){best=fr;cand=i;}}
    await doPivotSwitch(side,cand,pass);
  }
}
async function doPivotSwitch(side,idx,pass){
  const isP=side==='p'; const cur=isP?active():eActive();
  msg(`${isP?'':'상대의 '}${cur.ko}은(는) 돌아왔다!`);await sleep(650);
  if(isP){endDmax(active());S.pIdx=idx;}else S.eIdx=idx;
  const nm=isP?active():eActive(); onEnter(nm);
  if(pass)Object.assign(nm,pass); // 배턴터치: 랭크·혼란·대타·씨뿌리기 계승
  renderBattle();msg(`${isP?'가라, ':'상대는 '}${nm.ko}${isP?'!':'을(를) 내보냈다!'}`);sfx('select');await sleep(750);
  await onSwitchIn(nm,side);
}
function openPivotMenu(resolve,pass){
  $("menu-main").classList.add("hidden");$("menu-switch").classList.remove("hidden");$("btn-switch-cancel").classList.add("hidden");
  const list=$("switch-list");list.innerHTML="";
  msg("교체할 포켓몬을 선택하세요! (유턴/배턴터치)");
  S.player.forEach((m,i)=>{const cur=i===S.pIdx;const b=document.createElement("button");b.className="card";b.style.padding="8px";b.disabled=m.fainted||cur;
    b.innerHTML=`<img class="sprite" src="${spriteURL(m.spriteId,true)}" style="width:64px;height:64px;${m.fainted?'filter:grayscale(1);opacity:.4':''}" onerror="this.src='${spriteURL(m.spriteId)}'"><div class="nm" style="font-size:13px">${m.ko}${cur?' (교전중)':''}</div><div class="hp-text" style="text-align:center">HP ${Math.max(0,Math.ceil(m.hp))}/${m.maxHp}${m.fainted?' 💀':''}</div>`;
    b.onclick=async()=>{$("menu-switch").classList.add("hidden");await doPivotSwitch('p',i,pass);resolve();};list.appendChild(b);});
}
/* ===== 턴 진행 ===== */
function speedOf(m){return effStat(m,'spe');}
// 기대 데미지(난수 평균·급소 제외, 도구/특성/화면 반영)
function estimateDamage(att,def,mo){
  if(!mo||mo.c==='x')return 0;
  if(mo.ko==='꿈먹기'&&def.status!=='slp')return 0;   // 조건부: 상대 수면
  if(mo.ko==='코골기'&&att.status!=='slp')return 0;   // 조건부: 자신 수면
  if(mo.ko==='속이기'&&!att._fakeOutOK)return 0;      // 조건부: 첫 턴
  if(FIXED_MOVES.has(mo.ko)){if(!mo.struggle&&typeMult(mo.t,def.types)===0)return 0;return fixedDamage(att,def,mo)||0;}
  if(!mo.base){const r=dynMove(att,def,mo,null,true);if(!r.mo)return 0;mo=r.mo;} // 조건부 위력·타입
  if(!mo.p)return 0;
  if(!mo.struggle&&typeMult(mo.t,def.types)===0)return 0;
  // 흡수/무효 특성
  if(!mo.struggle){const t=mo.t;
    if(t==='ground'&&(hasAbil(def,'levitate')||def.magnetRise>0))return 0;
    if(t==='water'&&(hasAbil(def,'water-absorb')||hasAbil(def,'dry-skin')))return 0;
    if(t==='electric'&&(hasAbil(def,'volt-absorb')||hasAbil(def,'motor-drive')))return 0;
    if(t==='fire'&&hasAbil(def,'flash-fire'))return 0;
    if(hasAbil(def,'wonder-guard')&&typeMult(t,def.types)<2)return 0;}
  const A=mo.c==='p'?effStat(att,'atk'):effStat(att,'spa');
  const D=mo.c==='p'?effStat(def,'def'):effStat(def,'spd');
  let pw=mo.p; if(att.tera&&mo.t===att.tera&&pw<60&&!mo.mh&&!(mo.pr>0)&&!mo.gx)pw=60; // 테라스탈: 약한 기술 위력 60 보정
  let dmg=Math.floor(Math.floor(Math.floor(2*att.lv/5+2)*pw*A/D)/50)+2;
  let stab=(!mo.struggle&&att.types.includes(mo.t))?(hasAbil(att,'adaptability')?2:1.5):1;
  if(att.tera&&!mo.struggle){const o=att._teraOrig||[];stab=mo.t===att.tera?(o.includes(mo.t)?2:1.5):(o.includes(mo.t)?1.5:1);} // 테라스탈 자속
  const eff=mo.struggle?1:effVs(mo.t,def,mo);
  let w=1;if(S.weather==='sun'){if(mo.t==='fire')w=1.5;if(mo.t==='water')w=.5;}if(S.weather==='rain'){if(mo.t==='water')w=1.5;if(mo.t==='fire')w=.5;}
  let am=1;
  if(S.waterSport&&mo.t==='fire')am*=0.5; if(S.mudSport&&mo.t==='electric')am*=0.5;
  if(mo.p<=60&&hasAbil(att,'technician'))am*=1.5;
  if(hasAbil(att,'iron-fist')&&PUNCH.has(mo.ko))am*=1.2;
  if(hasAbil(att,'tinted-lens')&&eff>0&&eff<1)am*=2;
  if(att._flashFire&&mo.t==='fire')am*=1.5;
  // 메가진화 특성
  if(hasAbil(att,'tough-claws')&&isContact(mo))am*=1.3;
  if(hasAbil(att,'strong-jaw')&&BITE.has(mo.ko))am*=1.5;
  if(hasAbil(att,'mega-launcher')&&PULSE.has(mo.ko))am*=1.5;
  if(mo._ate)am*=1.2;
  if(hasAbil(att,'sand-force')&&S.weather==='sand'&&['rock','ground','steel'].includes(mo.t))am*=1.3;
  if(isSheer(att,mo))am*=1.3;
  if(hasAbil(att,'parental-bond')&&!mo.mh&&!mo.gx)am*=1.25; // 부자유친(근사): 2타 합산 1.25배
  if(mo.gx&&def._protect)am*=0.25; // Z기술·다이맥스기술: 방어 관통 ¼
  if(att.hp<=att.maxHp/3){if((hasAbil(att,'overgrow')&&mo.t==='grass')||(hasAbil(att,'blaze')&&mo.t==='fire')||(hasAbil(att,'torrent')&&mo.t==='water')||(hasAbil(att,'swarm')&&mo.t==='bug'))am*=1.5;}
  if(eff>1&&(hasAbil(def,'solid-rock')||hasAbil(def,'filter')))am*=0.75;
  if(hasAbil(def,'thick-fat')&&(mo.t==='fire'||mo.t==='ice'))am*=0.5;
  if(hasAbil(def,'heatproof')&&mo.t==='fire')am*=0.5;
  if(hasItem(att,'Life Orb'))am*=1.3;
  if(eff>1&&hasItem(att,'Expert Belt'))am*=1.2;
  if(mo.c==='p'&&hasItem(att,'Muscle Band'))am*=1.1;
  if(mo.c==='s'&&hasItem(att,'Wise Glasses'))am*=1.1;
  if(TYPE_ITEM[att.item]===mo.t)am*=1.2;
  const dS=(def===active())?S.pScreen:(def===eActive()?S.eScreen:null);
  if(dS){if(mo.c==='p'&&dS.reflect>0)am*=0.5;else if(mo.c==='s'&&dS.light>0)am*=0.5;}
  const mh=mo.mh; const avgHits=mh?(mh[0]===mh[1]?mh[0]:3.2):1;
  return dmg*stab*eff*w*am*0.925*avgHits;
}
function bestDamage(att,def){ // {frac,idx,name,ko}
  let best={frac:0,idx:-1,name:null,ko:false};
  att.moves.forEach((mv,i)=>{if(att.pp[i]<=0)return;const d=estimateDamage(att,def,M(mv));const frac=d/Math.max(1,def.hp);
    if(frac>best.frac)best={frac,idx:i,name:mv,ko:d>=def.hp};});
  return best;
}
function maxThreat(att,def){let mx=0;att.moves.forEach(mv=>{mx=Math.max(mx,estimateDamage(att,def,M(mv))/Math.max(1,def.hp));});return mx;}
// 전략적 기술 선택
function enemyChooseMove(e,p){
  const legal=legalMoves(e);
  if(legal.length===0)return '__struggle__';
  const eFast=speedOf(e)>speedOf(p);
  const pThreat=maxThreat(p,e);        // 플레이어가 e에게 줄 최대 비율
  let best=e.moves[legal[0]],bestScore=-1e9;
  for(const i of legal){
    const mv=e.moves[i],mo=M(mv);let score=0;
    if(mo.c!=='x'){
      const d=estimateDamage(e,p,mo),frac=d/Math.max(1,p.hp);
      score=frac*100;
      if(d>=p.hp){score+=120;if((mo.pr||0)>0)score+=45;if(eFast)score+=25;}
      const eff=typeMult(mo.t,p.types);if(eff>=2)score+=15;else if(eff>0&&eff<1)score-=12;else if(eff===0)score-=100;
    }else{
      const nm=mo.ko; const lead=(e.lastMove===null); // 첫 턴이면 셋업 우대
      if(nm==="도발")score=(p.moves.some(x=>M(x).c==='x')&&p.taunt<=0)?42:6;
      else if(nm==="앙코르")score=(p.lastMove&&M(p.lastMove)&&M(p.lastMove).c==='x')?46:8;
      else if(nm==="리플렉터")score=(S.eScreen.reflect<=0&&e.hp>e.maxHp*0.45)?(lead?66:56):4;
      else if(nm==="빛의장막")score=(S.eScreen.light<=0&&e.hp>e.maxHp*0.45)?(lead?60:52):4;
      else if(nm==="대타출동")score=(e.hp>e.maxHp*0.55&&e.sub<=0&&pThreat<0.5&&pThreat>0)?46:8;
      else if(nm==="잠자기")score=e.hp<e.maxHp*0.4?66:4;
      else if(nm==="배북")score=(e.hp>e.maxHp*0.55&&e.stage.atk<4)?60:4;
      else if(nm==="저주")score=e.types.includes('ghost')?(e.hp>e.maxHp*0.55?38:4):(e.stage.atk<3?48:8);
      else if(nm==="씨뿌리기")score=(!p.seeded&&!p.types.includes('grass'))?36:4;
      else if(nm==="스텔스록")score=(S.pHaz.sr)?2:26;
      else if(nm==="압정뿌리기")score=((S.pHaz.spikes||0)<3)?24:2;
      else if(nm==="독압정")score=((S.pHaz.tspikes||0)<2&&!p.types.includes('poison')&&!p.types.includes('steel'))?22:2;
      else if(nm==="순풍")score=(S.eSide.tailwind<=0&&!eFast)?44:6;
      else if(nm==="신비의부적")score=(S.eSide.safeguard<=0&&!e.status)?18:3;
      else if(nm==="치료방울"||nm==="아로마테라피")score=S.enemy.some(x=>x.status)?36:3;
      else if(nm==="흰안개")score=Object.values(p.stage).some(v=>v>1)?34:3;
      else if(nm==="자기암시")score=Object.values(p.stage).filter(v=>v>0).reduce((a,b)=>a+b,0)>=2?34:3;
      else if(nm==="아쿠아링"||nm==="뿌리박기")score=(e.hp<e.maxHp*0.75&&!e.aquaRing&&!e.ingrain)?26:4;
      else if(nm==="하품")score=(!p.status&&p.drowsy<=0&&pThreat<0.6)?32:4;
      else if(nm==="헤롱헤롱")score=(!p.attract)?24:3;
      else if(nm==="아픔나누기")score=(e.hp<e.maxHp*0.4&&p.hp>p.maxHp*0.6)?40:5;
      else if(nm==="비축하기")score=((e._stock||0)<3&&e.hp>e.maxHp*0.5&&pThreat<0.5)?40:4;
      else if(nm==="꿀꺽")score=((e._stock||0)>0&&e.hp<e.maxHp*0.5)?30+15*e._stock:2;
      else if(nm==="경혈찌르기")score=(e.hp>e.maxHp*0.6&&pThreat<0.5)?34:6;
      else if(nm==="리사이클")score=(!e.item&&e.origItem&&!e._noRecycle)?30:2;
      else if(nm==="봉인")score=(!e._imprison&&p.moves.some(x=>e.moves.includes(x)))?30:2;
      else if(nm==="매직코트")score=p.moves.some(x=>{const o=M(x);return o&&o.c==='x'&&o.tg==='foe';})?26:3;
      else if(nm==="흉내내기")score=(p.lastMove&&M(p.lastMove)&&M(p.lastMove).c!=='x'&&!e.moves.includes(p.lastMove))?22:3;
      else if(nm==="텍스처2")score=(p.lastMove&&M(p.lastMove)&&M(p.lastMove).c!=='x')?28:3;
      else if(nm==="추억의선물")score=e.hp<e.maxHp*0.25?50:2;
      else if(nm==="기충전")score=(!e._focus&&e.hp>e.maxHp*0.5&&pThreat<0.6)?30:3;
      else if(nm==="충전")score=(!e._charged&&e.moves.some(x=>M(x)&&M(x).t==='electric'&&M(x).c!=='x'))?36:4;
      else if(nm==="조수")score=20;
      else if(nm==="도우미"||nm==="날따름"||nm==="튀어오르기")score=0;
      else if(nm==="방어"||nm==="판별")score=(e.protectStreak>0||e.lastMove===mv)?2:((p.status==='tox'||p.status==='brn'||p.seeded||p.perish>0)?40:10);
      else if(nm==="손가락흔들기")score=14;
      else if(mo.heal){score=e.hp<e.maxHp*0.4?86:e.hp<e.maxHp*0.65?46:5;if(pThreat>=0.95&&!eFast)score*=0.35;}
      else if(mo.ail){
        const immune=p.status||((mo.ail==='psn'||mo.ail==='tox')&&(p.types.includes('poison')||p.types.includes('steel')))||(mo.t==='electric'&&p.types.includes('ground'))||(mo.ail==='brn'&&p.types.includes('fire'));
        score=immune?3:(mo.ail==='slp'?60:mo.ail==='par'?46:mo.ail==='brn'?44:mo.ail==='tox'?50:mo.ail==='cnf'?30:20);
      }
      else if(mo.st&&mo.tg==='self'){
        const up=Object.values(e.stage).reduce((a,b)=>a+Math.max(0,b),0);
        score=(e.hp>e.maxHp*0.6&&pThreat<0.45&&up<4)?56:(pThreat<0.3&&up<6?30:7);
      }
      else if(mo.st)score=24;   // 상대 능력 하락
      else score=3;   // 미구현/효과 미미 → AI 회피
    }
    score*=rnd(.94,1.06);
    if(score>bestScore){bestScore=score;best=mv;}
  }
  return best;
}
// 불리하면 교체 판단
function enemyMaybeSwitch(){
  if((S._eSwitchCd||0)>0)return -1;
  if(eActive().trapped>0||eActive().noSwitch||eActive()._charging||hasAbil(active(),'shadow-tag'))return -1; // 속박/봉쇄/충전/그림자밟기 중 교체 불가
  const e=eActive(),p=active();
  const alive=S.enemy.map((m,i)=>i).filter(i=>i!==S.eIdx&&!S.enemy[i].fainted);
  if(!alive.length)return -1;
  const eBest=bestDamage(e,p).frac, pBest=maxThreat(p,e);
  if(pBest>=0.8&&eBest<0.45){
    let cand=-1,bestIn=0.55;
    for(const i of alive){const inFrac=maxThreat(p,S.enemy[i]);if(inFrac<bestIn){bestIn=inFrac;cand=i;}}
    if(cand>=0&&Math.random()<0.6)return cand;
  }
  return -1;
}
// 원작 초반 AI: 1~28전은 교체 없이 기술을 거의 무작위로 고름 (21전 팩토리헤드는 예외)
const weakAI=()=>S.round<=28&&S.round!==21;
function weakMove(e,p){
  const legal=legalMoves(e).map(i=>e.moves[i]);if(!legal.length)return '__struggle__';
  const ok=legal.filter(x=>{const o=M(x);return o.c==='x'||o.cg==='ohko'||FIXED_MOVES.has(o.ko)||estimateDamage(e,p,o)>0;}); // 전혀 안 통하는 공격기만 제외
  const pool=ok.length?ok:legal;return pool[Math.floor(Math.random()*pool.length)];
}
function enemyDecide(allowSwitch=true){
  if(eActive()._charging){return {type:'move',name:eActive()._charging};} // 충전기 발사 고정
  if(eActive()._locked){return {type:'move',name:eActive()._locked};}     // 난동 고정
  if(eActive().encore>0&&eActive().encoreMove){const i=eActive().moves.indexOf(eActive().encoreMove);
    if(i>=0&&eActive().pp[i]>0)return {type:'move',name:eActive().encoreMove};}
  if(weakAI())return {type:'move',name:weakMove(eActive(),active())};
  const sw=allowSwitch?enemyMaybeSwitch():-1;
  if(sw>=0)return {type:'switch',idx:sw};
  return {type:'move',name:enemyChooseMove(eActive(),active())};
}
async function doPlayerTurn(moveIdx){
  if(S.busy)return;S.busy=true;enableMenu(false);
  let pMove=moveIdx<0?'__struggle__':active().moves[moveIdx];
  const dec=enemyDecide();
  if(moveIdx>=0)pMove=await applyGimmick(pMove);
  if(dec.type==='switch'){await enemySwitchTurn(dec.idx,pMove);return;}
  await runTurn(pMove,dec.name);
}
async function enemySwitchTurn(idx,pMove){
  S._queued={p:pMove,e:null};
  const out=eActive(); if(out&&!out.fainted&&hasAbil(out,'natural-cure')&&out.status){out.status=null;out.toxN=0;}
  const nm=S.enemy[idx].ko;let pursued=false;
  if(M(pMove)&&M(pMove).ko==='따라가때리기'&&!active().fainted){pursued=true;
    msg(`${active().ko}은(는) 물러나려는 ${out.ko}을(를) 따라가 때렸다!`);await sleep(700);
    S._pursuit=true;await useMove(active(),out,pMove,'p');S._pursuit=false;
    if((await handleFaints())==='stop'){S.busy=false;return;}}
  if(eActive()===out&&!out.fainted){
    msg(`상대는 ${eActive().ko}을(를) 불러들였다!`);await sleep(650);
    S.eIdx=idx;onEnter(eActive());sfx('select');renderBattle();
    msg(`상대는 ${nm}을(를) 내보냈다!`);await sleep(750);
    await onSwitchIn(eActive(),'e');
    if((await handleFaints())==='stop'){S.busy=false;return;}
  }
  if(!pursued&&!active().fainted&&!eActive().fainted) await useMove(active(),eActive(),pMove,'p');
  const fr=await handleFaints();
  if(fr==='stop'){S.busy=false;return;}
  if(fr!=='ended'){await endTurn(active(),'p');await endTurn(eActive(),'e');
    if((await handleFaints())==='stop'){S.busy=false;return;}}
  await resolveFuture('p');await resolveFuture('e');
  if((await handleFaints())==='stop'){S.busy=false;return;}
  endOfTurnCleanup();S._eSwitchCd=2;renderBattle();
  S.busy=false;finishTurn();
}
function endOfTurnCleanup(){
  for(const m of [active(),eActive()]){if(m){if(m._bide)m._bide.dmg+=(m._tookPhys||0)+(m._tookSpec||0);m._magicCoat=false;m._flinch=false;m._protect=false;m._endure=false;m._tookPhys=0;m._tookSpec=0;m.destinyBond=false;
    if(m.taunt>0)m.taunt--;
    if(m.encore>0){m.encore--;if(m.encore<=0)m.encoreMove=null;}m._maxGuard=false;}}
  {const pm=active();if(pm&&pm.dmax>0){pm.dmax--;if(pm.dmax<=0){endDmax(pm);S._note=`${pm.ko}의 다이맥스가 끝났다!`;}}}
  if(S._eSwitchCd>0)S._eSwitchCd--; S._pivotPending=null;
  for(const sc of [S.pScreen,S.eScreen]){if(sc){if(sc.reflect>0)sc.reflect--;if(sc.light>0)sc.light--;}}
  for(const sd of [S.pSide,S.eSide]){if(sd){if(sd.safeguard>0)sd.safeguard--;if(sd.tailwind>0)sd.tailwind--;}}
  if(S.trickRoom>0)S.trickRoom--;
  if(S.waterSport>0)S.waterSport--;
  if(S.mudSport>0)S.mudSport--;
  if(S.weatherN>0){S.weatherN--;if(S.weatherN<=0)S.weather=null;}
}
// 선제공격손톱: 같은 우선도 안에서 20% 확률로 먼저 행동
async function quickClaw(order){
  const qp=hasItem(active(),'Quick Claw')&&chance(20),qe=hasItem(eActive(),'Quick Claw')&&chance(20);if(qp===qe)return order;
  msg(`${(qp?active():eActive()).ko}은(는) 선제공격손톱으로 먼저 움직였다!`);await sleep(650);return qp?['p','e']:['e','p'];
}
async function runTurn(pMove,eMove){
  S._queued={p:pMove,e:eMove}; active()._acted=false; eActive()._acted=false;
  const pm=active(),em=eActive(); // 턴 도중 끌려나온 포켓몬은 행동하지 않음
  const pMo=M(pMove),eMo=M(eMove);
  const pPri=(pMo.pr||0)+((hasAbil(active(),'prankster')&&pMo.c==='x')?1:0);
  const ePri=(eMo.pr||0)+((hasAbil(eActive(),'prankster')&&eMo.c==='x')?1:0);
  let order;
  if(pPri!==ePri) order=pPri>ePri?['p','e']:['e','p'];
  else{const ps=speedOf(active()),es=speedOf(eActive());
    const faster=S.trickRoom>0?(ps<es):(ps>es); // 트릭룸: 느린 쪽이 먼저
    order=ps!==es?(faster?['p','e']:['e','p']):(Math.random()<.5?['p','e']:['e','p']);
    order=await quickClaw(order);}
  for(const who of order){
    if(active().fainted||eActive().fainted)break;
    if((who==='p'?active()!==pm:eActive()!==em))continue;
    if(who==='p') await useMove(active(),eActive(),pMove,'p');
    else await useMove(eActive(),active(),eMove,'e');
    const fr=await handleFaints();
    if(fr==='stop'){S.busy=false;return;}
    await handlePivot(who);
    if(fr==='ended')break;
  }
  // 턴 종료 데미지 (스피드 순)
  const endOrder=speedOf(active())>=speedOf(eActive())?['p','e']:['e','p'];
  for(const who of endOrder){await endTurn(who==='p'?active():eActive(),who);}
  if((await handleFaints())==='stop'){S.busy=false;return;}
  await resolveFuture('p');await resolveFuture('e');
  if((await handleFaints())==='stop'){S.busy=false;return;}
  endOfTurnCleanup();renderBattle();
  S.busy=false;finishTurn();
}
function finishTurn(){msg((S._note?S._note+'<br>':'')+"무엇을 할까?");S._note=null;enableMenu(true);maybeAuto();}
async function handleFaints(){
  let enemyReplaced=false;
  if(eActive().hp<=0&&!eActive().fainted){eActive().fainted=true;sfx('faint');renderBattle();msg(`${eActive().ko}은(는) 쓰러졌다!`);await sleep(800);
    if(eActive().destinyBond&&!active().fainted&&active().hp>0){active().hp=0;renderBattle();msg(`${eActive().ko}의 길동무! ${active().ko}도 함께 쓰러진다!`);await sleep(850);}
    if(hasAbil(active(),'intrepid-kills')&&!active().fainted&&active().stage.spe<6){active().stage.spe++;renderBattle();msg(`${active().ko}은(는) 쓰러뜨려 스피드가 올랐다!`);await sleep(700);}
    // [어드벤처 패치] 쓰러뜨린 시점에 경험치 지급 (adventure.js 가 구현)
    await onFoeFainted(S.enemy[S.eIdx]);
    const nx=S.enemy.findIndex(m=>!m.fainted);
    if(nx<0){await winRound();return 'stop';}
    S.eIdx=nx;onEnter(eActive());renderBattle();msg(`상대는 ${eActive().ko}을(를) 내보냈다!`);await sleep(850);await onSwitchIn(eActive(),'e');enemyReplaced=true;}
  if(active().hp<=0&&!active().fainted){active().fainted=true;endDmax(active());sfx('faint');renderBattle();
    if(active().destinyBond&&!eActive().fainted&&eActive().hp>0){eActive().hp=0;renderBattle();msg(`${active().ko}의 길동무! ${eActive().ko}도 함께 쓰러진다!`);await sleep(850);}
    if(hasAbil(eActive(),'intrepid-kills')&&!eActive().fainted&&eActive().stage.spe<6){eActive().stage.spe++;renderBattle();msg(`${eActive().ko}은(는) 쓰러뜨려 스피드가 올랐다!`);await sleep(700);}
    if(S.player.every(m=>m.fainted)){await loseGame();return 'stop';}
    msg(`${active().ko}은(는) 쓰러졌다! 다음 포켓몬을 선택하세요.`);openSwitch(true);return 'stop';}
  return enemyReplaced?'ended':null;
}
async function onSwitchIn(m,side){
  // 특성 등장 효과
  m._slowStart=hasAbil(m,'slow-start')?5:0;
  const foe=side==='p'?eActive():active();
  const al=[];
  if(hasAbil(m,'intimidate')&&foe&&!foe.fainted){al.push(`${m.ko}의 위협! ${foe.ko}은(는) 움츠러들었다!`);changeStage(foe,'atk',-1,al,false);checkBerries(foe,al);}
  if(hasAbil(m,'intrepid-kills')){al.push(`${m.ko}의 불요의검! 공격이 올랐다!`);changeStage(m,'atk',1,al,true);}
  const wmap={'drought':'sun','drizzle':'rain','sand-stream':'sand','snow-warning':'hail'};
  if(wmap[m.ability]&&S.weather!==wmap[m.ability]){S.weather=wmap[m.ability];S.weatherN=9999;
    al.push(`${m.ko}의 ${m.abilityKo}! ${({sun:'햇살이 강해졌다!',rain:'비가 내리기 시작했다!',sand:'모래바람이 일었다!',hail:'싸라기눈이 내리기 시작했다!'})[wmap[m.ability]]}`);}
  if(hasAbil(m,'download')&&foe&&!foe.fainted){const s=foe.stats.def<=foe.stats.spd?'atk':'spa';al.push(`${m.ko}의 다운로드!`);changeStage(m,s,1,al,true);}
  if(hasAbil(m,'anticipation')&&foe&&!foe.fainted&&foe.moves.some(x=>{const o=M(x);return o&&(o.cg==='ohko'||(o.c!=='x'&&o.p>0&&typeMult(o.t,m.types)>=2));}))al.push(`${m.ko}은(는) 위험예지로 몸을 떨었다!`);
  if(hasAbil(m,'trace')&&foe&&!foe.fainted&&foe.ability){m.ability=foe.ability;m.abilityKo=ABKO[foe.ability]||foe.ability;al.push(`${m.ko}은(는) 트레이스로 ${foe.ko}의 ${m.abilityKo}을(를) 복사했다!`);}
  if(al.length){renderBattle();for(const l of al){msg(l);await sleep(750);}}
  // 진입 장애물
  const haz=side==='p'?S.pHaz:S.eHaz;
  const grounded=!m.types.includes('flying')&&!hasAbil(m,'levitate');
  if(haz.sr&&!hasAbil(m,'magic-guard')){const e=typeMult('rock',m.types);if(e>0){const d=Math.floor(m.maxHp*e/8);m.hp=Math.max(0,m.hp-d);renderBattle();msg(`${m.ko}은(는) 스텔스록에 데미지를 입었다!`);await sleep(650);}}
  if(haz.spikes&&grounded&&!hasAbil(m,'magic-guard')){const frac=[0,8,6,4][haz.spikes];const d=Math.floor(m.maxHp/frac);m.hp=Math.max(0,m.hp-d);renderBattle();msg(`${m.ko}은(는) 압정에 데미지를 입었다!`);await sleep(650);}
  if(haz.tspikes&&grounded){ if(m.types.includes('poison')){haz.tspikes=0;renderBattle();msg(`${m.ko}이(가) 독압정을 흡수해 없앴다!`);await sleep(650);} else if(!m.types.includes('steel')&&!m.status&&!statusBlockedByAbil(m,'psn')){applyStatus(m,haz.tspikes>=2?'tox':'psn');renderBattle();msg(`${m.ko}은(는) 독압정에 중독되었다!`);await sleep(650);} }
}
/* ===== 교체 ===== */
let forcedSwitch=false;
$("btn-switch").onclick=()=>{if(S.busy)return;openSwitch(false);};
$("btn-switch-cancel").onclick=()=>enableMenu(true);
function openSwitch(forced){
  forcedSwitch=forced;$("menu-main").classList.add("hidden");$("menu-switch").classList.remove("hidden");
  $("btn-switch-cancel").classList.toggle("hidden",forced);
  const list=$("switch-list");list.innerHTML="";
  S.player.forEach((m,i)=>{
    const cur=i===S.pIdx;const b=document.createElement("button");b.className="card";b.style.padding="8px";
    b.disabled=m.fainted||cur;
    b.innerHTML=`<img class="sprite" src="${spriteURL(m.spriteId,true)}" style="width:64px;height:64px;${m.fainted?'filter:grayscale(1);opacity:.4':''}" onerror="this.src='${spriteURL(m.spriteId)}'">
      <div class="nm" style="font-size:13px">${m.ko}${cur?' (교전중)':''}</div>
      <div class="hp-text" style="text-align:center">HP ${Math.max(0,Math.ceil(m.hp))}/${m.maxHp}${m.fainted?' 💀':''}</div>`;
    b.onclick=()=>chooseSwitch(i);list.appendChild(b);
  });
  if(AUTO&&forced){const alive=S.player.map((m,i)=>i).filter(i=>!S.player[i].fainted&&i!==S.pIdx);
    if(alive.length){let cand=alive[0],best=1e9;for(const i of alive){const inFrac=maxThreat(eActive(),S.player[i]);if(inFrac<best){best=inFrac;cand=i;}}setTimeout(()=>chooseSwitch(cand),700);}}
}
async function chooseSwitch(i){
  if(ONLINE&&NET&&NET.picking){NET.picking=false;enableMenu(false);msg('상대를 기다리는 중…'); // 온라인: 쓰러진 뒤 다음 포켓몬 선택
    if(NET.role==='host')NET.pick=i;else netSend({t:'picked',id:NET.myId,idx:i});return;}
  if(ONLINE&&NET){$("menu-switch").classList.add("hidden");$("menu-main").classList.remove("hidden");netChoose(100+i);return;} // 온라인: 교체는 행동으로 전송
  const forced=forcedSwitch;const out=active();
  // 상대는 교체 전 포켓몬을 보고 기술을 고른다 (교체를 미리 알 수 없음)
  const eMove=(!forced&&out&&!out.fainted&&!eActive().fainted)?enemyDecide(false).name:null;
  let pursued=false;
  if(eMove&&M(eMove)&&M(eMove).ko==='따라가때리기'){pursued=true; // 따라가때리기: 물러나는 포켓몬을 2배로
    $("menu-switch").classList.add("hidden");S.busy=true;enableMenu(false);
    msg(`${eActive().ko}은(는) 물러나려는 ${out.ko}을(를) 따라가 때렸다!`);await sleep(700);
    S._pursuit=true;await useMove(eActive(),out,eMove,'e');S._pursuit=false;
    if((await handleFaints())==='stop'){S.busy=false;return;}}
  if(!forced&&out&&!out.fainted&&hasAbil(out,'natural-cure')&&out.status){out.status=null;out.toxN=0;}
  endDmax(out);
  S.pIdx=i;onEnter(active());renderBattle();
  $("menu-switch").classList.add("hidden");S.busy=true;enableMenu(false);
  msg(`가라, ${active().ko}!`);sfx('select');await sleep(650);
  await onSwitchIn(active(),'p');
  if((await handleFaints())==='stop'){S.busy=false;return;}
  if(forced){ // 기절 후 교체: 상대는 추가 공격하지 않고 새 턴 시작
    endOfTurnCleanup();renderBattle();S.busy=false;finishTurn();return;
  }
  // 자발적 교체 = 턴 소모 → 상대가 공격
  S._queued={p:null,e:null};
  if(eMove&&!pursued&&!eActive().fainted){
    await useMove(eActive(),active(),eMove,'e');
    if((await handleFaints())==='stop'){S.busy=false;return;}
    await endTurn(active(),'p');await endTurn(eActive(),'e');
    if((await handleFaints())==='stop'){S.busy=false;return;}
  }
  await resolveFuture('p');await resolveFuture('e');
  if((await handleFaints())==='stop'){S.busy=false;return;}
  endOfTurnCleanup();renderBattle();
  S.busy=false;finishTurn();
}
/* ===== 승리/스왑 ===== */
/* ===== 진행 저장 (배틀 사이 자동 저장 · 배틀 도중 이탈은 패배) ===== */
// 저장 데이터는 모드별로 따로 보관 (오픈레벨은 기존 키 그대로 유지)
const serMon=m=>m?{set:m.set,iv:m.iv,pool:m.poolIv,item:m.origItem}:null;
const deMon=o=>{if(!o)return null;const m=makeMon(o.set,o.iv,o.item);m.poolIv=o.pool;return m;};
/* ===== BP · 상점 (게임이 끝나도 유지) ===== */
// 세트 클리어 BP (원작 표: 5·5·5·5·7·7·8, 프론티어 브레인급 승리 20)
// 새 게임: 예약한 포켓몬을 첫 세트에 합류 (사용하면 소멸)
/* ===== 7연승 보상 (다음 세트 동안 적용) ===== */
/* ===== 배틀 기믹 (메가진화 / Z기술 / 다이맥스 / 테라스탈) ===== */
const MEGA={"3":[{"id":10033,"types":["grass","poison"],"ab":"thick-fat","base":{"hp":80,"atk":100,"def":123,"spa":122,"spd":120,"spe":80}}],"6":[{"id":10034,"types":["fire","dragon"],"ab":"tough-claws","base":{"hp":78,"atk":130,"def":111,"spa":130,"spd":85,"spe":100}},{"id":10035,"types":["fire","flying"],"ab":"drought","base":{"hp":78,"atk":104,"def":78,"spa":159,"spd":115,"spe":100}}],"9":[{"id":10036,"types":["water"],"ab":"mega-launcher","base":{"hp":79,"atk":103,"def":120,"spa":135,"spd":115,"spe":78}}],"15":[{"id":10090,"types":["bug","poison"],"ab":"adaptability","base":{"hp":65,"atk":150,"def":40,"spa":15,"spd":80,"spe":145}}],"18":[{"id":10073,"types":["normal","flying"],"ab":"no-guard","base":{"hp":83,"atk":80,"def":80,"spa":135,"spd":80,"spe":121}}],"65":[{"id":10037,"types":["psychic"],"ab":"trace","base":{"hp":55,"atk":50,"def":65,"spa":175,"spd":105,"spe":150}}],"80":[{"id":10071,"types":["water","psychic"],"ab":"shell-armor","base":{"hp":95,"atk":75,"def":180,"spa":130,"spd":80,"spe":30}}],"94":[{"id":10038,"types":["ghost","poison"],"ab":"shadow-tag","base":{"hp":60,"atk":65,"def":80,"spa":170,"spd":95,"spe":130}}],"115":[{"id":10039,"types":["normal"],"ab":"parental-bond","base":{"hp":105,"atk":125,"def":100,"spa":60,"spd":100,"spe":100}}],"127":[{"id":10040,"types":["bug","flying"],"ab":"aerilate","base":{"hp":65,"atk":155,"def":120,"spa":65,"spd":90,"spe":105}}],"130":[{"id":10041,"types":["water","dark"],"ab":"mold-breaker","base":{"hp":95,"atk":155,"def":109,"spa":70,"spd":130,"spe":81}}],"142":[{"id":10042,"types":["rock","flying"],"ab":"tough-claws","base":{"hp":80,"atk":135,"def":85,"spa":70,"spd":95,"spe":150}}],"181":[{"id":10045,"types":["electric","dragon"],"ab":"mold-breaker","base":{"hp":90,"atk":95,"def":105,"spa":165,"spd":110,"spe":45}}],"208":[{"id":10072,"types":["steel","ground"],"ab":"sand-force","base":{"hp":75,"atk":125,"def":230,"spa":55,"spd":95,"spe":30}}],"212":[{"id":10046,"types":["bug","steel"],"ab":"technician","base":{"hp":70,"atk":150,"def":140,"spa":65,"spd":100,"spe":75}}],"214":[{"id":10047,"types":["bug","fighting"],"ab":"skill-link","base":{"hp":80,"atk":185,"def":115,"spa":40,"spd":105,"spe":75}}],"229":[{"id":10048,"types":["dark","fire"],"ab":"solar-power","base":{"hp":75,"atk":90,"def":90,"spa":140,"spd":90,"spe":115}}],"248":[{"id":10049,"types":["rock","dark"],"ab":"sand-stream","base":{"hp":100,"atk":164,"def":150,"spa":95,"spd":120,"spe":71}}],"254":[{"id":10065,"types":["grass","dragon"],"ab":"lightning-rod","base":{"hp":70,"atk":110,"def":75,"spa":145,"spd":85,"spe":145}}],"257":[{"id":10050,"types":["fire","fighting"],"ab":"speed-boost","base":{"hp":80,"atk":160,"def":80,"spa":130,"spd":80,"spe":100}}],"260":[{"id":10064,"types":["water","ground"],"ab":"swift-swim","base":{"hp":100,"atk":150,"def":110,"spa":95,"spd":110,"spe":70}}],"282":[{"id":10051,"types":["psychic","fairy"],"ab":"pixilate","base":{"hp":68,"atk":85,"def":65,"spa":165,"spd":135,"spe":100}}],"302":[{"id":10066,"types":["dark","ghost"],"ab":"magic-bounce","base":{"hp":50,"atk":85,"def":125,"spa":85,"spd":115,"spe":20}}],"303":[{"id":10052,"types":["steel","fairy"],"ab":"huge-power","base":{"hp":50,"atk":105,"def":125,"spa":55,"spd":95,"spe":50}}],"306":[{"id":10053,"types":["steel"],"ab":"filter","base":{"hp":70,"atk":140,"def":230,"spa":60,"spd":80,"spe":50}}],"308":[{"id":10054,"types":["fighting","psychic"],"ab":"pure-power","base":{"hp":60,"atk":100,"def":85,"spa":80,"spd":85,"spe":100}}],"310":[{"id":10055,"types":["electric"],"ab":"intimidate","base":{"hp":70,"atk":75,"def":80,"spa":135,"spd":80,"spe":135}}],"319":[{"id":10070,"types":["water","dark"],"ab":"strong-jaw","base":{"hp":70,"atk":140,"def":70,"spa":110,"spd":65,"spe":105}}],"323":[{"id":10087,"types":["fire","ground"],"ab":"sheer-force","base":{"hp":70,"atk":120,"def":100,"spa":145,"spd":105,"spe":20}}],"334":[{"id":10067,"types":["dragon","fairy"],"ab":"pixilate","base":{"hp":75,"atk":110,"def":110,"spa":110,"spd":105,"spe":80}}],"354":[{"id":10056,"types":["ghost"],"ab":"prankster","base":{"hp":64,"atk":165,"def":75,"spa":93,"spd":83,"spe":75}}],"359":[{"id":10057,"types":["dark"],"ab":"magic-bounce","base":{"hp":65,"atk":150,"def":60,"spa":115,"spd":60,"spe":115}}],"362":[{"id":10074,"types":["ice"],"ab":"refrigerate","base":{"hp":80,"atk":120,"def":80,"spa":120,"spd":80,"spe":100}}],"373":[{"id":10089,"types":["dragon","flying"],"ab":"aerilate","base":{"hp":95,"atk":145,"def":130,"spa":120,"spd":90,"spe":120}}],"376":[{"id":10076,"types":["steel","psychic"],"ab":"tough-claws","base":{"hp":80,"atk":145,"def":150,"spa":105,"spd":110,"spe":110}}],"380":[{"id":10062,"types":["dragon","psychic"],"ab":"levitate","base":{"hp":80,"atk":100,"def":120,"spa":140,"spd":150,"spe":110}}],"381":[{"id":10063,"types":["dragon","psychic"],"ab":"levitate","base":{"hp":80,"atk":130,"def":100,"spa":160,"spd":120,"spe":110}}],"428":[{"id":10088,"types":["normal","fighting"],"ab":"scrappy","base":{"hp":65,"atk":136,"def":94,"spa":54,"spd":96,"spe":135}}],"445":[{"id":10058,"types":["dragon","ground"],"ab":"sand-force","base":{"hp":108,"atk":170,"def":115,"spa":120,"spd":95,"spe":92}}],"448":[{"id":10059,"types":["fighting","steel"],"ab":"adaptability","base":{"hp":70,"atk":145,"def":88,"spa":140,"spd":70,"spe":112}}],"460":[{"id":10060,"types":["grass","ice"],"ab":"snow-warning","base":{"hp":90,"atk":132,"def":105,"spa":132,"spd":105,"spe":30}}],"475":[{"id":10068,"types":["psychic","fighting"],"ab":"inner-focus","base":{"hp":68,"atk":165,"def":95,"spa":65,"spd":115,"spe":110}}]}; // 메가진화 폼 (PokeAPI)
const MEGA_ABKO={"adaptability":"적응력","aerilate":"스카이스킨","drought":"가뭄","filter":"필터","huge-power":"천하장사","inner-focus":"정신력","intimidate":"위협","levitate":"부유","lightning-rod":"피뢰침","magic-bounce":"매직미러","mega-launcher":"메가런처","mold-breaker":"틀깨기","no-guard":"노가드","parental-bond":"부자유친","pixilate":"페어리스킨","prankster":"짓궂은마음","pure-power":"순수한힘","refrigerate":"프리즈스킨","sand-force":"모래의힘","sand-stream":"모래날림","scrappy":"배짱","shadow-tag":"그림자밟기","sheer-force":"우격다짐","shell-armor":"조가비갑옷","skill-link":"스킬링크","snow-warning":"눈퍼뜨리기","solar-power":"선파워","speed-boost":"가속","strong-jaw":"옹골찬턱","swift-swim":"쓱쓱","technician":"테크니션","thick-fat":"두꺼운지방","tough-claws":"단단한발톱","trace":"트레이스"};
for(const [k,v] of Object.entries(MEGA_ABKO))if(!ABKO[k])ABKO[k]=v;
const GIMMICKS={
  mega:{icon:"💎",name:"메가진화",btn:"💎 메가진화",desc:"메가진화 가능한 포켓몬이 팀에 있으면 배틀마다 1번 메가진화! 능력치·타입·특성이 바뀝니다."},
  z:{icon:"💠",name:"Z기술",btn:"💠 Z기술",desc:"배틀마다 1번, 공격 기술을 위력이 크게 오른 Z기술로 씁니다. (반드시 명중)"},
  dmax:{icon:"🔴",name:"다이맥스",btn:"🔴 다이맥스",desc:"배틀마다 1번, 3턴 동안 HP 2배! 기술이 부가효과 있는 다이맥스 기술로 바뀝니다."},
  tera:{icon:"🔷",name:"테라스탈",btn:"🔷 테라스탈",desc:"배틀마다 1번, 고른 기술의 타입으로 테라스탈해 그 타입 기술 위력이 오릅니다."}
};
const BITE=new Set(["Bite","Crunch","Fire Fang","Ice Fang","Thunder Fang","Poison Fang","Hyper Fang"].map(x=>M(x)&&M(x).ko).filter(Boolean));
const PULSE=new Set(["Aura Sphere","Dragon Pulse","Dark Pulse","Water Pulse"].map(x=>M(x)&&M(x).ko).filter(Boolean));
function isSheer(att,mo){return hasAbil(att,'sheer-force')&&mo.c!=='x'&&!!(mo.ailc||mo.fl||mo.stc);}
const Z_NAME={normal:"울트라대시어택",fire:"다이내믹풀플레임",water:"슈퍼아쿠아토네이도",electric:"스파킹기가볼트",grass:"블룸샤인엑스트라",ice:"레이징지오프리즈",fighting:"전력무쌍격렬권",poison:"애시드포이즌딜리트",ground:"라이징랜드오버",flying:"파이널다이브클래시",psychic:"맥시멈사이브레이커",bug:"절대포식회전참",rock:"월즈엔드폴",ghost:"무한암야로의유인",dragon:"얼티메이트드래곤번",dark:"블랙홀이클립스",steel:"초월나선연격",fairy:"러블리스타임팩트"};
const MAX_NAME={normal:"다이어택",fire:"다이번",water:"다이스트림",electric:"다이썬더",grass:"다이그래스",ice:"다이아이스",fighting:"다이너클",poison:"다이애시드",ground:"다이어스",flying:"다이제트",psychic:"다이사이코",bug:"다이웜",rock:"다이록",ghost:"다이할로우",dragon:"다이드라군",dark:"다이아크",steel:"다이스틸",fairy:"다이페어리"};
const MAX_FX={fire:{w:'sun'},water:{w:'rain'},rock:{w:'sand'},ice:{w:'hail'},normal:{foe:['spe',-1]},bug:{foe:['spa',-1]},ghost:{foe:['def',-1]},dragon:{foe:['atk',-1]},dark:{foe:['spd',-1]},fighting:{self:['atk',1]},poison:{self:['spa',1]},flying:{self:['spe',1]},ground:{self:['spd',1]},steel:{self:['def',1]}};
function zPower(mo){if(mo.cg==='ohko')return 180;const p=mo.p||0;if(p<=0)return 100;return p<=55?100:p<=65?120:p<=75?140:p<=85?160:p<=95?175:p<=100?180:p<=110?185:p<=125?190:p<=130?195:200;}
function maxPower(mo){const p=mo.cg==='ohko'?130:(mo.p||0)<=0?100:mo.p;const tier=p<=40?0:p<=50?1:p<=60?2:p<=70?3:p<=100?4:p<=140?5:6;
  return (mo.t==='fighting'||mo.t==='poison'?[70,75,80,85,90,95,100]:[90,100,110,120,130,140,150])[tier];}
// Z기술·다이맥스기술: 원래 기술(base)을 바탕으로 만든 가상 기술 (필중, 원래 기술 PP 사용)
function gimmickMove(name,kind){
  const key=`__${kind}__${name}`;if(DATA.moves[key])return key;
  const mo=M(name);let g;
  if(kind==='max'&&mo.c==='x')g={ko:'다이월',t:'normal',p:0,c:'x',pp:1,pr:4,tg:'self',cg:'unique',base:name};
  else if(kind==='max')g={ko:MAX_NAME[mo.t]||'다이어택',t:mo.t,p:maxPower(mo),c:mo.c,pp:1,tg:'foe',cg:'damage',base:name,gx:true,maxFx:MAX_FX[mo.t]||null};
  else g={ko:Z_NAME[mo.t]||'Z기술',t:mo.t,p:zPower(mo),c:mo.c,pp:1,tg:'foe',cg:'damage',base:name,gx:true};
  DATA.moves[key]=g;return key;
}
function shownMove(p,name){
  if(p.dmax>0||(S.gArmed&&S.gimmick==='dmax'))return gimmickMove(name,'max');
  if(S.gArmed&&S.gimmick==='z'&&M(name).c!=='x')return gimmickMove(name,'z');
  return name;
}
const gimmickOn=()=>!ONLINE&&S.perk==='gimmick'&&!!S.gimmick;
function megaForm(m){const f=MEGA[m.dex];if(!f)return null;if(f.length===1)return f[0];const e=m.set.e||[];return (e[1]||0)>=(e[3]||0)?f[0]:f[1];} // 리자몽: 물리형 X / 특수형 Y
function canGimmick(){
  if(!gimmickOn()||S.gimmickUsed)return false;
  const p=active();if(!p||p.fainted)return false;
  if(S.gimmick==='mega')return !!megaForm(p)&&!p._megaBase;
  return true;
}
function updateGimmickBtn(on){
  const b=$("btn-gimmick");if(!b)return;const g=gimmickOn()&&GIMMICKS[S.gimmick];
  b.classList.toggle("hidden",!g);if(!g)return;
  b.textContent=S.gimmickUsed?`${g.btn} (사용함)`:S.gArmed?`${g.btn} ✔ 기술을 고르세요`:g.btn;
  b.classList.toggle("armed",!!S.gArmed);b.disabled=!on||!canGimmick();
}
$("btn-gimmick").onclick=()=>{if(S.busy||!canGimmick())return;sfx('select');S.gArmed=!S.gArmed;renderBattle();enableMenu(true);};
function monStats(base,iv,set,lv){const nat=NATURE[set.n]||null;const nm=st=>nat?(nat[0]===st?1.1:nat[1]===st?0.9:1):1;const ev=set.e||[0,0,0,0,0,0];
  const L=lv||set.lv||100;const ivA=Array.isArray(iv)?iv:[iv,iv,iv,iv,iv,iv];
  return {atk:buildStat(base.atk,ivA[1],ev[1],nm('atk'),false,L),def:buildStat(base.def,ivA[2],ev[2],nm('def'),false,L),spa:buildStat(base.spa,ivA[3],ev[3],nm('spa'),false,L),spd:buildStat(base.spd,ivA[4],ev[4],nm('spd'),false,L),spe:buildStat(base.spe,ivA[5],ev[5],nm('spe'),false,L)};}
async function applyGimmick(name){
  const p=active();
  if(S.gArmed&&canGimmick()&&!(S.gimmick==='z'&&M(name).c==='x')){
    S.gArmed=false;S.gimmickUsed=true;
    if(S.gimmick==='mega')await doMega(p);
    else if(S.gimmick==='dmax')await doDmax(p);
    else if(S.gimmick==='tera')await doTera(p,M(name).t);
    else if(S.gimmick==='z'){fxCutin('p','💠 Z파워!','#c9a227');msg(`${p.ko}은(는) Z파워를 온몸에 둘렀다!`);sfx('super');screenShake();await sleep(1000);return gimmickMove(name,'z');}
  }
  S.gArmed=false;
  return p.dmax>0?gimmickMove(name,'max'):name;
}
async function doMega(p){
  const f=megaForm(p),forms=MEGA[p.dex];
  p._megaBase={ko:p.ko,spriteId:p.spriteId,base:p.base,stats:p.stats,types:p.types,origTypes:p.origTypes,ability:p.ability,abilityKo:p.abilityKo,origAbility:p.origAbility};
  fxCutin('p','💎 메가진화!','#c04fd8');msg(`${p.ko}의 메가스톤이 반응했다!`);sfx('stat');await sleep(950);
  p.ko=`메가${p._megaBase.ko}${forms.length>1?(f===forms[0]?'X':'Y'):''}`;p.spriteId=f.id;p.base=f.base;
  p.stats=Object.assign({hp:p.stats.hp},monStats(f.base,p.iv,p.set));
  p.types=f.types.slice();p.origTypes=f.types.slice();p.ability=p.origAbility=f.ab;p.abilityKo=ABKO[f.ab]||f.ab;
  renderBattle();sfx('heal');screenShake();msg(`${p._megaBase.ko}은(는) ${p.ko}(으)로 메가진화했다!`);await sleep(1200);
  // 메가진화로 얻은 특성의 등장 효과
  const foe=eActive(),al=[];
  if(hasAbil(p,'intimidate')&&foe&&!foe.fainted){al.push(`${p.ko}의 위협! ${foe.ko}은(는) 움츠러들었다!`);changeStage(foe,'atk',-1,al,false);}
  const w={'drought':'sun','sand-stream':'sand','snow-warning':'hail'}[p.ability];
  if(w&&S.weather!==w){S.weather=w;S.weatherN=9999;al.push(`${p.ko}의 ${p.abilityKo}! ${({sun:'햇살이 강해졌다!',sand:'모래바람이 일었다!',hail:'싸라기눈이 내리기 시작했다!'})[w]}`);}
  if(hasAbil(p,'trace')&&foe&&!foe.fainted&&foe.ability){p.ability=foe.ability;p.abilityKo=ABKO[foe.ability]||foe.ability;al.push(`${p.ko}은(는) 트레이스로 ${foe.ko}의 ${p.abilityKo}을(를) 복사했다!`);}
  if(al.length){renderBattle();for(const l of al){msg(l);await sleep(750);}}
}
async function doDmax(p){
  p._preMaxHp=p.maxHp;p.maxHp*=2;p.hp*=2;p.dmax=3;p._choiceLock=null;
  fxCutin('p','🔴 다이맥스!','#d22');sfx('super');screenShake();renderBattle();msg(`${p.ko}은(는) 다이맥스했다!`);await sleep(1200);
}
function endDmax(m){
  if(!m||!m._preMaxHp)return;
  m.dmax=0;m.maxHp=m._preMaxHp;m._preMaxHp=null;m.hp=m.hp>0?Math.max(1,Math.ceil(m.hp/2)):0;
}
async function doTera(p,t){
  p._teraOrig=p.origTypes.slice();p.tera=t;p.types=[t];p.origTypes=[t];
  fxCutin('p','🔷 테라스탈!',TYPE_COLOR[t]);sfx('heal');renderBattle();msg(`${p.ko}은(는) 테라스탈해서 ${TYPE_KR[t]} 타입이 되었다!`);await sleep(1200);
}
// 배틀이 끝나면 원래 모습으로
function revertGimmick(m){
  unMimic(m);m._noRecycle=false;
  if(m._megaBase){Object.assign(m,m._megaBase);m._megaBase=null;}
  if(m._teraOrig){m.origTypes=m._teraOrig;m.types=m._teraOrig.slice();m._teraOrig=null;m.tera=null;}
  endDmax(m);
}
/* ===== 결과 ===== */
/* ===== 오디오 (Web Audio 합성) ===== */
const AU={ctx:null,muted:false,bgm:null,master:null};
function audioInit(){ if(AU.ctx)return; try{const C=window.AudioContext||window.webkitAudioContext;AU.ctx=new C();AU.master=AU.ctx.createGain();AU.master.gain.value=0.45;AU.master.connect(AU.ctx.destination);}catch(e){} }
function tone(f,dur,type,vol,delay){ const c=AU.ctx;if(!c)return; const t=c.currentTime+(delay||0); const o=c.createOscillator(),g=c.createGain(); o.type=type||'square';o.frequency.setValueAtTime(f,t); g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol||0.18,t+0.01);g.gain.exponentialRampToValueAtTime(0.0008,t+dur); o.connect(g);g.connect(AU.master);o.start(t);o.stop(t+dur+0.03); }
function noise(dur,vol){ const c=AU.ctx;if(!c)return; const t=c.currentTime; const b=c.createBuffer(1,Math.max(1,c.sampleRate*dur),c.sampleRate),d=b.getChannelData(0); for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length); const s=c.createBufferSource();s.buffer=b; const g=c.createGain();g.gain.value=vol||0.18; s.connect(g);g.connect(AU.master);s.start(t); }
sfx=function(n){ if(!AU.ctx||AU.muted)return; const c=AU.ctx;
  switch(n){
    case 'select': tone(680,0.07,'square',0.16); break;
    case 'hit': noise(0.11,0.16); tone(150,0.1,'square',0.1); break;
    case 'super': noise(0.2,0.24); tone(240,0.16,'sawtooth',0.15); tone(360,0.14,'square',0.1,0.03); break;
    case 'weak': tone(190,0.13,'sine',0.1); break;
    case 'faint': tone(420,0.5,'sawtooth',0.18); tone(180,0.55,'sawtooth',0.14,0.06); break;
    case 'heal': tone(523,0.11,'sine',0.14); tone(659,0.11,'sine',0.14,0.1); tone(784,0.13,'sine',0.14,0.2); break;
    case 'stat': tone(320,0.09,'triangle',0.13); tone(470,0.1,'triangle',0.13,0.07); break;
    case 'status': tone(140,0.24,'sawtooth',0.13); break;
    case 'miss': tone(300,0.13,'square',0.1); tone(150,0.14,'square',0.1,0.08); break;
    case 'win': [523,659,784,1047].forEach((f,i)=>tone(f,0.14,'square',0.16,i*0.12)); break;
    case 'lose': [392,330,262].forEach((f,i)=>tone(f,0.3,'sine',0.16,i*0.18)); break;
  }
};
bgmStart=function(){ if(!AU.ctx||AU.muted||AU.bgm)return;
  const mel=[330,392,494,392,440,392,330,294, 330,392,494,587,494,392,440,0];
  const bass=[131,131,98,98,110,110,147,147];
  const step=0.2; let i=0;
  AU.bgm=setInterval(()=>{ if(AU.muted)return; const f=mel[i%mel.length]; if(f)tone(f,step*0.9,'square',0.045); if(i%2===0)tone(bass[Math.floor(i/2)%bass.length]/2,step*1.8,'triangle',0.05); i++; }, step*1000);
};
bgmStop=function(){ if(AU.bgm){clearInterval(AU.bgm);AU.bgm=null;} };
function toggleMute(){ AU.muted=!AU.muted; const b=$("btn-mute"); if(b)b.textContent=AU.muted?"🔇":"🔊"; if(AU.muted)bgmStop(); else bgmStart(); }
/* ===== 연출 (애니메이션) ===== */
/* ===== 기술 이펙트 엔진 (캔버스) =====
   FX_MOVES의 연출표 = "재료#색*개수^크기@대상|재료…"
   재료 종류 → t: 시전자→대상으로 이동 / i: 대상에 적중 / s: 제자리 연출(@a 시전자, @b 대상) */
const fxL=(a,b,t)=>a+(b-a)*t, fxC=t=>t<0?0:t>1?1:t, fxOut=t=>1-(1-t)*(1-t), fxFade=t=>t<.7?1:(1-t)/.3;
const fxR=(o,i)=>o.r[i%o.r.length];
const fxGlow=(c,x,y,r,col,al)=>{const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'#fff');g.addColorStop(.35,col);g.addColorStop(1,'transparent');c.globalAlpha=al==null?1:al;c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,7);c.fill();c.globalAlpha=1;};
function fxShape(c,k,x,y,r,rot,col){
  c.save();c.translate(x,y);c.rotate(rot||0);c.fillStyle=col;c.strokeStyle=col;c.lineWidth=Math.max(1.5,r*.22);c.beginPath();
  switch(k){
    case 'star':for(let i=0;i<10;i++){const a=i*Math.PI/5,q=i%2?r*.45:r;c.lineTo(Math.cos(a)*q,Math.sin(a)*q);}c.closePath();c.fill();break;
    case 'shard':c.moveTo(0,-r*1.6);c.lineTo(r*.6,0);c.lineTo(0,r*1.6);c.lineTo(-r*.6,0);c.closePath();c.fill();c.strokeStyle='rgba(255,255,255,.8)';c.lineWidth=1;c.stroke();break;
    case 'rock':[[-1,-.5],[-.3,-1],[.7,-.8],[1,.1],[.5,.9],[-.6,.8]].forEach(([a,b])=>c.lineTo(a*r,b*r));c.closePath();c.fill();c.strokeStyle='rgba(0,0,0,.45)';c.lineWidth=2;c.stroke();break;
    case 'leaf':c.moveTo(-r*1.3,0);c.quadraticCurveTo(0,-r,r*1.3,0);c.quadraticCurveTo(0,r,-r*1.3,0);c.fill();break;
    case 'seed':c.ellipse(0,0,r,r*.6,0,0,7);c.fill();break;
    case 'needle':c.fillRect(-r*1.6,-1.5,r*3.2,3);break;
    case 'bubble':c.arc(0,0,r,0,7);c.stroke();c.globalAlpha=.25;c.fill();c.globalAlpha=1;c.fillStyle='#fff';c.beginPath();c.arc(-r*.35,-r*.35,r*.2,0,7);c.fill();break;
    case 'bone':c.fillRect(-r*1.2,-r*.25,r*2.4,r*.5);[[-1.2,-.3],[-1.2,.3],[1.2,-.3],[1.2,.3]].forEach(([a,b])=>{c.beginPath();c.arc(a*r,b*r,r*.35,0,7);c.fill();});break;
    case 'feather':c.ellipse(0,0,r*1.3,r*.45,0,0,7);c.fill();c.strokeStyle='rgba(0,0,0,.3)';c.beginPath();c.moveTo(-r*1.6,0);c.lineTo(r*1.3,0);c.stroke();break;
    case 'ball':c.arc(0,0,r,0,7);c.fill();break;
    default:c.font=`bold ${Math.round(r*2.2)}px sans-serif`;c.textAlign='center';c.textBaseline='middle';c.lineWidth=3;c.strokeStyle='rgba(0,0,0,.35)';c.strokeText(k,0,0);c.fillText(k,0,0);
  }
  c.restore();
}
// 날아가는 물체
const fxFly=(k,n0,r0,fix)=>(c,p,o)=>{const n=o.n||n0;for(let i=0;i<n;i++){const t=fxC(p*1.5-i/n*.5);if(t<=0||t>=1)continue;
  const s=(fxR(o,i)-.5)*46*o.sc,x=fxL(o.a.x,o.b.x,t)-o.ny*s*Math.sin(t*3.14),y=fxL(o.a.y,o.b.y,t)+o.nx*s*Math.sin(t*3.14);
  fxShape(c,k,x,y,r0*o.sc,fix?o.ang:t*9+i,o.col);}};
// 입자 줄기
const fxStream=(n0,rad,spread,hot,alpha)=>(c,p,o)=>{const n=o.n||n0;for(let i=0;i<n;i++){const t=fxC(p*1.7-(i/n)*.7);if(t<=0||t>=1)continue;
  const s=(fxR(o,i)-.5)*spread*t*o.sc*2,x=fxL(o.a.x,o.b.x,t)-o.ny*s,y=fxL(o.a.y,o.b.y,t)+o.nx*s,r=rad*o.sc*(.5+t*.9)*(.6+fxR(o,i+7)*.6);
  c.globalAlpha=(alpha||.9)*(1-t*.5);c.fillStyle=(hot&&i%3==0)?hot:o.col;c.beginPath();c.arc(x,y,r,0,7);c.fill();}c.globalAlpha=1;};
// 대상 주변 파편
const fxScatter=(k,n0,r0,up)=>(c,p,o)=>{const n=o.n||n0;for(let i=0;i<n;i++){const a=fxR(o,i)*6.28,d=(24+fxR(o,i+9)*46)*o.sc*fxOut(p);
  fxShape(c,k,o.at.x+Math.cos(a)*d,o.at.y+Math.sin(a)*d-(up?p*40:0),r0*o.sc*(1-p*.5),p*5+i,o.col);}};
// 위로 떠오르는 기호
const fxRise=(k,n0,r0)=>(c,p,o)=>{const n=o.n||n0;for(let i=0;i<n;i++){const t=fxC(p*1.5-i/n*.5);if(t<=0||t>=1)continue;c.globalAlpha=Math.sin(t*3.14);
  fxShape(c,k,o.at.x+(fxR(o,i)-.5)*80*o.sc,o.at.y+36-t*100*o.sc,r0*o.sc,0,o.col);}c.globalAlpha=1;};
const fxFall=(k,n0,r0)=>(c,p,o)=>{const n=o.n||n0;for(let i=0;i<n;i++){const t=fxC(p*1.6-i/n*.6);if(t<=0||t>=1)continue;
  const x=o.at.x+(fxR(o,i)-.5)*90*o.sc;fxShape(c,k,x+(1-t)*30,fxL(-20,o.at.y+(fxR(o,i+3)-.5)*30,t),r0*o.sc,t*4+i,o.col);}};
const fxSlash=(c,x,y,r,a,p,col,w)=>{const q=fxOut(fxC(p*1.8)),al=p<.55?1:(1-p)/.45;c.globalAlpha=al;c.lineCap='round';c.strokeStyle=col;c.lineWidth=w+3;
  const dx=Math.cos(a)*r,dy=Math.sin(a)*r;c.beginPath();c.moveTo(x-dx,y-dy);c.lineTo(x-dx+2*dx*q,y-dy+2*dy*q);c.stroke();c.strokeStyle='#fff';c.lineWidth=Math.max(1,w-1);c.stroke();c.globalAlpha=1;};
const FXP={
  // ---- 이동 ----
  beam:{k:'t',f(c,p,o){const q=fxC(p*2.4),w=(p<.8?1:(1-p)/.2)*12*o.sc,x=fxL(o.a.x,o.b.x,q),y=fxL(o.a.y,o.b.y,q);c.lineCap='round';c.globalAlpha=.55;c.strokeStyle=o.col;c.lineWidth=w*2.2;c.beginPath();c.moveTo(o.a.x,o.a.y);c.lineTo(x,y);c.stroke();c.globalAlpha=1;c.lineWidth=w;c.stroke();c.strokeStyle='#fff';c.lineWidth=w*.4;c.stroke();fxGlow(c,o.a.x,o.a.y,w*2,o.col,.9);}},
  orb:{k:'t',f(c,p,o){const t=fxOut(p);for(let i=5;i>=0;i--){const q=fxC(t-i*.05);fxGlow(c,fxL(o.a.x,o.b.x,q),fxL(o.a.y,o.b.y,q),(20-i*2.4)*o.sc,o.col,.9-i*.13);}}},
  flame:{k:'t',f:fxStream(34,9,26,'#ffe45c')},spray:{k:'t',f:fxStream(30,5,14,'#fff')},mud:{k:'t',f:fxStream(16,8,18,'#4a2f16')},sludge:{k:'t',f:fxStream(16,9,20,'#3c1a4d')},
  smoke:{k:'t',f:fxStream(16,15,30,null,.45)},sand:{k:'t',f:fxStream(40,2.5,24)},
  stars:{k:'t',f:fxFly('star',6,10)},shards:{k:'t',f:fxFly('shard',6,8,1)},rocks:{k:'t',f:fxFly('rock',4,12)},leaves:{k:'t',f:fxFly('leaf',8,8)},seeds:{k:'t',f:fxFly('seed',6,7,1)},needles:{k:'t',f:fxFly('needle',7,9,1)},
  bubbles:{k:'t',f:fxFly('bubble',9,9)},notes:{k:'t',f:fxFly('♪',6,10)},hearts:{k:'t',f:fxFly('♥',6,10)},bones:{k:'t',f:fxFly('bone',2,12)},feathers:{k:'t',f:fxFly('feather',7,9)},balls:{k:'t',f:fxFly('ball',4,11)},
  bolt:{k:'t',f(c,p,o){const n=o.n||2;for(let j=0;j<n;j++){const q=fxC(p*2.2);c.strokeStyle=j?'#fff':o.col;c.lineWidth=(j?2:5)*o.sc;c.lineJoin='round';c.globalAlpha=p<.8?1:(1-p)/.2;c.beginPath();c.moveTo(o.a.x,o.a.y);
    for(let i=1;i<=9;i++){const t=i/9*q,s=i===9?0:(Math.sin(i*7.3+Math.floor(p*14)*2.1+j)*20*o.sc);c.lineTo(fxL(o.a.x,o.b.x,t)-o.ny*s,fxL(o.a.y,o.b.y,t)+o.nx*s);}c.stroke();}c.globalAlpha=1;}},
  wave:{k:'t',f(c,p,o){const n=o.n||3;c.strokeStyle=o.col;c.lineCap='round';for(let i=0;i<n;i++){const t=fxC(p*1.5-i/n*.5);if(t<=0||t>=1)continue;const x=fxL(o.a.x,o.b.x,t),y=fxL(o.a.y,o.b.y,t);c.lineWidth=7*o.sc;c.globalAlpha=1-t*.5;c.beginPath();c.arc(x,y,(16+t*34)*o.sc,o.ang-1.1,o.ang+1.1);c.stroke();}c.globalAlpha=1;}},
  sound:{k:'t',f(c,p,o){const n=o.n||4;c.strokeStyle=o.col;for(let i=0;i<n;i++){const t=fxC(p*1.5-i/n*.5);if(t<=0||t>=1)continue;c.lineWidth=4*o.sc;c.globalAlpha=1-t;c.beginPath();c.arc(o.a.x,o.a.y,t*o.dist,o.ang-.45,o.ang+.45);c.stroke();}c.globalAlpha=1;}},
  gust:{k:'t',f(c,p,o){const n=o.n||5;c.strokeStyle=o.col;c.lineCap='round';for(let i=0;i<n;i++){const t=fxC(p*1.5-i/n*.5);if(t<=0||t>=1)continue;c.lineWidth=3*o.sc;c.globalAlpha=.85;c.beginPath();for(let k=0;k<8;k++){const q=fxC(t-.25+k*.04),s=Math.sin(q*12+i)*22*o.sc,x=fxL(o.a.x,o.b.x,q)-o.ny*s,y=fxL(o.a.y,o.b.y,q)+o.nx*s;k?c.lineTo(x,y):c.moveTo(x,y);}c.stroke();}c.globalAlpha=1;}},
  spiral:{k:'t',f(c,p,o){const q=fxC(p*1.6);c.lineWidth=5*o.sc;for(let j=0;j<2;j++){c.strokeStyle=j?'#fff':o.col;c.beginPath();for(let i=0;i<=26;i++){const t=i/26*q,s=Math.sin(t*22+j*3.14+p*8)*20*o.sc,x=fxL(o.a.x,o.b.x,t)-o.ny*s,y=fxL(o.a.y,o.b.y,t)+o.nx*s;i?c.lineTo(x,y):c.moveTo(x,y);}c.stroke();}}},
  dash:{k:'t',f(c,p,o){const n=o.n||7;c.strokeStyle=o.col;c.lineCap='round';for(let i=0;i<n;i++){const s=(fxR(o,i)-.5)*60*o.sc,t=fxC(p*1.5-fxR(o,i+4)*.4);c.lineWidth=3*o.sc;c.globalAlpha=.8*(1-t*.6);c.beginPath();const x=fxL(o.a.x,o.b.x,t)-o.ny*s,y=fxL(o.a.y,o.b.y,t)+o.nx*s;c.moveTo(x,y);c.lineTo(x-o.nx*50,y-o.ny*50);c.stroke();}c.globalAlpha=1;}},
  rings:{k:'t',f(c,p,o){const n=o.n||5;c.strokeStyle=o.col;for(let i=0;i<n;i++){const t=fxC(p*1.5-i/n*.5);if(t<=0||t>=1)continue;c.lineWidth=4*o.sc;c.globalAlpha=.9;c.beginPath();c.ellipse(fxL(o.a.x,o.b.x,t),fxL(o.a.y,o.b.y,t),(9+t*9)*o.sc,(20+t*16)*o.sc,o.ang,0,7);c.stroke();}c.globalAlpha=1;}},
  // ---- 적중 ----
  burst:{k:'i',f(c,p,o){const n=o.n||10;c.strokeStyle=o.col;c.lineCap='round';for(let i=0;i<n;i++){const a=i/n*6.28+fxR(o,0),d=fxOut(p)*60*o.sc;c.lineWidth=4*o.sc*(1-p);c.beginPath();c.moveTo(o.at.x+Math.cos(a)*d*.4,o.at.y+Math.sin(a)*d*.4);c.lineTo(o.at.x+Math.cos(a)*d,o.at.y+Math.sin(a)*d);c.stroke();}fxGlow(c,o.at.x,o.at.y,(30-p*14)*o.sc,o.col,1-p);}},
  boom:{k:'i',d:520,f(c,p,o){const n=o.n||14;for(let i=0;i<n;i++){const a=fxR(o,i)*6.28,d=fxOut(p)*(30+fxR(o,i+5)*55)*o.sc;fxGlow(c,o.at.x+Math.cos(a)*d,o.at.y+Math.sin(a)*d,(26-p*16)*o.sc,i%2?o.col:'#ffb02e',1-p);}fxGlow(c,o.at.x,o.at.y,(60+p*30)*o.sc,o.col,(1-p)*.9);}},
  slash:{k:'i',f(c,p,o){const n=o.n||1;for(let i=0;i<n;i++)fxSlash(c,o.at.x,o.at.y,48*o.sc,-.8+i*1.1,fxC(p*1.2-i*.15),o.col,6*o.sc);}},
  claw:{k:'i',f(c,p,o){const n=o.n||3;for(let i=0;i<n;i++)fxSlash(c,o.at.x+(i-(n-1)/2)*20*o.sc,o.at.y,44*o.sc,1.2,fxC(p*1.2-i*.1),o.col,4*o.sc);}},
  cross:{k:'i',f(c,p,o){fxSlash(c,o.at.x,o.at.y,52*o.sc,.8,p,o.col,6*o.sc);fxSlash(c,o.at.x,o.at.y,52*o.sc,2.35,fxC(p*1.2-.15),o.col,6*o.sc);}},
  chop:{k:'i',f(c,p,o){fxSlash(c,o.at.x,o.at.y,54*o.sc,1.57,p,o.col,9*o.sc);}},
  bite:{k:'i',f(c,p,o){const g=(1-fxOut(fxC(p*1.6)))*44*o.sc+3,al=p<.7?1:(1-p)/.3;c.globalAlpha=al;c.fillStyle=o.col;for(const s of [-1,1])for(let i=-2;i<=2;i++){const x=o.at.x+i*17*o.sc,y=o.at.y+s*g;c.beginPath();c.moveTo(x-9*o.sc,y);c.lineTo(x+9*o.sc,y);c.lineTo(x,y-s*24*o.sc);c.closePath();c.fill();}c.globalAlpha=1;}},
  punch:{k:'i',f(c,p,o){const s=fxOut(p)*1.3+.4;fxShape(c,'star',o.at.x,o.at.y,34*o.sc*s,p*.6,o.col);c.globalAlpha=1-p;fxShape(c,'star',o.at.x,o.at.y,18*o.sc*s,p*.6,'#fff');c.globalAlpha=1;}},
  kick:{k:'i',f(c,p,o){c.strokeStyle=o.col;c.lineCap='round';c.lineWidth=11*o.sc*(1-p);c.beginPath();c.arc(o.at.x,o.at.y,46*o.sc,3.4+p*1.2,5+p*3);c.stroke();fxGlow(c,o.at.x,o.at.y,22*o.sc,o.col,1-p);}},
  peck:{k:'i',d:300,f(c,p,o){const n=o.n||3;for(let i=0;i<n;i++){const t=fxC(p*n-i);if(t<=0||t>=1)continue;fxGlow(c,o.at.x+(i-1)*18*o.sc,o.at.y+(i%2)*14,(18-t*10)*o.sc,o.col,1-t);}}},
  slam:{k:'i',f(c,p,o){c.strokeStyle=o.col;c.lineWidth=9*o.sc*(1-p);c.beginPath();c.ellipse(o.at.x,o.at.y+36,fxOut(p)*95*o.sc,fxOut(p)*26*o.sc,0,0,7);c.stroke();fxGlow(c,o.at.x,o.at.y,34*o.sc,o.col,1-p);}},
  pillar:{k:'i',d:480,f(c,p,o){const w=(p<.75?1:(1-p)/.25)*34*o.sc,h=fxOut(fxC(p*1.5))*(o.at.y+60);const g=c.createLinearGradient(o.at.x-w,0,o.at.x+w,0);g.addColorStop(0,'transparent');g.addColorStop(.5,'#fff');g.addColorStop(.3,o.col);g.addColorStop(.7,o.col);g.addColorStop(1,'transparent');c.fillStyle=g;c.fillRect(o.at.x-w,o.at.y+50-h,w*2,h);}},
  strike:{k:'i',f(c,p,o){c.strokeStyle='#fff';c.lineJoin='round';for(let j=0;j<2;j++){c.strokeStyle=j?'#fff':o.col;c.lineWidth=(j?3:9)*o.sc;c.globalAlpha=p<.6?1:(1-p)/.4;c.beginPath();c.moveTo(o.at.x+12,0);for(let i=1;i<=7;i++)c.lineTo(o.at.x+(i===7?0:Math.sin(i*5.1+Math.floor(p*9))*26),o.at.y*i/7);c.stroke();}c.globalAlpha=1;fxGlow(c,o.at.x,o.at.y,36*o.sc,o.col,1-p);}},
  quake:{k:'i',d:560,f(c,p,o){const y=o.h*.82;c.strokeStyle=o.col;c.lineWidth=5*o.sc;c.globalAlpha=1-p*.7;for(let j=0;j<(o.n||4);j++){const dir=j%2?1:-1;c.beginPath();let x=o.at.x,yy=y+j*6;c.moveTo(x,yy);for(let i=1;i<7;i++){x+=dir*fxOut(fxC(p*2))*36*o.sc;yy+=Math.sin(i*2.7+j)*12;c.lineTo(x,yy);}c.stroke();}c.globalAlpha=1;if(o.once('q'))screenShake();}},
  fall:{k:'i',d:480,f:fxFall('rock',6,13)},meteor:{k:'i',d:520,f(c,p,o){const n=o.n||5;for(let i=0;i<n;i++){const t=fxC(p*1.6-i/n*.6);if(t<=0||t>=1)continue;const x=fxL(o.at.x+150,o.at.x+(fxR(o,i)-.5)*100,t),y=fxL(-30,o.at.y,t);c.strokeStyle=o.col;c.lineWidth=7*o.sc;c.globalAlpha=.6;c.beginPath();c.moveTo(x+50,y-60);c.lineTo(x,y);c.stroke();c.globalAlpha=1;fxGlow(c,x,y,17*o.sc,o.col);}}},
  icefall:{k:'i',d:480,f:fxFall('shard',8,11)},petals:{k:'i',d:480,f:fxFall('leaf',10,8)},
  crystal:{k:'i',d:480,f(c,p,o){const n=o.n||7,q=fxOut(fxC(p*2));for(let i=0;i<n;i++){const a=i/n*6.28,al=p<.7?1:(1-p)/.3;c.globalAlpha=al;fxShape(c,'shard',o.at.x+Math.cos(a)*30*o.sc,o.at.y+Math.sin(a)*30*o.sc,20*o.sc*q,a+1.57,o.col);}c.globalAlpha=1;}},
  swirl:{k:'i',d:520,f(c,p,o){c.strokeStyle=o.col;c.lineWidth=5*o.sc;c.globalAlpha=fxFade(p);for(let j=0;j<(o.n||3);j++){c.beginPath();c.ellipse(o.at.x,o.at.y+30-j*26,(58-j*12)*o.sc,12*o.sc,0,p*14+j,p*14+j+4.6);c.stroke();}c.globalAlpha=1;}},
  bind:{k:'i',d:480,f(c,p,o){c.strokeStyle=o.col;c.lineWidth=7*o.sc;c.globalAlpha=fxFade(p);for(let j=-1;j<=1;j++){c.beginPath();c.ellipse(o.at.x,o.at.y+j*22,(70-fxOut(p)*30)*o.sc,11*o.sc,0,0,7);c.stroke();}c.globalAlpha=1;}},
  whip:{k:'i',f(c,p,o){c.strokeStyle=o.col;c.lineCap='round';c.lineWidth=7*o.sc*(1-p*.5);c.beginPath();const sw=Math.sin(p*3.14)*70*o.sc;c.moveTo(o.at.x-70*o.sc,o.at.y-50*o.sc);c.quadraticCurveTo(o.at.x+sw,o.at.y-40*o.sc,o.at.x+50*o.sc,o.at.y+40*o.sc);c.stroke();}},
  drill:{k:'i',d:460,f(c,p,o){c.fillStyle=o.col;c.save();c.translate(o.at.x,o.at.y);c.rotate(o.ang+1.57);for(let i=0;i<6;i++){const w=(6-i)*8*o.sc;c.globalAlpha=(i%2?.55:1)*fxFade(p);c.fillRect(-w/2+Math.sin(p*40+i)*2,i*12-34,w,11);}c.restore();c.globalAlpha=1;}},
  drain:{k:'i',d:520,f(c,p,o){const n=o.n||12;for(let i=0;i<n;i++){const t=fxC(p*1.6-i/n*.6);if(t<=0||t>=1)continue;const s=Math.sin(t*3.14)*(fxR(o,i)-.5)*70;fxGlow(c,fxL(o.b.x,o.a.x,t)-o.ny*s,fxL(o.b.y,o.a.y,t)+o.nx*s,9*o.sc,o.col);}}},
  sparkle:{k:'i',f:fxScatter('star',9,7,1)},shock:{k:'i',f(c,p,o){c.strokeStyle=o.col;c.lineWidth=3;c.globalAlpha=1-p;for(let i=0;i<(o.n||6);i++){const a=fxR(o,i)*6.28+Math.floor(p*8);c.beginPath();let x=o.at.x,y=o.at.y;c.moveTo(x,y);for(let k=0;k<4;k++){x+=Math.cos(a+k*1.3)*14*o.sc;y+=Math.sin(a+k*1.3)*14*o.sc;c.lineTo(x,y);}c.stroke();}c.globalAlpha=1;}},
  splash:{k:'i',f:fxScatter('ball',14,5,1)},debris:{k:'i',f:fxScatter('rock',8,7)},splinters:{k:'i',f:fxScatter('shard',8,6)},flakes:{k:'i',f:fxScatter('leaf',8,6)},plumes:{k:'i',f:fxScatter('feather',8,7)},
  flash:{k:'i',d:300,f(c,p,o){c.globalAlpha=(1-p)*.75;c.fillStyle=o.col;c.fillRect(0,0,o.w,o.h);c.globalAlpha=1;}},
  // ---- 제자리 ----
  aura:{k:'s',f(c,p,o){const n=o.n||16;for(let i=0;i<n;i++){const t=(p*1.4+fxR(o,i))%1,x=o.at.x+Math.cos(fxR(o,i+2)*6.28)*50*o.sc;c.globalAlpha=Math.sin(t*3.14)*fxFade(p);c.fillStyle=o.col;c.beginPath();c.arc(x,o.at.y+46-t*100,(3+fxR(o,i+3)*4)*o.sc,0,7);c.fill();}c.globalAlpha=1;fxGlow(c,o.at.x,o.at.y,62*o.sc,o.col,.35*fxFade(p));}},
  up:{k:'s',f(c,p,o){c.strokeStyle=o.col;c.lineWidth=6*o.sc;c.lineJoin='round';for(let i=0;i<(o.n||3);i++){const t=(p*1.6+i/3)%1,y=o.at.y+40-t*90,x=o.at.x+(i-1)*38*o.sc;c.globalAlpha=Math.sin(t*3.14)*fxFade(p);c.beginPath();c.moveTo(x-14,y+10);c.lineTo(x,y-6);c.lineTo(x+14,y+10);c.stroke();}c.globalAlpha=1;}},
  down:{k:'s',f(c,p,o){c.strokeStyle=o.col;c.lineWidth=6*o.sc;c.lineJoin='round';for(let i=0;i<(o.n||3);i++){const t=(p*1.6+i/3)%1,y=o.at.y-40+t*90,x=o.at.x+(i-1)*38*o.sc;c.globalAlpha=Math.sin(t*3.14)*fxFade(p);c.beginPath();c.moveTo(x-14,y-10);c.lineTo(x,y+6);c.lineTo(x+14,y-10);c.stroke();}c.globalAlpha=1;}},
  shield:{k:'s',f(c,p,o){const r=fxOut(fxC(p*3))*72*o.sc;c.globalAlpha=fxFade(p);c.strokeStyle=o.col;c.lineWidth=4;c.fillStyle=o.col+'';c.beginPath();for(let i=0;i<6;i++){const a=i*1.047+.52;c.lineTo(o.at.x+Math.cos(a)*r,o.at.y+Math.sin(a)*r);}c.closePath();c.stroke();c.globalAlpha=.25*fxFade(p);c.fill();c.globalAlpha=1;}},
  heal:{k:'s',f:fxRise('✚',8,10)},zzz:{k:'s',f:fxRise('Z',4,12)},love:{k:'s',f:fxRise('♥',7,10)},song:{k:'s',f:fxRise('♪',7,11)},tear:{k:'s',f:fxRise('💧',4,9)},anger:{k:'s',f:fxRise('💢',3,13)},huh:{k:'s',f:fxRise('?',4,12)},wow:{k:'s',f:fxRise('!',3,13)},
  glow:{k:'s',f(c,p,o){c.strokeStyle=o.col;c.lineWidth=5*o.sc;for(let i=0;i<(o.n||3);i++){const t=(p*1.5+i/3)%1;c.globalAlpha=(1-t)*fxFade(p);c.beginPath();c.arc(o.at.x,o.at.y,t*80*o.sc,0,7);c.stroke();}c.globalAlpha=1;}},
  pane:{k:'s',f(c,p,o){const w=70*o.sc,x=o.at.x+Math.cos(o.ang2)*62,q=fxOut(fxC(p*3));c.globalAlpha=.55*fxFade(p);c.fillStyle=o.col;c.fillRect(x-7,o.at.y-w*q,14,w*2*q);c.globalAlpha=1;c.strokeStyle='#fff';c.lineWidth=2;c.strokeRect(x-7,o.at.y-w*q,14,w*2*q);}},
  dizzy:{k:'s',f(c,p,o){for(let i=0;i<(o.n||4);i++){const a=p*12+i*1.57;c.globalAlpha=fxFade(p);fxShape(c,'star',o.at.x+Math.cos(a)*44*o.sc,o.at.y-46+Math.sin(a)*12,8*o.sc,a,o.col);}c.globalAlpha=1;}},
  eyes:{k:'s',f(c,p,o){c.globalAlpha=Math.sin(p*3.14);for(const s of [-1,1]){c.fillStyle='#fff';c.beginPath();c.ellipse(o.at.x+s*26,o.at.y-8,20*o.sc,10*o.sc,s*.3,0,7);c.fill();c.fillStyle=o.col;c.beginPath();c.arc(o.at.x+s*26,o.at.y-8,7*o.sc,0,7);c.fill();}c.globalAlpha=1;}},
  ghost:{k:'s',f(c,p,o){c.globalAlpha=Math.sin(p*3.14)*.85;c.fillStyle=o.col;const y=o.at.y-p*34;c.beginPath();c.arc(o.at.x,y-10,32*o.sc,3.14,0);c.lineTo(o.at.x+32*o.sc,y+32);for(let i=3;i>=0;i--)c.lineTo(o.at.x+(i-1.5)*21*o.sc,y+(i%2?22:34));c.closePath();c.fill();c.fillStyle='#000';for(const s of [-1,1]){c.beginPath();c.arc(o.at.x+s*12,y-12,5*o.sc,0,7);c.fill();}c.globalAlpha=1;}},
  nail:{k:'s',f(c,p,o){c.globalAlpha=fxFade(p);c.fillStyle=o.col;const y=o.at.y-90+fxOut(fxC(p*2.2))*70;c.fillRect(o.at.x-4,y,8,56);c.fillRect(o.at.x-14,y-6,28,7);c.globalAlpha=1;}},
  dust:{k:'s',f(c,p,o){const n=o.n||40;for(let i=0;i<n;i++){const t=fxC(p*1.5-fxR(o,i)*.5);if(t<=0||t>=1)continue;c.globalAlpha=(1-t)*.95;c.fillStyle=o.col;c.beginPath();c.arc(o.at.x+(fxR(o,i+5)-.5)*110*o.sc+Math.sin(t*9+i)*7,o.at.y-60+t*120,2.6*o.sc,0,7);c.fill();}c.globalAlpha=1;}},
  spikes:{k:'s',f(c,p,o){const n=o.n||7,y=o.at.y+50,q=fxOut(fxC(p*2));c.fillStyle=o.col;c.globalAlpha=fxFade(p);for(let i=0;i<n;i++){const x=o.at.x+(i-(n-1)/2)*18*o.sc;c.beginPath();c.moveTo(x-8,y);c.lineTo(x+8,y);c.lineTo(x,y-26*q*(i%2?.7:1)*o.sc);c.closePath();c.fill();}c.globalAlpha=1;}},
  web:{k:'s',f(c,p,o){c.strokeStyle=o.col;c.lineWidth=2;c.globalAlpha=fxFade(p);const r=fxOut(fxC(p*2.5))*72*o.sc;c.beginPath();for(let i=0;i<8;i++){const a=i*.785;c.moveTo(o.at.x,o.at.y);c.lineTo(o.at.x+Math.cos(a)*r,o.at.y+Math.sin(a)*r);}for(let j=1;j<4;j++)for(let i=0;i<=8;i++){const a=i*.785,q=r*j/3,x=o.at.x+Math.cos(a)*q,y=o.at.y+Math.sin(a)*q;i?c.lineTo(x,y):c.moveTo(x,y);}c.stroke();c.globalAlpha=1;}},
  swap:{k:'s',f(c,p,o){for(const [f,g,k] of [[o.a,o.b,0],[o.b,o.a,1]])fxGlow(c,fxL(f.x,g.x,p),fxL(f.y,g.y,p)+(k?-22:22),15*o.sc,o.col,fxFade(p));}},
  mirror:{k:'s',f(c,p,o){c.globalAlpha=Math.sin(p*3.14)*.8;c.fillStyle=o.col;c.save();c.translate(o.at.x,o.at.y);c.rotate(.4);c.fillRect(-46*o.sc,-5,92*o.sc*p,10);c.fillRect(-46*o.sc,-34,92*o.sc*p,6);c.restore();c.globalAlpha=1;}},
  dance:{k:'s',f(c,p,o){c.strokeStyle=o.col;c.lineWidth=5*o.sc;c.globalAlpha=fxFade(p);c.beginPath();for(let i=0;i<40;i++){const t=i/40,a=t*14+p*10,r=t*62*o.sc,x=o.at.x+Math.cos(a)*r,y=o.at.y+Math.sin(a)*r*.5;i?c.lineTo(x,y):c.moveTo(x,y);}c.stroke();c.globalAlpha=1;}},
  blades:{k:'s',f(c,p,o){for(let i=0;i<(o.n||4);i++){const a=p*11+i*1.57;c.globalAlpha=fxFade(p);fxShape(c,'needle',o.at.x+Math.cos(a)*50*o.sc,o.at.y+Math.sin(a)*22,14*o.sc,a,o.col);}c.globalAlpha=1;}},
  // ---- 날씨·전장 ----
  rain:{k:'s',d:800,f(c,p,o){c.strokeStyle=o.col;c.lineWidth=2;c.globalAlpha=fxFade(p);c.beginPath();for(let i=0;i<70;i++){const x=fxR(o,i)*o.w*1.2,y=(fxR(o,i+11)*o.h+p*o.h*3)%o.h;c.moveTo(x,y);c.lineTo(x-5,y+15);}c.stroke();c.globalAlpha=1;}},
  sun:{k:'s',d:800,f(c,p,o){c.globalAlpha=fxFade(p)*.9;c.strokeStyle=o.col;c.lineWidth=7;for(let i=0;i<14;i++){const a=i*.449+p;c.beginPath();c.moveTo(o.w*.15+Math.cos(a)*60,28+Math.sin(a)*60);c.lineTo(o.w*.15+Math.cos(a)*(100+p*50),28+Math.sin(a)*(100+p*50));c.stroke();}c.globalAlpha=1;fxGlow(c,o.w*.15,28,70,o.col,fxFade(p));}},
  sandst:{k:'s',d:800,f(c,p,o){c.fillStyle=o.col;c.globalAlpha=fxFade(p);for(let i=0;i<110;i++){c.fillRect((fxR(o,i)*o.w+p*o.w*3)%o.w,fxR(o,i+13)*o.h+Math.sin(p*12+i)*8,3+fxR(o,i+4)*3,2);}c.globalAlpha=1;}},
  hail:{k:'s',d:800,f(c,p,o){c.globalAlpha=fxFade(p);for(let i=0;i<34;i++){fxShape(c,'shard',(fxR(o,i)*o.w*1.2+p*-90+o.w)%o.w,(fxR(o,i+11)*o.h+p*o.h*2.4)%o.h,5,.4,o.col);}c.globalAlpha=1;}},
  mist:{k:'s',d:800,f(c,p,o){for(let i=0;i<9;i++)fxGlow(c,(fxR(o,i)*o.w+p*70)%o.w,fxR(o,i+9)*o.h,90,o.col,.32*Math.sin(p*3.14));}},
  warp:{k:'s',d:800,f(c,p,o){c.strokeStyle=o.col;c.lineWidth=3;c.globalAlpha=Math.sin(p*3.14);const s=26;for(let i=0;i<o.w/s;i++){const x=i*s+Math.sin(p*6+i)*6;c.beginPath();c.moveTo(x,0);c.lineTo(x,o.h);c.stroke();}for(let j=0;j<o.h/s;j++){c.beginPath();c.moveTo(0,j*s+Math.cos(p*6+j)*6);c.lineTo(o.w,j*s);c.stroke();}c.globalAlpha=1;}}
};
const FX_RE=/^([a-z]+)(#[0-9a-f]{3,6})?(?:\*(\d+))?(?:\^([\d.]+))?(?:@([ab]))?$/;
const FXA={q:[],raf:0,cv:null};
function fxLoop(now){
  const A=FXA,c=A.cv.getContext('2d');c.clearRect(0,0,A.cv.width,A.cv.height);
  A.q=A.q.filter(l=>{const t=(now-l.t0-l.s)/l.d;if(t>=1)return false;if(t<0)return true;try{l.f(c,t,l.o);}catch(e){return false;}return true;});
  A.raf=A.q.length?requestAnimationFrame(fxLoop):0;if(!A.q.length)c.clearRect(0,0,A.cv.width,A.cv.height);
}
function fxGeom(side){
  const bf=document.querySelector('.battlefield'),cv=$("fx-canvas");if(!bf||!cv)return null;const br=bf.getBoundingClientRect();if(!br.width)return null;
  if(cv.width!==Math.round(br.width)||cv.height!==Math.round(br.height)){cv.width=Math.round(br.width);cv.height=Math.round(br.height);}FXA.cv=cv;
  const ctr=el=>{const r=el.getBoundingClientRect();return {x:r.left-br.left+r.width/2,y:r.top-br.top+r.height/2};};
  const a=ctr(side==='p'?$("player-sprite"):$("enemy-sprite")),b=ctr(side==='p'?$("enemy-sprite"):$("player-sprite"));
  const dx=b.x-a.x,dy=b.y-a.y,dist=Math.hypot(dx,dy)||1;return {a,b,dx,dy,dist,nx:dx/dist,ny:dy/dist,ang:Math.atan2(dy,dx),w:cv.width,h:cv.height,ang2:side==='p'?0:3.14};
}
// 연출표 해석 → 재생 레이어
function fxLayers(spec,g,mo,self){
  const parts=spec.split('|').map(s=>FX_RE.exec(s)).filter(m=>m&&FXP[m[1]]);
  const big=parts.reduce((x,m)=>Math.max(x,+(m[4]||1)),1);
  const hasT=parts.some(m=>FXP[m[1]].k==='t'),hasI=parts.some(m=>FXP[m[1]].k==='i');
  const lead=hasT?(big>=1.5?520:400):(hasI?200:300);
  const out=parts.map(m=>{const P=FXP[m[1]],seen={},r=[];for(let i=0;i<48;i++)r.push(Math.random());
    const at=m[5]==='a'?g.a:m[5]==='b'?g.b:(P.k==='i'?g.b:(self?g.a:g.b));
    return {f:P.f,k:P.k,s:P.k==='t'?0:P.k==='i'?Math.max(0,lead-60):0,d:P.k==='t'?lead:(P.d||(P.k==='i'?380:650)),
      o:{...g,col:m[2]||TYPE_COLOR[mo.t]||'#fff',n:+m[3]||0,sc:+(m[4]||1),at,r,once:k=>seen[k]?false:(seen[k]=1,true)}};});
  return {out,lead};
}
function fxPlay(layers){const now=performance.now();layers.forEach(l=>{l.t0=now;FXA.q.push(l);});if(!FXA.raf&&FXA.cv&&layers.length)FXA.raf=requestAnimationFrame(fxLoop);}
function fxSpec(name,mo){
  if(FX_MOVES[name])return FX_MOVES[name];
  if(String(name).startsWith('__max__'))return mo.c==='x'?'shield#ff4a7a^1.6':'beam^2.2|pillar^1.6|boom^1.4';
  if(String(name).startsWith('__z__'))return 'aura^1.6@a|orb^2.4|boom^1.8|flash';
  return mo.c==='x'?'glow':'burst'; // 발버둥 등
}
const fxSelf=mo=>mo.c==='x'&&mo.tg==='self';
// 기술 연출 재생 → 적중까지 기다릴 시간(ms) 반환
function playMoveFx(side,mo,name){
  try{const g=fxGeom(side);if(!g)return 360;const {out,lead}=fxLayers(fxSpec(name,mo),g,mo,fxSelf(mo));fxPlay(out);
    if(NET&&NET.rec)NET.frames.push({fx:[side,name]});return lead;}catch(e){return 360;}
}
// 연속기 2타째부터: 적중 연출만
function fxImpact(side,mo,name){try{const g=fxGeom(side);if(!g)return;const {out}=fxLayers(fxSpec(name,mo),g,mo,false);fxPlay(out.filter(l=>l.k==='i').map(l=>({...l,s:0})));}catch(e){}}
// 피해 숫자 (급소=노랑·크게, 효과 굉장=주황, 별로=회색)
function fxDamage(side,n,eff,crit){
  try{if(!(n>0))return;const g=fxGeom(side);if(!g)return;if(NET&&NET.rec)NET.frames.push({dmg:[side,n,eff,crit?1:0]});
    const col=crit?'#ffe14d':eff>=2?'#ff9c3a':(eff>0&&eff<1)?'#c9d0d8':'#fff',size=(crit?34:eff>=2?30:24)+Math.min(10,n/40),dx=(Math.random()-.5)*50;
    fxPlay([{k:'i',s:0,d:850,o:{...g},f(c,p,o){const y=Math.max(size+6,o.b.y+8-fxOut(p)*40);c.globalAlpha=p<.7?1:(1-p)/.3;c.font=`900 ${Math.round(size*(p<.12?1+(.12-p)*5:1))}px "Trebuchet MS",sans-serif`;c.textAlign='center';c.lineWidth=5;c.strokeStyle='#14202e';
      const t=String(Math.round(n))+(crit?'!':'');c.strokeText(t,o.b.x+dx,y);c.fillStyle=col;c.fillText(t,o.b.x+dx,y);c.globalAlpha=1;}}]);
  }catch(e){}
}
// 기믹 컷인 (메가진화·Z기술·다이맥스·테라스탈)
function fxCutin(side,text,col){
  try{const g=fxGeom(side);if(!g)return;if(NET&&NET.rec)NET.frames.push({cut:[side,text,col]});
    fxPlay([{k:'s',s:0,d:1000,o:{...g},f(c,p,o){const al=p<.15?p/.15:p>.85?(1-p)/.15:1,h=o.h*.3,y=o.h*.35,x=p<.2?fxL(-o.w,0,fxOut(p/.2)):p>.85?fxL(0,o.w,(p-.85)/.15):0;
      c.globalAlpha=al*.55;c.fillStyle='#000';c.fillRect(0,0,o.w,o.h);c.globalAlpha=al;c.fillStyle=col;c.fillRect(x,y,o.w,h);c.fillStyle='#fff';c.fillRect(x,y-3,o.w,3);c.fillRect(x,y+h,o.w,3);
      c.font=`900 ${Math.round(Math.min(44,o.w/11))}px "Trebuchet MS","Malgun Gothic",sans-serif`;c.textAlign='center';c.textBaseline='middle';c.lineWidth=7;c.strokeStyle='#14202e';c.strokeText(text,o.w/2+x,y+h/2);c.fillStyle='#fff';c.fillText(text,o.w/2+x,y+h/2);c.textBaseline='alphabetic';c.globalAlpha=1;}}]);
  }catch(e){}
}
// 2턴 기술 1턴째: 시전자에게 힘이 모임
function fxCharge(side,mo){try{const g=fxGeom(side);if(!g)return;fxPlay(fxLayers('aura^1.2@a|glow@a',g,mo,true).out);}catch(e){}}
// 기술별 연출표 (390개)
const FX_MOVES={
// 독
"Acid":"sludge#a6e22e*14|splash#a6e22e","Acid Armor":"aura#b48ee0|shield#a6e22e@a","Cross Poison":"cross#b04fd8|shock#7d2fa8","Gastro Acid":"sludge#c8f04a*22^1.2|dust#a6e22e","Gunk Shot":"sludge#6b2f8a*26^1.5|boom#8a3fb0","Poison Fang":"bite#c070f0|splash#9a40c8","Poison Jab":"peck#b04fd8*1^1.4|splinters#8e3ec0","Poison Tail":"whip#b04fd8|sparkle#9a40c8","PoisonPowder":"dust#b05fe0*50","Sludge Bomb":"orb#7d2fa8^1.4|boom#a040d0","Sludge":"sludge#8a3fb0|splash#7d2fa8","Smog":"smoke#7a5a8a*20","Toxic":"sludge#d040ff*20|dust#8e2fb0*60|shock#d040ff","Toxic Spikes":"spikes#a040d0*9",
// 비행
"Air Cutter":"gust#dff4ff*7|slash#dff4ff*2","Aerial Ace":"dash#fff|slash#a9c9ff^1.3","Air Slash":"wave#cfe8ff*2|slash#cfe8ff^1.4","Bounce":"fall#a9c9ff*1^2|slam#a9c9ff","Brave Bird":"dash#ff9c54*12|boom#7ab0ff^1.3","Chatter":"notes#ffd24a*8|sound#ffd24a*3","Drill Peck":"drill#a9c9ff^1.2|peck#fff","FeatherDance":"feathers#fff*12|down#ff7b7b","Fly":"dash#cfe8ff*10|slam#a9c9ff^1.3","Gust":"gust#dff4ff|swirl#dff4ff*2","Mirror Move":"mirror#a9c9ff|huh#fff","Peck":"peck#ffd24a*2","Pluck":"peck#ff9c54*4","Roost":"plumes#fff*6|heal#8fe388@a","Sky Attack":"dash#fff36b*14^1.4|boom#ffcf5a^1.4|flash#fff36b","Tailwind":"gust#bfe6ff*9@a|up#bfe6ff@a","Wing Attack":"wave#a9c9ff*2|plumes#a9c9ff",
// 노멀
"Acupressure":"blades#ff8fb0*3@a|up#ff8fb0@a","Assist":"swap#ffd24a|huh#ffd24a@a","Attract":"hearts#ff6fb5*7|love#ff6fb5","Baton Pass":"glow#ffd24a@a|sparkle#ffd24a","Belly Drum":"punch#ff5a5a@a|up#ff5a5a*5^1.3@a","Bind":"bind#c9b27a","Bide":"shock#ff9c54*9^1.3|burst#ffb02e^1.4","Block":"pane#d0a860^1.6|wow#ff7b7b","Body Slam":"fall#9099a1*1^3|slam#c9c9c9^1.3","Captivate":"love#ff9fd0*9|down#c070f0","Copycat":"mirror#ffd24a|wow#ffd24a","Conversion 2":"glow#7fffd4*2@a|mirror#7fffd4@a","Covet":"hearts#ffb0d0*3|peck#ffb0d0","Crush Claw":"claw#d8d8d8^1.3|splinters#d8d8d8","Crush Grip":"bind#ff8f6b^1.2|burst#ff8f6b*14","Defense Curl":"glow#d8c08a@a|up#ffb84d@a","Disable":"shock#ff5a5a*4|eyes#ff5a5a","Dizzy Punch":"punch#ffd24a|dizzy#ffd24a","Double Hit":"punch#c9c9c9^.8|whip#fff","Double-Edge":"dash#fff*11|boom#ff8f6b^1.2","DoubleSlap":"slash#ffc0a0^.8","Double Team":"mirror#fff|glow#a8c0ff*4@a","Egg Bomb":"balls#fff4d8*1^2|boom#ffd24a","Encore":"notes#ffd24a*4|love#ffd24a","Endeavor":"dash#ff8f6b|burst#ff5a5a*12","Endure":"shield#ff9c54@a|wow#ff5a5a","ExtremeSpeed":"dash#fff*16^1.3|slash#ffe68a^1.2","Explosion":"boom#ff8a1a*26^2|flash#fff|quake#ff8a1a","Facade":"dash#ffb84d|punch#ff5a5a","Fake Out":"wow#fff|punch#fff^.8","Flail":"punch#ff9c54^.7|debris#ff9c54","Flash":"flash#fff^1.2|sparkle#fff36b","Focus Energy":"aura#ff9c54@a|glow#ffd24a@a","Foresight":"eyes#6fd0ff|glow#6fd0ff","Follow Me":"up#ffd24a*2@a|wow#ffd24a","Frustration":"anger#ff5a5a@a|punch#c04040^1.1","Fury Attack":"peck#fff*5","Fury Swipes":"claw#fff","Glare":"eyes#ffd24a|shock#ffd24a","Growth":"aura#7dd65a@a|up#7dd65a@a","Growl":"sound#fff*3|down#ff7b7b","Giga Impact":"dash#ff8f6b*20^1.6|boom#ffd24a^1.6|flash#ff8f6b","Guillotine":"chop#fff^1.8|cross#ff5a5a^1.3","Harden":"shield#c9c9c9@a|up#ffb84d*2@a","Heal Bell":"song#ffe68a*9@a|sparkle#ffe68a","Helping Hand":"up#8fe388*2@a|love#8fe388","Headbutt":"dash#ffd8a0|punch#ffd8a0^1.1","Howl":"sound#ffb84d*5|up#ff5a5a@a","Horn Drill":"drill#fff^1.6|flash#fff|burst#ff5a5a","Hyper Fang":"bite#fff^1.2|splinters#fff","Hyper Beam":"beam#ffb84d^2|boom#ffd24a^1.5","Hyper Voice":"sound#ffe9a8*8^1.6|shock#ffe9a8","Last Resort":"orb#fff^1.8|boom#ffd24a^1.4|sparkle#fff","Leer":"eyes#ff5a5a|down#ffa640","Lovely Kiss":"hearts#c04fe0*4|zzz#c04fe0","Mean Look":"eyes#3a2a55|ghost#3a2a55","Mega Punch":"punch#ffe68a^1.5|debris#c9c9c9","Mega Kick":"kick#ffe68a^1.6|boom#ffd8a0","Milk Drink":"heal#fff*10|sparkle#fff4d8@a","Metronome":"blades#fff36b*1@a|huh#fff36b","Mind Reader":"eyes#b0a0ff|glow#b0a0ff","Mimic":"mirror#ffb0d0|huh#ffb0d0@a","Minimize":"glow#fff*2@a|down#a0d8ff@a","Morning Sun":"sun#ffd24a|heal#ffe68a@a","Pain Split":"swap#ff5a5a|shock#ff5a5a","Perish Song":"song#7a5aa8*10|ghost#5a3a88","Present":"balls#ff6fb5*1^2|sparkle#ffd24a*14","Psych Up":"mirror#ff8fd0|up#ff8fd0@a","Protect":"shield#7fe8ff@a","Quick Attack":"dash#fff36b*10|punch#fff^.7","Rapid Spin":"dance#d8d8d8@a|swirl#d8d8d8","Recover":"heal#8fe388*12|glow#8fe388@a","Recycle":"dance#8fe388@a|sparkle#8fe388","Refresh":"bubbles#bfe6ff|sparkle#bfe6ff","Return":"love#ffb0d0@a|punch#ffb0d0^1.3","Roar":"sound#ffb84d*6^1.4|wow#ffb84d","Safeguard":"shield#ffd8f0@a|sparkle#ffd8f0","Scary Face":"eyes#ff2a2a^1.2|ghost#8a1a1a","Scratch":"claw#fff*2","Secret Power":"shock#ffd24a*5|burst#d8c08a","Screech":"sound#ffd8ff*7|shock#ffd8ff","Selfdestruct":"boom#ff5a2a*18^1.5|flash#ffd24a","Sing":"notes#ffb0d0*7|zzz#a0b8ff","Slack Off":"heal#ffd8a0*7|zzz#ffd8a0@a","Slam":"whip#c9c9c9^1.4|slam#c9c9c9","Slash":"slash#fff^1.2","Sleep Talk":"zzz#a0b8ff@a|huh#fff","Snore":"sound#a0b8ff*5|zzz#a0b8ff","Softboiled":"balls#fff4d8*1|heal#fff4d8*9","SmokeScreen":"smoke#555*22^1.3|down#fff36b","Spit Up":"orb#ffd8a0^1.2|splash#ffd8a0","Splash":"splash#7fc8ff@a|huh#7fc8ff","Stockpile":"glow#ffd8a0@a|up#ffd8a0*2@a","Stomp":"fall#9099a1*2|slam#c9a070","Strength":"aura#ff9c54@a|punch#ff9c54^1.5","Substitute":"mirror#ffe68a|glow#ffe68a*2@a","Super Fang":"bite#ffd24a^1.4|burst#ff5a5a*6","Swagger":"anger#ff5a5a|dizzy#ff9c54","Swallow":"heal#ffd8a0*6|down#ffd8a0@a","Sweet Scent":"dust#ffb0d0*30|flakes#ffb0d0","Swift":"stars#fff36b*8|sparkle#fff36b","Swords Dance":"blades#d8e0ff*6@a|up#ff5a5a*2^1.5@a","Tackle":"punch#fff^.8","Tail Whip":"whip#ffd8a0^.8|down#ffa640","Teeter Dance":"dance#ffb0d0|dizzy#ffb0d0","Thrash":"punch#ff5a5a*2|debris#c9c9c9*10","Supersonic":"sound#b0f0ff*6|dizzy#b0f0ff","Take Down":"dash#ffd8a0*8|boom#c9c9c9^.8","Tickle":"shock#ffe68a*3|down#ff7b7b","Tri Attack":"bolt#ffd24a*1|orb#ff7a1a|crystal#7fe0ff*3","Trump Card":"stars#ff5a5a*5^1.3|sparkle#ffd24a","ViceGrip":"bind#d8d8d8^.8|bite#d8d8d8^.8","Whirlwind":"gust#fff*9^1.3|swirl#fff","Weather Ball":"orb^1.4|sparkle","Wish":"meteor#fff36b*1^.8|sparkle#fff36b@a","Wrap":"bind#d8c08a*1|swirl#d8c08a*2","Wring Out":"bind#ff8fb0^1.3|drain#ff8fb0*6","Yawn":"bubbles#ffd8f0*4|zzz#ffd8f0",
// 에스퍼
"Amnesia":"huh#ff8fd0@a|up#c070f0^1.3@a","Agility":"dash#ff8fd0*12|up#5ff0a0@a","Barrier":"pane#ff8fd0|shield#ff8fd0@a","Calm Mind":"glow#c0a0ff*4@a|up#c070f0@a","Confusion":"rings#ff6fb5*3|dizzy#ff6fb5","Cosmic Power":"sparkle#9a7fff*14|aura#5a4fd0@a","Dream Eater":"drain#ff7fd0*16|zzz#ff7fd0","Extrasensory":"eyes#ff6fb5|shock#ff6fb5*8","Future Sight":"glow#ff6fb5*5|pillar#ff6fb5","Hypnosis":"rings#b0a0ff*6|zzz#b0a0ff","Imprison":"pane#c070f0^1.3|shield#c070f0","Light Screen":"pane#ffe68a^1.4@a","Luster Purge":"orb#ffe68a^1.5|burst#fff^1.5|flash#ffe68a","Magic Coat":"shield#7fffd4^1.2@a|sparkle#7fffd4","Mirror Coat":"mirror#fff|beam#ff8fd0^1.3","Mist Ball":"orb#ffb0e0^1.4|mist#ffd0f0","Power Trick":"swap#ff8fd0|dance#ff8fd0@a","Psybeam":"rings#ff6fb5*7|dizzy#c070f0","Psychic":"glow#ff6fb5*4|shock#ff6fb5*9^1.2|flash#c070f0","Psywave":"wave#ff6fb5*5|shock#ff6fb5","Psycho Cut":"wave#ff6fb5*1^1.3|slash#ff6fb5^1.4","Reflect":"pane#7fc8ff^1.4@a","Rest":"zzz#a0b8ff*6@a|heal#8fe388*10","Role Play":"mirror#ff8fd0|huh#ff8fd0","Trick":"swap#ffd24a|huh#ff8fd0","Trick Room":"warp#ff6fb5","Zen Headbutt":"aura#ff6fb5@a|punch#ff6fb5^1.3",
// 물
"Aqua Jet":"spray#7fc8ff*20|splash#7fc8ff","Aqua Ring":"bubbles#7fc8ff*1|glow#7fc8ff*3@a|heal#7fc8ff","Aqua Tail":"whip#4d90d5^1.4|splash#4d90d5*20","BubbleBeam":"bubbles#7fc8ff*14|splash#bfe6ff","Brine":"spray#bfefff*26|sparkle#fff","Crabhammer":"chop#4d90d5^1.5|splash#7fc8ff*20","Dive":"splash#4d90d5*24^1.3|slam#4d90d5","Hydro Pump":"spray#4d90d5*60^1.8|splash#7fc8ff*24^1.3","Hydro Cannon":"orb#2d70c5^2.2|boom#4d90d5^1.6|splash#bfe6ff*30^1.5","Muddy Water":"mud#6b5a3a*30^1.6|splash#6b5a3a*20","Octazooka":"orb#333^1.2|smoke#333*12|down#fff36b","Rain Dance":"rain#7fc8ff","Surf":"wave#4d90d5*5^1.6|splash#7fc8ff*24","Water Gun":"spray#7fc8ff*18|splash#bfe6ff*7","Water Pulse":"rings#4d90d5*4|splash#4d90d5*12","Water Sport":"splash#7fc8ff*24@a|rain#bfe6ff","Waterfall":"pillar#4d90d5|splash#bfe6ff*18","Whirlpool":"swirl#4d90d5*4^1.3|splash#4d90d5*10","Withdraw":"shield#d8c08a@a|up#ffb84d*2^.8@a",
// 벌레
"Attack Order":"seeds#c8e04a*14|peck#c8e04a*6","Bug Buzz":"sound#a8b820*7^1.4|shock#c8e04a","Bug Bite":"bite#a8b820|flakes#a8b820","Defend Order":"seeds#c8e04a*9@a|shield#a8b820@a","Fury Cutter":"slash#c8e04a*3","Heal Order":"seeds#c8e04a*6@a|heal#c8e04a*10","Megahorn":"dash#a8b820*10|drill#c8e04a^1.4|boom#a8b820","Pin Missile":"needles#c8e04a*8","Silver Wind":"gust#e8e8f8*9|sparkle#e8e8f8","Signal Beam":"bolt#ff6fb5*1|beam#7fffd4^.7|sparkle#ffd24a","Spider Web":"web#fff","Twineedle":"needles#a8b820*2^1.3|peck#c8e04a*2","U-turn":"dance#a8b820@a|slash#c8e04a^1.1","X-Scissor":"cross#c8e04a^1.3",
// 악
"Assurance":"punch#6b4a8a^1.1|shock#3a2a55","Bite":"bite#fff","Crunch":"bite#8a70b0^1.4|splinters#fff","Dark Pulse":"rings#3a2a55*7^1.3|shock#7a5aa8","Faint Attack":"ghost#3a2a55@b|slash#7a5aa8","Fake Tears":"tear#7fc8ff|down#c070f0","Flatter":"love#ffd24a|dizzy#ff9c54","Fling":"balls#ffd24a*1^1.2|debris#ffd24a","Knock Off":"whip#7a5aa8|debris#ffd24a*4","Memento":"ghost#3a2a55@a|down#ff5a5a*5^1.3","Nasty Plot":"eyes#c070f0@a|up#c070f0^1.3@a","Night Slash":"flash#1a1030|slash#7a5aa8^1.5","Payback":"anger#7a5aa8@a|punch#3a2a55^1.2","Punishment":"whip#7a5aa8^1.3|shock#ff5a5a","Pursuit":"dash#3a2a55*12|punch#7a5aa8","Sucker Punch":"dash#1a1030*14|punch#3a2a55","Switcheroo":"swap#7a5aa8|huh#7a5aa8","Taunt":"anger#ff5a5a*1|wow#ff9c54","Torment":"nail#7a5aa8|anger#7a5aa8",
// 고스트
"Astonish":"ghost#b0a0ff|wow#fff","Confuse Ray":"orb#ffd24a^.8|dizzy#ffd24a*6","Curse":"nail#3a2a55@a|ghost#5a3a88","Destiny Bond":"ghost#5a3a88@a|swap#5a3a88","Grudge":"ghost#c04040@a|anger#5a3a88","Lick":"whip#ff8fb0^.9|splash#ff8fb0*6","Night Shade":"eyes#7a5aa8|beam#3a2a55^1.1","Nightmare":"ghost#7a5aa8|zzz#7a5aa8","Ominous Wind":"gust#7a5aa8*8|ghost#5a3a88","Shadow Ball":"orb#5a3a88^1.5|burst#7a5aa8^1.3","Shadow Claw":"claw#7a5aa8^1.5","Shadow Sneak":"dash#3a2a55*9|whip#3a2a55","Shadow Punch":"ghost#5a3a88@b|punch#7a5aa8^1.1","Spite":"ghost#7a5aa8^.8|down#7a5aa8",
// 격투
"Arm Thrust":"punch#ffb84d^.7|burst#ffb84d*5","Aura Sphere":"orb#5a9aff^1.5|burst#8fc0ff^1.3","Brick Break":"chop#ffb84d^1.3|debris#ff9c54","Bulk Up":"aura#ff7a4a@a|up#ff5a5a*5@a","Close Combat":"punch#ff5a2a^1.1|kick#ffb84d^1.2|debris#ffb84d|burst#ff5a2a*14","Cross Chop":"cross#ffb84d^1.6|debris#c9c9c9","Counter":"shield#ff9c54@a|punch#ff5a5a^1.4","Detect":"eyes#6fd0ff@a|shield#ffe68a@a","Drain Punch":"punch#c04a4a^1.2|drain#8fe388*8","DynamicPunch":"punch#ff7a1a^1.5|boom#ff7a1a|dizzy#ffd24a","Double Kick":"kick#ffb84d^.9|peck#ffb84d*2","Focus Blast":"aura#ffb84d@a|orb#ffd24a^2|boom#ffb84d^1.4","Focus Punch":"aura#ff5a2a^1.3@a|punch#ff5a2a^2|flash#ffd24a","Hammer Arm":"fall#c04a2a*1^2.4|slam#ff7a4a^1.4","Hi Jump Kick":"dash#ffb84d*9|kick#ff7a1a^1.7|burst#ffd24a","High Jump Kick":"dash#ffb84d*9|kick#ff7a1a^1.7|burst#ffd24a*16","Karate Chop":"chop#ffd8a0","Low Kick":"kick#ff9c54^1.1|slam#ff9c54^.8","Mach Punch":"dash#ffb84d*8|punch#fff36b^.9","Revenge":"anger#ff5a5a@a|punch#ff5a2a^1.3","Reversal":"aura#ff5a2a^.8@a|burst#ff5a2a*12^1.3","Rock Smash":"punch#b89a6a|debris#b89a6a*10","Rolling Kick":"dance#ffb84d@a|kick#ffb84d^1.2","Sky Uppercut":"pillar#ffb84d^.7|punch#ffd24a^1.3","Superpower":"aura#ff5a2a^1.5@a|punch#ff5a2a^1.8|quake#ff7a4a","Triple Kick":"kick#ffd8a0^.8","Vacuum Wave":"wave#bfe6ff*3^.9|burst#bfe6ff","Wake-Up Slap":"slash#ffb0a0^1.1|wow#ffd24a","Sacred Sword":"chop#fff^1.8|sparkle#ffe68a",
// 바위
"AncientPower":"rocks#c8b070*5|glow#ffd24a@a","Head Smash":"dash#b89a6a*16^1.5|boom#c8b070^1.5|debris#8a7a5a*14^1.4","Power Gem":"shards#ff8fd0*7|sparkle#7fffd4","Rock Blast":"rocks#a89060*1^1.5|debris#a89060","Rock Slide":"fall#a89060*8|debris#8a7a5a","Rock Tomb":"fall#8a7a5a*5^1.4|spikes#8a7a5a","Rollout":"balls#a89060*1^2|debris#a89060*5","Sandstorm":"sandst#d8b878","Rock Wrecker":"rocks#6a5a3a*2^2.4|boom#a89060^1.7","Stealth Rock":"spikes#a89060*5^1.3|debris#a89060*5","Stone Edge":"spikes#c8b070*9^1.8|splinters#c8b070",
// 얼음
"Aurora Beam":"beam#ff8fd0^.8|beam#7fffd4^.6|sparkle#bfe6ff","Avalanche":"icefall#e0f6ff*12^1.3|quake#bfe6ff*2","Blizzard":"hail#fff|gust#e0f6ff*12^1.6|crystal#bfe6ff^1.3","Hail":"hail#e0f6ff","Ice Ball":"balls#bfe6ff*1^1.8|splinters#bfe6ff","Ice Fang":"bite#bfe6ff^1.2|crystal#bfe6ff*5","Ice Shard":"shards#bfe6ff*3^1.2|splinters#e0f6ff","Ice Beam":"beam#7fe0ff^1.4|crystal#bfe6ff","Icy Wind":"gust#bfe6ff*8|down#5ff0a0","Ice Punch":"punch#7fe0ff^1.3|crystal#bfe6ff*6","Mist":"mist#e8f4ff","Sheer Cold":"flash#bfe6ff|crystal#e0f6ff*12^1.8|sparkle#fff*14",
// 불꽃
"Blaze Kick":"kick#ff7a1a^1.3|flakes#ff7a1a","Blast Burn":"flame#ff5a1a*60^1.9|boom#ff7a1a*20^1.8|flash#ffb02e","Ember":"flame#ff9c54*12|burst#ff9c54^.7","Eruption":"pillar#ff5a1a^1.4|meteor#ff7a1a*8^1.3|quake#ff5a1a","Fire Blast":"flame#ff7a1a*40^1.5|burst#ff5a1a*5^2|boom#ffb02e^1.3","Fire Fang":"bite#ff9c54^1.2|flakes#ff7a1a","Fire Punch":"punch#ff7a1a^1.3|splash#ffb02e*10","Flame Wheel":"dance#ff7a1a@a|swirl#ff9c54*2|burst#ffb02e","Flamethrower":"flame#ff7a1a*46^1.3|burst#ffb02e","Flare Blitz":"aura#ff5a1a^1.4@a|dash#ff7a1a*16|boom#ff7a1a^1.4","Heat Wave":"flash#ff9c54|wave#ff7a1a*6^1.6|gust#ffb02e*6","Lava Plume":"glow#ff5a1a*3@a|flame#d04a10*30|splash#ff7a1a*14","Magma Storm":"swirl#ff5a1a*5^1.4|flame#ff5a1a*30^1.2|boom#d04a10","Overheat":"aura#ffb02e@a|flame#fff36b*50^1.6|boom#ffd24a^1.5","Sunny Day":"sun#ffd24a","Will-O-Wisp":"balls#6fb0ff*3^.8|aura#6fb0ff","Pyro Ball":"balls#ff7a1a*1^2.2|boom#ff5a1a^1.4",
// 땅
"Bone Club":"bones#f0e8d0*1^1.3|punch#f0e8d0","Bone Rush":"bones#f0e8d0*3|debris#c8b070*5","Dig":"debris#b89a6a*14@a|pillar#b89a6a^.9|debris#b89a6a","Earth Power":"quake#ff9c54*3|pillar#d0902a","Earthquake":"quake#8a6a3a*7^1.4|debris#b89a6a*12","Fissure":"quake#3a2a10*9^1.8|flash#3a2a10|spikes#3a2a10","Magnitude":"quake#b89a6a*5^1.1|debris#8a7a5a","Mud Bomb":"orb#6b4a2a^1.2|splash#6b4a2a*16","Mud Shot":"mud#6b4a2a*12^.8|down#5ff0a0","Mud Sport":"splash#6b4a2a*20@a|glow#6b4a2a@a","Mud-Slap":"mud#6b4a2a*8^.7|down#fff36b","Sand Tomb":"sand#d8b878*50|swirl#d8b878*4^1.2","Sand-Attack":"sand#d8b878*40^1.3|down#fff36b","Spikes":"spikes#c9c9c9*9^.9",
// 강철
"Bullet Punch":"dash#d8e0ff*8|punch#d8e0ff^.9","Flash Cannon":"beam#e8f0ff^1.6|burst#fff","Gyro Ball":"dance#b0b8c8@a|balls#b0b8c8*1^2|burst#d8e0ff","Iron Defense":"shield#b0b8c8^1.2@a|up#ffb84d*3^1.3@a","Iron Head":"dash#b0b8c8*6|punch#d8e0ff^1.4","Iron Tail":"whip#d8e0ff^1.6|burst#b0b8c8","Magnet Bomb":"balls#b0b8c8*3|boom#d8e0ff^.8","Metal Burst":"shock#d8e0ff*10|boom#d8e0ff^1.2","Metal Claw":"claw#d8e0ff^1.1","Metal Sound":"sound#d8e0ff*7|down#c070f0","Meteor Mash":"meteor#d8e0ff*1^1.6|punch#b0b8c8^1.5","Mirror Shot":"mirror#d8e0ff@a|beam#e8f0ff^.8|down#fff36b","Steel Wing":"slash#d8e0ff^1.3|plumes#d8e0ff","Behemoth Blade":"chop#d8e0ff^2.2|flash#e8f0ff|burst#ffd24a",
// 풀
"Bullet Seed":"seeds#7dd65a*8|peck#7dd65a*2","Cotton Spore":"dust#fff*44|down#5ff0a0","Energy Ball":"orb#7dd65a^1.4|burst#a8f07a","Frenzy Plant":"spikes#3a8a2a*11^1.9|whip#5ab04a^1.6|boom#5ab04a^1.3","Giga Drain":"drain#a8f07a*24^1.3|heal#a8f07a@a","Grass Knot":"bind#5ab04a^.9|slam#5ab04a","GrassWhistle":"notes#7dd65a*7|zzz#7dd65a","Ingrain":"spikes#5ab04a*7@a|heal#7dd65a@a","Leaf Blade":"slash#7dd65a^1.6|flakes#7dd65a","Leaf Storm":"leaves#5ab04a*30^1.5|swirl#7dd65a*4|petals#7dd65a","Leech Seed":"seeds#5ab04a*3|bind#5ab04a^.8","Magical Leaf":"leaves#ffd24a*9|sparkle#7dd65a","Mega Drain":"drain#a8f07a*10","Needle Arm":"punch#5ab04a|splinters#7dd65a","Power Whip":"whip#3a8a2a^1.9|flakes#5ab04a*12","Razor Leaf":"leaves#7dd65a*12|slash#7dd65a^.8","Seed Bomb":"seeds#5ab04a*2^2|boom#7dd65a","Sleep Powder":"dust#7fb0ff*50|zzz#7fb0ff","SolarBeam":"beam#fff36b^2.2|boom#ffe68a^1.3","Spore":"dust#c0a070*60^1.2|zzz#c0a070","Stun Spore":"dust#ffd24a*50|shock#ffd24a","Synthesis":"sparkle#7dd65a*12|heal#ffe68a@a","Wood Hammer":"fall#8a5a2a*1^2.6|slam#a07040^1.5|debris#8a5a2a","Worry Seed":"seeds#c0a070*1^1.4|huh#c0a070",
// 전기
"Charge":"shock#f4d23c*8@a|glow#f4d23c@a","Charge Beam":"aura#f4d23c^.8@a|beam#f4d23c^.8|shock#f4d23c","Discharge":"shock#f4d23c*16^2@a|bolt#fff36b*3","Magnet Rise":"up#f4d23c@a|glow#b0b8c8@a","Shock Wave":"wave#f4d23c*4|shock#f4d23c","Spark":"dash#f4d23c*9|shock#f4d23c*10","Thunder":"strike#f4d23c^1.6|flash#fff36b","Thunder Fang":"bite#f4d23c^1.2|shock#f4d23c*7","ThunderShock":"bolt#f4d23c*1^.7|shock#fff36b*4","Thunder Wave":"rings#f4d23c*4|shock#f4d23c*9","ThunderPunch":"punch#f4d23c^1.3|strike#fff36b^.7","Thunderbolt":"bolt#f4d23c*3^1.3|shock#fff36b*12","Volt Tackle":"aura#f4d23c^1.4@a|dash#f4d23c*16|boom#f4d23c^1.4",
// 페어리
"Charm":"love#ff9fd0*11|down#ff7b7b","Moonlight":"mist#c0c8ff|heal#d0d8ff@a","Sweet Kiss":"hearts#ffd0e8*3|dizzy#ffd0e8","Spirit Break":"punch#ff9fd0^1.4|sparkle#ff9fd0*14","Play Rough":"sparkle#ffb0d0*10|punch#ffb0d0^.8|claw#ff9fd0",
// 드래곤
"Draco Meteor":"pillar#7038f8@a|meteor#ff7a4a*8^1.5|boom#7038f8^1.3","Dragon Claw":"claw#7038f8^1.5|shock#a080ff","Dragon Dance":"dance#7038f8^1.2@a|up#ff5a5a*4@a","Dragon Pulse":"spiral#7038f8^1.3|burst#a080ff","Dragon Rage":"flame#5a7aff*30|swirl#7038f8*2","Dragon Rush":"aura#7038f8@a|dash#7038f8*16^1.4|boom#a080ff","DragonBreath":"flame#7fd0a0*28|shock#f4d23c*5","Outrage":"aura#ff3a3a^1.4@a|punch#7038f8^1.4|burst#ff3a3a*14","Twister":"gust#a080ff*7|swirl#7038f8*4"
};
function animateAttack(side,mo,name){
  try{const spr=side==='p'?$("player-sprite"):$("enemy-sprite");
    if(isContact(mo)){spr.classList.remove('lunge-p','lunge-e');void spr.offsetWidth;spr.classList.add(side==='p'?'lunge-p':'lunge-e');}
    if(mo.p>=100){const ov=$("fx-overlay");if(ov){ov.style.background=`radial-gradient(circle, ${TYPE_COLOR[mo.t]}cc, transparent 68%)`;ov.classList.remove('fx-flash');void ov.offsetWidth;ov.classList.add('fx-flash');}}
  }catch(e){}
  return playMoveFx(side,mo,name);
}
function hitSpark(side,color){
  try{ if(!document.querySelector)return; const bf=document.querySelector('.battlefield');if(!bf||!bf.getBoundingClientRect)return;
    const tgt=side==='p'?$("enemy-sprite"):$("player-sprite");
    const r=tgt.getBoundingClientRect(),br=bf.getBoundingClientRect();
    const cx=r.left-br.left+r.width/2, cy=r.top-br.top+r.height/2; const col=color||'#fff';
    const ring=document.createElement('div');ring.className='burst';ring.style.left=(cx-30)+'px';ring.style.top=(cy-30)+'px';ring.style.borderColor=col;bf.appendChild(ring);setTimeout(()=>{try{ring.remove();}catch(e){}},470);
    const sp=document.createElement('div');sp.className='hit-spark';sp.style.left=(cx-35)+'px';sp.style.top=(cy-35)+'px';sp.style.background=`radial-gradient(circle, ${col}, transparent 70%)`;bf.appendChild(sp);setTimeout(()=>{try{sp.remove();}catch(e){}},420);
    for(let i=0;i<8;i++){const p=document.createElement('div');p.className='particle';const ang=Math.PI*2*i/8+i*0.4;const dist=42+i*3;p.style.left=(cx-6)+'px';p.style.top=(cy-6)+'px';p.style.background=col;p.style.setProperty('--dx',(Math.cos(ang)*dist).toFixed(0)+'px');p.style.setProperty('--dy',(Math.sin(ang)*dist).toFixed(0)+'px');bf.appendChild(p);setTimeout(()=>{try{p.remove();}catch(e){}},520);}
  }catch(e){}
}
function screenShake(){try{if(!document.querySelector)return;const bf=document.querySelector('.battlefield');if(!bf)return;bf.classList.remove('screen-shake');void bf.offsetWidth;bf.classList.add('screen-shake');}catch(e){}}
/* ===== 트레이너 ===== */
// 아키타입마다 어울리는 이름·대사를 함께 정의한다 ("불꽃소녀 도윤" 같은 어긋남 방지)
const TRAINER_ARCHETYPES=[
  {cls:"에이스 트레이너",icon:"🎽",names:["준","현우","레이","태오","강토","시온","유진","도하","세인"],quotes:["내 포켓몬의 힘을 보여주지!","에이스의 실력, 똑똑히 봐라!","이 승부, 내가 이긴다!"]},
  {cls:"엘리트 트레이너",icon:"🏅",names:["하린","소라","아라","보라","예린","채아","서윤"],quotes:["엘리트의 벽은 높다구!","빈틈은 보이지 않아.","전력으로 상대해 주지."]},
  {cls:"베테랑",icon:"🎖",names:["철민","강호","무진","대석","범수","상혁"],quotes:["경험의 차이를 알려주마.","젊은 패기만으론 부족해.","수십 년의 내공을 보여주지!"]},
  {cls:"쿨뷰티",icon:"❄",names:["유키","세나","리사","하나","윤설","미레이"],quotes:["감정에 흔들리면 지는 거야.","차갑게 끝내 줄게.","서두를 필요 없어."]},
  {cls:"격투가",icon:"🥊",names:["강타","태산","호열","무열","건우"],quotes:["주먹으로 말하겠다!","정면승부다!","물러서지 않아!"]},
  {cls:"가라데왕",icon:"🥋",names:["권성","도남","철권","일도"],quotes:["기합이 승부를 가른다!","한 방에 끝낸다!","수련의 성과를 보여주마."]},
  {cls:"배틀걸",icon:"👊",names:["미나","하늬","라온","소윤","가영"],quotes:["각오는 됐겠지?","체력은 자신 있어!","끝까지 밀어붙인다!"]},
  {cls:"블랙벨트",icon:"⬛",names:["흑호","강맹","태봉","혁"],quotes:["검은 띠의 무게를 느껴봐라.","방심하지 마라!","이 자리에서 눕혀주지."]},
  {cls:"등산가",icon:"⛰",names:["덕배","상철","우직","만수","태복"],quotes:["산을 오르듯 버텨주지!","바위처럼 단단하다고!","여기서 멈출 순 없어!"]},
  {cls:"광부",icon:"⛏",names:["곡괭","탄수","철수","묵현"],quotes:["땅속 깊이 묻어주마!","한 삽 한 삽 파고든다!","갱도에서 단련한 힘이다!"]},
  {cls:"낚시꾼",icon:"🎣",names:["창수","대호","바다","어진","파랑"],quotes:["대어를 낚아주지!","찌가 흔들리는군…","물때는 지금이야!"]},
  {cls:"선원",icon:"⚓",names:["돛대","해성","항해","무룡"],quotes:["파도처럼 밀어붙인다!","배에선 내가 선장이야!","순풍에 돛을 달았다!"]},
  {cls:"수영복(남)",icon:"🩳",names:["물결","해준","유선","창해"],quotes:["물속에선 내가 제일 빨라!","숨 참을 준비는 됐나?","한 바퀴 돌고 올까?"]},
  {cls:"수영복(여)",icon:"👙",names:["나래","수아","해린","유나","물비"],quotes:["파도에 휩쓸려 봐!","시원하게 끝내줄게!","수심이 깊다고?"]},
  {cls:"조인트레이너",icon:"🕊",names:["은결","하늘","비조","청우","가온"],quotes:["하늘의 지배자를 보여주지!","날개 소리가 들리나?","위에서 내려다봐 주겠어."]},
  {cls:"벌레소년",icon:"🐛",names:["벌찬","윤기","다훈","초록"],quotes:["벌레는 약하지 않아!","내 채집 실력을 보여줄게!","곤충의 끈기를 알려주지!"]},
  {cls:"닌자보이",icon:"🥷",names:["시노","쿠로","하야","풍월"],quotes:["그림자는 소리를 내지 않는다.","눈으로 쫓을 수 있겠나?","닌자의 비술을 보여주마!"]},
  {cls:"초딩",icon:"🎒",names:["민호","다온","예준","로운","찬"],quotes:["숙제보다 배틀이 좋아!","나 이래도 꽤 세다구!","방과 후 승부다!"]},
  {cls:"미니스커트",icon:"👗",names:["지민","소은","리아","유리","채린"],quotes:["귀엽다고 봐주면 큰일 나!","이번엔 안 진다!","내 포켓몬 멋지지?"]},
  {cls:"부잣집아가씨",icon:"💎",names:["보석","아린","엘리","세희","로즈"],quotes:["돈으로 산 실력이 아니란다.","품격 있게 승부하죠.","제 컬렉션을 보여드릴까요?"]},
  {cls:"신사",icon:"🎩",names:["제임스","윌리엄","헨리","아서"],quotes:["예의를 갖춘 승부를 하지.","신사답게 전력으로.","좋은 배틀이 되겠군."]},
  {cls:"귀부인",icon:"🧣",names:["마담 로사","빅토리아","이사벨","헬레나"],quotes:["우아함이 곧 강함이에요.","당황하지 않아요.","제 품격을 시험해 보세요."]},
  {cls:"비즈니스맨",icon:"💼",names:["강대표","박부장","정과장","최팀장"],quotes:["시간은 돈이다, 빨리 끝내지!","손익 계산은 끝났어.","계약은 내 승리로 성립된다!"]},
  {cls:"연구원",icon:"🧪",names:["도윤","해솔","지후","카렌","민규"],quotes:["데이터는 내 편이다.","가설을 검증해 보자.","실력으로 증명하겠어!"]},
  {cls:"사이킥",icon:"🔮",names:["에스퍼","유겐","미르","정현"],quotes:["네 다음 수가 보인다.","정신력의 차이를 알려주지.","생각보다 빠르게 끝나겠군."]},
  {cls:"영매사",icon:"👻",names:["무령","유란","소하","흑화"],quotes:["영혼의 목소리가 들려…","저편에서 보고 있어.","공포를 알게 될 거야."]},
  {cls:"점쟁이",icon:"🪄",names:["마담 유","솔점","선화","예언"],quotes:["패는 내 승리를 가리켰어.","운명은 정해져 있단다.","별이 네게 불리하다고 하네."]},
  {cls:"간호사",icon:"💉",names:["소희","유정","하영","은지"],quotes:["다치면 치료해 줄게요.","회복전은 제 전문이에요!","끈질김으로 이겨요."]},
  {cls:"캠프보이",icon:"🏕",names:["재하","우성","동하","노아"],quotes:["자, 시작해볼까?","캠프파이어처럼 불타오르지!","오늘은 컨디션이 좋아!"]},
  {cls:"피크니커",icon:"🧺",names:["여름","달래","초아","민들"],quotes:["소풍 가듯 가볍게 이겨줄게!","도시락 걸고 승부할래?","풀밭에선 내가 유리해!"]},
  {cls:"불꽃소녀",icon:"🔥",names:["아이","홍아","루비","세라"],quotes:["화끈하게 태워주지!","불붙었어, 각오해!","식은 승부는 사절이야!"]},
  {cls:"마이크로",icon:"🎤",names:["보컬 진","라임","디제이 케이","멜로"],quotes:["리듬에 맞춰 쓰러져라!","무대의 주인공은 나야!","앙코르는 없어!"]},
  {cls:"아이돌",icon:"✨",names:["스텔라","루아","미카","하온"],quotes:["팬들이 보고 있어, 질 수 없지!","센터는 양보 못 해!","환하게 빛내 줄게!"]},
  {cls:"댄서",icon:"💃",names:["카르멘","리듬","비트","샤샤"],quotes:["스텝을 따라올 수 있겠어?","춤추듯 피해 주지!","무대를 밟아보자!"]},
  {cls:"폭주족",icon:"🏍",names:["질주","번개","쾅","흑표"],quotes:["속도로 짓밟아 주지!","브레이크는 없다!","먼지도 못 볼 거다!"]},
  {cls:"트라이애슬론",icon:"🚴",names:["철인","지구","완주","도약"],quotes:["체력전은 내가 이겨!","끝까지 달린다!","지치는 쪽이 지는 거야."]},
  {cls:"가이",icon:"🧭",names:["길잡","로드","산","해도"],quotes:["팩토리의 벽은 높다구!","길을 막아주마.","여기까지다, 도전자."]},
  {cls:"레인저",icon:"🌿",names:["초원","바람","수림","들풀"],quotes:["자연의 힘을 빌리겠어.","야생은 만만하지 않아.","생태계의 균형을 보여주지!"]},
  {cls:"주방장",icon:"🍳",names:["셰프 민","태식","로랑","칼잡"],quotes:["제대로 요리해 주지!","재료는 신선해야 해.","간은 내가 맞춘다!"]},
  {cls:"메이드",icon:"🧹",names:["리리","클라라","유메","하나비"],quotes:["깔끔하게 정리해 드릴게요.","주인님께 보고할 승리랍니다.","먼지 하나 남기지 않아요."]},
  {cls:"가드",icon:"🛡",names:["철벽","수호","방패","건장"],quotes:["이 앞은 통과 금지다.","뚫어낼 수 있겠나?","수비가 곧 공격이다."]},
  {cls:"스키어",icon:"🎿",names:["설원","하얀","아이스","설하"],quotes:["슬로프를 내려가듯 미끄러뜨려 주지!","얼려서 끝낸다!","추위에 떨지 마."]},
  {cls:"카우보이",icon:"🤠",names:["잭","라이언","텍스","빌리"],quotes:["손이 빠른 쪽이 이긴다!","모래바람 속에서 결판내지.","올라타 보시게!"]},
  {cls:"마술사",icon:"🎩",names:["미스터 큐","지노","아르칸","환"],quotes:["트릭은 눈치채지 못할 거야.","짜잔! 승부는 끝났지.","소매 속은 보여줄 수 없지."]},
  {cls:"노신사",icon:"🧓",names:["노인 갑","무학","선우","해송"],quotes:["늙었다고 얕보면 큰일이지.","세월이 가르쳐 준 수가 있다.","천천히, 확실하게 간다."]},
  {cls:"쌍둥이",icon:"👯",names:["아리&아라","유&라","토&미","하&나"],quotes:["둘이서 함께 상대해 줄게!","호흡이 척척 맞는다구!","우리를 갈라놓을 순 없어!"]}
];
const BOSS_ARCHETYPES=[
  {cls:"강적 트레이너",icon:"⚡",names:["강철","제로","카이저","다크","제트"],quotes:["내 앞에서 그 정도로는 안 통해!","진짜 실력을 보여주마!","여기서 끝내주지!"]},
  {cls:"배틀 마스터",icon:"🗡",names:["레온","챔프","월드","블루","레드"],quotes:["각오해라, 도전자여!","마스터의 격을 알려주지.","전력으로 간다. 버텨봐라!"]},
  {cls:"팩토리 에이스",icon:"🏭",names:["기어","코어","볼트","엔진"],quotes:["렌탈로 여기까지 온 건 칭찬하지.","공장의 톱니에 끼이지 마라.","규격 외의 전력을 보여주마!"]},
  {cls:"전설 수집가",icon:"📜",names:["아르케","루멘","오르텍","세이지"],quotes:["전설은 수집하는 것이지.","내 컬렉션의 일부가 되어라.","기록될 패배를 선물하마."]},
  {cls:"타워 챔피언",icon:"🏯",names:["천룡","무상","극","패왕"],quotes:["정점에서 기다리고 있었다.","여기가 네 한계다.","올라올 자격을 증명해 봐라!"]},
  {cls:"그림자 트레이너",icon:"🌑",names:["섀도","느와르","야행","무명"],quotes:["이름 따윈 필요 없다.","어둠 속에서 끝내주지.","빛이 닿지 않는 곳으로 가라."]}
];
let lastTrainerKey='';
function pickArchetype(list){
  const R=a=>a[Math.floor(Math.random()*a.length)];
  let a,name,key,tries=0;
  do{a=R(list);name=R(a.names);key=a.cls+'/'+name;}while(key===lastTrainerKey&&++tries<8);
  lastTrainerKey=key;
  return {cls:a.cls,icon:a.icon,name,quote:R(a.quotes)};
}
function randomTrainer(){return pickArchetype(TRAINER_ARCHETYPES);}
/* ===== 시작 ===== */
function reset(){S={round:1,player:[],enemy:[],pIdx:0,eIdx:0,busy:false,weather:null,weatherN:0,pHaz:{},eHaz:{},_eSwitchCd:0,pScreen:{reflect:0,light:0},eScreen:{reflect:0,light:0},pSide:{safeguard:0,tailwind:0},eSide:{safeguard:0,tailwind:0},pFuture:null,eFuture:null,pWish:null,eWish:null,trickRoom:0,waterSport:0,mudSport:0};}
function randomBossTrainer(){const t=pickArchetype(BOSS_ARCHETYPES);t.boss=true;return t;}
/* ===== AI 자동전투 ===== */
let AUTO=false;
function toggleAuto(){AUTO=!AUTO;const b=$("btn-auto");if(b)b.textContent='🤖 AI 자동전투: '+(AUTO?'ON':'OFF');if(AUTO)maybeAuto();}
function maybeAuto(){if(AUTO)setTimeout(autoTick,650);}
function playerAutoAction(){
  if((S._pSwitchCd||0)<=0 && active().trapped<=0 && !active().noSwitch && !active()._charging && !hasAbil(eActive(),'shadow-tag')){
    const me=active(),foe=eActive();
    const alive=S.player.map((m,i)=>i).filter(i=>i!==S.pIdx&&!S.player[i].fainted);
    if(alive.length){const foeBest=bestDamage(foe,me).frac,myBest=maxThreat(me,foe);
      if(foeBest>=0.85&&myBest<0.5){let cand=-1,bestIn=0.6;for(const i of alive){const inFrac=maxThreat(foe,S.player[i]);if(inFrac<bestIn){bestIn=inFrac;cand=i;}}if(cand>=0)return {type:'switch',idx:cand};}}
  }
  const name=enemyChooseMove(active(),eActive());
  return {type:'move',idx:name==='__struggle__'?-1:active().moves.indexOf(name)};
}
function autoTick(){
  if(!AUTO||S.busy)return;
  if($("screen-battle").classList.contains("hidden"))return;
  if(!active()||active().fainted)return;
  const act=playerAutoAction();
  if(act.type==='switch'){S._pSwitchCd=2;forcedSwitch=false;chooseSwitch(act.idx);}
  else{S._pSwitchCd=Math.max(0,(S._pSwitchCd||0)-1);
    if(act.idx>=0&&canGimmick()&&!(S.gimmick==='z'&&M(active().moves[act.idx]).c==='x'))S.gArmed=true;
    doPlayerTurn(act.idx);}
}
/* ===================== 온라인 대전 ===================== */
// ---- 상태 스냅샷 (호스트→게스트) ----
// ---- 매칭 ----
// 연결 확인: 3초마다 신호, 70초간 소식이 없으면 끊김 (백그라운드 탭의 타이머 지연 감안)
window.addEventListener('pagehide',()=>{if(NET&&NET.peerReady&&!NET.over)netSend({t:'bye',id:NET.myId});});
// ---- 시작(양쪽 준비 완료) ----
// ---- 드래프트(온라인) ----
// ---- 배틀 진행 ----
// 쓰러진 포켓몬을 대신할 포켓몬 선택 (선택지가 하나면 바로, 시간 초과면 첫 번째)
// ---- 온라인 UI 핸들러 ----
$("btn-mute").onclick=toggleMute;
$("btn-auto").onclick=toggleAuto;
