// Progression, chronomètre et questions. Tout reste dans le navigateur ; seuls des compteurs anonymes partent vers GoatCounter.
const D=JSON.parse(document.getElementById('d').textContent),$=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
let S={};try{S=JSON.parse(localStorage.getItem(D.cle)||'{}')}catch{}
const garde=()=>{try{localStorage.setItem(D.cle,JSON.stringify(S))}catch{}},faits=i=>(S[i]||[]).length,fini=i=>faits(i)>=D.t[i],compte=(p,t)=>window.goatcounter?.count?.({path:p,title:t,event:true});
const avance=()=>{const n=D.t.filter((_,i)=>i&&fini(i)).length;$('#av').textContent=n+' sur '+(D.t.length-1)+(n>1?' terminés':' terminé');return n};
// La barre sous le titre : les étapes du lab ouvert, ou les labs du parcours.
const fil=document.createElement('div');fil.className='fil';fil.setAttribute('role','progressbar');fil.setAttribute('aria-valuemin',0);fil.innerHTML='<i></i>'.repeat(D.i==null?D.t.length-1:D.t[D.i]);$('.barre').append(fil);
const remplis=()=>{const v=D.i==null?D.t.slice(1).map((t,k)=>faits(k+1)/t):[...fil.children].map((_,k)=>(S[D.i]||[]).includes(k)?1:0),n=v.filter(x=>x>=1).length;[...fil.children].forEach((e,k)=>e.style.setProperty('--p',Math.min(1,v[k])));fil.setAttribute('aria-valuemax',v.length);fil.setAttribute('aria-valuenow',n);fil.setAttribute('aria-label',D.i==null?'Labs terminés':'Étapes terminées');const h=$('.plan h2');if(h)h.textContent=n?n+(n>1?' étapes':' étape')+' sur '+v.length:v.length+' étapes'};
requestAnimationFrame(()=>requestAnimationFrame(remplis));
const vieux=location.hash.match(/^#lab-(\d+)$/);
if(D.i==null&&vieux&&D.t[+vieux[1]])location.replace('lab-'+vieux[1]+'/');
const n=avance();
if(D.i==null){ // le site du parcours : chaque lab terminé allume son objet
 const p=$('.piece');
 D.z.forEach((z,k)=>{if(!fini(k+1))return;const f=document.createElement('i'),[g,h,d,b]=z;f.style.backgroundImage=`url(${p.dataset.jour})`;const m=(a,x,y)=>`linear-gradient(${a},transparent ${x-1.2}%,#000 ${x}%,#000 ${y}%,transparent ${y+1.2}%)`;f.style.maskImage=f.style.webkitMaskImage=m('90deg',g,d)+','+m('180deg',h,b);p.append(f)});
 $$('.labs li').forEach(l=>{const i=+l.dataset.i;if(fini(i)){l.className='fait';$('.d',l).textContent='Terminé';const o=$('.objet',l);if(i)o.style.backgroundImage=`url(${p.dataset.jour})`}else if(faits(i)){$('.d',l).textContent=faits(i)+(faits(i)>1?' étapes':' étape')+' sur '+D.t[i];$('.d',l).insertAdjacentHTML('beforeend',`<span class="mini"><i style="width:${faits(i)/D.t[i]*100}%"></i></span>`)}});
 const a=$('#aller'),s=D.t.findIndex((_,i)=>!fini(i)&&(i||!n));
 if(n===D.t.length-1){a.textContent='Revoir le dernier lab';a.href='lab-'+n+'/'}else if(D.t.some((_,i)=>faits(i))){a.textContent='Reprendre au lab '+s;a.href='lab-'+s+'/'}
 $('#ou').textContent=n?`${n} sur ${D.t.length-1} ${n>1?'sont allumés':'est allumé'}. Ta progression reste dans ce navigateur.`:'Pour l’instant, tout est éteint.';
}else lab(D.i);
function lab(i){
 const cases=$$('.fini input'),o=$('.grand'),nuit=o.getAttribute('src');
 const peins=neuf=>{const c=S[i]||[];$$('.plan li').forEach((l,k)=>l.classList.toggle('ok',c.includes(k)));const f=fini(i);$('.gagne').classList.toggle('on',f);if(i)o.src=f?o.dataset.jour:nuit;o.classList.toggle('jour',!!(f&&neuf&&i));if(i&&f)sonde();const u=$('.gagne p');if(i&&f&&u)u.innerHTML=D.t.every((_,k)=>!k||fini(k))?(i===D.t.length-1?'Toute la pièce est allumée.':`Toute la pièce est allumée. Ton attestation t’attend à la fin du <a href="../lab-${D.t.length-1}/#attestation">lab ${D.t.length-1}</a>.`):'Son objet est allumé dans la pièce. Passe au suivant.';window.poseAttestation?.()};
 cases.forEach((x,k)=>{x.checked=(S[i]||[]).includes(k);x.onchange=()=>{S[i]=cases.map((y,j)=>y.checked?j:-1).filter(j=>j>=0);garde();avance();remplis();peins(x.checked);if(x.checked&&fini(i))compte(D.dossier+'-termine-'+i,D.dossier+' terminé '+i)}});peins();
 if(D.f)$$('.e').forEach((e,k)=>aide(e,i,k));
 let fin=0,reste=D.d*6e4,tic=null;const e=$('#temps'),h=()=>{const s=Math.max(0,Math.round((fin-Date.now())/1000));e.textContent=s?[s/3600,s/60%60,s%60].map(x=>String(Math.floor(x)).padStart(2,'0')).join(':'):'Temps écoulé';if(!s){clearInterval(tic);tic=null}};
 $('#lance').onclick=b=>{if(tic){clearInterval(tic);tic=null;reste=fin-Date.now();b.target.textContent='Reprendre'}else{fin=Date.now()+(reste>0?reste:D.d*6e4);tic=setInterval(h,500);h();b.target.textContent='Pause'}};
 const m=$('#mode');if(m){const v=()=>{$('#etapes').classList.toggle('seul',!!S.seul);m.textContent=S.seul?'Montrer les étapes':'Cacher les étapes'};v();m.onclick=()=>{S.seul=!S.seul;garde();v()}}
}
// « Je suis bloqué » : ouvre l'astuce de l'étape, puis permet d'écrire à Jorel. Rien ne part sans le bouton Envoyer.
function aide(e,i,k){
 const b=document.createElement('button');b.type='button';b.className='bloque';b.textContent='Je suis bloqué';b.setAttribute('aria-expanded','false');$('.fini',e).after(b);let z=null;
 b.onclick=()=>{const d=$('details',e);
  if(z){z.hidden=!z.hidden;b.setAttribute('aria-expanded',String(!z.hidden));return}
  compte('bloque-'+D.dossier+'-'+i+'-'+(k+1),'bloqué '+D.dossier+' lab '+i+' étape '+(k+1));if(d)d.open=true;
  z=document.createElement('form');z.className='aide';z.noValidate=true;const n='a'+i+'-'+k;
  z.innerHTML=`<p>${d?'<b>Regarde d’abord l’astuce ci-dessus.</b> Toujours bloqué ? Écris ce que tu vois.':'<b>Écris ce que tu vois.</b> Le numéro du lab et de l’étape part avec ton message.'}</p><label for="${n}m">Le message d’erreur, ou ce qui ne se passe pas</label><textarea id="${n}m" maxlength="1500" required></textarea><label for="${n}c">Ton mail, si tu veux une réponse <small>(facultatif)</small></label><input id="${n}c" type="email" maxlength="120" autocomplete="email"><div class="rang"><button>Envoyer</button></div><p class="err" role="alert"></p><p class="note">Ton message passe par Web3Forms, qui l’envoie dans ma boîte mail et peut en garder une copie jusqu’à trois ans. N’y mets ni vrai mot de passe, ni donnée d’une entreprise.</p>`;
  b.after(z);b.setAttribute('aria-expanded','true');$('textarea',z).focus();
  z.onsubmit=async v=>{v.preventDefault();const t=$('textarea',z),m=$('input',z),r=$('.err',z),o=$('.rang button',z);r.textContent='';if(!t.value.trim()){r.textContent='Écris au moins une phrase.';t.focus();return}if(!m.checkValidity()){r.textContent='Ce mail n’a pas l’air complet.';m.focus();return}
   o.disabled=true;o.textContent='Envoi…';try{const q=await fetch('https://api.web3forms.com/submit',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({access_key:D.f,from_name:'INSIDE IAM',subject:'Bloqué : '+D.p+', lab '+i+', étape '+(k+1),etape:$('h2',e).textContent.replace(/^\d+\./,'').trim(),message:t.value.trim(),page:location.origin+location.pathname+'#etape-'+(k+1),...(m.value?{email:m.value,replyto:m.value}:{})})}),j=await q.json();if(!q.ok||!j.success)throw 0;
    const s=document.createElement('p');s.className='aide';s.setAttribute('role','status');s.innerHTML='<b>Message envoyé.</b> '+(m.value?'La réponse arrivera par mail.':'Il servira à améliorer cette étape.');z.replaceWith(s);b.remove()}
   catch{o.disabled=false;o.textContent='Envoyer';r.textContent='L’envoi n’a pas marché. Ton texte est toujours là : réessaie dans un instant.'}}}}
// Cinq questions facultatives, une seule fois. Chaque réponse part comme un clic anonyme, sans nom ni mail.
function sonde(){
 const Q=[['metier','Ton métier aujourd’hui',['Étudiant','Support','Admin système','Consultant IAM','Développeur','Autre']],['niveau','Ton niveau en IAM',['Je débute','1 à 3 ans','Plus de 3 ans']],['but','Pourquoi tu es ici',['Apprendre','Changer de métier','Préparer un entretien','Former une équipe']],['source','Comment tu as connu le site',['LinkedIn','Un ami ou collègue','École','Google','Autre']],['envie','Les prochains labs que tu veux',['Relier deux entreprises','Terraform','Droits fins dans une appli','Keycloak en production','Cloud'],1]];
 let vu=false;try{vu=!!localStorage.getItem('inside-iam-questions')}catch{}
 const z=$('#sondage');if(!z||vu||z.firstChild)return;
 z.innerHTML=`<form class="sondage"><h2>Cinq questions, si tu veux</h2><p>Elles m’aident à choisir les prochains labs. Tes réponses sont anonymes : ni nom, ni mail.</p>${Q.map(([k,t,r,m])=>`<fieldset><legend>${t}</legend><div class="choix">${r.map((x,j)=>`<label><input type="${m?'checkbox':'radio'}" name="${k}" value="${j}"><span>${x}</span></label>`).join('')}</div></fieldset>`).join('')}<div class="rang"><button>Envoyer</button><button type="button" class="clair">Passer</button></div></form>`;
 const clos=m=>{try{localStorage.setItem('inside-iam-questions','1')}catch{}z.innerHTML=m?`<p role="status" style="font-weight:600">${m}</p>`:'<!-- -->'};
 $('.clair',z).onclick=()=>clos('');
 $('form',z).onsubmit=e=>{e.preventDefault();const r=$$('input:checked',z).map(x=>[x.name,Q.find(q=>q[0]===x.name),+x.value]);r.forEach(([k,q,j],n)=>setTimeout(()=>compte('reponse-'+k+'-'+q[2][j].normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-'),q[1]+' : '+q[2][j]),n*400));clos(r.length?'Merci, c’est noté.':'')};
}
document.addEventListener('click',async e=>{if(e.target.closest('a[href*="codespaces.new"]'))compte('clic-codespaces','clic-codespaces');const b=e.target.closest('[data-copie]');if(!b)return;const p=b.previousElementSibling;try{await navigator.clipboard.writeText(p.textContent);b.textContent='Copié'}catch{getSelection().selectAllChildren(p);b.textContent='Sélectionné'}setTimeout(()=>b.textContent='Copier',1800)});
