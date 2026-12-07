// Vídeo "Conheça a Repac" (YouTube) sincronizado com as falas ao lado.
// Se o YouTube não carregar, as falas continuam andando sozinhas no mesmo ritmo.
(function(){
  const VIDEO='0-L-z4g0ReM';
  const falas=[...document.querySelectorAll('.fala')];
  const legenda=document.getElementById('legenda-viva');
  if(!falas.length) return;
  const tempos=falas.map(f=>+f.dataset.t);
  const DUR=31.6;
  let player=null, pronto=false, atual=-1, relogioFalso=0, ultimo=performance.now(), forcado=null;
  window.falaAtual=0;

  function marcar(t){
    let i=0; for(let k=0;k<tempos.length;k++) if(t>=tempos[k]) i=k;
    if(i!==atual){
      atual=i; window.falaAtual=i;
      falas.forEach((f,k)=>f.classList.toggle('ativa',k===i));
      legenda.style.opacity=0;
      setTimeout(()=>{legenda.textContent=falas[i].querySelector('b').textContent;legenda.style.opacity=1},200);
    }
    const fim=tempos[i+1]??DUR, frac=Math.min(1,Math.max(0,(t-tempos[i])/(fim-tempos[i])));
    falas.forEach((f,k)=>{f.querySelector('i').style.height=k===i?`calc(${frac*100}% - ${frac*24}px)`:'0'});
  }
  function tique(){
    const agora=performance.now(), dt=(agora-ultimo)/1000; ultimo=agora;
    let t;
    if(forcado&&agora<forcado.ate) t=forcado.t+(agora-forcado.desde)/1000; // clique numa frase: muda na hora
    else if(pronto&&player.getCurrentTime) t=player.getCurrentTime()||0;
    else { relogioFalso=(relogioFalso+dt)%DUR; t=relogioFalso; }
    marcar(t);
    requestAnimationFrame(tique);
  }
  requestAnimationFrame(tique);

  falas.forEach(f=>f.addEventListener('click',()=>{
    const t=+f.dataset.t+0.05;
    forcado={t,desde:performance.now(),ate:performance.now()+2500};
    if(pronto){player.seekTo(t,true);player.playVideo();} else relogioFalso=t;
  }));
  document.getElementById('som').addEventListener('click',()=>{
    if(!pronto) return;
    player.unMute(); player.setVolume(80); player.seekTo(0,true); player.playVideo();
  });

  // O player só é carregado quando a seção chega na tela; pausa quando sai.
  const sec=document.getElementById('fabrica');
  let estava=false;
  function conferir(){
    const b=sec.getBoundingClientRect(), naTela=b.top<innerHeight*0.7&&b.bottom>innerHeight*0.3;
    if(naTela===estava) return; estava=naTela;
    if(!naTela){ if(pronto) player.pauseVideo(); return; }
    if(!player){
      player={};
      window.onYouTubeIframeAPIReady=()=>{
        player=new YT.Player('yt',{videoId:VIDEO,host:'https://www.youtube-nocookie.com',
          playerVars:{cc_load_policy:0,iv_load_policy:3,autoplay:1,mute:1,playsinline:1,rel:0,loop:1,playlist:VIDEO,controls:1,modestbranding:1,origin:location.origin},
          events:{onReady:e=>{pronto=true;e.target.mute();e.target.playVideo();try{e.target.unloadModule('captions')}catch(_){}}}});
      };
      const s=document.createElement('script'); s.src='https://www.youtube.com/iframe_api'; document.head.appendChild(s);
    } else if(pronto) player.playVideo();
  }
  addEventListener('scroll',conferir,{passive:true}); conferir();
})();
