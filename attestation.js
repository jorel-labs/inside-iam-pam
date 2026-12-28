// L'attestation : elle existe seulement à la fin du dernier lab, quand tout le parcours est terminé. Le nom reste dans le navigateur.
{const A=D.a,i=s=>document.getElementById(s),z=i('attestation');let pret=false;
const nom=()=>i('n').value.trim().replace(/\s+/g,' ');let x;
const G='"Space Grotesk",sans-serif',I='Inter,sans-serif';
function mot(t,a,b,f,c,al='left'){x.font=f;x.fillStyle=c;x.textAlign=al;x.fillText(t,a,b)}
function dessine(){
 const d=A,tot=d.n,ok=true,n=tot;
 x.fillStyle='#fffaf0';x.fillRect(0,0,2000,1414);
 x.fillStyle=A.encre;x.fillRect(0,0,560,1414);
 // La clé : l’anneau porte autant de crans que de labs terminés.
 const cx=280,cy=330;x.strokeStyle='#f6cf55';x.lineWidth=26;x.beginPath();x.arc(cx,cy,104,0,7);x.stroke();
 for(let i=0;i<tot;i++){const a=Math.PI*(.5+.2+1.6*i/(tot-1));x.fillStyle=ok||i<n?'#f6cf55':'#fff';x.beginPath();x.arc(cx+158*Math.cos(a),cy+158*Math.sin(a),13,0,7);x.fill()}
 x.fillStyle='#f6cf55';x.fillRect(cx-13,cy+185,26,330);x.fillRect(cx+13,cy+400,70,26);x.fillRect(cx+13,cy+462,48,26);
 mot(String(tot),cx,cy+38,'700 112px '+G,'#fff','center');
 mot('INSIDE IAM',cx,1180,'700 42px '+G,'#fff','center');mot('jorel-labs.github.io',cx,1240,'400 29px '+I,'#fff','center');mot(A.site.split('.io')[1].replace(/\/$/,''),cx,1280,'400 29px '+I,'#fff','center');
 const g=680;
 mot('Attestation de pratique',g,196,'700 50px '+G,A.encre);
 let t=104;const N=nom()||'Ton nom ici';do{x.font=`700 ${t}px ${G}`;t-=4}while(x.measureText(N).width>1200&&t>40);
 mot(N,g,360,x.font,nom()?'#2a1d18':'#b8a98c');
 mot(`a terminé les ${tot} labs guidés sur ${d.sujet},`,g,456,'400 38px '+I,'#2a1d18');
 mot(`environ ${d.heures} heures de pratique avec ${d.outils}.`,g,514,'400 38px '+I,'#2a1d18');
 x.fillStyle='#cdbf9f';x.fillRect(g,590,1200,3);
 mot('Ce qui a été pratiqué',g,672,'700 36px '+G,'#2a1d18');
 d.savoirs.forEach((s,i)=>{const y=748+i*70;x.strokeStyle=A.encre;x.lineWidth=7;x.beginPath();x.moveTo(g+2,y-13);x.lineTo(g+14,y-1);x.lineTo(g+36,y-27);x.stroke();mot(s,g+62,y,'400 37px '+I,'#2a1d18')});
 x.fillStyle='#cdbf9f';x.fillRect(g,1064,1200,3);
 mot(ok?new Date().toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'}).replace(/^1 /,'1er '):'Date de fin du parcours',g,1140,'600 36px '+I,'#2a1d18');
 mot('Jorel, auteur des labs',1880,1140,'600 36px '+I,'#2a1d18','right');
 mot('Exercices faits en autonomie sur un labo aux données fictives.',g,1254,'400 27px '+I,'#5d4c40');mot('Attestation déclarative : ni certification, ni diplôme.',g,1294,'400 27px '+I,'#5d4c40');
 i('png').disabled=i('lk').disabled=!nom();
}
window.poseAttestation=()=>{
 const reste=D.t.map((_,k)=>k).filter(k=>k&&!fini(k));
 if(reste.length){z.innerHTML=fini(D.i)?`<p class="manque">Pour finir le parcours, il te reste ${reste.length>1?'les labs':'le lab'} ${reste.map(k=>`<a href="../lab-${k}/">${k}</a>`).join(', ')}.</p>`:'';pret=false;return}
 if(pret)return;pret=true;
 z.innerHTML=`<section class="attestation"><h2>Parcours terminé. Voici ton attestation</h2><p>Écris ton nom, puis télécharge l’image. Ton nom n’est jamais envoyé.</p><label for="n">Prénom et nom</label><input id="n" maxlength="48" autocomplete="off" placeholder="Awa Exemple"><canvas id="c" width="2000" height="1414" role="img" aria-label="Ton attestation"></canvas><div class="rang"><button id="png">Télécharger l’image</button><button id="lk" class="clair">Préparer mon post LinkedIn</button></div><div id="post" hidden><h3>Ton post</h3><p>Change ce que tu veux, puis ajoute l’image.</p><textarea id="t" aria-label="Texte du post"></textarea><div class="rang"><button id="cp">Copier le texte</button><a class="b clair" target="_blank" rel="noopener" href="https://www.linkedin.com/feed/?shareActive=true">Ouvrir LinkedIn</a></div></div><p class="petit">Elle dit que tu as fait les exercices jusqu’au bout, d’après les étapes cochées ici. Ce n’est ni une certification, ni un diplôme.</p></section>`;
 x=i('c').getContext('2d');i('n').oninput=dessine;
 i('png').onclick=()=>i('c').toBlob(b=>{const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='attestation-'+D.dossier+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5e3);compte('attestation-'+D.dossier,'attestation téléchargée')});
 i('lk').onclick=()=>{i('t').value=`J’ai terminé les ${A.n} labs guidés d’INSIDE IAM sur ${A.sujet}.\n\nCe que j’ai pratiqué avec ${A.outils} :\n${A.savoirs.map(s=>'- '+s).join('\n')}\n\nLe lab qui m’a le plus appris : (écris ici lequel, et pourquoi)\n\nC’est en français, et ça s’ouvre dans le navigateur : ${A.site}`;i('post').hidden=false;i('t').focus()};
 i('cp').onclick=async()=>{try{await navigator.clipboard.writeText(i('t').value);i('cp').textContent='Copié'}catch{i('t').select()}setTimeout(()=>i('cp').textContent='Copier le texte',1800)};
 dessine();document.fonts.load('700 50px "Space Grotesk"').then(()=>Promise.all([document.fonts.load('400 38px Inter'),document.fonts.load('600 36px Inter')])).then(dessine,()=>{});
};poseAttestation()}
