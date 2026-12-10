(()=>{
const $=id=>document.getElementById(id), calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
document.documentElement.classList.add('js');

const menu=document.querySelector('.menu'), nav=$('nav');
menu.onclick=()=>menu.setAttribute('aria-expanded',nav.classList.toggle('open'));
nav.onclick=()=>{nav.classList.remove('open');menu.setAttribute('aria-expanded','false')};

if($('stage')){
/* rotating card stage */
const sec=$('stage-section'), stage=$('stage'), cards=[...stage.children], tabs=$('tabs'), n=cards.length;
let cur=0, timer, playing=true;
cards.forEach(c=>c.style.setProperty('--img','url("'+c.querySelector('img').src+'")'));
const btns=cards.map((c,i)=>{const b=document.createElement('button');b.type='button';b.role='tab';b.innerHTML='<i></i><b>'+c.dataset.tab+'</b>';b.onclick=()=>go(i);tabs.append(b);c.onclick=()=>go(i);return b});
function go(i){
 cur=(i+n)%n;
 cards.forEach((c,j)=>{let d=(j-cur+n)%n;if(d>n/2)d-=n;c.dataset.pos=Math.abs(d)<=1?d:'far';c.setAttribute('aria-hidden',d!==0)});
 btns.forEach((b,j)=>b.setAttribute('aria-selected',j===cur));
 clearTimeout(timer);
 if(playing)timer=setTimeout(()=>go(cur+1),3600);
}
sec.addEventListener('keydown',e=>{if(e.key==='ArrowRight')go(cur+1);if(e.key==='ArrowLeft')go(cur-1)});
let x0=null;
stage.addEventListener('pointerdown',e=>x0=e.clientX);
stage.addEventListener('pointerup',e=>{if(x0!==null&&Math.abs(e.clientX-x0)>50)go(cur+(e.clientX<x0?1:-1));x0=null});
go(0);

/* typing line */
const lines=['Solar for my home','Lower my electricity bill','Battery backup for power cuts','Rooftop solar for my factory'];
if(!calm){let l=0,k=0,dir=1;(function type(){
 k+=dir;$('typed').textContent=lines[l].slice(0,k);
 let wait=dir>0?70:35;
 if(k===lines[l].length){dir=-1;wait=1600}else if(k===0){dir=1;l=(l+1)%lines.length}
 setTimeout(type,wait)})()}

}
/* scroll reveal: only hide what is still below the screen */
if(!calm&&'IntersectionObserver'in window){
 const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.remove('wait');io.unobserve(e.target);setTimeout(()=>e.target.classList.remove('reveal'),800)}}),{threshold:.15});
 document.querySelectorAll('.reveal').forEach((el,i)=>{if(el.getBoundingClientRect().top>innerHeight){el.style.transitionDelay=(i%3)*.12+'s';el.classList.add('wait');io.observe(el)}});
}


/* count-up numbers */
if(!calm)document.querySelectorAll('[data-count]').forEach(el=>{const end=+el.dataset.count;let t0;
 new IntersectionObserver((es,o)=>{if(!es[0].isIntersecting)return;o.disconnect();
  requestAnimationFrame(function step(t){t0=t0||t;const p=Math.min((t-t0)/1500,1);el.textContent=Math.round(end*p);if(p<1)requestAnimationFrame(step)})}).observe(el)});

/* project filter & See More toggle */
document.querySelectorAll('.proj.contain').forEach(p=>p.style.setProperty('--img','url("'+p.querySelector('img').src+'")'));
const projItems=[...document.querySelectorAll('[data-cat]')], moreProjBtn=$('more-projects'), PROJ_LIMIT=6;
let activeCat='All', projExpanded=false;
function renderProjects(){
 const matching=projItems.filter(el=>activeCat==='All'||el.dataset.cat===activeCat);
 projItems.forEach(el=>el.hidden=true);
 matching.forEach((el,idx)=>{el.hidden=!projExpanded&&Boolean(moreProjBtn)&&idx>=PROJ_LIMIT});
 if(moreProjBtn){
  moreProjBtn.hidden=matching.length<=PROJ_LIMIT;
  moreProjBtn.innerHTML=projExpanded?'Show fewer photos <span>↑</span>':'See more photos ('+(matching.length-PROJ_LIMIT)+' more) <span>→</span>';
 }
}
if(moreProjBtn){
 moreProjBtn.onclick=()=>{projExpanded=!projExpanded;renderProjects()};
}
document.querySelectorAll('.filters button').forEach(b=>b.onclick=()=>{
 document.querySelectorAll('.filters button').forEach(x=>x.setAttribute('aria-pressed',x===b));
 activeCat=b.dataset.f;projExpanded=false;renderProjects();
});
renderProjects();

/* enquiry forms: immediately send via backend email + direct WhatsApp without extra option prompt */
const CONTACT_CONFIG={wa:'919168508537',email:'Sunshineelectricalandsolar358@gmail.com',group:'Sunshine Group (Sunshine Electrical & Solar)'};
document.querySelectorAll('input[name="Phone number"]').forEach(inp=>{
 inp.addEventListener('input',()=>{
  let d=inp.value.replace(/\D/g,'');
  if(d.length===12&&d.startsWith('91'))d=d.slice(2);
  inp.value=d.slice(0,10);
 });
});
function buildLocalEnquiry(f){
 const get=sel=>{const el=f.querySelector(sel);return el?el.value.trim():''};
 const name=get('[name="Your name"]'), rawPhone=get('[name="Phone number"]'), email=get('[name="Your email"],[name="Email"]'),
  subject=get('[name="Subject"]'), service=get('[name="Service"]'), message=get('[name="Message"]');
 let digits=rawPhone.replace(/\D/g,'');
 if(digits.length===12&&digits.startsWith('91'))digits=digits.slice(2);
 const phone=digits.length===10?'91+ '+digits:digits;
 const lines=['Hello '+CONTACT_CONFIG.group+',','New Website Request','','Name: '+name];
 if(phone)lines.push('Mobile / WhatsApp: '+phone);
 if(email)lines.push('Email: '+email);
 if(service)lines.push('Service: '+service);
 if(subject)lines.push('Subject: '+subject);
 lines.push('Message: '+(message||('Interested in '+service)));
 const text=lines.join('\n');
 const mailSub=CONTACT_CONFIG.group+' - Connecting with Sunshine Electrical & Solar: '+(subject||service||name);
 const gmailBody=text+'\n\nClient Email: '+email+'\nCompany Email: '+CONTACT_CONFIG.email;
 return {
  digits,
  payload:{name,phone:digits,email,subject,service,message,sourcePage:location.pathname.split('/').pop()||'index.html'},
  text,
  waUrl:'https://wa.me/'+CONTACT_CONFIG.wa+'?text='+encodeURIComponent(text),
  gmailUrl:'https://mail.google.com/mail/?view=cm&fs=1'
   +(email?'&authuser='+encodeURIComponent(email)+'&cc='+encodeURIComponent(email):'')
   +'&to='+encodeURIComponent(CONTACT_CONFIG.email)
   +'&su='+encodeURIComponent(mailSub)
   +'&body='+encodeURIComponent(gmailBody)
 };
}

/* If visitor filled form fields and clicks the direct email link, include those details in Gmail Compose */
document.querySelectorAll('.direct-contact a[href*="mail.google.com"]').forEach(link=>{
 link.addEventListener('click',()=>{
  const f=document.querySelector('form.enquiry');
  if(!f)return;
  const local=buildLocalEnquiry(f);
  if(local.payload.name||local.payload.email||local.payload.message||local.digits){
   link.href=local.gmailUrl;
  }
 });
});

document.querySelectorAll('form.enquiry').forEach(f=>f.addEventListener('submit',async e=>{
 e.preventDefault();
 const out=f.querySelector('.sent'), btn=f.querySelector('button[type="submit"], button:not([type])');
 const titleEl=out.querySelector('.sent-title')||out.querySelector('b'), noteEl=out.querySelector('.sent-note');
 const preEl=out.querySelector('pre');
 const local=buildLocalEnquiry(f);
 const {name,email,service,message}=local.payload;

 out.classList.remove('error');
 if(!name||local.digits.length!==10||!email||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||(!message&&!service)){
  out.classList.add('error');
  if(titleEl)titleEl.textContent='Please complete all required fields';
  if(noteEl)noteEl.textContent=local.digits.length!==10
   ?'Please enter a valid 10-digit mobile / WhatsApp number.'
   :'Enter your name, 10-digit WhatsApp/mobile number, valid email address, and message.';
  preEl.textContent='';
  out.hidden=false;
  return;
 }

 const origBtnHtml=btn?btn.innerHTML:'';
 if(btn){btn.disabled=true;btn.textContent='Sending...'}

 /* Open Gmail Web Compose (To company + CC client email) & WhatsApp directly without asking */
 const gmailWin=window.open(local.gmailUrl,'_blank','noopener');
 const waWin=window.open(local.waUrl,'_blank','noopener');
 const setStatus=(msg)=>{
  if(!noteEl)return;
  noteEl.textContent=msg;
  if(!gmailWin){const a=document.createElement('a');a.href=local.gmailUrl;a.target='_blank';a.rel='noopener';a.className='link';a.textContent='Open Gmail Tab →';noteEl.append(' ',a)}
  if(!waWin){const a=document.createElement('a');a.href=local.waUrl;a.target='_blank';a.rel='noopener';a.className='link';a.textContent='Open WhatsApp Tab →';noteEl.append(' ',a)}
 };

 try{
  if(location.protocol==='http:'||location.protocol==='https:'){
   const res=await fetch('/api/contact',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify(local.payload)});
   const data=await res.json();
   if(!res.ok||!data.ok){
    out.classList.add('error');
    if(titleEl)titleEl.textContent='Could not send request';
    if(noteEl)noteEl.textContent=data.error||'Please check your details and try again.';
    preEl.textContent='';
    out.hidden=false;
    return;
   }
   if(titleEl)titleEl.textContent='Request sent! (Ref: '+data.id+')';
   setStatus(data.emailSent
    ?'Opened Gmail Compose (To: '+CONTACT_CONFIG.email+', CC: '+email+') & WhatsApp (91+ 9168508537), and sent via server.'
    :'Saved on server and prepared Gmail Compose (To: '+CONTACT_CONFIG.email+', CC: '+email+') & WhatsApp (91+ 9168508537).');
   preEl.textContent=data.formattedText||local.text;
   out.hidden=false;
   f.reset();
   if(!gmailWin&&!waWin)location.href=local.gmailUrl;
   return;
  }
 }catch(_err){
  /* Fallback if backend is offline */
 }finally{
  if(btn){btn.disabled=false;btn.innerHTML=origBtnHtml}
 }

 if(titleEl)titleEl.textContent='Request prepared for Sunshine Group';
 setStatus('Prepared Gmail Compose (To: '+CONTACT_CONFIG.email+', CC: '+email+') & WhatsApp (91+ 9168508537).');
 preEl.textContent=local.text;
 out.hidden=false;
 if(!gmailWin&&!waWin)location.href=local.gmailUrl;
}));

/* footer newsletter: mail-only inquiry & subscription */
document.querySelectorAll('form.newsform').forEach(f=>f.addEventListener('submit',async e=>{
 e.preventDefault();
 const inp=f.querySelector('input[type="email"]'), btn=f.querySelector('button[type="submit"]');
 const msg=f.parentElement.querySelector('.newsmsg'), email=(inp?inp.value.trim():'');
 if(!msg)return;
 msg.classList.remove('error');
 if(!email||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){
  msg.classList.add('error');
  msg.textContent='Please enter a valid email address.';
  msg.hidden=false;
  return;
 }
 const sub=CONTACT_CONFIG.group+' - Newsletter & Mail Inquiry';
 const body='Hello '+CONTACT_CONFIG.group+',\n\nPlease connect with me via email regarding solar solutions and updates.\n\nClient Email: '+email+'\nCompany Email: '+CONTACT_CONFIG.email;
 const gmailUrl='https://mail.google.com/mail/?view=cm&fs=1&authuser='+encodeURIComponent(email)+'&cc='+encodeURIComponent(email)+'&to='+encodeURIComponent(CONTACT_CONFIG.email)+'&su='+encodeURIComponent(sub)+'&body='+encodeURIComponent(body);
 const win=window.open(gmailUrl,'_blank','noopener');
 if(btn){btn.disabled=true;btn.textContent='Sending...'}
 try{
  if(location.protocol==='http:'||location.protocol==='https:'){
   const res=await fetch('/api/newsletter',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({email})});
   const data=await res.json();
   if(!res.ok||!data.ok){
    msg.classList.add('error');
    msg.textContent=data.error||'Could not subscribe right now.';
    msg.hidden=false;
    return;
   }
  }
 }catch(_err){}finally{
  if(btn){btn.disabled=false;btn.textContent='Subscribe'}
 }
 msg.textContent='Mail inquiry ready for '+email+'.';
 if(!win){const a=document.createElement('a');a.href=gmailUrl;a.target='_blank';a.rel='noopener';a.className='link';a.textContent='Open Gmail →';msg.append(' ',a)}
 msg.hidden=false;
 f.reset();
}));

/* live map only on the real domain */
const map=$('map');
if(map&&location.hostname.endsWith('sunshineelectricalsolar.com')){map.src=map.dataset.src;map.hidden=false}
})();

/* testimonial slider */
(()=>{const c=[...document.querySelectorAll('.tm-card')];if(!c.length)return;let cur=0,t;
const go=i=>{cur=(i+c.length)%c.length;c.forEach((x,j)=>{const d=(j-cur+c.length)%c.length;x.dataset.pos=d===0?0:d===1?1:d===c.length-1?-1:'far'});clearTimeout(t);t=setTimeout(()=>go(cur+1),4000)};
c.forEach((x,i)=>x.onclick=()=>go(i));go(0)})();
