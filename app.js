'use strict';
const $=id=>document.getElementById(id), art=$('art'), stars=$('stars'), ctx=stars.getContext('2d'), state={mode:0,seed:Math.random()*1000,palette:0,zoom:1,angle:0,pan:[0,0],focus:[.5,.5],energy:0,touchAge:0,paused:matchMedia('(prefers-reduced-motion: reduce)').matches,time:0,intensity:1,speed:.8,quality:'auto'}, modes=[['Fractalverse','Sculpt infinite geometry with your fingertips.'],['Liquid Light','Leave swirling currents of luminous color.'],['Gravity Garden','A galaxy that gravitates toward your touch.']];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// A gesture alters the actual shape/flow, not merely the transient touch ripple.
const shape=[0,0], shapeTarget=[0,0], vortices=new Float32Array(32);
let flow=0, turn=0, vortexCursor=0, activeVortex=-1, lastStamp=null, touchHeld=0, retiringVortex=-1, queuedVortex=null;
const params=new URLSearchParams(location.search);
for(const [key,min,max] of [['mode',0,2],['seed',0,1000],['palette',0,3],['zoom',.3,12],['angle',-100,100],['intensity',0,2],['speed',0,2]])if(params.has(key)&&Number.isFinite(Number(params.get(key))))state[key]=clamp(Number(params.get(key)),min,max);
state.mode=Math.round(state.mode);state.palette=Math.round(state.palette);
for(const [i,key] of ['shapeX','shapeY'].entries())if(params.has(key)&&Number.isFinite(Number(params.get(key))))shape[i]=shapeTarget[i]=clamp(Number(params.get(key)),-.2,.2);
if(params.has('flow')&&Number.isFinite(Number(params.get('flow'))))flow=clamp(Number(params.get('flow')),-7,7);
if(params.has('vortices')){
 const values=params.get('vortices').split(',').map(Number);
 if((values.length===16||values.length===32)&&values.every(Number.isFinite)){
  for(let i=0;i<values.length;i+=4){vortices[i]=clamp(values[i],-20,20);vortices[i+1]=clamp(values[i+1],-20,20);vortices[i+2]=clamp(values[i+2],-2.2,2.2);vortices[i+3]=clamp(values[i+3],.04,3)}
 }
}
for(const [i,key] of ['x','y'].entries())if(params.has(key)&&Number.isFinite(Number(params.get(key))))state.pan[i]=clamp(Number(params.get(key)),-10,10);
for(const key of ['intensity','speed','palette'])$(key).value=state[key];
let timeout;function notice(msg){$('notice').textContent=msg;$('notice').classList.add('visible');clearTimeout(timeout);timeout=setTimeout(()=>$('notice').classList.remove('visible'),3300)}
const gl=art.getContext('webgl',{alpha:false,antialias:false,preserveDrawingBuffer:true});
const vert='attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const frag=`
precision highp float;
uniform vec2 res,focus,pan,shape;
uniform vec4 vortices[8];
uniform float flow;
uniform float t,seed,zoom,angle,energy,intensity,bass,mid,treble,touchAge;
uniform int mode,palette;
vec3 colors(float x){
 if(palette==1)return .52+.48*cos(6.283*(x+vec3(.1,.25,.55)));
 if(palette==2)return .51+.48*cos(6.283*(x+vec3(.28,.05,.49)));
 if(palette==3)return .52+.48*cos(6.283*(x+vec3(.0,.13,.29)));
 return .51+.49*cos(6.283*(x+vec3(.03,.36,.46)));
}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){
 vec2 uv=gl_FragCoord.xy/res;vec2 p=(gl_FragCoord.xy-.5*res)/min(res.x,res.y);
 vec2 f=(focus-.5)*res/min(res.x,res.y);float d=length(p-f);
 vec2 delta=p-f;float touchMask=mode==1?1.-smoothstep(.12,.42,d):1.;float local=exp(-d*d*8.)*touchMask;
 float shock=sin(d*24.-touchAge*15.)*exp(-pow((d-touchAge*.65)*5.,2.));
 p+=delta*energy*local*(1.25*shock-.42);
 p+=vec2(-delta.y,delta.x)*energy*local*.85*sin(d*7.+touchAge*3.);
 p=rot(angle+t*.035)*(p*2.5/zoom)+pan;
 float beat=bass*intensity;vec3 col=vec3(.008,.012,.025);
 if(mode==0){
 vec2 z=p;float phase=seed*.012+t*.012;vec2 c=vec2(-.745+.055*sin(phase)+mid*.055,.13+.055*cos(phase*1.2)+beat*.035)+shape;
 float iter=0.,trap=20.,escaped=0.;
 for(int i=0;i<100;i++){z=vec2(z.x*z.x-z.y*z.y,2.*z.x*z.y)+c;trap=min(trap,abs(length(z)-.62));if(dot(z,z)>64.){iter=float(i)+1.-log2(log2(length(z)));escaped=1.;break;}iter=float(i);}
 float v=iter*.037;float glow=exp(-trap*18.);vec3 hue=colors(v+phase*.08+treble*.16);
 if(escaped>.5)col+=hue*(.09+.82*pow(clamp(iter/36.,0.,1.),.72))*(.45+.55*glow);
 else col+=colors(.58+phase*.1)*glow*.21;
 col+=hue*.2*pow(glow,3.)*(1.+beat*.5);
 }else if(mode==1){
 vec2 q=p;
 for(int j=0;j<8;j++){vec4 v=vortices[j];vec2 dv=p-v.xy;float radius=max(v.w,.04);float weight=max(0.,1.-dot(dv,dv)/(radius*radius));q+=vec2(-dv.y,dv.x)*v.z*weight*weight;}
 float w=.2+t*.12+flow;float a=seed*.013;
 for(int i=1;i<=6;i++){float k=float(i);q+=.57/k*vec2(sin(q.y*k*3.+w*k+a),cos(q.x*k*3.-w*(k+.15)+a));q=rot(.17+.04*mid)*q;}
 float wave=sin(q.x*5.+q.y*3.+w)+sin(length(q)*9.-w*2.);float veins=pow(.5+.5*cos(wave*4.+t*.2),9.);
 float volume=.5+.5*sin(q.x*2.+q.y*2.);col+=colors(wave*.14+a*.08+treble*.18)*(.16+veins*.75)*(.45+volume*.55);col+=colors(.6+volume*.3)*veins*.25*(1.+beat);
 }else{
 float r=length(p);float theta=atan(p.y,p.x);float arms=.5+.5*sin(theta*3.+r*6.-t*.15);float haze=exp(-r*1.8)*pow(arms,3.);col+=colors(r*.14+seed*.01)*haze*.22;vec2 grid=p*90.;float star=hash(floor(grid));float dotv=exp(-length(fract(grid)-.5)*34.);col+=vec3(.35,.55,.65)*step(.986,star)*dotv;
 }
 float ring=exp(-pow((d-touchAge*.65-.02)*24.,2.))*energy*.68;
 ring+=exp(-d*d*26.)*energy*.20;
 col+=colors(.05+seed*.01)*ring*touchMask;
 col*=1.+beat*.14;col*=1.-.19*length(uv-.5);
 gl_FragColor=vec4(clamp(col,0.,1.),1.);
}`;
let program,uniforms={};function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
if(gl){try{program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vert));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,frag));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);const p=gl.getAttribLocation(program,'p');gl.vertexAttribPointer(p,2,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(p);for(const name of ['res','focus','pan','t','seed','zoom','angle','energy','intensity','bass','mid','treble','touchAge','mode','palette','shape','flow','vortices[0]'])uniforms[name]=gl.getUniformLocation(program,name);}catch(e){console.error(e);program=null;notice('GPU unavailable · using compatibility rendering.');}}else{notice('GPU unavailable · using compatibility rendering.')}
let scale=.82, particles=[],randomState=1234;
function rand(){randomState=(Math.imul(randomState,1664525)+1013904223)>>>0;return randomState/4294967296}
function initParticles(){randomState=(state.seed*100000)>>>0;particles=Array.from({length:Math.min(program?2200:1000,Math.max(500,Math.floor(innerWidth*2.3)))},()=>{const r=Math.pow(rand(),.62)*.65+.015,a=rand()*Math.PI*2,k=.48+rand()*.7;return {x:Math.cos(a)*r,y:Math.sin(a)*r,vx:-Math.sin(a)*k*.095,vy:Math.cos(a)*k*.095,h:rand(),size:.5+rand()*1.5}})}
function resize(){const quality=state.quality==='low'?.5:state.quality==='high'?1:scale;const dpr=Math.min(devicePixelRatio||1,1.7)*quality;art.width=Math.max(1,Math.round(innerWidth*dpr));art.height=Math.max(1,Math.round(innerHeight*dpr));stars.width=art.width;stars.height=art.height;if(gl)gl.viewport(0,0,art.width,art.height);draw(0)}
addEventListener('resize',resize);
function selectMode(n){state.mode=n;const [title,desc]=modes[state.mode];$('modeTitle').textContent=title;$('modeDesc').textContent=desc;for(const b of $('modes').querySelectorAll('button')){b.setAttribute('aria-pressed',Number(b.dataset.mode)===state.mode);b.disabled=false}stars.hidden=!!program&&state.mode!==2;draw(0)}
$('modes').addEventListener('click',e=>{const b=e.target.closest('[data-mode]');if(b)selectMode(Number(b.dataset.mode))});
let audioContext,analyser,mediaSource,micSource,micStream,objectURL;let audioMode='ambient',micPending=false,micToken=0,tone=false;const bands=[0,0,0];let data;
async function audioReady(){if(!audioContext){const C=window.AudioContext||window.webkitAudioContext;if(!C)throw Error('Web Audio unavailable');audioContext=new C();analyser=audioContext.createAnalyser();analyser.fftSize=2048;analyser.smoothingTimeConstant=.85;data=new Uint8Array(analyser.frequencyBinCount)}await audioContext.resume()}
function audioStatus(){ $('status').textContent=state.paused?'PAUSED':audioMode==='mic'?'LIVE MIC':audioMode==='file'?'AUDIO FILE':'AMBIENT';$('mic').setAttribute('aria-pressed',audioMode==='mic');}
function stopMic(){micToken++;if(micSource){micSource.disconnect();micSource=null}if(micStream){micStream.getTracks().forEach(t=>t.stop());micStream=null}if(audioMode==='mic')audioMode='ambient';audioStatus()}
function stopFile(){ $('player').pause();$('player').removeAttribute('src');$('player').load();if(objectURL)URL.revokeObjectURL(objectURL);objectURL=null;$('audioControls').hidden=true;if(audioMode==='file')audioMode='ambient';audioStatus()}
$('mic').onclick=async()=>{if(audioMode==='mic'){stopMic();return}if(micPending)return;micPending=true;const token=++micToken;try{if(!navigator.mediaDevices?.getUserMedia)throw Error('Microphone requires HTTPS and permission.');await audioReady();const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,autoGainControl:false,noiseSuppression:false}});if(token!==micToken){stream.getTracks().forEach(t=>t.stop());return}stopFile();micStream=stream;micSource=audioContext.createMediaStreamSource(stream);micSource.connect(analyser);audioMode='mic';audioStatus();notice('Mic active · audio stays on your device')}catch(e){notice(e.name==='NotAllowedError'?'Microphone permission denied. Try an audio file.':e.message)}finally{micPending=false}};
$('music').onclick=()=>$('file').click();
$('file').onchange=async()=>{const file=$('file').files[0];$('file').value='';if(!file)return;try{stopMic();stopFile();await audioReady();if(!mediaSource){mediaSource=audioContext.createMediaElementSource($('player'));mediaSource.connect(analyser);mediaSource.connect(audioContext.destination)}objectURL=URL.createObjectURL(file);$('player').src=objectURL;$('audioControls').hidden=false;audioMode='file';audioStatus();try{await $('player').play()}catch{notice('Tap play to start your audio file.')}}catch(e){notice(e.message)}};
$('stopAudio').onclick=stopFile;$('player').onerror=()=>{if(objectURL)notice('This audio format could not be played.')};
$('tone').onclick=async()=>{try{if(!tone)await audioReady();tone=!tone;$('tone').setAttribute('aria-pressed',tone);if(tone)playTone(.5,.5)}catch(e){notice(e.message)}};
function playTone(x,y){if(!tone||!audioContext)return;const now=audioContext.currentTime,osc=audioContext.createOscillator(),gain=audioContext.createGain(),notes=[0,2,4,7,9,12,14,16,19,21,24];osc.type='sine';osc.frequency.value=130.81*2**(notes[clamp(Math.floor(x*notes.length),0,notes.length-1)]/12);gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.07+.025*(1-y),now+.045);gain.gain.exponentialRampToValueAtTime(.0001,now+.8);osc.connect(gain);gain.connect(audioContext.destination);osc.start(now);osc.stop(now+.85)}
function audioFrame(){if(analyser&&audioMode!=='ambient'){analyser.getByteFrequencyData(data);const bin=audioContext.sampleRate/analyser.fftSize;[[30,180],[180,2200],[2200,10500]].forEach(([lo,hi],i)=>{let sum=0,n=0;for(let j=Math.max(1,Math.floor(lo/bin));j<Math.min(data.length,Math.ceil(hi/bin));j++){sum+=data[j];n++}bands[i]=bands[i]*.8+(n?sum/n/255:0)*.2})}else for(let i=0;i<3;i++)bands[i]*=.94}
const pointers=new Map();let gesture=null,lastTone=0,panMode=false,navGesture=false,sculpting=false,pendingTouch=null,touchTimer=null;
function isSculpting(){return sculpting&&!panMode&&!navGesture&&pointers.size===1}
function cancelPending(){clearTimeout(touchTimer);touchTimer=null;pendingTouch=null}
function setPanMode(on){
 panMode=on;cancelPending();sculpting=false;navGesture=pointers.size>0;state.energy=0;
 $('panMode').setAttribute('aria-pressed',String(on));$('panMode').textContent=on?'✥ Pan on':'✥ Pan';
 art.classList.toggle('panning',on);
 $('gestureHint').textContent=on?'Drag to pan · pinch to zoom/rotate':'Drag to sculpt · two fingers to pan';
 draw(0);
}
$('panMode').onclick=()=>setPanMode(!panMode);
function applyAnchor(anchor,point){
 const current=worldPoint(point);
 state.pan[0]=clamp(state.pan[0]+anchor[0]-current[0],-10,10);
 state.pan[1]=clamp(state.pan[1]+anchor[1]-current[1],-10,10);
}
function panAcross(old,p){applyAnchor(worldPoint(old),p)}
function activateTouch(p){
 cancelPending();sculpting=true;state.focus=p;state.energy=1.45;state.touchAge=0;
 if(state.mode===2)particleImpulse(p);else sculptStart(p);
 playTone(p[0],p[1]);lastTone=performance.now();
}
function clearSculpt(){shape.fill(0);shapeTarget.fill(0);vortices.fill(0);flow=0;turn=0;vortexCursor=0;activeVortex=-1;lastStamp=null;touchHeld=0;retiringVortex=-1;queuedVortex=null}
function worldPoint(p){
 const m=Math.min(art.width,art.height),x=(p[0]-.5)*art.width/m*2.5/state.zoom,y=(p[1]-.5)*art.height/m*2.5/state.zoom;
 const a=state.angle+(state.mode===2?0:state.time*.035),c=Math.cos(a),s=Math.sin(a);
 return [x*c+y*s+state.pan[0],-x*s+y*c+state.pan[1]];
}
function fractalMorph(p,advance,immediate){
 turn=(turn+advance)%(Math.PI*2);
 // Bounded Julia constant changes keep touch-created structures in view.
 shapeTarget[0]=clamp(.115*Math.cos(turn+(p[0]-.5)*2.4)+.055*(p[0]-.5)*2,-.18,.16);
 shapeTarget[1]=clamp(.135*Math.sin(turn+(p[1]-.5)*2.4)+.045*(p[1]-.5)*2,-.17,.17);
 const blend=immediate||state.paused?1:.42;
 for(let i=0;i<2;i++)shape[i]+=(shapeTarget[i]-shape[i])*blend;
}
function putVortex(i,v){
 vortices.set(v,i);vortexCursor=(i/4+1)%8;activeVortex=i;
}
function stampVortex(p,direction,strength){
 const [x,y]=worldPoint(p),r=clamp(.82/state.zoom,.055,2.7),v=[x,y,direction*strength,r];
 lastStamp=p.slice();
 let free=-1,near=-1,nearest=Infinity;
 for(let j=0;j<8;j++){
  const i=((vortexCursor+j)%8)*4;
  if(Math.abs(vortices[i+2])<.025&&free<0&&i!==retiringVortex)free=i;
  const d=Math.hypot(vortices[i]-x,vortices[i+1]-y);
  if(i!==retiringVortex&&Math.abs(vortices[i+2])>=.025&&d<Math.min(r,vortices[i+3])*.55&&d<nearest){near=i;nearest=d}
 }
 if(free>=0){putVortex(free,v);return}
 if(near>=0){putVortex(near,v);return}
 // Never pop an existing vortex at a distant point. Retire it gradually.
 if(retiringVortex<0)retiringVortex=vortexCursor*4;
 queuedVortex=v;activeVortex=-1;
}
function retireVortex(dt){
 if(retiringVortex<0)return;
 const i=retiringVortex+2;vortices[i]*=Math.exp(-dt*3.5);
 if(Math.abs(vortices[i])<.025){
  const slot=retiringVortex;retiringVortex=-1;
  if(queuedVortex){putVortex(slot,queuedVortex);queuedVortex=null}else vortices.fill(0,slot,slot+4);
 }
}
function sculptStart(p){
 touchHeld=0;
 if(state.mode===0)fractalMorph(p,.83,false);
 if(state.mode===1){const sign=vortexCursor%2?1:-1;stampVortex(p,sign,1.25)}
}
function sculptDrag(p,old){
 const dx=p[0]-old[0],dy=p[1]-old[1],dist=Math.hypot(dx,dy);
 if(state.mode===0)fractalMorph(p,dist*6,false);
 if(state.mode===1){
  if(!lastStamp||Math.hypot(p[0]-lastStamp[0],p[1]-lastStamp[1])>.085){
   const sign=dx+dy>=0?1:-1;stampVortex(p,sign,clamp(1.15+dist*3,1.15,2.1));
  }
 }
}
function sculptFrame(dt){
 if(state.mode===1)retireVortex(dt);
 if(state.mode===0){
  if(isSculpting()){touchHeld+=dt;if(touchHeld>.18)fractalMorph(state.focus,dt*.95,false)}
  const ease=1-Math.exp(-dt*8);for(let i=0;i<2;i++)shape[i]+=(shapeTarget[i]-shape[i])*ease;
 }else if(state.mode===1&&isSculpting()&&activeVortex>=0){
  touchHeld+=dt;const i=activeVortex+2,sign=Math.sign(vortices[i])||1;
  if(touchHeld>.18){vortices[i]=sign*Math.min(2.2,Math.abs(vortices[i])+dt*.75)}
 }
}
function point(e){const r=art.getBoundingClientRect();return [(e.clientX-r.left)/r.width,1-(e.clientY-r.top)/r.height]}
function pair(){
 const [a,b]=[...pointers.values()],r=art.getBoundingClientRect(),dx=(a[0]-b[0])*r.width,dy=(a[1]-b[1])*r.height;
 return {dist:Math.hypot(dx,dy),angle:Math.atan2(dy,dx),center:[(a[0]+b[0])/2,(a[1]+b[1])/2]};
}
art.onpointerdown=e=>{
 art.setPointerCapture(e.pointerId);const p=point(e);pointers.set(e.pointerId,p);
 if(pointers.size>=2){cancelPending();sculpting=false;navGesture=true;state.energy=0;gesture=pair();draw(0);return}
 if(panMode){navGesture=true;state.energy=0;draw(0);return}
 navGesture=false;pendingTouch=p;
 // Briefly distinguish a single-finger touch from the start of a two-finger camera gesture.
 touchTimer=setTimeout(()=>{if(pendingTouch&&pointers.size===1&&!navGesture&&!panMode){activateTouch(pendingTouch);draw(0)}},135);
};
art.onpointermove=e=>{
 if(!pointers.has(e.pointerId))return;const p=point(e),old=pointers.get(e.pointerId);pointers.set(e.pointerId,p);
 if(pointers.size>=2){
  const g=pair();
  if(gesture&&gesture.dist>2&&g.dist>2){
   const anchor=worldPoint(gesture.center);
   state.zoom=clamp(state.zoom*g.dist/gesture.dist,.3,12);
   const delta=g.angle-gesture.angle;state.angle+=Math.atan2(Math.sin(delta),Math.cos(delta));
   applyAnchor(anchor,g.center);
  }
  gesture=g;state.energy=0;
 }else if(panMode||navGesture){panAcross(old,p);state.energy=0}
 else{
  if(pendingTouch){
   const r=art.getBoundingClientRect();
   if(Math.hypot((p[0]-pendingTouch[0])*r.width,(p[1]-pendingTouch[1])*r.height)<5)return;
   activateTouch(pendingTouch);
  }
  if(isSculpting()){
   state.focus=p;state.energy=Math.min(1.6,1.15+Math.hypot(p[0]-old[0],p[1]-old[1])*16);state.touchAge=Math.min(state.touchAge,.16);
   if(state.mode!==2)sculptDrag(p,old);
   if(performance.now()-lastTone>180){playTone(p[0],p[1]);lastTone=performance.now()}
  }
 }
 draw(0);
};
function release(e){
 if(!pointers.has(e.pointerId))return;
 if(e.type==='pointerup'&&pendingTouch&&!navGesture&&!panMode&&pointers.size===1){activateTouch(point(e));draw(0)}
 cancelPending();pointers.delete(e.pointerId);gesture=pointers.size>=2?pair():null;
 if(!pointers.size){sculpting=false;navGesture=false;activeVortex=-1;lastStamp=null;touchHeld=0}
}
art.onpointerup=release;art.onpointercancel=release;art.onlostpointercapture=release;
art.addEventListener('wheel',e=>{e.preventDefault();const p=point(e),anchor=worldPoint(p);state.zoom=clamp(state.zoom*Math.exp(-e.deltaY*.001),.3,12);applyAnchor(anchor,p);state.energy=0;draw(0)},{passive:false});
art.onkeydown=e=>{
 const moves={ArrowLeft:[-.05,0],ArrowRight:[.05,0],ArrowUp:[0,.05],ArrowDown:[0,-.05]};
 if(moves[e.key]){e.preventDefault();panAcross([.5,.5],[.5+moves[e.key][0],.5+moves[e.key][1]]);state.energy=0;draw(0)}
 else if(['+','=','-'].includes(e.key)){e.preventDefault();state.zoom=clamp(state.zoom*(e.key==='-'?.85:1.18),.3,12);draw(0)}
};

function particleTarget(focus){
 const w=stars.width,h=stars.height,m=Math.min(w,h),mag=m*state.zoom*(1+bands[0]*.16*state.intensity);
 const fx=(focus[0]-.5)*w/mag,fy=(focus[1]-.5)*h/mag,cs=Math.cos(state.angle),sn=Math.sin(state.angle);
 return [fx*cs+fy*sn+state.pan[0]/2.5,-fx*sn+fy*cs+state.pan[1]/2.5];
}
function particleImpulse(focus){
 const [tx,ty]=particleTarget(focus);
 for(const p of particles){const dx=p.x-tx,dy=p.y-ty,r=Math.hypot(dx,dy),push=.34*Math.exp(-r*r*9)/(r+.12);p.vx+=dx*push;p.vy+=dy*push}
}
function drawParticles(dt){const w=stars.width,h=stars.height,m=Math.min(w,h);ctx.clearRect(0,0,w,h);ctx.save();ctx.translate(w/2,h/2);ctx.scale(1,-1);ctx.rotate(state.angle);const cameraScale=m*state.zoom*(1+bands[0]*.16*state.intensity)/2.5;ctx.translate(-state.pan[0]*cameraScale,-state.pan[1]*cameraScale);const [tx,ty]=particleTarget(state.focus);const palettes=[[174,22],[274,198],[145,180],[28,51]],hues=palettes[state.palette];ctx.globalCompositeOperation='lighter';for(const p of particles){if(dt){const r=Math.hypot(p.x,p.y),k=.012/(.065+r*r);p.vx-=p.x*k*dt;p.vy-=p.y*k*dt;if(isSculpting()){const dx=tx-p.x,dy=ty-p.y;const pull=.65/(.045+dx*dx+dy*dy);p.vx+=(dx*pull-dy*pull*.32)*dt;p.vy+=(dy*pull+dx*pull*.32)*dt}p.vx*=Math.pow(.997,dt*60);p.vy*=Math.pow(.997,dt*60);p.x+=p.vx*dt;p.y+=p.vy*dt;if(r>1.5){p.x*=.35;p.y*=.35;p.vx*=.3;p.vy*=.3}}const magn=m*state.zoom*(1+bands[0]*.16*state.intensity);const x=p.x*magn,y=p.y*magn;ctx.strokeStyle='hsla('+hues[p.h>.5?0:1]+',90%,72%,'+(.2+p.h*.5)+')';ctx.lineWidth=p.size*(1+bands[2]*state.intensity);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-p.vx*magn*.045,y-p.vy*magn*.045);ctx.stroke()}ctx.restore();if(state.energy>.02){ctx.save();ctx.globalCompositeOperation='lighter';const x=state.focus[0]*w,y=(1-state.focus[1])*h,r=(.02+state.touchAge*.65)*m;ctx.strokeStyle='rgba(126,240,225,'+Math.min(.65,state.energy*.42)+')';ctx.lineWidth=Math.max(1,m*.003);ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();ctx.restore()}}
const cpuCanvas=document.createElement('canvas'),cpu=cpuCanvas.getContext('2d');let cpuLast=0;
function drawCPU(dt){
 const now=performance.now();if(dt&&now-cpuLast<70)return;cpuLast=now;
 const vw=stars.width,vh=stars.height,limit=state.quality==='high'?320:state.quality==='low'?150:230,ratio=limit/Math.min(vw,vh);
 const w=Math.max(1,Math.floor(vw*ratio)),h=Math.max(1,Math.floor(vh*ratio)),m=Math.min(w,h);
 if(cpuCanvas.width!==w||cpuCanvas.height!==h){cpuCanvas.width=w;cpuCanvas.height=h}
 const image=cpu.createImageData(w,h),pixels=image.data,t=state.time,phase=state.seed*.012+t*.012;
 const cr=-.745+.055*Math.sin(phase)+bands[1]*.055+shape[0],ci=.13+.055*Math.cos(phase*1.2)+bands[0]*state.intensity*.035+shape[1];
 const ang=state.angle+t*.035,cs=Math.cos(ang),sn=Math.sin(ang),fx=(state.focus[0]-.5)*w/m,fy=(state.focus[1]-.5)*h/m;
 const pal=[[.03,.36,.46],[.1,.25,.55],[.28,.05,.49],[0,.13,.29]][state.palette];
 let o=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   let px=(x-w/2)/m,py=(h/2-y)/m,dx=px-fx,dy=py-fy,d2=dx*dx+dy*dy,d=Math.sqrt(d2);
   const mask=state.mode===1?clamp((.42-d)/.30,0,1):1,touchMask=mask*mask*(3-2*mask),local=Math.exp(-d2*8)*touchMask,shock=Math.sin(d*24-state.touchAge*15)*Math.exp(-Math.pow((d-state.touchAge*.65)*5,2)),warp=state.energy*local*(1.25*shock-.42),swirl=state.energy*local*.85*Math.sin(d*7+state.touchAge*3);px+=dx*warp-dy*swirl;py+=dy*warp+dx*swirl;
   let qx=(px*cs+py*sn)*2.5/state.zoom+state.pan[0],qy=(-px*sn+py*cs)*2.5/state.zoom+state.pan[1],v,amp;
   if(state.mode===0){
     let zx=qx,zy=qy,iter=0,trap=20,mag=0;
     for(;iter<65;iter++){const nz=zx*zx-zy*zy+cr;zy=2*zx*zy+ci;zx=nz;mag=zx*zx+zy*zy;trap=Math.min(trap,Math.abs(Math.sqrt(mag)-.62));if(mag>64)break}
     v=iter*.037+phase*.08+bands[2]*.16;
     const glow=Math.exp(-trap*18);amp=iter<65?(.09+.82*Math.pow(Math.min(iter/36,1),.72))*(.45+.55*glow)+glow*.13:glow*.21;
   }else{
     const originX=qx,originY=qy;
     for(let i=0;i<vortices.length;i+=4){
      if(!vortices[i+2])continue;
      const dx=originX-vortices[i],dy=originY-vortices[i+1],r=Math.max(.04,vortices[i+3]),weight=Math.max(0,1-(dx*dx+dy*dy)/(r*r)),strength=vortices[i+2]*weight*weight;
      qx-=dy*strength;qy+=dx*strength;
     }
     const wv=.2+t*.12+flow,a=state.seed*.013;
     for(let k=1;k<=4;k++){const mult=.57/k,xx=qx+mult*Math.sin(qy*k*3+wv*k+a),yy=qy+mult*Math.cos(qx*k*3-wv*(k+.15)+a);qx=.985*xx+.17*yy;qy=-.17*xx+.985*yy}
     const wave=Math.sin(qx*5+qy*3+wv)+Math.sin(Math.hypot(qx,qy)*9-wv*2);
     const veins=Math.pow(.5+.5*Math.cos(wave*4+t*.2),9);v=wave*.14+phase*.08+bands[2]*.18;amp=.2+.8*veins;
   }
   const ring=(Math.exp(-Math.pow((d-state.touchAge*.65-.02)*24,2))*.68+Math.exp(-d2*26)*.20)*state.energy*touchMask;
   amp=(amp+ring)*(1+bands[0]*state.intensity*.14);
   for(let j=0;j<3;j++)pixels[o++]=Math.min(255,5+255*amp*(.51+.49*Math.cos(6.283*(v+pal[j]))));pixels[o++]=255;
 }
 cpu.putImageData(image,0,0);ctx.imageSmoothingEnabled=true;ctx.drawImage(cpuCanvas,0,0,vw,vh);
}
function draw(dt){if(program){gl.useProgram(program);const values={t:state.time,seed:state.seed,zoom:state.zoom,angle:state.angle,energy:state.energy,touchAge:state.touchAge,intensity:state.intensity,bass:bands[0],mid:bands[1],treble:bands[2]};for(const [k,v]of Object.entries(values))gl.uniform1f(uniforms[k],v);gl.uniform2f(uniforms.res,art.width,art.height);gl.uniform2fv(uniforms.pan,state.pan);gl.uniform2fv(uniforms.focus,state.focus);gl.uniform2fv(uniforms.shape,shape);gl.uniform1f(uniforms.flow,flow);gl.uniform4fv(uniforms['vortices[0]'],vortices);gl.uniform1i(uniforms.mode,state.mode);gl.uniform1i(uniforms.palette,state.palette);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}if(state.mode===2)drawParticles(dt);else if(!program)drawCPU(dt)}
let last=performance.now(),frames=0,windowStart=last,qualityStreak=0;
function frame(now){requestAnimationFrame(frame);if(document.hidden){last=now;return}const dt=Math.min(.05,(now-last)/1000);last=now;if(!state.paused){state.time+=dt*state.speed;state.touchAge=Math.min(2,state.touchAge+dt);state.energy*=Math.exp(-dt*2.6);if(isSculpting()){state.energy=Math.max(state.energy,.92);if(state.touchAge>.65)state.touchAge=.10;}sculptFrame(dt);audioFrame();draw(dt*state.speed)}frames++;if(now-windowStart>2200){let fps=frames*1000/(now-windowStart);$('fps').textContent=state.paused?'— FPS':Math.round(fps)+' FPS';if(!state.paused&&state.quality==='auto'){if(fps<34&&scale>.45){scale=Math.max(.45,scale-.13);resize();qualityStreak=0}else if(fps>55&&scale<1){if(++qualityStreak>=3){scale=Math.min(1,scale+.08);resize();qualityStreak=0}}else qualityStreak=0}frames=0;windowStart=now}}
$('pause').onclick=()=>{state.paused=!state.paused;pauseUI()};function pauseUI(){$('pause').textContent=state.paused?'▶':'Ⅱ';$('pause').setAttribute('aria-label',state.paused?'Resume animation':'Pause animation');$('pause').title=state.paused?'Resume animation':'Pause animation';audioStatus()}
for(const k of ['intensity','speed','palette','quality'])$(k).oninput=()=>{state[k]=k==='quality'?$(k).value:Number($(k).value);if(k==='quality')resize();draw(0)};
$('reset').onclick=()=>{Object.assign(state,{zoom:1,angle:0,pan:[0,0],focus:[.5,.5],energy:0,touchAge:0});clearSculpt();initParticles();draw(0)};
function regenerate(){state.seed=Math.random()*1000;state.energy=1.15;state.touchAge=0;clearSculpt();initParticles();draw(0);notice('A new universe is born.')}
$('mutate').onclick=regenerate;$('topSeed').onclick=regenerate;
function brandCapture(c,w,h){
 const m=Math.min(w,h),pad=Math.max(9,Math.round(m*.035)),large=Math.max(12,Math.round(m*.036)),small=Math.max(9,Math.round(m*.020));
 const title='AETHER',sub='THAT SI GUY · thatsiguy.net',gap=Math.max(3,Math.round(m*.006));
 c.save();c.textAlign='left';c.textBaseline='bottom';
 c.font='600 '+small+'px system-ui, sans-serif';const sw=c.measureText(sub).width;
 c.font='800 '+large+'px system-ui, sans-serif';const tw=c.measureText(title+'.').width;
 const width=Math.max(sw,tw),x=w-pad-width,y=h-pad;
 c.shadowColor='rgba(0,0,0,.95)';c.shadowBlur=Math.max(3,m*.012);
 c.font='600 '+small+'px system-ui, sans-serif';c.fillStyle='#e1e8ed';c.fillText(sub,x,y);
 c.font='800 '+large+'px system-ui, sans-serif';c.fillStyle='#f2f7fa';c.fillText(title,x,y-small-gap);
 c.fillStyle='#ff9a60';c.fillText('.',x+c.measureText(title).width,y-small-gap);
 c.restore();
}
$('capture').onclick=()=>{const snap=document.createElement('canvas');snap.width=art.width;snap.height=art.height;const c=snap.getContext('2d');c.fillStyle='#080b11';c.fillRect(0,0,snap.width,snap.height);if(program)c.drawImage(art,0,0);if(state.mode===2||!program)c.drawImage(stars,0,0);brandCapture(c,snap.width,snap.height);snap.toBlob(blob=>{if(!blob){notice('Unable to save this image.');return}const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='aether-'+Math.round(state.seed*1000)+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)},'image/png')};
$('share').onclick=async()=>{const u=new URL(location.href);u.search='';for(const k of ['mode','palette','seed','zoom','angle','intensity','speed'])u.searchParams.set(k,Number(state[k].toFixed(5)));u.searchParams.set('x',state.pan[0].toFixed(5));u.searchParams.set('y',state.pan[1].toFixed(5));if(state.mode===0){u.searchParams.set('shapeX',shapeTarget[0].toFixed(5));u.searchParams.set('shapeY',shapeTarget[1].toFixed(5))}if(state.mode===1){u.searchParams.set('flow',flow.toFixed(5));u.searchParams.set('vortices',Array.from(vortices,v=>v.toFixed(4)).join(','))}try{await navigator.clipboard.writeText(u.href);notice('Universe link copied.')}catch{prompt('Copy your universe link:',u.href)}};
function setControlsVisible(visible){$('panel').hidden=!visible;$('show').hidden=visible;$('show').setAttribute('aria-expanded',String(visible));(visible?$('hide'):$('show')).focus()}
$('hide').onclick=()=>setControlsVisible(false);$('show').onclick=()=>setControlsVisible(true);$('help').onclick=()=>$('guide').showModal();$('closeHelp').onclick=()=>$('guide').close();
art.addEventListener('webglcontextlost',e=>{e.preventDefault();notice('Graphics context lost · using compatibility rendering.');program=null;selectMode(state.mode)});
addEventListener('pagehide',()=>{stopMic();if(audioContext)audioContext.suspend()});
initParticles();selectMode(state.mode);resize();pauseUI();requestAnimationFrame(frame);
if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(e=>console.warn('Offline cache:',e));
