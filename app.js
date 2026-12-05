const $=s=>document.querySelector(s),tg=window.Telegram?.WebApp;tg?.ready();tg?.expand();tg?.disableVerticalSwipes?.();
/* ---------- язык ---------- */
let LANG='en';
(()=>{let l;try{l=localStorage.getItem('unoLang')}catch(e){}
 if(!l){const c=(tg?.initDataUnsafe?.user?.language_code||navigator.language||'en').slice(0,2).toLowerCase();l=I18N[c]?c:'en'}LANG=I18N[l]?l:'en'})();
/* новые строки (пока только ru/en; при локализации перенести в i18n.js) */
const X={ru:{score_title:'🏆 Текущий счёт',close:'Закрыть',kick_q:'Выгнать игрока «{0}» из комнаты?',kick_yes:'Выгнать',kick_no:'Отмена',kicked:'Хост исключил тебя из комнаты'},
 en:{score_title:'🏆 Current score',close:'Close',kick_q:'Remove “{0}” from the room?',kick_yes:'Remove',kick_no:'Cancel',kicked:'The host removed you from the room'}};
const t=(k,...a)=>(I18N[LANG][k]??X[LANG]?.[k]??X.en[k]??k).replace(/\{(\d)\}/g,(m,i)=>a[i]);
function applyLang(){document.documentElement.lang=LANG;
 document.querySelectorAll('[data-i]').forEach(e=>e.textContent=t(e.dataset.i));
 document.querySelectorAll('[data-h]').forEach(e=>e.innerHTML=t(e.dataset.h));
 document.querySelectorAll('[data-ph]').forEach(e=>e.placeholder=t(e.dataset.ph));
 $('#lg').textContent='🌐 '+LANGS.find(l=>l[0]==LANG)[1];V&&render();if($('#plist').classList.contains('on'))renderList()}
function openLang(){$('#ll').innerHTML=LANGS.map(([c,n])=>`<button class="bt${c==LANG?'':' s'}" onclick="setLang('${c}')">${n}</button>`).join('');$('#lang').classList.add('on')}
function setLang(c){LANG=c;try{localStorage.setItem('unoLang',c)}catch(e){}$('#lang').classList.remove('on');applyLang()}
/* ---------- константы и состояние ---------- */
const U=tg?.initDataUnsafe?.user,NAME=U?.first_name||t('player')+(10+Math.random()*89|0);
const BOT='cardUNO_bot/enjoy'; // t.me/<бот>/<короткое имя приложения из BotFather>
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const COL={r:'#e53935',y:'#fdd835',g:'#43a047',b:'#1e88e5'},LBL={S:'⊘',R:'⇄',D:'+2',W:'★',F:'+4'},BN=['Max','Eva','Leo','Zoe','Tim','Mia','Ian'],LE=['😊','😐','😈'];
const BR=['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt'],TOP='unotg7k2/rooms/'; // публичные брокеры MQTT только для списка комнат
let mq,mqSt='',lastPub='',rl={},pls='',lsT,hbT,rt2,kp=null,olds=[],rfb=0,HW=92,ROOM={pub:false,title:''};
let P=[],G=null,V=null,peer,hc,code='',isHost=false,bt,jt,wasMy=0,pk=0,prevH=null,prevMv=-1,prevK=[],prevRd=-1,shown=0,RD=0;
try{$('#nm').value=localStorage.getItem('unoName')||NAME}catch(e){$('#nm').value=NAME}
const myName=()=>{const n=($('#nm').value||'').trim().slice(0,14)||NAME;try{localStorage.setItem('unoName',n)}catch(e){}return n};
const SS='unoSess',clearSess=()=>{try{localStorage.removeItem(SS)}catch(e){}};
function saveSess(v){try{localStorage.setItem(SS,JSON.stringify(isHost?{h:1,c:code,pub:ROOM.pub,ti:ROOM.title,b:P.filter(p=>p.bot).map(p=>[p.name,p.lv]),ts:Date.now()}:{h:0,c:v.code,ts:Date.now()}))}catch(e){}}
const sh=a=>{for(let i=a.length;--i;){let j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const show=id=>{document.querySelectorAll('.scr').forEach(e=>e.classList.toggle('on',e.id==id));
 id=='menu'?tg?.BackButton?.hide():tg?.BackButton?.show();id=='game'?tg?.enableClosingConfirmation?.():tg?.disableClosingConfirmation?.()};
const toast=m=>{const e=$('#tt');e.textContent=m;e.style.display='block';setTimeout(()=>e.style.display='none',2500)};
const ok=(c,tc,col)=>c[0]=='w'||c[0]==col||c[1]==tc[1],lb=c=>LBL[c[1]]||c[1];
const val=c=>/\d/.test(c[1])?+c[1]:c[0]=='w'?50:20;
const face=(c,x='',a='',inner='')=>`<div ${a} class="c ${c[0]} ${x}" data-s="${lb(c)}">${inner}<b>${lb(c)}</b></div>`;
const av=(n,i)=>`<div class="pl"><i style="background:${Object.values(COL)[i%4]};color:${i%4==1?'#222':'#fff'}">${esc([...n][0])}</i>${esc(n)}</div>`;
const tp=()=>G.disc[G.disc.length-1],nx=(k=1)=>((G.cur+G.dir*k)%P.length+P.length)%P.length;
const lg=a=>a.map(x=>t(x[0],...x.slice(1))).join('');
/* ---------- движок (работает у хоста) ---------- */
const mk=()=>{let d=[];for(const c of 'rygb'){d.push(c+'0');for(const s of '123456789SRD')d.push(c+s,c+s)}for(let i=0;i<4;i++)d.push('wW','wF');return sh(d)};
const chk=()=>{if(!G&&P.length>=2&&P.every(p=>p.bot||p.r)&&!(ROOM.pub&&!ROOM.title.trim()))begin()};
function begin(){RD++;G={d:mk(),disc:[],cur:0,dir:1,col:'r',ph:'play',uno:{},log:[['l_start']],win:-1,gain:0,mv:0,lp:-1,vuln:-1};
 P.forEach(p=>{p.h=[];for(let i=0;i<7;i++)p.h.push(G.d.pop())});
 let c;for(;;){c=G.d.pop();if(c[0]=='w')G.d.unshift(c);else break}
 G.disc.push(c);G.col=c[0];G.cur=Math.random()*P.length|0;push()}
function back(){if(!isHost)return;G=null;P.forEach(p=>p.r=0);push()}
function rematch(){if(isHost&&G&&G.ph=='over')begin()}
function dw(p,n){G.uno[P.indexOf(p)]=false;for(let i=0;i<n;i++){if(!G.d.length){const c=G.disc.pop();G.d=sh(G.disc);G.disc=[c]}if(G.d.length)p.h.push(G.d.pop())}}
function act(i,m){
 if(!G){if(m.t=='r'){if(i==0&&ROOM.pub&&!ROOM.title.trim()&&!P[0].r)return;if(P.length<2&&!P[i].r)return;P[i].r=!P[i].r;push();chk()}return}
 if(G.ph=='over')return;const p=P[i];
 if(m.t=='u'){if(p.h.length<=2){G.uno[i]=true;if(G.vuln==i){G.vuln=-1;G.log=[['l_unosave',p.name]]}}return push()}
 if(m.t=='c'){const v=P[m.i];if(v&&m.i!=i&&G.vuln==m.i){G.vuln=-1;dw(v,2);G.log=[['l_catch',p.name,v.name]]}return push()}
 if(i!=G.cur)return;
 if(m.t=='d'&&G.ph=='play'){G.vuln=-1;dw(p,1);const c=p.h[p.h.length-1];
  if(c&&ok(c,tp(),G.col)){G.ph='dr';G.log=[['l_draw',p.name]]}else{G.log=[['l_drawskip',p.name]];G.cur=nx()}}
 else if(m.t=='s'&&G.ph=='dr'){G.vuln=-1;G.ph='play';G.cur=nx();G.log=[['l_pass',p.name]]}
 else if(m.t=='p'){const c=p.h[m.i];if(!c||!ok(c,tp(),G.col)||(G.ph=='dr'&&m.i!=p.h.length-1))return;
  if(c[0]=='w'&&(!m.c||m.c.length!=1||!'rygb'.includes(m.c)))return;
  G.vuln=-1;p.h.splice(m.i,1);G.disc.push(c);G.mv++;G.lp=i;G.col=c[0]=='w'?m.c:c[0];G.ph='play';const l=[['l_play',p.name]];
  if(p.h.length==1&&!G.uno[i]){G.vuln=i;l.push(['l_nouno'])}
  G.uno[i]=false;
  if(!p.h.length){G.ph='over';G.win=i;let pts=0;P.forEach(q=>q.h.forEach(x=>pts+=val(x)));p.sc=(p.sc||0)+pts;G.gain=pts;return push()}
  const s=c[1];
  if(s=='R'){G.dir*=-1;if(P.length>2)G.cur=nx();l.push(['l_rev'])}
  else if(s=='S'){l.push(['l_skip',P[nx()].name]);G.cur=nx(2)}
  else if(s=='D'||s=='F'){const v=P[nx()],n=s=='D'?2:4;dw(v,n);G.cur=nx(2);l.push(['l_takes',v.name,n])}
  else G.cur=nx();
  G.log=l;if(G.vuln>=0)botCatch()}
 push()}
function bot(){if(!G||G.ph=='over'||!P[G.cur].bot)return;const i=G.cur,p=P[i],lv=p.lv??1,h=p.h;
 const ix=h.map((c,k)=>k).filter(k=>ok(h[k],tp(),G.col)&&(G.ph!='dr'||k==h.length-1));
 if(!ix.length)return act(i,{t:G.ph=='dr'?'s':'d'});
 const cn={};h.forEach(x=>{if(x[0]!='w')cn[x[0]]=(cn[x[0]]||0)+1});const th=P[nx()].h.length<=2;
 const sc=k=>{const c=h[k],w=c[0]=='w';if(lv==2){let s=val(c)/10+(w?(h.length>3?-12:3):cn[c[0]]);if(c[1]=='F'&&th)s+=18;if('SD'.includes(c[1])&&!w)s+=th?12:3;if(c[1]=='R'&&th)s+=6;return s}return w?-1:0};
 const k=lv==0?ix[Math.random()*ix.length|0]:ix.sort((a,b)=>sc(b)-sc(a))[0];
 const col=lv==0?'rygb'[Math.random()*4|0]:Object.keys(cn).sort((a,b)=>cn[b]-cn[a])[0]||'r';
 G.uno[i]=lv==0?Math.random()<.5:true;act(i,{t:'p',i:k,c:col})}
function botCatch(){const v=G.vuln;P.forEach((q,j)=>{if(q.bot&&j!=v&&Math.random()<[.15,.5,.9][q.lv??1])setTimeout(()=>{if(G&&G.vuln==v&&G.ph!='over')act(j,{t:'c',i:v})},500+Math.random()*900)})}
const view=i=>G?{t:'g',me:i,rd:RD,ps:P.map((p,j)=>({n:p.name,k:p.h.length,s:p.h.length==1&&G.vuln!=j})),top:tp(),hist:G.disc.slice(-8,-1),col:G.col,cur:G.cur,dir:G.dir,h:P[i].h,ph:G.ph,log:G.log,win:G.win,gain:G.gain,vul:G.vuln,mv:G.mv,lp:G.lp,dn:G.d.length,sc:P.map(p=>p.sc||0),u:!!G.uno[i],host:i==0}
 :{t:'l',me:i,ps:P.map(p=>({n:p.name,b:!!p.bot,lv:p.lv??1,r:!!(p.bot||p.r)})),sc:P.map(p=>p.sc||0),code,pub:ROOM.pub,ttl:ROOM.title.trim().slice(0,20),ms:mqSt,host:i==0};
function push(){if(!P.length)return;if(!G&&P.length<2)P.forEach(p=>p.r=0);P.forEach((p,i)=>p.c&&p.c.open&&p.c.send(view(i)));V=view(0);render();
 pubSync();clearTimeout(bt);if(G&&G.ph!='over'&&P[G.cur].bot)bt=setTimeout(bot,[1700,1100,750][P[G.cur].lv??1]+Math.random()*500)}
/* ---------- сеть: P2P (WebRTC), хост = арбитр ---------- */
function host(rs){isHost=true;G=null;peer&&peer.destroy();olds.forEach(o=>{try{o.destroy()}catch(e){}});olds=[];rfb=0;clearInterval(hbT);clearTimeout(rt2);mqClose(0);mqSt='';lastPub='';ROOM=rs?{pub:!!rs.pub,title:String(rs.ti||'')}:{pub:false,title:''};$('#rt').value=ROOM.title;
 code=rs?rs.c:(Math.random().toString(36)+'000').slice(2,6).toUpperCase();P=[{name:myName()}];
 if(rs&&rs.b)rs.b.forEach(([n,l])=>P.push({name:n,bot:1,lv:l}));
 const pp=peer=new Peer('unotg-'+code);peer.on('error',e=>{if(peer!==pp)return;
  if(e.type=='unavailable-id'){if(rs&&(rs.n=(rs.n||0)+1)<6)rt2=setTimeout(()=>host(rs),1500);else host()}else toast(t('net_err',e.type))});
 peer.on('open',()=>{if(peer!==pp)return;mqOpen(code,0,st=>{mqSt=st;if(st=='ok')lastPub='';push()});hbT=setInterval(()=>pubSync(1),20000)});
 attach(pp);push()}
function attach(pp){pp.on('connection',c=>{c.on('data',m=>{const i=P.findIndex(p=>p.c===c);
  if(m.t=='j'){if(pp.old)return c.send({t:'x',r:'n'});if(G||P.length>=8)return c.send({t:'x'});if(i<0){P.push({name:String(m.n).slice(0,14),c});push()}}else if(i>=0)act(i,m)});
  c.on('close',()=>{const p=P.find(p=>p.c===c);if(!p)return;if(G){p.bot=1;p.lv=1;p.name+=' 🤖';p.c=null}else P.splice(P.indexOf(p),1);push();chk()})})}
/* новый код комнаты: старые подключения живут, по старому коду новых гостей уже не пускаем */
function newCode(){if(!isHost||G||!code||rfb||ROOM.pub)return;rfb=1;
 const nc=(Math.random().toString(36)+'000').slice(2,6).toUpperCase(),np=new Peer('unotg-'+nc);
 np.on('error',e=>{if(peer===np){toast(t('net_err',e.type));return}rfb=0;try{np.destroy()}catch(x){}if(e.type=='unavailable-id')newCode();else toast(t('net_err',e.type))});
 np.on('open',()=>{rfb=0;if(!isHost||G||!peer||peer===np){try{np.destroy()}catch(x){}return}
  const old=peer;old.old=1;olds.push(old);peer=np;mqClose(1);code=nc;lastPub='';attach(np);
  mqOpen(code,0,st=>{mqSt=st;if(st=='ok')lastPub='';push()});push();tg?.HapticFeedback?.impactOccurred?.('light')})}
/* ---------- публичные комнаты: список через MQTT (без своего сервера) ---------- */
function mqOpen(will,sub,cb){let bi=0;const go=()=>{if(typeof mqtt=='undefined')return cb('fail');let up=0;const o={connectTimeout:6000,reconnectPeriod:5000};
 if(will)o.will={topic:TOP+will,payload:'',retain:true};const c=mq=mqtt.connect(BR[bi],o);
 c.on('connect',()=>{if(mq!==c)return;up=1;sub&&c.subscribe(TOP+'#');cb('ok')});c.on('close',()=>{if(up&&mq===c)cb('down')});
 c.on('error',()=>{if(!up&&mq===c){c.end(true);if(++bi<BR.length)go();else cb('fail')}});
 sub&&c.on('message',(tp2,m)=>{const k=tp2.slice(TOP.length);if(!/^[A-Z0-9]{4}$/.test(k))return;if(!m.length)delete rl[k];
  else try{const o=JSON.parse(new TextDecoder().decode(m));rl[k]={t:String(o.t||'').slice(0,24),h:String(o.h||'').slice(0,14),n:+o.n|0,rt:Date.now()}}catch(e){}renderList()})};go()}
function mqClose(clr){const c=mq;mq=null;if(!c)return;try{if(clr&&c.connected)c.publish(TOP+code,'',{retain:true});c.end()}catch(e){}}
function pubSync(f){if(!isHost||!code||!mq||!mq.connected)return;const ti=ROOM.title.trim(),on=!!(!G&&ROOM.pub&&P.length<8&&ti),k=on?[ti,P[0].name,P.length].join('|'):'';
 if(k===lastPub&&!(f&&on))return;lastPub=k;mq.publish(TOP+code,on?JSON.stringify({t:ti,h:P[0].name,n:P.length}):'',{retain:true})}
function openList(){rl={};pls='conn';show('plist');renderList();clearInterval(lsT);lsT=setInterval(renderList,5000);mqClose(0);mqOpen('',1,st=>{pls=st=='ok'?'ok':st=='fail'?'fail':'conn';renderList()})}
function backMenu(){clearInterval(lsT);mqClose(0);show('menu')}
function renderList(){const now=Date.now(),a=Object.entries(rl).filter(([k,r])=>now-r.rt<75000&&r.n<8);
 $('#pls').textContent=pls=='fail'?t('list_nonet'):pls=='ok'?(a.length?t('list_tap'):t('list_empty')):t('list_conn');
 $('#plr').innerHTML=a.map(([k,r])=>`<div class="rw" onclick="join('${k}')"><i>🌐</i><span class="nm">${esc(r.t||t('room'))}<br><small>${esc(t('host_of',r.h))}</small></span><b>${r.n}/8</b></div>`).join('')}
const lvs=(i,l,h)=>h?`<div class="sg">${[0,1,2].map(j=>`<button class="${j==l?'on':''}" onclick="setLv(${i},${j})">${j==l?t('lv'+j):LE[j]}</button>`).join('')}</div>`:`<small>${LE[l]} ${t('lv'+l)}</small>`;
function setLv(i,l){if(G||!isHost||!P[i]||!P[i].bot)return;P[i].lv=l;push()}
function setPub(b){if(!isHost||G)return;ROOM.pub=!!b;push()}
function join(cd){cd=(cd||'').trim().toUpperCase();if(cd.length<4)return toast(t('need_code'));
 isHost=false;V=null;clearInterval(lsT);mqClose(0);peer&&peer.destroy();peer=new Peer();toast(t('connecting'));
 jt=setTimeout(()=>{if(!V){toast(t('conn_fail'));doLeave()}},12000);
 peer.on('error',e=>{toast(e.type=='peer-unavailable'?t('no_room'):t('net_err',e.type));doLeave()});
 peer.on('open',()=>{hc=peer.connect('unotg-'+cd,{reliable:true});hc.on('open',()=>hc.send({t:'j',n:myName()}));
  hc.on('data',v=>{if(v.t=='x'){toast(t(v.r=='n'?'no_room':'room_busy'));doLeave()}else if(v.t=='k'){toast(t('kicked'));doLeave()}else{clearTimeout(jt);V=v;render()}});
  hc.on('close',()=>{if(V){toast(t('host_closed'));doLeave()}})})}
function addBot(){if(G||P.length>=8)return;P.push({name:(BN.find(n=>!P.some(p=>p.name==n+' 🤖'))||'Bot')+' 🤖',bot:1,lv:1});push()}
function rmBot(i){if(G||!isHost||!P[i]||!P[i].bot)return;P.splice(i,1);push()}
function askKick(i){if(G||!isHost||i<1||!P[i]||P[i].bot)return;kp=P[i];$('#kkt').textContent=t('kick_q',kp.name);$('#kk').classList.add('on')}
function doKick(){$('#kk').classList.remove('on');const p=kp;kp=null;if(G||!isHost||!p)return;const i=P.indexOf(p);if(i<1)return;
 P.splice(i,1);const c=p.c;if(c){try{c.send({t:'k'})}catch(e){}setTimeout(()=>{try{c.close()}catch(e){}},400)}push();chk()}
/* таблица счёта */
function fillScore(){if(!V||V.t!='g')return;
 $('#sbl').innerHTML=V.ps.map((p,i)=>({n:p.n,s:V.sc[i]||0,k:p.k,i})).sort((a,b)=>b.s-a.s||a.i-b.i).map((e,j)=>`<div class="rw${e.i==V.me?' me':''}"><i style="background:${Object.values(COL)[e.i%4]};color:${e.i%4==1?'#222':'#fff'}">${j+1}</i><span class="nm">${esc(e.n)}</span><small>🃏 ${e.k}</small><b class="pt">🏅 ${e.s}</b></div>`).join('')}
function openScore(){fillScore();$('#score').classList.add('on')}
function askLeave(){if(!V){if($('#plist').classList.contains('on'))backMenu();return}
 const g=V.t=='g',h=isHost&&code;$('#cfl').style.display=g&&h?'':'none';
 $('#cft').textContent=t(g?'leave_game':'leave_room');
 $('#cf').classList.add('on')}
function toLobby(){$('#cf').classList.remove('on');back()}
function doLeave(){clearSess();clearTimeout(bt);clearTimeout(jt);clearTimeout(rt2);clearInterval(hbT);clearInterval(lsT);const pv=peer;mqClose(isHost&&code);
 olds.forEach(o=>{try{o.destroy()}catch(e){}});olds=[];rfb=0;peer=hc=null;G=null;V=null;P=[];wasMy=0;prevH=null;prevMv=-1;prevK=[];prevRd=-1;shown=0;isHost=false;code='';
 ['#win','#cf','#pick','#kk','#score'].forEach(s=>$(s).classList.remove('on'));kp=null;show('menu');try{pv&&pv.destroy()}catch(e){}}
const send=m=>isHost?act(0,m):hc&&hc.open&&hc.send(m);
function cp(){if(code){navigator.clipboard?.writeText(code);toast(t('copied_code'))}}
function share(){const l=`https://t.me/${BOT}?startapp=${code}`,tx=t('share_txt',code);
 if(!tg){navigator.clipboard?.writeText(l);toast(t('copied_link'));return}
 const u='https://t.me/share/url?url='+encodeURIComponent(l)+'&text='+encodeURIComponent(tx);
 /* Telegram Web: окно «поделиться» в новой вкладке, игра остаётся открытой; в приложениях — штатное окно выбора чата */
 if(/^web/.test(tg.platform||'')){const w=window.open(u,'_blank');if(w)return}
 tg.openTelegramLink(u)}
function tap(k){if(!V||V.t!='g'||V.ph=='over')return;if(V.me!=V.cur)return toast(t('now_plays',V.ps[V.cur].n));
 const c=V.h[k];if(!ok(c,V.top,V.col)||(V.ph=='dr'&&k!=V.h.length-1)){tg?.HapticFeedback?.notificationOccurred('error');return toast(t(V.ph=='dr'?'only_drawn':'bad_card'))}
 if(c[0]=='w'){pk=k;$('#pick').classList.add('on')}else send({t:'p',i:k})}
function pc(c){$('#pick').classList.remove('on');send({t:'p',i:pk,c})}
function dtap(){if(!V||V.t!='g'||V.ph=='over')return;if(V.me!=V.cur)return toast(t('now_plays',V.ps[V.cur].n));if(V.ph=='dr')return toast(t('play_or_pass'));send({t:'d'})}
function uno(){if(!V||V.t!='g'||V.ph=='over')return;if(V.h.length!=2&&V.vul!=V.me)return toast(t('uno_when'));if(V.u)return toast(t('uno_done'));send({t:'u'})}
let lt={i:-1,t:0};
function opTap(i){if(!V||V.t!='g'||V.ph=='over'||i==V.me)return;const n=Date.now();
 if(lt.i==i&&n-lt.t<500){lt={i:-1,t:0};return send({t:'c',i})}
 lt={i,t:n};if(V.ps[i].k==1&&!V.ps[i].s)toast(t('catch_hint'))}
function rain(){$('#cfx').innerHTML=Array.from({length:70},()=>`<s style="left:${Math.random()*100}%;animation-delay:${Math.random()*1.6}s;animation-duration:${.7+Math.random()*.7}s;opacity:${(.25+Math.random()*.5).toFixed(2)}"></s>`).join('')}
function confetti(){$('#cfx').innerHTML=Array.from({length:40},()=>`<s style="left:${Math.random()*100}%;background:${Object.values(COL)[Math.random()*4|0]};animation-delay:${Math.random()*1.5}s;animation-duration:${2+Math.random()*2}s"></s>`).join('')}
/* ---------- отрисовка ---------- */
const tilt=q=>{const m=(a,b)=>((q*a)%b+b)%b;return{r:m(53,41)-20,x:m(29,23)-11,y:m(17,19)-9}};
function render(){const v=V;if(!v)return;
 if(v.t=='l'){show('lobby');$('#win').classList.remove('on');prevH=null;prevMv=-1;prevK=[];prevRd=-1;shown=0;
  saveSess(v);$('#score').classList.remove('on');$('#code').textContent=v.pub?v.ttl:v.code;$('#code').className=v.pub?'ttl':'';$('#cr').style.display=v.pub&&(v.host||!v.ttl)?'none':'';$('#nc').style.display=v.host&&!v.pub?'':'none';
  $('#seg').style.display=v.host?'flex':'none';$('#sg0').classList.toggle('on',!v.pub);$('#sg1').classList.toggle('on',!!v.pub);$('#rt').style.display=v.host&&v.pub?'':'none';
  $('#pt').textContent=v.host?(v.pub?(!v.ttl?'':v.ms=='ok'?t('listed'):v.ms=='fail'?t('list_fail'):t('list_conn')):t('only_code')):t(v.pub?'g_public':'g_closed');
  $('#pl').innerHTML=v.ps.map((p,i)=>`<div class="rw"><i style="background:${Object.values(COL)[i%4]};color:${i%4==1?'#222':'#fff'}">${esc([...p.n][0])}</i><span class="nm">${esc(p.n)}${v.sc[i]?` <small>🏅${v.sc[i]}</small>`:''}</span>${p.b?lvs(i,p.lv,v.host):p.r?`<u>${t('ready_tag').replace(/^✓\s*/,'')}</u>`:`<small>${t('waiting')}</small>`}${v.host&&i>0?`<em onclick="${p.b?'rmBot':'askKick'}(${i})">✕</em>`:''}</div>`).join('');
  $('#ab').style.display=v.host?'':'none';$('#ab').disabled=v.ps.length>=8;
  const me=v.ps[v.me];$('#rb').textContent=t(me.r?'wait_others':'start');$('#rb').classList.toggle('s',!!me.r);$('#rb').disabled=(v.host&&v.pub&&!v.ttl)||(v.ps.length<2&&!me.r);
  $('#rs').textContent=t('ready_cnt',v.ps.filter(p=>p.r).length,v.ps.length)+(v.ps.length<2?t('need_more'):'');return}
 show('game');clearSess();
 if(v.rd!==prevRd){prevH=null;prevMv=-1;prevK=[];prevRd=v.rd}
 const my=v.me==v.cur&&v.ph!='over',n=v.h.length,mvc=v.mv!==prevMv;
 $('#opp').innerHTML=v.ps.map((p,i)=>i==v.me?'':`<div class="op${i==v.cur?' t':''}" onclick="opTap(${i})">${av(p.n,i)}<b${prevK[i]!=null&&prevK[i]!=p.k?' class="bump"':''}>${p.k}</b>${p.s?'<span class="us">UNO!</span>':''}</div>`).join('');prevK=v.ps.map(p=>p.k);
 const fx=((v.lp-(v.ps.length-1)/2)*40)+'px',fy=v.lp==v.me?'200px':'-190px',o=tilt(v.mv),wd=v.top[0]=='w';
 const old=v.hist.map((c,j)=>{const r=tilt(v.mv-(v.hist.length-j));return face(c,'old',`style="--tx:${r.x}px;--ty:${r.y}px;--rot:${r.r}deg;opacity:${(.18+.07*j).toFixed(2)}"`)}).join('');
 $('#mid').innerHTML=`<div id="dp"><div class="c back deck${my&&v.ph=='play'?' my':''}" onclick="dtap()"></div><small>${v.dn}</small></div><div class="tw"><div class="pile">${old}${face(v.top,(mvc?'drop ':'')+(wd?'wc':''),`id="tc" style="--hc:${COL[v.col]};--cc:${COL[v.col]};--tx:${o.x}px;--ty:${o.y}px;--rot:${o.r}deg;--fx:${fx};--fy:${fy};--fr:${v.mv%2?-30:30}deg"`,wd?'<i class="wash"></i>':'')}</div></div>${mvc&&v.mv>0&&'SRD'.includes(v.top[1])?`<div class="fx" style="--hc:${COL[v.col]}">${lb(v.top)}</div>`:''}`;prevMv=v.mv;
 {const dr=$('#dir'),tw=$('#mid .tw');dr.classList.toggle('ccw',v.dir<0);dr.style.color=COL[v.col];if(tw){const r=tw.getBoundingClientRect();dr.style.top=(r.top+r.height/2)+'px'}}
 const need=v.vul==v.me?t('caught_warn'):n==2&&!v.u?t('two_warn'):'';
 $('#st').innerHTML=(my?`<b class="tn">${t(v.ph=='dr'?'play_drawn':'your_turn')}</b>`:esc(t('turn_of',v.ps[v.cur].n)))+(need?'<br><small>'+need+'</small>':'');
 const ub=$('#ub'),cl='ub '+(v.u&&n<=2?'on':(n==2||v.vul==v.me)?'rdy':'off');if(ub.className!=cl)ub.className=cl;
 $('#pb').style.display=my&&v.ph=='dr'?'':'none';
 const cw=HW,W=($('#hand').clientWidth||innerWidth)-24,ov=n<2?0:Math.max(6-cw,Math.min(-Math.max(8,Math.round(cw*.087)),(W-cw)/(n-1)-cw)),cn={};
 (prevH||[]).forEach(c=>cn[c]=(cn[c]||0)+1);let ni=0;
 $('#hand').innerHTML=v.h.map((c,k)=>{const nw=prevH&&cn[c]>0?(cn[c]--,0):1,cls=!my?'idle':ok(c,v.top,v.col)&&(v.ph!='dr'||k==n-1)?'up':'dim';
  return `<div class="cw${nw?' deal':''}" style="margin-left:${k?ov:0}px;--d:${nw?ni++*70:0}ms" onclick="tap(${k})">${face(c,cls)}</div>`}).join('');prevH=v.h.slice();
 if(v.ph=='over'){$('#wt').textContent=v.win==v.me?t('win_me',v.gain):t('win_o',v.ps[v.win].n,v.gain).replace('🏆','😔');
  $('#sc').innerHTML=v.ps.map((p,i)=>({n:p.n,s:v.sc[i]})).sort((a,b)=>b.s-a.s).map(e=>`<div>${esc(e.n)} — ${e.s}</div>`).join('');
  ['#again','#tolb'].forEach(s=>$(s).style.display=v.host?'':'none');$('#wh').style.display=v.host?'none':'';
  if(!shown){shown=1;setTimeout(()=>{if(V&&V.ph=='over'){const w=V.win==V.me;$('#win').classList.toggle('lose',!w);$('#win').classList.add('on');w?confetti():rain();tg?.HapticFeedback?.notificationOccurred(w?'success':'warning')}},1000)}}
 else{shown=0;$('#win').classList.remove('on')}
 if($('#score').classList.contains('on'))fillScore();
 if(my&&!wasMy)tg?.HapticFeedback?.notificationOccurred('success');wasMy=my}
/* ---------- адаптивные размеры карт ---------- */
function fit(){const w=innerWidth,h=innerHeight,s=document.documentElement.style;
 /* рука: как раньше (92/80), растёт только на больших экранах */
 HW=Math.round(Math.max(h<=660?80:92,Math.min(w*.1,h*.115,150)));const hh=Math.round(HW*1.5);
 /* иконки игроков и кнопка UNO: как раньше на телефонах, крупнее на мониторах */
 const av=Math.round(Math.max(44,Math.min(h*.06,w*.045,76))),ub=Math.round(Math.max(92,Math.min(w*.06,h*.12,140)));
 /* карта на столе и колода: по свободному месту, чтобы не лезли на соседей */
 const mh=h-(hh+Math.max(28,HW*.3)+14)-(8+42+av+22)-62;
 const tw=Math.round(Math.max(72,Math.min(HW*1.8,(mh-24)/1.22/1.5,(w/2-24)/1.55,w-40-2*ub)));
 s.setProperty('--hw',HW+'px');s.setProperty('--hhh',hh+'px');s.setProperty('--tw',tw+'px');s.setProperty('--th',Math.round(tw*1.5)+'px');
 s.setProperty('--av',av+'px');s.setProperty('--ub',ub+'px')}
let rzT;addEventListener('resize',()=>{clearTimeout(rzT);rzT=setTimeout(()=>{fit();V&&V.t=='g'&&render()},80)});
fit();
tg?.BackButton?.onClick(askLeave);
applyLang();
/* ---------- вход по ссылке / восстановление лобби ---------- */
const gp=k=>{try{return new URLSearchParams(location.search).get(k)||new URLSearchParams(location.hash.slice(1)).get(k)}catch(e){return null}};
const sp=(tg?.initDataUnsafe?.start_param||gp('tgWebAppStartParam')||gp('startapp')||gp('room')||'').replace(/[^A-Za-z0-9]/g,'').slice(0,4);
let rs=null;try{rs=JSON.parse(localStorage.getItem(SS))}catch(e){}
if(sp.length==4)join(sp);
else if(rs&&rs.c&&Date.now()-rs.ts<12e4)rs.h?host(rs):join(rs.c);
