// Montagem em 3D dos produtos + madeiras em volta do vídeo da fábrica.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/* ---------- Materiais compartilhados ---------- */
function texturaMadeira(base,veio,seed){
  const c=document.createElement('canvas'); c.width=512; c.height=64;
  const g=c.getContext('2d'); g.fillStyle=base; g.fillRect(0,0,512,64);
  let s=seed; const rnd=()=>(s=(s*9301+49297)%233280)/233280;
  for(let i=0;i<26;i++){
    const y0=rnd()*64, amp=1+rnd()*4, f=0.004+rnd()*0.012, ph=rnd()*6;
    g.strokeStyle=veio; g.globalAlpha=0.12+rnd()*0.22; g.lineWidth=0.6+rnd()*1.6; g.beginPath();
    for(let x=0;x<=512;x+=8){const y=y0+Math.sin(x*f+ph)*amp+Math.sin(x*f*3.1)*amp*0.3; x?g.lineTo(x,y):g.moveTo(x,y)}
    g.stroke();
  }
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=4; return t;
}
function texturaTopo(base,veio){ // anéis da madeira, para as bolachas
  const c=document.createElement('canvas'); c.width=c.height=256; const g=c.getContext('2d');
  g.fillStyle=base; g.fillRect(0,0,256,256); g.strokeStyle=veio;
  let s=5; const rnd=()=>(s=(s*9301+49297)%233280)/233280;
  for(let r=4;r<128;r+=5+rnd()*5){g.globalAlpha=.15+rnd()*.25;g.lineWidth=1+rnd()*1.5;g.beginPath();g.ellipse(128,128,r,r*0.97,0,0,7);g.stroke()}
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t;
}
const mad=(b,v,s,r=.7)=>new THREE.MeshStandardMaterial({map:texturaMadeira(b,v,s),roughness:r});
const M={
  pinus:[mad('#E3C696','#A97E4C',11),mad('#DDBB86','#9C7142',23),mad('#E8CFA3','#B08654',37)],
  euca:[mad('#B98256','#7A4E2C',51),mad('#C6905F','#83552F',67)],
  topoPinus:new THREE.MeshStandardMaterial({map:texturaTopo('#E6C99A','#B48A57'),roughness:.8}),
  folha:new THREE.MeshStandardMaterial({color:0x5E7F4E,roughness:.85,flatShading:true}),
  folha2:new THREE.MeshStandardMaterial({color:0x7C9A5E,roughness:.85,flatShading:true}),
  terra:new THREE.MeshStandardMaterial({color:0x4A3626,roughness:1}),
  metal:new THREE.MeshStandardMaterial({color:0x2B2E2A,roughness:.4,metalness:.6}),
  borracha:new THREE.MeshStandardMaterial({color:0x1D1F1C,roughness:.9}),
  parede:new THREE.MeshStandardMaterial({color:0xEDE6DA,roughness:.95}),
  piso:mad('#CDB590','#9F8460',91,.8),
  tecido:new THREE.MeshStandardMaterial({color:0xD9D5CC,roughness:1}),
  almofada:new THREE.MeshStandardMaterial({color:0xBFC6B4,roughness:1}),
  vidro:new THREE.MeshPhysicalMaterial({color:0x1F3A24,roughness:.15,clearcoat:1}),
  rotulo:new THREE.MeshStandardMaterial({color:0xF2EBDD,roughness:.8}),
  laco:new THREE.MeshStandardMaterial({color:0x2F5A36,roughness:.5}),
};
const pin=i=>M.pinus[((i%3)+3)%3];
// peça de madeira: comprimento no eixo X (assim o veio acompanha a ripa)
function peca(comp,alt,esp,mat){const m=new THREE.Mesh(new THREE.BoxGeometry(comp,alt,esp),mat);m.castShadow=m.receiveShadow=true;return m}
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const suave=t=>t*t*(3-2*t);
const saida=t=>1-Math.pow(1-t,3);
// confere a cada quadro se o canvas está na tela e se mudou de tamanho
function naTela(c){const b=c.getBoundingClientRect();return b.bottom>0&&b.top<innerHeight&&b.width>0}
function ajustar(r,cam,c){const w=c.clientWidth,h=c.clientHeight;if(!w||!h)return;const d=r.getSize(new THREE.Vector2());if(d.x!==w||d.y!==h){r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}}
const reduzir=matchMedia('(prefers-reduced-motion: reduce)').matches;
let semente=17; const aleat=()=>(semente=(semente*16807)%2147483647)/2147483647;

function luzes(cena,sombra){
  cena.add(new THREE.HemisphereLight(0xfff4e4,0x50604a,0.8));
  const sol=new THREE.DirectionalLight(0xffe6c4,2.4); sol.position.set(5,9,6);
  if(sombra){sol.castShadow=true;sol.shadow.mapSize.set(1024,1024);const c=sol.shadow.camera;c.left=c.bottom=-8;c.right=c.top=8;c.near=1;c.far=30;sol.shadow.bias=-0.0006;sol.shadow.radius=4}
  cena.add(sol);
  const contra=new THREE.DirectionalLight(0xc9d6bd,0.9); contra.position.set(-6,4,-5); cena.add(contra);
}

/* =====================================================================
   1) MONTAGEM EM 3D — cada produto é montado por etapas
   ===================================================================== */
class Montagem{
  constructor(){this.grupo=new THREE.Group();this.partes=[]}
  // etapa: em qual passo a peça entra · de: de onde ela vem · atraso: 0–0,7 dentro do passo
  add(obj,pos,etapa,{de=V(0,3,0),atraso=0,cresce=false,rot=null}={}){
    obj.position.copy(pos); if(rot) obj.rotation.set(...rot);
    obj.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
    this.grupo.add(obj);
    this.partes.push({obj,fim:pos.clone(),de,etapa,atraso,cresce});
    return obj;
  }
  atualizar(p){
    for(const x of this.partes){
      const t=Math.min(1,Math.max(0,(p-x.etapa-x.atraso)/0.3));
      x.obj.visible=t>0.001;
      const e=saida(t);
      x.obj.position.copy(x.fim).addScaledVector(x.de,1-e);
      if(x.cresce) x.obj.scale.setScalar(Math.max(0.001,e));
    }
  }
}
function planta(raio=1,alt=1.2,cor=0){
  const g=new THREE.Group(), n=7;
  for(let i=0;i<n;i++){
    const r=raio*(0.38+aleat()*0.25);
    const m=new THREE.Mesh(new THREE.IcosahedronGeometry(r,1),(i+cor)%2?M.folha:M.folha2);
    const a=i/n*Math.PI*2, d=i?raio*0.45:0;
    m.position.set(Math.cos(a)*d,alt*(0.35+aleat()*0.5)+(i?0:alt*0.35),Math.sin(a)*d);
    m.scale.y=1.15; g.add(m);
  }
  return g;
}
function rodizio(){
  const g=new THREE.Group();
  const placa=new THREE.Mesh(new THREE.BoxGeometry(0.34,0.06,0.34),M.metal); placa.position.y=0.44; g.add(placa);
  const garfo=new THREE.Mesh(new THREE.BoxGeometry(0.22,0.22,0.2),M.metal); garfo.position.y=0.3; g.add(garfo);
  const roda=new THREE.Mesh(new THREE.CylinderGeometry(0.17,0.17,0.13,20),M.borracha); roda.rotation.x=Math.PI/2; roda.position.y=0.17; g.add(roda);
  return g;
}

const MODELOS={
  cachepot:{
    nome:'Cachepot ripado com rodízios', tipo:'Jardim · pinus', preco:140.90,
    desc:'Vaso de chão em ripas de pinus, com rodízios para mudar as plantas de lugar sem esforço. 35 × 35 × 37 cm.',
    url:'cachepot-vaso-de-madeira-de-pinus-vazado-com-rodas-decoracao-de-jardim-35x35x37cm/',
    etapas:['Base de pinus','Rodízios','Colunas de canto','Ripas laterais','Planta no lugar'],
    cam:{dist:15.5,alvo:2.7},
    montar(m){
      m.add(peca(3.3,0.16,3.3,pin(0)),V(0,0.55,0),0,{de:V(0,-1.2,0)});
      const cantos=[[-1,-1],[1,-1],[-1,1],[1,1]];
      cantos.forEach(([a,b],i)=>m.add(rodizio(),V(a*1.35,0,b*1.35),1,{de:V(a*1.5,-0.6,b*1.5),atraso:i*0.12}));
      cantos.forEach(([a,b],i)=>m.add(peca(3.3,0.28,0.28,pin(1)),V(a*1.6,2.28,b*1.6),2,{de:V(0,3.5,0),atraso:i*0.1,rot:[0,0,Math.PI/2]}));
      for(let n=0;n<6;n++) for(let l=0;l<4;l++){
        const a=l*Math.PI/2, dir=V(Math.sin(a),0,Math.cos(a));
        m.add(peca(3.5,0.4,0.1,pin(n+l)),V(dir.x*1.75,0.95+n*0.55,dir.z*1.75),3,{de:dir.clone().multiplyScalar(3),atraso:n*0.1+l*0.02,rot:[0,a,0]});
      }
      m.add(new THREE.Mesh(new THREE.CylinderGeometry(1.5,1.5,0.12,24),M.terra),V(0,3.65,0),4,{de:V(0,0,0),cresce:true});
      m.add(planta(1.5,1.8),V(0,3.6,0),4,{de:V(0,0,0),cresce:true,atraso:0.25});
    }
  },
  painel:{
    nome:'Painel ripado na parede', tipo:'Ripas e painéis · pinus', preco:49.90,
    desc:'Ripas de pinus 2 × 1 cm aplicadas sobre a placa de base: o revestimento que muda a cara da sala, como nas inspirações do Pinterest da Repac.',
    url:'40-ripas-de-madeira-pinus-2x1-cm-kit-para-painel-ripado-e-artesanato-0gzu7/',
    etapas:['Parede e piso','Placa de base','Ripas, uma a uma','Ambiente pronto'],
    cam:{dist:19.5,alvo:2.5},
    montar(m){
      m.add(new THREE.Mesh(new THREE.BoxGeometry(10,5.6,0.2),M.parede),V(0,2.8,-0.7),0,{de:V(0,-6,0)});
      m.add(peca(10,0.1,4.4,M.piso),V(0,-0.05,1.3),0,{de:V(0,-1,0),atraso:.15});
      m.add(peca(5.6,4.8,0.08,pin(2)),V(0,2.75,-0.55),1,{de:V(0,0,2.5)});
      for(let i=0;i<19;i++) m.add(peca(4.8,0.2,0.13,pin(i)),V(-2.7+i*0.3,2.75,-0.44),2,{de:V(0,0,3),atraso:i*0.035,rot:[0,0,Math.PI/2]});
      const sofa=new THREE.Group();
      const ass=new THREE.Mesh(new THREE.BoxGeometry(4.2,0.55,1.5),M.tecido); ass.position.y=0.62; sofa.add(ass);
      const enc=new THREE.Mesh(new THREE.BoxGeometry(4.2,1.05,0.38),M.tecido); enc.position.set(0,1.3,-0.56); sofa.add(enc);
      [-1,1].forEach(s=>{const b=new THREE.Mesh(new THREE.BoxGeometry(0.34,0.8,1.5),M.tecido);b.position.set(s*2.27,0.86,0);sofa.add(b)});
      [-1.2,0,1.2].forEach(x=>{const a=new THREE.Mesh(new THREE.BoxGeometry(0.95,0.75,0.25),M.almofada);a.position.set(x*0.9,1.2,-0.25);a.rotation.x=-0.15;sofa.add(a)});
      [[-1.9,-.6],[1.9,-.6],[-1.9,.6],[1.9,.6]].forEach(([x,z])=>{const p=peca(0.35,0.08,0.08,pin(1));p.rotation.z=Math.PI/2;p.position.set(x,0.17,z);sofa.add(p)});
      m.add(sofa,V(-0.6,0,0.8),3,{de:V(0,0,4)});
      const vaso=new THREE.Group();
      for(let l=0;l<4;l++){const a=l*Math.PI/2;const r=peca(0.9,1,0.08,pin(l));r.rotation.y=a;r.position.set(Math.sin(a)*0.45,0.5,Math.cos(a)*0.45);vaso.add(r)}
      const pl=planta(0.7,1.4,1); pl.position.y=0.9; vaso.add(pl);
      m.add(vaso,V(3.4,0,0.4),3,{de:V(0,0,0),cresce:true,atraso:.3});
    }
  },
  jardim:{
    nome:'Jardim vertical com 3 cachepots', tipo:'Jardim vertical · pinus', preco:69.90,
    desc:'Treliça de pinus 50 × 50 cm com três cachepots encaixados. Vai na parede da varanda, da cozinha ou do jardim.',
    url:'painel-trelica-jardim-vertical-de-madeira-com-3-cachepots-50x50cm-pewwq/',
    etapas:['Estrutura','Ripas da treliça','Cachepots encaixados','Plantas'],
    cam:{dist:16,alvo:2.7},
    montar(m){
      [-1,1].forEach((s,i)=>m.add(peca(5.2,0.32,0.16,pin(1)),V(s*2.2,2.6,-0.1),0,{de:V(0,5,0),atraso:i*.15,rot:[0,0,Math.PI/2]}));
      for(let i=0;i<7;i++) m.add(peca(5.1,0.38,0.12,pin(i)),V(0,0.4+i*0.72,0.05),1,{de:V(i%2?6:-6,0,0),atraso:i*0.07});
      const cache=i=>{const g=new THREE.Group();
        const f=peca(1.3,0.08,0.85,pin(i)); f.position.y=0.04; g.add(f);
        for(let n=0;n<3;n++){
          [.42,-.42].forEach(z=>{const r=peca(1.3,0.24,0.06,pin(n+i));r.position.set(0,0.18+n*0.3,z);g.add(r)});
          [-1,1].forEach(s=>{const r=peca(0.85,0.24,0.06,pin(n));r.rotation.y=Math.PI/2;r.position.set(s*0.62,0.18+n*0.3,0);g.add(r)});
        }
        return g};
      const lugares=[[-1.25,3.2],[1.25,3.2],[0,1.25]];
      lugares.forEach(([x,y],i)=>m.add(cache(i),V(x,y,0.6),2,{de:V(0,0,3.5),atraso:i*0.15}));
      lugares.forEach(([x,y],i)=>{
        const g=planta(0.6,0.9,i);
        for(let k=0;k<4;k++){const f=new THREE.Mesh(new THREE.IcosahedronGeometry(0.16,0),k%2?M.folha:M.folha2);f.position.set(-0.4+k*0.27,-0.3-(k%2)*0.35,0.45);g.add(f)}
        m.add(g,V(x,y+0.6,0.6),3,{de:V(0,0,0),cresce:true,atraso:i*0.15});
      });
    }
  },
  vinho:{
    nome:'Caixa de vinho com tampa deslizante', tipo:'Presentes · pinus', preco:52.90,
    desc:'Caixa de pinus para uma garrafa, com tampa que desliza no trilho. Presente pronto, com acabamento lixado.',
    url:'caixa-para-2-vinhos1/',
    etapas:['Fundo e laterais','Garrafa','Tampa deslizante','Laço de presente'],
    cam:{dist:13,alvo:2.3},
    montar(m){
      m.add(peca(1.5,0.12,1.5,pin(0)),V(0,0.06,0),0,{de:V(0,-1,0)});
      m.add(peca(1.5,4.1,0.1,pin(1)),V(0,2.17,-0.7),0,{de:V(0,0,-2.5),atraso:.1});
      [-1,1].forEach((s,i)=>m.add(peca(1.3,4.1,0.1,pin(2)),V(s*0.7,2.17,0),0,{de:V(s*2.5,0,0),atraso:.2+i*.1,rot:[0,Math.PI/2,0]}));
      m.add(peca(1.5,0.12,1.5,pin(1)),V(0,4.28,0),0,{de:V(0,2,0),atraso:.45});
      const gar=new THREE.Group();
      const corpo=new THREE.Mesh(new THREE.CylinderGeometry(0.48,0.48,2.3,32),M.vidro); corpo.position.y=1.25; gar.add(corpo);
      const omb=new THREE.Mesh(new THREE.CylinderGeometry(0.17,0.48,0.5,32),M.vidro); omb.position.y=2.65; gar.add(omb);
      const gargalo=new THREE.Mesh(new THREE.CylinderGeometry(0.16,0.17,0.85,24),M.vidro); gargalo.position.y=3.3; gar.add(gargalo);
      const rot=new THREE.Mesh(new THREE.CylinderGeometry(0.49,0.49,0.9,32),M.rotulo); rot.position.y=1.2; gar.add(rot);
      m.add(gar,V(0,0.12,0),1,{de:V(0,6,0)});
      m.add(peca(1.36,4.0,0.08,pin(0)),V(0,2.17,0.72),2,{de:V(0,4.6,0)});
      m.add(new THREE.Mesh(new THREE.BoxGeometry(1.56,0.22,1.56),M.laco),V(0,3.3,0),3,{de:V(0,0,0),cresce:true});
      [-1,1].forEach((s,i)=>m.add(new THREE.Mesh(new THREE.TorusGeometry(0.32,0.09,12,28),M.laco),V(s*0.28,3.55,0.82),3,{de:V(0,0,0),cresce:true,atraso:.15+i*.08,rot:[0,0,s*0.6]}));
    }
  }
};

(function montagem(){
  const canvas=document.getElementById('montagem-3d'); if(!canvas) return;
  let r; try{ r=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true}); }catch(e){ return; }
  r.setPixelRatio(Math.min(devicePixelRatio,2)); r.outputColorSpace=THREE.SRGBColorSpace;
  r.toneMapping=THREE.ACESFilmicToneMapping; r.shadowMap.enabled=true; r.shadowMap.type=THREE.PCFSoftShadowMap;
  const cena=new THREE.Scene();
  cena.environment=new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(),0.04).texture;
  luzes(cena,true);
  const chao=new THREE.Mesh(new THREE.CircleGeometry(9,48),new THREE.ShadowMaterial({opacity:.16}));
  chao.rotation.x=-Math.PI/2; chao.receiveShadow=true; cena.add(chao);
  const cam=new THREE.PerspectiveCamera(35,1,0.1,100); cam.position.set(7,6,9);
  const ctl=new OrbitControls(cam,canvas);
  ctl.enableDamping=true; ctl.enablePan=false; ctl.enableZoom=false;
  ctl.autoRotate=!reduzir; ctl.autoRotateSpeed=0.9;
  ctl.minPolarAngle=0.35; ctl.maxPolarAngle=1.45;
  let volta; ctl.addEventListener('start',()=>{ctl.autoRotate=false;clearTimeout(volta)});
  ctl.addEventListener('end',()=>{volta=setTimeout(()=>ctl.autoRotate=!reduzir,4000)});

  const $=id=>document.getElementById(id);
  const brl=v=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
  let atual=null, mont=null, p=0, alvo=0, camAlvo={dist:12,alvo:2.4}, ultimo='';
  function abrir(nome){
    const def=MODELOS[nome]; if(!def) return;
    if(mont) cena.remove(mont.grupo);
    mont=new Montagem(); def.montar(mont); cena.add(mont.grupo);
    atual=def; p=0; alvo=def.etapas.length; camAlvo=def.cam; ultimo='';
    document.querySelectorAll('.aba3d').forEach(b=>b.classList.toggle('ativa',b.dataset.m===nome));
    $('m-tipo').textContent=def.tipo; $('m-nome').textContent=def.nome; $('m-desc').textContent=def.desc;
    $('m-preco').innerHTML=`<strong>${brl(def.preco)}</strong>${brl(def.preco*.95)} no Pix`;
    $('m-comprar').href='https://www.repacmadeiras.com.br/produtos/'+def.url;
    $('m-passos').innerHTML=def.etapas.map((e,i)=>`<li class="passo" data-i="${i}">${e}</li>`).join('');
  }
  window.abrirMontagem=abrir;
  $('abas3d').addEventListener('click',e=>{const b=e.target.closest('.aba3d'); if(b) abrir(b.dataset.m)});
  // tocar numa etapa: volta (ou avança) a montagem até ela
  $('m-passos').addEventListener('click',e=>{const li=e.target.closest('.passo'); if(!li) return; const i=+li.dataset.i; p=Math.min(p,i); alvo=i+1});
  $('m-replay').addEventListener('click',()=>{p=0; alvo=atual.etapas.length});
  abrir('cachepot');

  // a montagem recomeça cada vez que a área volta para a tela
  let visivel=false;
  const relogio=new THREE.Clock();
  function quadro(){
    requestAnimationFrame(quadro);
    const dt=Math.min(0.25,relogio.getDelta());
    const agora=naTela(canvas);
    if(agora&&!visivel&&p>=alvo) p=0;
    visivel=agora;
    if(!visivel) return;
    ajustar(r,cam,canvas);
    if(p<alvo) p=Math.min(alvo,p+dt*(reduzir?99:0.9));   // ~1,1 s por etapa
    mont.atualizar(p);
    ctl.target.y+=(camAlvo.alvo-ctl.target.y)*0.06;     // câmera se ajusta ao tamanho da peça
    const d=cam.position.distanceTo(ctl.target);
    cam.position.sub(ctl.target).setLength(d+(camAlvo.dist-d)*0.06).add(ctl.target);
    ctl.update();
    const n=atual.etapas.length, passo=Math.max(0,Math.min(n-1,Math.ceil(p)-1));
    const chave=passo+'|'+(p>=alvo)+'|'+Math.floor(p);
    if(chave!==ultimo){
      ultimo=chave;
      document.querySelectorAll('.passo').forEach((li,i)=>{li.classList.toggle('feito',i<Math.floor(p));li.classList.toggle('atual',i===passo&&p<alvo)});
      $('m-etapa').textContent=p>=n?'Peça pronta':`Etapa ${passo+1} · ${atual.etapas[passo]}`;
    }
    r.render(cena,cam);
  }
  quadro();
})();

/* =====================================================================
   2) MADEIRAS EM VOLTA DO VÍDEO — mudam de forma conforme a fala
   0 soltas · 1 pilhas de pinus e eucalipto (como no estoque do vídeo)
   2 anel girando (portfólio) · 3 caixote montado (sob medida) · 4 leque
   ===================================================================== */
(function fabrica(){
  const canvas=document.getElementById('fabrica-3d'); if(!canvas) return;
  let r; try{ r=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true}); }catch(e){ return; }
  r.setPixelRatio(Math.min(devicePixelRatio,2)); r.outputColorSpace=THREE.SRGBColorSpace; r.toneMapping=THREE.ACESFilmicToneMapping;
  const cena=new THREE.Scene();
  cena.environment=new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(),0.04).texture;
  luzes(cena,false);
  const cam=new THREE.PerspectiveCamera(34,1,0.1,100); cam.position.set(0,0,12);
  const grupo=new THREE.Group(); cena.add(grupo);
  const pecas=[];
  for(let i=0;i<26;i++){const euca=i>=16; const m=peca(2,0.16,0.07,euca?M.euca[i%2]:pin(i)); m.userData.euca=euca; grupo.add(m); pecas.push(m)}
  for(let i=0;i<6;i++){const m=new THREE.Mesh(new THREE.CylinderGeometry(0.5,0.5,0.14,32),[M.euca[i%2],M.topoPinus,M.topoPinus]); m.userData.bolacha=true; grupo.add(m); pecas.push(m)}
  const N=pecas.length;
  const Q=(x,y,z)=>new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z));
  const C=2.5; // centro do celular no espaço 3D (computador)
  const soltas=pecas.map(()=>{const a=aleat()*6.28,d=2.8+aleat()*1.6;const cx=Math.cos(a);return{p:V(C+cx*d*(cx>0?0.85:0.75),Math.sin(a)*d*0.95,-1-aleat()*2),q:Q(aleat()*6,aleat()*6,aleat()*6)}});
  let ip=0,ie=0,ib=0;
  // pilhas como no estoque do vídeo: pinus à esquerda do celular, eucalipto à direita, bolachas empilhadas
  const pilhas=pecas.map(m=>{
    if(m.userData.bolacha){const k=ib++; return{p:V(C+2.3,1.4+k*0.16,-0.8),q:Q(0.5,k*0.4,0)}}
    if(m.userData.euca){const k=ie++; return{p:V(C+2.25,-2.6+Math.floor(k/2)*0.19,-0.8+(k%2)*0.3),q:Q(0.12,1.15,0)}}
    const k=ip++; return{p:V(C-2.15,-2.9+Math.floor(k/2)*0.19,-0.8+(k%2)*0.3),q:Q(0.12,1.95,0)};
  });
  const anel=pecas.map((m,i)=>({anel:i/N*Math.PI*2}));
  // caixote montado à esquerda do celular, bolachas girando à direita
  const caixote=pecas.map((m,i)=>{
    if(m.userData.bolacha){const a=i*1.05; return{p:V(C+2.3+Math.cos(a)*0.5,1.7+Math.sin(a)*0.7,-1.6),q:Q(1.1,0,0.3)}}
    const lado=i%4,n=Math.floor(i/4),a=lado*Math.PI/2;
    return{p:V(C-1.75+Math.sin(a)*0.7,-2.5+n*0.32,Math.cos(a)*0.7-2.2),q:Q(0,a+0.5,0)};
  });
  // leque: raios de madeira saindo de trás do celular
  const leque=pecas.map((m,i)=>{const a=-1.45+i/(N-1)*2.9; return{p:V(C+Math.sin(a)*2.5,-0.4+Math.cos(a)*3.1,-1.8),q:Q(0,0,Math.PI/2-Math.atan2(Math.sin(a)*2.5,Math.cos(a)*3.1))}});
  const formas=[soltas,pilhas,anel,caixote,leque];
  const posDe=(s,t,out)=>{ if(s.anel!==undefined){const a=s.anel+t*0.15; return out.set(C+Math.cos(a)*2.25,Math.sin(a)*3.5,-1.2)} return out.copy(s.p) };
  const rotDe=(s,t)=> s.anel!==undefined? Q(0,0,s.anel+t*0.15+Math.PI/2) : s.q;
  let forma=0,anterior=0,mistura=1;
  const relogio=new THREE.Clock(), a1=new THREE.Vector3(), a2=new THREE.Vector3();
  function quadro(){
    requestAnimationFrame(quadro);
    const dt=Math.min(.25,relogio.getDelta());
    if(!naTela(canvas)) return;
    ajustar(r,cam,canvas);
    const t=relogio.elapsedTime, f=window.__fixarForma??window.falaAtual??0;
    if(f!==forma){anterior=forma; forma=f; mistura=0}
    mistura=Math.min(1,mistura+dt*(reduzir?99:0.7));
    const A=formas[anterior],B=formas[forma];
    for(let k=0;k<N;k++){
      const fk=suave(Math.min(1,Math.max(0,mistura*1.5-(k/N)*0.5)));
      posDe(A[k],t,a1); posDe(B[k],t,a2); a1.lerp(a2,fk);
      if(forma===0) a1.y+=Math.sin(t*0.6+k)*0.15*fk;
      pecas[k].position.copy(a1);
      pecas[k].quaternion.copy(rotDe(A[k],t)).slerp(rotDe(B[k],t),fk);
      if(forma===0) pecas[k].rotateY(t*0.2*(k%2?1:-1)*fk);
    }
    const cel=innerWidth<1000;
    grupo.position.set(cel?-C:0,cel?1.2:0,0); grupo.scale.setScalar(cel?0.62:1);
    canvas.style.opacity=cel?0.4:1;
    r.render(cena,cam);
  }
  quadro();
})();
