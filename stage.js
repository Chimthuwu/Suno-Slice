"use strict";
/* Player, full-screen visual show and local song history. Uses globals from index.html. */
const stage=(()=>{
  const HISTORY_KEY="suno-slice.history.v1";
  const make=(tag,props={},...children)=>{const el=Object.assign(document.createElement(tag),props);el.append(...children);return el};
  const button=(text,onClick,props={})=>{const b=make("button",{type:"button",className:"btn",textContent:text,...props});b.addEventListener("click",onClick);return b};

  /* ---------- storage: song list in localStorage, audio files in IndexedDB so replays cost nothing ---------- */
  const readHistory=()=>{try{const list=JSON.parse(localStorage.getItem(HISTORY_KEY)||"[]");return Array.isArray(list)?list:[]}catch{return[]}};
  const writeHistory=list=>{try{localStorage.setItem(HISTORY_KEY,JSON.stringify(list))}catch{}};
  let database=null;
  function db(){
    return database||(database=new Promise((resolve,reject)=>{
      const request=indexedDB.open("suno-slice-songs",1);
      request.onupgradeneeded=()=>request.result.createObjectStore("files");
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
    }));
  }
  const store=async(mode,run)=>{
    const files=(await db()).transaction("files",mode).objectStore("files");
    return new Promise((resolve,reject)=>{const request=run(files);request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)});
  };
  async function songFile(song,status){
    const saved=await store("readonly",files=>files.get(song.id)).catch(()=>null);
    if(saved)return saved;
    const file=await sunoCloudSongFile(song.id,status);
    await store("readwrite",files=>files.put(file,song.id)).catch(()=>{});
    return file;
  }
  function remember(clip){
    const list=readHistory(),old=list.find(song=>song.id===clip.id);
    const song={id:clip.id,title:clip.title||old?.title||val("title")||"Untitled",cover:clip.cover_image_url||old?.cover||"",created:old?.created||Date.parse(clip.created_at)||Date.now()};
    if(old)Object.assign(old,song);else list.unshift(song);
    writeHistory(list.sort((a,b)=>b.created-a.created));
    renderHistory();
    return song;
  }

  /* ---------- one player for the whole app ---------- */
  const audio=make("audio",{id:"player",controls:true});
  music.attach(audio);
  let current=null;
  const nowTitle=make("span",{className:"now-title"});
  const now=make("div",{className:"now",hidden:true},nowTitle,audio,button("✦ Visuals",()=>open()));
  document.body.append(now);

  async function play(song,status,control){
    if(control)control.disabled=true;
    try{
      if(current?.id!==song.id){
        const file=await songFile(song,status);
        URL.revokeObjectURL(audio.src);
        audio.src=URL.createObjectURL(file);current=song;
      }
      status.textContent="";
      nowTitle.textContent=stageTitle.textContent=song.title;
      now.hidden=false;
      open();
      await audio.play().catch(()=>{status.textContent="Loaded. Press play."});
    }catch(error){status.textContent=error.message}
    if(control)control.disabled=false;
  }
  async function download(song,status,control){
    control.disabled=true;
    try{
      const url=URL.createObjectURL(await songFile(song,status));
      const link=make("a",{href:url,download:song.title.replace(/[\\/:*?"<>|]+/g,"-")+".mp3"});
      document.body.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
      status.textContent="Download started.";
    }catch(error){status.textContent=error.message}
    control.disabled=false;
  }
  function songControls(song,status){
    const playButton=button("▶ Play",()=>play(song,status,playButton));
    const saveButton=button("Download MP3",()=>download(song,status,saveButton));
    const link=make("a",{href:"https://suno.com/song/"+song.id,target:"_blank",rel:"noopener noreferrer",textContent:"Open on Suno"});
    return make("div",{className:"ai-actions"},playButton,saveButton,link);
  }

  /* ---------- history sidebar ---------- */
  const songList=make("div",{className:"history-list"});
  const drawer=make("aside",{className:"history",hidden:true},
    make("div",{className:"history-head"},make("h2",{textContent:"Your songs"}),button("Close",()=>drawer.hidden=true)),
    make("p",{className:"suno-meta",textContent:"Saved in this browser only."}),songList);
  drawer.setAttribute("aria-label","Song history");
  document.body.append(drawer);
  $("motion").before(button("☰ History",()=>{renderHistory();drawer.hidden=!drawer.hidden}));
  function renderHistory(){
    const list=readHistory();
    songList.replaceChildren(...list.map(song=>{
      const status=make("div",{className:"suno-meta"});
      const remove=button("Remove",()=>{
        writeHistory(readHistory().filter(item=>item.id!==song.id));
        store("readwrite",files=>files.delete(song.id)).catch(()=>{});
        renderHistory();
      },{className:"history-remove"});
      return make("div",{className:"history-song"},
        make("img",{src:song.cover||"og-image.jpg",alt:""}),
        make("div",{},make("b",{textContent:song.title}),make("div",{className:"suno-meta",textContent:new Date(song.created).toLocaleString()})),
        songControls(song,status),status,remove);
    }));
    if(!list.length)songList.append(make("p",{className:"suno-meta",textContent:"Songs you generate or add by link appear here."}));
  }

  /* ---------- full-screen show ---------- */
  const canvas=make("canvas"),g=canvas.getContext("2d");
  const slot=make("div",{className:"show-disc"});
  const stageTitle=make("h2",{className:"show-title"});
  const sceneName=make("p",{className:"show-scene"});
  sceneName.setAttribute("role","status");
  const toggle=button("❚❚",()=>audio.paused?audio.play():audio.pause(),{ariaLabel:"Play or pause"});
  const seek=make("input",{type:"range",min:0,max:1000,value:0,className:"show-seek",ariaLabel:"Seek"});
  const time=make("span",{className:"show-time",textContent:"0:00"});
  const mute=button("🔊",()=>audio.muted=!audio.muted,{ariaLabel:"Mute"});
  const volume=make("input",{type:"range",min:0,max:1,step:.01,value:1,className:"show-volume",ariaLabel:"Volume"});
  const back=button("Return to Studio →",()=>close(),{className:"btn show-back"});
  const root=make("div",{className:"show",hidden:true},canvas,stageTitle,sceneName,back,slot,
    make("div",{className:"show-transport"},toggle,seek,time,mute,volume));
  document.body.append(root);
  seek.addEventListener("input",()=>{if(audio.duration)audio.currentTime=seek.value/1000*audio.duration});
  volume.addEventListener("input",()=>{audio.volume=Number(volume.value);audio.muted=false});
  const clock=s=>Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0");
  audio.addEventListener("timeupdate",()=>{
    if(!audio.duration)return;
    seek.value=audio.currentTime/audio.duration*1000;
    time.textContent=clock(audio.currentTime)+" / "+clock(audio.duration);
  });
  audio.addEventListener("play",()=>toggle.textContent="❚❚");
  audio.addEventListener("pause",()=>toggle.textContent="▶");
  audio.addEventListener("volumechange",()=>{mute.textContent=audio.muted||!audio.volume?"🔇":"🔊";volume.value=audio.volume});

  /* One visualiser per disc slice. */
  const names=["Kaleidoscope","Warp tunnel","Wave ocean"];
  const stars=Array.from({length:140},()=>({x:Math.random(),y:Math.random(),bin:Math.floor(Math.random()*200)}));
  function kaleidoscope(w,h,cx,cy,unit){
    const {spectrum,wave,bass,level,beat}=music;
    /* Kaleidoscope: one slice of spectrum and waveform, mirrored around the centre. */
    const slices=12,step=Math.PI*2/slices,reach=Math.hypot(w,h)/2;
    for(let s=0;s<slices;s++){
      g.save();g.translate(cx,cy);g.rotate(spin+s*step);if(s%2)g.scale(1,-1);
      for(let layer=0;layer<3;layer++){
        g.beginPath();
        for(let i=0;i<=40;i++){
          const v=spectrum[4+layer*40+i*2]/255,r=unit*.22+i/40*(reach-unit*.22);
          const a=(layer+1)*step/4+(wave[i*12+layer*100]-128)/128*step*.9;
          const rr=r*(1+v*.16);
          i?g.lineTo(Math.cos(a)*rr,Math.sin(a)*rr):g.moveTo(Math.cos(a)*rr,Math.sin(a)*rr);
        }
        g.strokeStyle=color(layer*70+s%2*30,.16+level*.4);g.lineWidth=1+bass*3;g.stroke();
      }
      for(let i=2;i<14;i+=2){
        const v=spectrum[i*9]/255;
        if(v<.2)continue;
        const r=unit*.2+i/14*reach*.75,a=step/2;
        g.fillStyle=color(i*25,v*.32);g.beginPath();g.arc(Math.cos(a)*r,Math.sin(a)*r,v*v*unit*.035,0,Math.PI*2);g.fill();
      }
      g.restore();
    }

    /* Radial spectrum around the disc, then an oscilloscope ring outside it. */
    const inner=unit*.235,bars=120;
    for(let i=0;i<bars;i++){
      const mirrored=i<bars/2?i:bars-i,v=spectrum[2+mirrored*3]/255,a=i/bars*Math.PI*2-Math.PI/2;
      g.strokeStyle=color(mirrored*3,.35+v*.65);g.lineWidth=unit*.006;
      g.beginPath();g.moveTo(cx+Math.cos(a)*inner,cy+Math.sin(a)*inner);g.lineTo(cx+Math.cos(a)*(inner+v*v*unit*.17),cy+Math.sin(a)*(inner+v*v*unit*.17));g.stroke();
    }
    g.beginPath();
    for(let i=0;i<=256;i++){
      const a=i/256*Math.PI*2-spin*2,r=unit*.34+(wave[(i%256)*4]-128)/128*unit*.1;
      i?g.lineTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r):g.moveTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r);
    }
    g.strokeStyle=color(180,.85,70);g.lineWidth=2;g.stroke();

    /* Spectrum analyser along the bottom and mirrored along the top. */
    const columns=Math.min(96,Math.floor(w/14)),width=w/columns;
    for(let i=0;i<columns;i++){
      const v=spectrum[1+Math.floor(Math.pow(i/columns,1.6)*300)]/255,height=v*v*h*.24;
      g.fillStyle=color(i/columns*220,.5);g.fillRect(i*width+1,h-height,width-3,height);
      g.fillStyle=color(i/columns*220+90,.22);g.fillRect(w-(i+1)*width+1,0,width-3,height*.6);
    }

    /* Side to side waveforms. */
    [[.2,0],[.8,140]].forEach(([at,offset])=>{
      g.beginPath();
      for(let x=0;x<=w;x+=5){
        const y=h*at+(wave[Math.floor(x/w*1023)]-128)/128*h*.16;
        x?g.lineTo(x,y):g.moveTo(x,y);
      }
      g.strokeStyle=color(offset,.55);g.lineWidth=1.5+beat*3;g.stroke();
    });
  }
  function tunnel(w,h,cx,cy,unit){
    const {spectrum,wave,bass,level,beat}=music,reach=Math.hypot(w,h)/2;
    /* Rings of polygons flying towards the viewer, bent by the spectrum. */
    travel=(travel+.003+level*.016+beat*.006)%1;
    for(let n=0;n<16;n++){
      const depth=(n/16+travel)%1,r=unit*.2+depth*depth*reach,sides=6;
      g.beginPath();
      for(let i=0;i<=sides*8;i++){
        const a=i/(sides*8)*Math.PI*2+spin*(n%2?1.6:-1.6)+depth*2;
        const flat=Math.cos(Math.PI/sides)/Math.cos((a-spin)%(Math.PI*2/sides)-Math.PI/sides);
        const rr=r*(.85+.15*Math.abs(flat))*(1+spectrum[3+(i%24)*5]/255*.22*depth);
        i?g.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr):g.moveTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr);
      }
      g.strokeStyle=color(n*22,depth*(.4+level));g.lineWidth=1+depth*5+beat*3;g.stroke();
    }
    /* Light beams, one per frequency band. */
    for(let i=0;i<48;i++){
      const v=spectrum[2+i*4]/255,a=i/48*Math.PI*2-spin*3;
      if(v<.25)continue;
      g.strokeStyle=color(180+i*4,v*v*.55);g.lineWidth=v*unit*.012;
      g.beginPath();g.moveTo(cx+Math.cos(a)*unit*.24,cy+Math.sin(a)*unit*.24);g.lineTo(cx+Math.cos(a)*(unit*.24+v*v*reach),cy+Math.sin(a)*(unit*.24+v*v*reach));g.stroke();
    }
    g.beginPath();
    for(let i=0;i<=256;i++){
      const a=i/256*Math.PI*2,r=unit*.27+(wave[(i%256)*4]-128)/128*unit*.14;
      i?g.lineTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r):g.moveTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r);
    }
    g.strokeStyle=color(60,.9,72);g.lineWidth=2.5;g.stroke();
  }
  function ocean(w,h,cx,cy,unit){
    const {spectrum,wave,bass,level,beat}=music;
    stars.forEach(star=>{
      const v=spectrum[star.bin]/255;
      star.x=(star.x+.0004+level*.003)%1;
      g.fillStyle=color(star.bin,v);g.beginPath();g.arc(star.x*w,star.y*h*.6,1+v*v*6,0,Math.PI*2);g.fill();
    });
    /* Layers of oscilloscope lines rolling towards the front. */
    for(let row=0;row<14;row++){
      const depth=row/13,base=h*(.45+depth*.55);
      g.beginPath();
      for(let x=0;x<=w;x+=8){
        const t=x/w,band=spectrum[2+Math.floor(Math.abs(t-.5)*2*120)+row*4]/255;
        const swell=Math.sin(t*9+spin*14+row*.7)*unit*.015*(1+bass*3);
        const y=base+swell-band*band*unit*.2*(.3+depth)+(wave[(Math.floor(t*600)+row*30)%1024]-128)/128*unit*.08;
        x?g.lineTo(x,y):g.moveTo(x,y);
      }
      g.strokeStyle=color(row*14,.25+depth*.6);g.lineWidth=1+depth*2+beat*2;g.stroke();
    }
    /* Spectrum analyser hanging from the top. */
    const columns=Math.min(128,Math.floor(w/10)),width=w/columns;
    for(let i=0;i<columns;i++){
      const v=spectrum[1+Math.floor(Math.abs(i/columns-.5)*2*260)]/255;
      g.fillStyle=color(200+i/columns*160,.45);g.fillRect(i*width+1,0,width-2,v*v*h*.3);
    }
  }
  const scenes=[kaleidoscope,tunnel,ocean];

  const discElement=$("disc"),discHome=document.createComment("disc");
  let discTip="";
  let frame=0,spin=0,hue=160,rings=[],lastHit=0,travel=0,scene=-1;
  function open(){
    if(!root.hidden)return;
    drawer.hidden=true;
    discElement.before(discHome);slot.append(discElement);
    discTip=discElement.title;discElement.removeAttribute("title");
    root.hidden=false;document.body.classList.add("showing");
    g.clearRect(0,0,canvas.width,canvas.height);
    frame=requestAnimationFrame(draw);
    back.focus();
  }
  function close(){
    cancelAnimationFrame(frame);
    discHome.replaceWith(discElement);
    discElement.title=discTip;
    root.hidden=true;document.body.classList.remove("showing");
  }
  addEventListener("keydown",e=>{
    if(root.hidden)return;
    if(e.key==="Escape")close();
    else if(["1","2","3"].includes(e.key))select(Number(e.key)-1);
  });

  const color=(offset,alpha,light=62)=>"hsla("+((hue+offset)%360)+",95%,"+light+"%,"+alpha+")";
  function draw(){
    frame=requestAnimationFrame(draw);
    const w=innerWidth,h=innerHeight;
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    const {spectrum,wave,bass,level,beat}=music,cx=w/2,cy=h/2,unit=Math.min(w,h);
    const live=music.on;
    if(scene!==active){
      scene=active;sceneName.textContent=names[active];
      g.globalCompositeOperation="source-over";g.clearRect(0,0,w,h);
    }
    /* Fade the last frame instead of clearing it, which leaves trails. */
    g.globalCompositeOperation="source-over";
    g.fillStyle="rgba(5,4,12,"+(live?.22:1)+")";g.fillRect(0,0,w,h);
    if(!live)return;
    hue=(hue+.25+level*1.2+(music.hit!==lastHit?28:0))%360;
    spin+=.002+level*.012;
    if(music.hit!==lastHit){lastHit=music.hit;rings.push({r:unit*.2,a:.8,o:(music.hit%3)*120})}
    const glow=g.createRadialGradient(cx,cy,0,cx,cy,Math.max(w,h)*.7);
    glow.addColorStop(0,color(0,.10+beat*.10,45));glow.addColorStop(.5,color(120,.05+bass*.06,35));glow.addColorStop(1,"transparent");
    g.fillStyle=glow;g.fillRect(0,0,w,h);
    g.globalCompositeOperation="lighter";

    scenes[active](w,h,cx,cy,unit);

    rings=rings.filter(ring=>ring.a>.02);
    rings.forEach(ring=>{
      ring.r+=unit*.014;ring.a*=.93;
      g.strokeStyle=color(ring.o,ring.a*.6);g.lineWidth=2+ring.a*7;g.beginPath();g.arc(cx,cy,ring.r,0,Math.PI*2);g.stroke();
    });
  }

  /* Browsers can start audio processing paused, which would silence the player. Any click wakes it. */
  addEventListener("pointerdown",()=>music.resume());

  return{
    remember,
    cardControls(card,id,clip){
      const song=remember({...clip,id}),status=card.querySelector(".suno-meta");
      if(song.cover)card.prepend(make("img",{src:song.cover,alt:""}));
      card.append(songControls(song,status));
    }
  };
})();
