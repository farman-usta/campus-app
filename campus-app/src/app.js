import { SEED_DATA } from './data.js';

(function(){
'use strict';
var SEED=SEED_DATA;   // sample records live in data.js

var AUTH=['Principal','Vice Principal','Class Teacher','Office Superintendent','Accountant'];
var TYPES=['Visitor Pass','Appointment','Student Leave'];
var TYPE_LABEL={'Visitor Pass':'Visitor token','Appointment':'Appointment','Student Leave':'Student leave'};
var TYPE_COLOR={'Visitor Pass':'var(--s1)','Appointment':'var(--s2)','Student Leave':'var(--s3)'};
var MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
var ROLES=[
 {id:'parents',tab:'Parents',t:'Parents / Visitor',d:'Get a visitor token, request an appointment, or apply for student leave.',
  ic:'<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.4"/><path d="M3.5 19c0-3.3 2.5-5.5 5.5-5.5s5.5 2.2 5.5 5.5M15.2 14c2.6 0 4.8 1.6 4.8 4.5"/>'},
 {id:'security',tab:'Security',t:'Security',d:'Verify tokens, approve walk-ins, and check people in and out at the gate.',
  ic:'<path d="M12 3l7 3v5.5c0 4.3-3 7.6-7 9.5-4-1.9-7-5.2-7-9.5V6z"/><path d="M9 12l2.2 2.2L15.5 10"/>'},
 {id:'administration',tab:'Administration',t:'School Administration',d:'Approve meetings and leave as the authority, then record the meeting summary.',
  ic:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M8.5 10h7M8.5 14h7M8.5 17.5h4"/>'},
 {id:'headquarters',tab:'Headquarters',t:'Headquarters',d:'Month by month charts and the full register, ready for Excel.',
  ic:'<path d="M4 20V4M4 20h16"/><rect x="7.5" y="11" width="3" height="6.5"/><rect x="12.5" y="7.5" width="3" height="10"/><rect x="17.5" y="4.5" width="2" height="13"/>'}
];
var ROLE_IDS=ROLES.map(function(r){return r.id});

/* =====================================================================
   DEMO ACCESS (for the judge demo)
     Parents / Visitor ....... open to everyone, no password
     Security ................ password: guard123
     Administration .......... password: office123
     Headquarters ............ password: head123
   Demo bypass: on the password screen, leaving the field EMPTY and pressing
   Enter lets you in anyway. Only a wrong, non-empty password is refused.
   Set DEMO_BYPASS to false to switch the bypass off.
   NOTE: these checks run on the phone, so this is a demo gate and not real
   security. For real use, sign users in against a server.
   ===================================================================== */
var DEMO_BYPASS=true;
var PASSWORDS={security:'guard123',administration:'office123',headquarters:'head123'};
var unlocked={};

var records=SEED.map(function(r){return Object.assign({},r)});
var ui={role:'home',passId:null,ptype:'Visitor Pass',mine:[],lastId:null,track:'',verify:'',adminAs:'Principal',concluding:null,
        hqMonth:'all',hqAll:false,hqTable:false,copyText:null};

/* ---------- helpers ---------- */
function $(s,r){return (r||document).querySelector(s)}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function pad(n){return String(n).padStart(2,'0')}
function todayISO(){var d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function nowHM(){var d=new Date();return pad(d.getHours())+':'+pad(d.getMinutes())}
function fmtDate(iso){var p=iso.split('-');return +p[2]+' '+MONTHS[+p[1]-1]+' '+p[0]}
function fmtDateX(iso){var p=iso.split('-');return p[2]+'-'+MONTHS[+p[1]-1]+'-'+p[0]}
function mkey(iso){return iso.slice(0,7)}
function mlabel(k){var p=k.split('-');return MONTHS[+p[1]-1]+' '+p[0]}
function mshort(k){return MONTHS[+k.split('-')[1]-1]}
function byNewest(a,b){return a.date<b.date?1:a.date>b.date?-1:(a.id<b.id?1:-1)}
function minutes(hm){var p=hm.split(':');return +p[0]*60+ +p[1]}
function isApprovedBucket(r){return r.status==='Approved'||r.status==='In Meeting'||r.status==='Completed'}

var ICONS={
 clock:'<circle cx="8" cy="8" r="6"/><path d="M8 4.7V8l2.3 1.4"/>',
 check:'<path d="M3.5 8.5l3 3 6-7"/>',
 x:'<path d="M4 4l8 8M12 4l-8 8"/>',
 door:'<path d="M4 14V3h8v11M2.5 14h11"/><circle cx="9.5" cy="8.6" r=".6"/>',
 dash:'<path d="M4 8h8"/>'
};
function ico(n){return '<svg viewBox="0 0 16 16" aria-hidden="true">'+ICONS[n]+'</svg>'}
function statusInfo(r){
  switch(r.status){
    case 'Pending':return ['warn','clock','Pending'];
    case 'Approved':return ['ok','check','Approved'];
    case 'In Meeting':return ['info','door',r.type==='Appointment'?'In meeting':'On campus'];
    case 'Completed':return ['ok','check','Completed'];
    case 'Rejected':return ['bad','x','Declined'];
    default:return ['off','dash','Cancelled'];
  }
}
function pill(r){var s=statusInfo(r);return '<span class="pill '+s[0]+'">'+ico(s[1])+s[2]+'</span>'}
function tagHTML(t){return '<span class="tag"><i style="background:'+TYPE_COLOR[t]+'"></i>'+TYPE_LABEL[t]+'</span>'}
function btn(act,id,label,cls,data){
  return '<button type="button" class="btn sm '+(cls||'')+'" data-act="'+act+'" data-id="'+esc(id)+'"'+(data?' '+data:'')+'>'+label+'</button>';
}
function nextId(iso){
  var k=mkey(iso),n=0;
  records.forEach(function(r){if(mkey(r.date)===k){var m=+r.id.split('-')[2];if(m>n)n=m}});
  return 'KV1-'+k.slice(2,4)+k.slice(5,7)+'-'+String(n+1).padStart(3,'0');
}
function toast(msg){
  var t=$('#toast');t.innerHTML='<div>'+esc(msg)+'</div>';
  clearTimeout(toast._t);toast._t=setTimeout(function(){t.innerHTML=''},3200);
}

/* pseudo code image so the token looks like a gate pass; not a real QR */
function qrSVG(text){
  var h=2166136261;for(var i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619)}
  function rnd(){h^=h<<13;h^=h>>>17;h^=h<<5;return (h>>>0)/4294967296}
  var N=21,d='';
  function fin(x,y){return x<7&&y<7||x>=N-7&&y<7||x<7&&y>=N-7}
  function finDark(x,y){
    var fx=x%(N-7),fy=y%(N-7);if(x>=N-7)fx=x-(N-7);if(y>=N-7)fy=y-(N-7);if(x<7)fx=x;if(y<7)fy=y;
    var ring=fx===0||fx===6||fy===0||fy===6, core=fx>=2&&fx<=4&&fy>=2&&fy<=4;
    return ring||core;
  }
  for(var y=0;y<N;y++)for(var x=0;x<N;x++){
    var on=fin(x,y)?finDark(x,y):rnd()>.52;
    if(on)d+='M'+x+' '+y+'h1v1h-1z';
  }
  return '<svg class="qr" viewBox="0 0 '+N+' '+N+'" role="img" aria-label="Sample gate code"><path d="'+d+'" fill="currentColor"/></svg>';
}

/* ---------- shared pieces ---------- */
function steps(r){
  var leave=r.type==='Student Leave',st=r.status;
  var labels=leave?['Requested','Decision']:['Requested','Approved','Meeting','Summary'];
  var n=1;
  if(leave){n=st==='Pending'?1:2}
  else if(st==='Approved')n=2;else if(st==='In Meeting')n=3;else if(st==='Completed')n=4;else if(st==='Rejected')n=2;
  var out='<ol class="steps" aria-label="Progress">';
  labels.forEach(function(l,i){
    var c='';
    if(st==='Rejected'&&i===1){c='bad';l='Declined'}
    else if(st==='Cancelled'){c=i===0?'done':''}
    else if(i<n)c='done';else if(i===n)c='now';
    out+='<li class="'+c+'">'+l+'</li>';
  });
  return out+'</ol>';
}
function sumBlock(r){
  if(!r.summary&&!r.followup)return '';
  return '<div class="sum"><b>Meeting summary</b><span>'+esc(r.summary||'-')+'</span>'+
    (r.followup&&r.followup!=='None'?'<b>Follow-up</b><span>'+esc(r.followup)+'</span>':'')+'</div>';
}
function recCard(r,actions,extra){
  return '<article class="rec">'+
   '<div class="rec-top"><span class="tok">'+esc(r.id)+'</span>'+tagHTML(r.type)+pill(r)+'</div>'+
   '<div class="rec-name">'+esc(r.name)+(r.student&&r.student!=='-'?' <span class="muted">· '+esc(r.student)+'</span>':'')+'</div>'+
   '<div class="rec-meta">'+(r.type==='Student Leave'?'To ':'Meet ')+'<b>'+esc(r.with)+'</b> · '+fmtDate(r.date)+(r.tin?' · in '+r.tin:'')+(r.tout?' · out '+r.tout:'')+'</div>'+
   '<div class="rec-purpose">'+esc(r.purpose)+'</div>'+(extra||'')+
   (actions?'<div class="rec-actions">'+actions+'</div>':'')+'</article>';
}
function list(items,emptyMsg,fn){
  return items.length?'<div class="list">'+items.map(fn).join('')+'</div>':'<div class="empty">'+emptyMsg+'</div>';
}

/* ---------- views ---------- */
function viewHome(){
  var sec=records.filter(function(r){return r.status==='Pending'&&r.type!=='Student Leave'}).length;
  var adm=records.filter(function(r){return r.status==='Pending'&&r.type!=='Visitor Pass'}).length;
  var badge={security:sec?sec+' waiting':'',administration:adm?adm+' waiting':''};
  var h='<section class="hero"><h1>Every visit, meeting and leave request in one register.</h1>'+
   '<p>Parents ask. The gate verifies. The right authority decides and records what was agreed. Headquarters sees the month at a glance.</p></section>'+
   '<div class="tiles">';
  ROLES.forEach(function(r){
    h+='<button type="button" class="tile" data-go="'+r.id+'">'+(badge[r.id]?'<span class="badge">'+badge[r.id]+'</span>':'')+
     '<span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true">'+r.ic+'</svg></span><h2>'+r.t+lockIcon(r.id)+'</h2><p>'+r.d+'</p><span class="go">Open →</span></button>';
  });
  h+='</div><ol class="flow">'+
   '<li><b><span>1</span>Request</b><p>A token, an appointment or a leave note is raised from the parent screen.</p></li>'+
   '<li><b><span>2</span>Verify</b><p>The gate or the authority approves. Leave goes to the class teacher.</p></li>'+
   '<li><b><span>3</span>Meet</b><p>Security checks the person in. The meeting takes place.</p></li>'+
   '<li><b><span>4</span>Record</b><p>The summary is saved to the register that Headquarters reads.</p></li></ol>';
  return h;
}

function purposeDefault(t){return t==='Student Leave'?'Fever, doctor advised rest':t==='Appointment'?'Discuss progress in Maths':'Drop forgotten lunch box'}
function authOptions(sel){return AUTH.map(function(a){return '<option'+(a===sel?' selected':'')+'>'+a+'</option>'}).join('')}

function viewParents(){
  var ticket='';
  var last=records.find(function(r){return r.id===ui.lastId});
  if(last){
    var leave=last.type==='Student Leave';
    ticket='<div class="ticket"><div class="tk-top"><span>'+(leave?'Leave request':last.type==='Appointment'?'Appointment request':'Gate token')+'</span>'+pill(last)+'</div>'+
      '<div class="tk-body"><div><div class="tk-id">'+esc(last.id)+'</div><div class="tk-meta"><span>'+esc(last.name)+(last.student!=='-'?' · '+esc(last.student):'')+'</span>'+
      '<span>'+(leave?'Sent to ':'Meeting with ')+'<b>'+esc(last.with)+'</b> on '+fmtDate(last.date)+'</span></div></div>'+
      '<div>'+qrSVG(last.id)+'<div class="tk-cap">Sample code</div></div></div>'+
      '<div class="tk-perf"></div><div class="tk-foot">'+(leave?'The class teacher will approve or decline. Check the status here.':'Show this token at the gate. Security and the authority will see it right away.')+'</div></div>';
  }
  var ex=SEED.slice(-6);
  var chips=[ex[0],ex[5]].filter(Boolean).map(function(r){return '<button type="button" class="chip" data-track="'+esc(r.id)+'">'+esc(r.id)+'</button>'}).join(' ');
  var tracked=ui.track?records.find(function(r){return r.id===ui.track}):null;
  var trackOut='';
  if(ui.track){
    trackOut=tracked?'<div style="margin-top:14px">'+recCard(tracked,tracked.status==='Pending'?btn('cancel',tracked.id,'Cancel request','danger'):'',steps(tracked)+sumBlock(tracked))+'</div>'
      :'<p class="err">No request found for '+esc(ui.track)+'. Check the token and try again.</p>';
  }
  var mine=ui.mine.map(function(id){return records.find(function(r){return r.id===id})}).filter(Boolean).reverse();
  return '<div class="page-h"><div><h1>Parents and visitors</h1><p>Raise a request in under a minute. It goes straight to the person you want to meet.</p></div></div>'+
  '<div class="cols"><div class="stack">'+
   '<form id="reqForm" class="card" novalidate><h2>New request</h2>'+
   '<div class="seg" role="radiogroup" aria-label="Request type">'+TYPES.map(function(t){
      return '<label><input type="radio" name="rtype" value="'+t+'"'+(t===ui.ptype?' checked':'')+'><span>'+TYPE_LABEL[t]+'</span></label>'}).join('')+'</div>'+
   '<p class="hint" id="typeHint"></p>'+
   '<div class="grid2">'+
    '<div class="f"><label for="f-name">Your name</label><input type="text" id="f-name" value="Mr. Ramesh Meena" autocomplete="name"></div>'+
    '<div class="f"><label for="f-phone">Mobile number</label><input type="tel" id="f-phone" value="98290 00000" inputmode="tel" autocomplete="tel"></div>'+
    '<div class="f"><label for="f-student">Student and class <span class="opt">(if any)</span></label><input type="text" id="f-student" value="Aarav, III-A"></div>'+
    '<div class="f" data-for="Visitor Pass,Appointment"><label for="f-with">Meet</label><select id="f-with">'+authOptions('Principal')+'</select></div>'+
    '<div class="f" data-for="Student Leave"><label>Goes to</label><div class="fixed">Class Teacher</div></div>'+
    '<div class="f wide"><label for="f-purpose" id="lbl-purpose">Purpose</label><input type="text" id="f-purpose" value="'+esc(purposeDefault(ui.ptype))+'"></div>'+
    '<div class="f"><label for="f-date" id="lbl-date">Date</label><input type="date" id="f-date" value="'+todayISO()+'"></div>'+
    '<div class="f" data-for="Visitor Pass,Appointment"><label for="f-time">Preferred time</label><input type="time" id="f-time" value="11:00"></div>'+
    '<div class="f" data-for="Student Leave"><label for="f-until">Until</label><input type="date" id="f-until" value="'+todayISO()+'"></div>'+
   '</div><div class="err" id="formErr" role="alert"></div>'+
   '<button class="btn primary" type="submit">Send request</button>'+
   '<p class="hint" style="margin:12px 0 0">Example details are filled in so you can try it straight away.</p></form>'+
   (mine.length?'<div><div class="sec-h"><h2>My requests</h2><span class="n">'+mine.length+'</span></div>'+
     '<div class="list">'+mine.map(function(r){return recCard(r,r.status==='Pending'?btn('cancel',r.id,'Cancel request','danger'):'',steps(r)+sumBlock(r))}).join('')+'</div></div>':'')+
  '</div><div class="stack">'+ticket+
   '<form id="trackForm" class="card"><h2>Check a request</h2><p class="sub">Enter a token to see where it stands.</p>'+
   '<div class="row"><input type="text" id="t-id" value="'+esc(ui.track)+'" placeholder="KV1-2611-013" aria-label="Token" autocomplete="off"><button class="btn primary" type="submit">Check</button></div>'+
   '<div style="margin-top:10px;display:flex;gap:6px;flex-wrap:wrap;align-items:center"><span class="muted" style="font-size:13px">Try</span>'+chips+'</div>'+trackOut+'</form>'+
  '</div></div>';
}

/* =====================================================================
   CAMPUS DIRECTORY (sample data: change names, rooms and steps to match your school)
   Walking directions always start at the Security Gate.
   Map layout: gate at the bottom, one main path going up. First junction:
   Primary Wing on the left, Middle Block on the right. Second junction:
   Senior Block on the left, Library on the right. Admin Block at the end.
   Room codes: A = Admin Block, P = Primary Wing, M = Middle Block,
   S = Senior Block. First digit 1 = ground floor, 2 = 1st floor.
   ===================================================================== */
var ROMAN={I:1,II:2,III:3,IV:4,V:5,VI:6,VII:7,VIII:8,IX:9,X:10,XI:11,XII:12};
var TEACHERS=['Mrs. Sunita Joshi','Mr. Rakesh Verma','Mrs. Kavita Nagar','Mr. Imran Khan','Mrs. Pooja Saini','Mr. Deepak Meena'];
var WALK_START=[
  'From the Security Gate, walk straight ahead on the main paved path.',
  'Pass the flagpole on the lawn, about 30 m from the gate.'
];
var WALK_ADMIN='Keep going straight to the end of the path. The Admin Block, the white building with the school crest, is straight ahead. Enter through the main glass door.';
var OFFICES={
  'Principal':{person:'Dr. Meena Rathore',role:'Principal',place:"Principal's Office",bld:'Admin Block',floor:'1st floor',room:'A-201',route:'admin',mins:3,
    walk:[WALK_ADMIN,'Take the staircase on your right, beside the trophy cabinet, up to the 1st floor.',"Turn left. Room A-201, the Principal's Office, is the first door on your left, opposite the notice board."]},
  'Vice Principal':{person:'Mr. Rajesh Sharma',role:'Vice Principal',place:"Vice Principal's Office",bld:'Admin Block',floor:'1st floor',room:'A-202',route:'admin',mins:3,
    walk:[WALK_ADMIN,'Take the staircase on your right, beside the trophy cabinet, up to the 1st floor.',"Turn left. Room A-202, the Vice Principal's Office, is the second door on your left, next to the Principal's Office."]},
  'Office Superintendent':{person:'Mr. Harish Soni',role:'Office Superintendent',place:'School Office',bld:'Admin Block',floor:'Ground floor',room:'A-101',route:'admin',mins:2,
    walk:[WALK_ADMIN,'Stay on the ground floor. Room A-101, the School Office, is the first door on your right, beside the reception desk.']},
  'Accountant':{person:'Mrs. Anita Saini',role:'Accountant',place:'Accounts Section',bld:'Admin Block',floor:'Ground floor',room:'A-103',route:'admin',mins:3,
    walk:[WALK_ADMIN,'Stay on the ground floor and walk past the School Office. Room A-103, the Accounts Section, is at the end of the corridor on your left.']}
};
var STAFF_ROOM={person:'Class Teacher',role:'Class Teacher',place:'Staff Room',bld:'Admin Block',floor:'Ground floor',room:'A-105',route:'admin',mins:2,
  walk:[WALK_ADMIN,'Stay on the ground floor. Room A-105, the Staff Room, is the last door on your right.']};
var WINGS={
  primary:{bld:'Primary Wing',pre:'P',from:1,groundTo:2,mins:2,
    walk:['About 60 m from the gate, at the first path junction, turn left.','The Primary Wing, the yellow building beside the playground, is on your left. Enter by the main door.']},
  middle:{bld:'Middle Block',pre:'M',from:6,groundTo:6,mins:2,
    walk:['About 60 m from the gate, at the first path junction, turn right.','The Middle Block, the blue building opposite the Primary Wing, is on your right. Enter by the main door.']},
  senior:{bld:'Senior Block',pre:'S',from:9,groundTo:10,mins:3,
    walk:['Go straight past the first junction. About 110 m from the gate, at the second junction, turn left.','The Senior Block, the grey building across from the Library, is on your left. Enter by the main door.']}
};
function classInfo(student){
  var m=/\(([IVX]+)-([A-Z])\)/.exec(student||'');
  return m&&ROMAN[m[1]]?{g:ROMAN[m[1]],gl:m[1],sec:m[2]}:null;
}
function classRoom(c){
  var key=c.g<=5?'primary':c.g<=8?'middle':'senior',w=WINGS[key];
  var ground=c.g<=w.groundTo,first=ground?w.from:w.groundTo+1;
  var n=(c.g-first)*4+Math.min(c.sec.charCodeAt(0)-65,3)+1;
  var room=w.pre+'-'+(ground?1:2)+pad(n);
  var name=c.gl+'-'+c.sec,h=0;
  for(var i=0;i<name.length;i++)h+=name.charCodeAt(i);
  return {person:TEACHERS[h%TEACHERS.length],role:'Class Teacher, Class '+name,place:'Class '+name,bld:w.bld,floor:ground?'Ground floor':'1st floor',room:room,route:key,mins:w.mins,
    walk:w.walk.concat([ground?'Stay on the ground floor.':'Take the staircase on your left up to the 1st floor.',
      'Room '+room+' is Class '+name+'. Rooms are numbered in order along the corridor, and the class name plate is above the door.'])};
}
function locate(r){
  var o=r.with==='Class Teacher'?(classInfo(r.student)?classRoom(classInfo(r.student)):STAFF_ROOM):(OFFICES[r.with]||OFFICES['Principal']);
  return {person:o.person,role:o.role,place:o.place,bld:o.bld,floor:o.floor,room:o.room,route:o.route,mins:o.mins,steps:WALK_START.concat(o.walk)};
}

var ROUTES={admin:'160,222 160,92',primary:'160,222 160,160 98,160',middle:'160,222 160,160 222,160',senior:'160,222 160,118 98,118'};
var DEST={admin:[160,92],primary:[98,160],middle:[222,160],senior:[98,118]};
function mapSVG(route,place){
  function blk(x,y,w,h,label,hot,dash){
    return '<rect class="mb'+(hot?' hot':'')+(dash?' dash':'')+'" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="5"/>'+
      '<text class="mt'+(hot?' hot':'')+'" x="'+(x+w/2)+'" y="'+(y+h/2+3)+'" text-anchor="middle">'+label+'</text>';
  }
  var d=DEST[route];
  return '<svg class="map" viewBox="0 0 320 242" role="img" aria-label="Campus map showing the walking route from the Security Gate to '+esc(place)+'">'+
    '<path class="mp" d="M160 222V90M98 160H222M98 118H222"/>'+
    blk(110,34,100,52,'Admin Block',route==='admin')+
    blk(12,140,84,40,'Primary Wing',route==='primary')+
    blk(224,140,84,40,'Middle Block',route==='middle')+
    blk(12,98,84,36,'Senior Block',route==='senior')+
    blk(224,98,84,36,'Library',false)+
    blk(12,190,84,30,'Playground',false,true)+
    blk(224,190,84,30,'Canteen',false,true)+
    '<circle cx="160" cy="192" r="4" fill="var(--ink2)"/><text class="mt" x="168" y="195">Flagpole</text>'+
    '<polyline class="mr" points="'+ROUTES[route]+'"/>'+
    '<rect class="mb" x="118" y="222" width="84" height="16" rx="5"/><text class="mt" x="160" y="233" text-anchor="middle">Security Gate</text>'+
    '<circle class="mdot" cx="160" cy="222" r="6"/><circle class="mpin" cx="'+d[0]+'" cy="'+d[1]+'" r="7"/>'+
    '</svg>';
}

function viewPass(r){
  var L=locate(r);
  var tm=r.apAt?' at '+esc(r.apAt):'';
  var dirs=L.steps.map(function(s,i){return '<li><b>'+(i+1)+'</b><span>'+esc(s)+'</span></li>'}).join('');
  return '<div class="passv">'+
    '<section class="pass-ok" aria-live="polite"><span class="ok-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>'+
      '<div><div class="ok-t">APPROVED</div><div class="ok-s">Entry approved'+tm+'. Valid today, '+fmtDate(todayISO())+'. Show this screen to the visitor.</div></div></section>'+
    '<section class="card pass-v"><div class="lbl">Visitor</div><h1>'+esc(r.name)+'</h1>'+
      '<div class="tokrow"><span class="tok">'+esc(r.id)+'</span>'+tagHTML(r.type)+'</div>'+
      '<p>'+esc(r.purpose)+(r.student&&r.student!=='-'?' · Student: '+esc(r.student):'')+'</p></section>'+
    '<section class="card"><div class="lbl">Meeting with</div><div class="who">'+esc(L.person)+'</div><div class="muted">'+esc(L.role)+'</div>'+
      '<dl class="loc"><div><dt>Building</dt><dd>'+esc(L.bld)+'</dd></div><div><dt>Floor</dt><dd>'+esc(L.floor)+'</dd></div>'+
      '<div class="room"><dt>Room / Office</dt><dd>'+esc(L.room)+' · '+esc(L.place)+'</dd></div></dl></section>'+
    '<section class="card"><h2>Walking directions from the Security Gate</h2><p class="sub" style="margin:0">About '+L.mins+' minutes on foot.</p><ol class="dirs">'+dirs+'</ol></section>'+
    '<section class="card"><h2>Campus map</h2>'+mapSVG(L.route,L.place)+'</section>'+
    '<div class="pass-bar"><button type="button" class="btn primary big" data-act="pass-done" data-id="'+esc(r.id)+'">Done / Next Visitor</button></div>'+
  '</div>';
}

/* ---------- password gate ---------- */
var gateRole=null;
var LOCK_PATH='<rect x="3.5" y="7" width="9" height="6.5" rx="1.5"/><path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7"/>';
function lockIcon(id){
  return PASSWORDS[id]&&!unlocked[id]?'<svg class="lk" viewBox="0 0 16 16" role="img" aria-label="Password required">'+LOCK_PATH+'</svg>':'';
}
function showGate(role){
  gateRole=role;
  var R=ROLES.filter(function(x){return x.id===role})[0],g=$('#gate');
  g.innerHTML='<form class="gate-card" id="gateForm" novalidate autocomplete="off">'+
    '<div class="gate-ic"><svg viewBox="0 0 16 16" aria-hidden="true">'+LOCK_PATH+'</svg></div>'+
    '<h2>'+esc(R.t)+'</h2><p>Enter the password for this area.</p>'+
    '<label for="gate-pw">Password</label><input type="password" id="gate-pw" autocomplete="off" autocapitalize="off" spellcheck="false">'+
    '<div class="gate-err" id="gateErr" role="alert"></div>'+
    '<div class="row"><button type="button" class="btn" data-gate="cancel">Cancel</button><button type="submit" class="btn primary">Enter</button></div></form>';
  g.hidden=false;
  setTimeout(function(){var i=$('#gate-pw');if(i)i.focus()},30);
}
function closeGate(){gateRole=null;var g=$('#gate');g.hidden=true;g.innerHTML=''}
function submitGate(){
  var v=$('#gate-pw').value.trim(),role=gateRole;
  if((DEMO_BYPASS&&v==='')||v===PASSWORDS[role]){unlocked[role]=true;closeGate();enter(role);return}
  $('#gateErr').textContent='Incorrect password. Try again.';
  $('#gate-pw').select();
}

function secActions(r){
  if(r.type==='Student Leave')return '';
  if(r.status==='Pending')return btn('approve',r.id,'Approve entry','primary','data-by="Security Guard"')+btn('decline',r.id,'Decline','danger','data-by="Security Guard"');
  if(r.status==='Approved')return btn('showpass',r.id,'Show pass and directions')+btn('checkin',r.id,'Check in','primary');
  if(r.status==='In Meeting'&&r.type==='Visitor Pass')return btn('checkout',r.id,'Check out','primary');
  return '';
}
function viewSecurity(){
  if(ui.passId){
    var pr=records.filter(function(x){return x.id===ui.passId})[0];
    if(pr)return viewPass(pr);
    ui.passId=null;
  }
  var q=ui.verify?records.find(function(r){return r.id===ui.verify}):null;
  var res='';
  if(ui.verify)res=q?'<div style="margin-top:14px">'+recCard(q,secActions(q),steps(q))+'</div>':'<p class="err">No token found for '+esc(ui.verify)+'.</p>';
  var pend=records.filter(function(r){return r.status==='Pending'&&r.type!=='Student Leave'}).sort(byNewest);
  var exp=records.filter(function(r){return r.status==='Approved'&&r.type!=='Student Leave'}).sort(byNewest);
  var on=records.filter(function(r){return r.status==='In Meeting'}).sort(byNewest);
  return '<div class="page-h"><div><h1>Security desk</h1><p>Scan or type a token, approve walk-ins, and log who is on campus.</p></div></div>'+
   '<form id="verifyForm" class="card verify"><h2>Verify a token</h2><p class="sub">Type the token shown on the visitor\'s phone.</p>'+
   '<div class="row"><input type="text" id="v-id" value="'+esc(ui.verify)+'" placeholder="KV1-2611-013" aria-label="Token to verify" autocomplete="off"><button class="btn primary" type="submit">Verify</button></div>'+res+'</form>'+
   '<div class="sections">'+
    '<section><div class="sec-h"><h2>Waiting for approval</h2><span class="n">'+pend.length+'</span></div>'+
      list(pend,'Nothing waiting.',function(r){return recCard(r,secActions(r),r.type==='Appointment'?'<div class="rec-meta">Also forwarded to '+esc(r.with)+'</div>':'')})+'</section>'+
    '<section><div class="sec-h"><h2>Expected at the gate</h2><span class="n">'+exp.length+'</span></div>'+
      list(exp,'No approved visitors yet.',function(r){return recCard(r,secActions(r))})+'</section>'+
    '<section><div class="sec-h"><h2>On campus now</h2><span class="n">'+on.length+'</span></div>'+
      list(on,'Nobody checked in.',function(r){return recCard(r,secActions(r),r.type==='Appointment'?'<div class="rec-meta">Meeting with '+esc(r.with)+' is in progress.</div>':'')})+'</section>'+
   '</div>';
}

function viewAdmin(){
  var who=ui.adminAs;
  var inbox=records.filter(function(r){return r.with===who&&r.status==='Pending'&&r.type!=='Visitor Pass'}).sort(byNewest);
  var meet=records.filter(function(r){return r.with===who&&r.type==='Appointment'&&(r.status==='Approved'||r.status==='In Meeting')}).sort(byNewest);
  var done=records.filter(function(r){return r.with===who&&r.type!=='Visitor Pass'&&(r.status==='Completed'||r.status==='Rejected'||(r.type==='Student Leave'&&r.status==='Approved'))}).sort(byNewest).slice(0,4);
  var label=who==='Class Teacher'?'leave and appointment requests':'appointment requests';
  return '<div class="page-h"><div><h1>School administration</h1><p>Decide on requests sent to you, then record what was agreed after each meeting.</p></div>'+
    '<div class="f" style="min-width:210px"><label for="as-sel">Acting as</label><select id="as-sel">'+authOptions(who)+'</select></div></div>'+
   '<div class="sections">'+
   '<section><div class="sec-h"><h2>To decide</h2><span class="n">'+inbox.length+'</span></div>'+
     list(inbox,'No '+label+' waiting.',function(r){
       var extra=r.type==='Student Leave'?'<div class="rec-meta">Leave request</div>':'';
       return recCard(r,btn('approve',r.id,'Approve','primary','data-by="'+esc(who)+'"')+btn('decline',r.id,'Decline','danger','data-by="'+esc(who)+'"'),extra)})+'</section>'+
   '<section><div class="sec-h"><h2>Meetings</h2><span class="n">'+meet.length+'</span></div>'+
     list(meet,'No meetings today.',function(r){
       if(r.status==='Approved')return recCard(r,'','<div class="rec-meta">Approved. Waiting at the gate.</div>');
       if(ui.concluding===r.id){
         return recCard(r,'','<form class="conclude" data-conclude="'+esc(r.id)+'">'+
           '<div class="f"><label for="c-sum">What was discussed and decided</label><textarea id="c-sum" placeholder="Short summary of the meeting"></textarea></div>'+
           '<div class="f"><label for="c-fol">Follow-up</label><input type="text" id="c-fol" placeholder="Action, owner and date, or None"></div>'+
           '<div class="err" id="cErr" role="alert"></div>'+
           '<div class="row"><button class="btn primary sm" type="submit">Save to register</button>'+btn('conclude-cancel',r.id,'Cancel')+'</div></form>');
       }
       return recCard(r,btn('conclude-open',r.id,'Conclude and add summary','primary'));
     })+'</section>'+
   '<section><div class="sec-h"><h2>Recently closed</h2><span class="n">'+done.length+'</span></div>'+
     list(done,'Nothing closed yet.',function(r){return recCard(r,'',sumBlock(r))})+'</section></div>';
}

/* ---------- headquarters ---------- */
function hqRows(){return records.filter(function(r){return ui.hqMonth==='all'||mkey(r.date)===ui.hqMonth}).sort(byNewest)}
function monthKeys(){var s={};records.forEach(function(r){s[mkey(r.date)]=1});return Object.keys(s).sort()}
function countType(k){var o={'Visitor Pass':0,'Appointment':0,'Student Leave':0};records.forEach(function(r){if(mkey(r.date)===k)o[r.type]++});return o}

function viewHQ(){
  var keys=monthKeys(),rows=hqRows(),total=rows.length;
  var appr=rows.filter(isApprovedBucket).length,rej=rows.filter(function(r){return r.status==='Rejected'}).length;
  var canc=rows.filter(function(r){return r.status==='Cancelled'}).length,pend=rows.filter(function(r){return r.status==='Pending'}).length;
  var rate=appr+rej?Math.round(appr/(appr+rej)*100)+'%':'–';
  var durs=rows.filter(function(r){return r.type==='Appointment'&&r.tin&&r.tout}).map(function(r){return minutes(r.tout)-minutes(r.tin)});
  var avg=durs.length?Math.round(durs.reduce(function(a,b){return a+b},0)/durs.length)+' min':'–';
  var scope=ui.hqMonth==='all'?mshort(keys[0])+' to '+mlabel(keys[keys.length-1]):mlabel(ui.hqMonth);

  var chips='<div class="chips" role="group" aria-label="Month">'+
    '<button type="button" class="chip" aria-pressed="'+(ui.hqMonth==='all')+'" data-month="all">All months</button>'+
    keys.map(function(k){return '<button type="button" class="chip" aria-pressed="'+(ui.hqMonth===k)+'" data-month="'+k+'">'+mlabel(k)+'</button>'}).join('')+'</div>';

  var kpis='<div class="kpis"><div class="kpi hero-k"><div class="l">Total requests</div><div class="v">'+total+'</div><div class="d">'+esc(scope)+'</div></div>'+
    '<div class="kpi"><div class="l">Approval rate</div><div class="v">'+rate+'</div><div class="d">'+appr+' approved, '+rej+' declined</div></div>'+
    '<div class="kpi"><div class="l">Average meeting</div><div class="v">'+avg+'</div><div class="d">Appointments only</div></div>'+
    '<div class="kpi"><div class="l">Waiting for a decision</div><div class="v">'+pend+'</div><div class="d">Open right now</div></div></div>';

  var monthly;
  if(ui.hqTable){
    monthly='<div class="tbl-wrap"><table><thead><tr><th>Month</th><th class="num">Visitor tokens</th><th class="num">Appointments</th><th class="num">Student leave</th><th class="num">Total</th></tr></thead><tbody>'+
      keys.map(function(k){var c=countType(k);return '<tr><td>'+mlabel(k)+'</td><td class="num">'+c['Visitor Pass']+'</td><td class="num">'+c['Appointment']+'</td><td class="num">'+c['Student Leave']+'</td><td class="num"><b>'+(c['Visitor Pass']+c['Appointment']+c['Student Leave'])+'</b></td></tr>'}).join('')+'</tbody></table></div>';
  }else{
    monthly='<div class="legend">'+TYPES.map(function(t){return '<span><i style="background:'+TYPE_COLOR[t]+'"></i>'+TYPE_LABEL[t]+'</span>'}).join('')+'</div><div class="chart-box" id="chart1"></div>';
  }

  var authMax=1,authRows=AUTH.map(function(a){var n=rows.filter(function(r){return r.with===a}).length;if(n>authMax)authMax=n;return [a,n]});
  var bars='<div class="bars">'+authRows.map(function(a){
    return '<div class="bar-row"><span class="nm">'+a[0]+'</span><div class="track"><div class="bar" style="width:'+(a[1]/authMax*100)+'%" tabindex="0" data-tip="'+esc(a[0]+'||Requests::'+a[1]+'::var(--s1)')+'"></div></div><b>'+a[1]+'</b></div>'}).join('')+'</div>';

  var buckets=[['Approved or completed',appr,'var(--st-good)','check'],['Pending',pend,'var(--st-warn)','clock'],['Declined',rej,'var(--st-bad)','x'],['Cancelled',canc,'var(--st-off)','dash']];
  var segbar='<div class="seg-bar" role="img" aria-label="Status split">'+buckets.map(function(b){return b[1]?'<i style="width:'+(b[1]/total*100)+'%;background:'+b[2]+'" data-tip="'+esc(b[0]+'||Requests::'+b[1]+'::'+b[2])+'"></i>':''}).join('')+'</div>'+
    '<div class="st-list">'+buckets.map(function(b){
      return '<div class="st-row"><span class="sw" style="background:'+b[2]+'"></span><span>'+b[0]+'</span><b>'+b[1]+'</b><span class="pc">'+(total?Math.round(b[1]/total*100):0)+'%</span></div>'}).join('')+'</div>';

  var shown=ui.hqAll?rows:rows.slice(0,12);
  var tbl='<div class="tbl-wrap" style="max-height:460px;overflow:auto"><table><thead><tr><th>Token</th><th>Date</th><th>Type</th><th>Visitor / parent</th><th>Meet</th><th>Status</th><th>Meeting summary</th></tr></thead><tbody>'+
    shown.map(function(r){return '<tr><td class="mono">'+esc(r.id)+'</td><td style="white-space:nowrap">'+fmtDate(r.date)+'</td><td>'+tagHTML(r.type)+'</td><td>'+esc(r.name)+(r.student&&r.student!=='-'?'<br><span class="muted">'+esc(r.student)+'</span>':'')+'</td><td>'+esc(r.with)+'</td><td>'+pill(r)+'</td><td class="sumtd">'+esc(r.summary||'')+'</td></tr>'}).join('')+'</tbody></table></div>'+
    (rows.length>12?'<div style="margin-top:10px"><button type="button" class="btn sm" data-act="toggle-all">'+(ui.hqAll?'Show fewer rows':'Show all '+rows.length+' rows')+'</button></div>':'');

  return '<div class="page-h"><div><h1>Headquarters</h1><p>Figures update as requests move through the other three screens. Pick a month to focus every chart and the register.</p></div></div>'+
    chips+kpis+
    '<div class="charts"><section class="card"><div class="ch-h"><div><h2>Requests per month</h2><p>Visitor tokens, appointments and leave. Click a column to focus that month.</p></div>'+
      '<button type="button" class="btn sm" data-act="toggle-table">'+(ui.hqTable?'Show chart':'Show table')+'</button></div>'+monthly+'</section>'+
    '<div class="stack"><section class="card"><div class="ch-h"><div><h2>Who people ask for</h2><p>'+esc(scope)+'</p></div></div>'+bars+'</section>'+
    '<section class="card"><div class="ch-h"><div><h2>Outcome</h2><p>'+esc(scope)+'</p></div></div>'+segbar+'</section></div></div>'+
    '<section class="card"><div class="ch-h"><div><h2>Register</h2><p>'+rows.length+' rows, newest first. Same columns as the Excel register.</p></div></div>'+
      '<div class="reg-actions"><button type="button" class="btn primary sm" data-act="copy">Copy rows for Excel</button><span class="note">Paste into the All Records sheet starting at cell A2.</span></div>'+
      (ui.copyText?'<textarea id="copyBox" readonly>'+esc(ui.copyText)+'</textarea>':'')+tbl+'</section>';
}

function drawChart1(){
  var el=$('#chart1');if(!el)return;
  var keys=monthKeys(),W=Math.max(280,Math.floor(el.clientWidth||560)),H=270,L=34,R=8,T=24,B=30;
  var cs=keys.map(countType),tots=cs.map(function(o){return o['Visitor Pass']+o['Appointment']+o['Student Leave']});
  var mx=Math.max.apply(null,tots),step=mx>40?10:mx>20?10:5,top=Math.ceil((mx+1)/step)*step;
  function y(v){return T+(H-T-B)*(1-v/top)}
  var band=(W-L-R)/keys.length,bw=Math.min(24,Math.floor(band*.5));
  var s='<svg viewBox="0 0 '+W+' '+H+'" width="'+W+'" height="'+H+'" role="group" aria-label="Requests per month by type">';
  for(var t=0;t<=top;t+=step){
    s+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+y(t)+'" y2="'+y(t)+'" stroke="'+(t===0?'var(--line)':'var(--hair)')+'" stroke-width="1"/>'+
       '<text class="ax" x="'+(L-8)+'" y="'+(y(t)+4)+'" text-anchor="end">'+t+'</text>';
  }
  keys.forEach(function(k,i){
    var cx=L+band*(i+.5),x0=cx-bw/2,acc=0,c=cs[i];
    var dim=ui.hqMonth!=='all'&&ui.hqMonth!==k;
    var lastIdx=-1;TYPES.forEach(function(tp,j){if(c[tp])lastIdx=j});
    var tip=mlabel(k)+'||'+TYPES.map(function(tp){return TYPE_LABEL[tp]+'::'+c[tp]+'::'+TYPE_COLOR[tp]}).join('|')+'|Total::'+tots[i]+'::transparent';
    s+='<g class="col" tabindex="0" role="button" data-month="'+k+'" data-tip="'+esc(tip)+'" aria-label="'+mlabel(k)+': '+tots[i]+' requests"'+(dim?' opacity=".4"':'')+'>'+
       '<rect class="hit" x="'+(cx-band/2)+'" y="'+T+'" width="'+band+'" height="'+(H-T-B)+'" rx="4"/>';
    TYPES.forEach(function(tp,j){
      var v=c[tp];if(!v)return;
      var yTop=y(acc+v),yBot=y(acc),h=yBot-yTop-(j===lastIdx?0:2); /* 2px gap under the next segment */
      h=Math.max(h,1);var yy=yBot-h;
      var d;
      if(j===lastIdx){var r=Math.min(4,h);d='M'+x0+' '+yBot+'V'+(yy+r)+'Q'+x0+' '+yy+' '+(x0+r)+' '+yy+'H'+(x0+bw-r)+'Q'+(x0+bw)+' '+yy+' '+(x0+bw)+' '+(yy+r)+'V'+yBot+'Z'}
      else d='M'+x0+' '+yBot+'V'+yy+'H'+(x0+bw)+'V'+yBot+'Z';
      s+='<path d="'+d+'" fill="'+TYPE_COLOR[tp]+'"/>';
      acc+=v;
    });
    s+='<text class="tot" x="'+cx+'" y="'+(y(tots[i])-7)+'" text-anchor="middle">'+tots[i]+'</text>'+
       '<text class="ax" x="'+cx+'" y="'+(H-10)+'" text-anchor="middle" '+(ui.hqMonth===k?'style="fill:var(--ink);font-weight:600"':'')+'>'+mshort(k)+'</text></g>';
  });
  el.innerHTML=s+'</svg>';
}

/* ---------- render ---------- */
function render(){
  var tabs=$('#tabs');
  if(ui.role==='home'){tabs.hidden=true;tabs.innerHTML=''}
  else{
    tabs.hidden=false;
    var secN=records.filter(function(r){return r.status==='Pending'&&r.type!=='Student Leave'}).length;
    var admN=records.filter(function(r){return r.status==='Pending'&&r.type!=='Visitor Pass'}).length;
    var bn={security:secN,administration:admN};
    tabs.innerHTML=ROLES.map(function(r){return '<button type="button" class="tab" data-go="'+r.id+'"'+(r.id===ui.role?' aria-current="page"':'')+'>'+r.tab+lockIcon(r.id)+(bn[r.id]?'<span class="badge">'+bn[r.id]+'</span>':'')+'</button>'}).join('');
  }
  var v=$('#view');
  v.innerHTML=ui.role==='parents'?viewParents():ui.role==='security'?viewSecurity():ui.role==='administration'?viewAdmin():ui.role==='headquarters'?viewHQ():viewHome();
  if(ui.role==='parents')applyType();
  if(ui.role==='headquarters')drawChart1();
  if(ui.copyText){var cb=$('#copyBox');if(cb){cb.focus();cb.select()}}
  if(ui.role==='administration'&&ui.concluding){var cs=$('#c-sum');if(cs)cs.focus()}
}
function applyType(reset){
  var f=$('#reqForm');if(!f)return;
  var t=ui.ptype;
  Array.prototype.forEach.call(f.querySelectorAll('[data-for]'),function(el){el.hidden=el.dataset.for.split(',').indexOf(t)<0});
  var hints={'Visitor Pass':'A quick token for a short visit. Security can approve it at the gate.',
    'Appointment':'Choose who you want to meet. They approve it and the gate is told.',
    'Student Leave':'Goes to the class teacher for approval.'};
  $('#typeHint').textContent=hints[t];
  $('#lbl-purpose').textContent=t==='Student Leave'?'Reason for leave':'Purpose';
  $('#lbl-date').textContent=t==='Student Leave'?'From':'Date';
  if(reset)$('#f-purpose').value=purposeDefault(t);
}
function go(r){                       // every tab and tile goes through here
  if(PASSWORDS[r]&&!unlocked[r]){showGate(r);return}
  enter(r);
}
function enter(r){
  ui.role=r;ui.copyText=null;
  if(r!=='security')ui.passId=null;
  try{location.hash=r}catch(e){}
  render();window.scrollTo(0,0);
}

/* ---------- actions ---------- */
function act(a,id,ds){
  var r=records.find(function(x){return x.id===id});
  if(a==='toggle-all'){ui.hqAll=!ui.hqAll;render();return}
  if(a==='toggle-table'){ui.hqTable=!ui.hqTable;render();return}
  if(a==='copy'){copyExcel();return}
  if(!r)return;
  if(a==='approve'){r.status='Approved';r.by=ds.by||'';
    if(r.type==='Student Leave'){r.summary='Leave approved by class teacher.';r.followup='None'}
    if(ds.by==='Security Guard'){r.apAt=nowHM();ui.passId=r.id;window.scrollTo(0,0)}   // guard sees the pass and directions at once
    else toast(r.id+' approved')}
  else if(a==='showpass'){ui.passId=id;window.scrollTo(0,0)}
  else if(a==='pass-done'){ui.passId=null;ui.verify='';window.scrollTo(0,0)}
  else if(a==='decline'){r.status='Rejected';r.by=ds.by||'';r.summary='Request declined by '+(ds.by||'the authority')+'.';r.followup='Parent informed';toast(r.id+' declined')}
  else if(a==='cancel'){r.status='Cancelled';r.by='';toast('Request cancelled')}
  else if(a==='checkin'){r.status='In Meeting';r.tin=nowHM();toast(r.name+' checked in at '+r.tin)}
  else if(a==='checkout'){r.status='Completed';r.tout=nowHM();r.summary='Visit completed. Pass returned at gate.';r.followup='None';toast(r.name+' checked out')}
  else if(a==='conclude-open'){ui.concluding=id}
  else if(a==='conclude-cancel'){ui.concluding=null}
  render();
}
function tsv(rows){
  var head=['Token ID','Date','Month','Type','Visitor / Parent','Student and Class','Requested With','Purpose','Status','Approved By','Time In','Time Out','Meeting Summary','Follow-up'];
  function f(s){return String(s==null?'':s).replace(/[\t\r\n]+/g,' ')}
  var lines=[head.join('\t')];
  rows.forEach(function(r){lines.push([r.id,fmtDateX(r.date),mlabel(mkey(r.date)),r.type,r.name,r.student,r.with,r.purpose,r.status,r.by,r.tin,r.tout,r.summary,r.followup].map(f).join('\t'))});
  return lines.join('\n');
}
function copyExcel(){
  var rows=hqRows().slice().reverse(),text=tsv(rows);
  var done=function(){ui.copyText=null;toast('Copied '+rows.length+' rows. Paste into the All Records sheet.')};
  var fail=function(){ui.copyText=text;render();toast('Select all in the box and copy it.')};
  try{
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(done,fail);else fail();
  }catch(e){fail()}
}

/* ---------- events ---------- */
document.addEventListener('click',function(e){
  if(e.target.closest('[data-gate]')||e.target.id==='gate'){closeGate();return}
  var g=e.target.closest('[data-go]');if(g){go(g.dataset.go);return}
  var m=e.target.closest('[data-month]');if(m){var k=m.dataset.month;ui.hqMonth=(ui.hqMonth===k&&k!=='all')?'all':k;ui.hqAll=false;render();return}
  var t=e.target.closest('[data-track]');if(t){ui.track=t.dataset.track;render();return}
  var a=e.target.closest('[data-act]');if(a){act(a.dataset.act,a.dataset.id,a.dataset)}
});
document.addEventListener('change',function(e){
  if(e.target.name==='rtype'){ui.ptype=e.target.value;applyType(true)}
  else if(e.target.id==='as-sel'){ui.adminAs=e.target.value;ui.concluding=null;render()}
});
document.addEventListener('submit',function(e){
  var f=e.target;e.preventDefault();
  if(f.id==='gateForm'){submitGate();return}
  if(f.id==='reqForm'){
    var name=$('#f-name').value.trim(),purpose=$('#f-purpose').value.trim(),date=$('#f-date').value,err=$('#formErr'),t=ui.ptype;
    if(!name){err.textContent='Enter your name.';$('#f-name').focus();return}
    if(!purpose){err.textContent='Enter the purpose or reason.';$('#f-purpose').focus();return}
    if(!date){err.textContent='Choose a date.';$('#f-date').focus();return}
    var until=$('#f-until').value||date,student=$('#f-student').value.trim()||'-';
    if(t==='Student Leave'&&until<date){err.textContent='The end date is before the start date.';return}
    var rec={id:nextId(date),date:date,type:t,name:name,student:student,'with':t==='Student Leave'?'Class Teacher':$('#f-with').value,
      purpose:t==='Student Leave'?'Leave: '+purpose+(until!==date?' ('+fmtDate(date)+' to '+fmtDate(until)+')':''):purpose+' ('+$('#f-time').value+')',
      status:'Pending',by:'',tin:'',tout:'',summary:'',followup:''};
    records.push(rec);ui.mine.push(rec.id);ui.lastId=rec.id;
    render();toast('Sent to '+rec['with']);
  }else if(f.id==='trackForm'){ui.track=$('#t-id').value.trim().toUpperCase();render()}
  else if(f.id==='verifyForm'){ui.verify=$('#v-id').value.trim().toUpperCase();render()}
  else if(f.dataset.conclude){
    var sum=$('#c-sum').value.trim();
    if(!sum){$('#cErr').textContent='Add a short summary before saving.';$('#c-sum').focus();return}
    var r=records.find(function(x){return x.id===f.dataset.conclude});
    r.status='Completed';r.tout=nowHM();r.summary=sum;r.followup=$('#c-fol').value.trim()||'None';ui.concluding=null;
    render();toast('Summary saved to the register');
  }
});
window.addEventListener('hashchange',function(){
  var h=location.hash.slice(1);h=ROLE_IDS.indexOf(h)>=0?h:'home';
  if(h===ui.role)return;
  if(PASSWORDS[h]&&!unlocked[h]){                 // typed or back-button route into a locked tab
    try{location.hash=ui.role==='home'?'':ui.role}catch(e){}
    showGate(h);return;
  }
  if(h!=='security')ui.passId=null;
  ui.role=h;render();window.scrollTo(0,0);
});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&gateRole)closeGate()});
var rz;window.addEventListener('resize',function(){clearTimeout(rz);rz=setTimeout(drawChart1,120)});

/* tooltip */
var tip=$('#tip');
function showTip(el){
  var raw=el.getAttribute('data-tip');if(!raw)return;
  var parts=raw.split('||'),rows=(parts[1]||'').split('|').filter(Boolean);
  tip.innerHTML='<b>'+esc(parts[0])+'</b>'+rows.map(function(r){var p=r.split('::');
    return '<div class="tr"><span>'+(p[2]&&p[2]!=='transparent'?'<i style="background:'+p[2]+'"></i>':'')+esc(p[0])+'</span><span>'+esc(p[1])+'</span></div>'}).join('');
  tip.hidden=false;
  var b=el.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;
  var x=Math.min(Math.max(8,b.left+b.width/2-w/2),window.innerWidth-w-8),yy=b.top-h-8;if(yy<8)yy=b.bottom+8;
  tip.style.left=x+'px';tip.style.top=yy+'px';
}
document.addEventListener('pointerover',function(e){var el=e.target.closest('[data-tip]');if(el)showTip(el);else tip.hidden=true});
document.addEventListener('focusin',function(e){var el=e.target.closest&&e.target.closest('[data-tip]');if(el)showTip(el)});
document.addEventListener('focusout',function(){tip.hidden=true});
document.addEventListener('pointerdown',function(e){if(!e.target.closest('[data-tip]'))tip.hidden=true});
window.addEventListener('scroll',function(){tip.hidden=true},{passive:true});

var h0=location.hash.slice(1);
ui.role=(ROLE_IDS.indexOf(h0)>=0&&!PASSWORDS[h0])?h0:'home';
render();
if(PASSWORDS[h0])showGate(h0);                    // opened straight on a locked tab
})();
