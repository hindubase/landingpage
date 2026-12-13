'use strict';

const byId = id => document.getElementById(id);
const picker = byId('picker');
const featured = byId('featured');
const announcement = byId('announcement');
const motion = window.matchMedia('(prefers-reduced-motion: no-preference)');
const byTag = new Map(greetings.map(g => [g.tag, g]));
const mobile = window.matchMedia('(max-aspect-ratio: 9/10)');
const sound = byId('sound');
const river = byId('river');
const light = byId('light');

const ornament = byId('ornament');
const salutation = byId('salutation');
const sequence = ['ta','hi','te','bn','kn','mr','ml','gu','pa','ur','or','sa','as','sat','kok','sd','brx','ks','mai','ne','mni-Mtei','doi'];
const options = new Map();
let mode='auto';
let position=0;
let currentTag='ta';
let transitionId=0;

function nativeText(data, useName = false) {
  const word = document.createElement('b');
  word.textContent = useName ? data.native : data.greeting;
  word.lang = data.tag;
  word.dir = data.direction;
  word.style.fontFamily = useName && data.tag === 'ta' ? 'TamilSans' : data.font;
  if (useName && data.tag === 'ta') word.style.fontWeight = '400';
  return word;
}

const labels = {
  heading: byId('coming'),
  intro: byId('intro'),
  diya: light.querySelector('span'),
  languages: byId('languages').querySelector('span'),
  chime: sound.querySelector('span')
};
const hero = document.querySelector('.hero');
const root = document.documentElement;
const english = {name:'English',tag:'en',native:'English',greeting:'Welcome',direction:'ltr',font:'Cormorant Garamond'};
byTag.set('en', english);
let count=0;
let showLotus=false;
let timer;
let fades=[];
const preference='hindubase.language';

function buttonText() {
  labels.diya.textContent=translations[currentTag][count ? 3 : 2];
}
function fitHeadline() {
  const el=labels.heading;
  el.style.removeProperty('font-size');
  const width=el.getBoundingClientRect().width;
  const limit=hero.clientWidth*(mobile.matches ? .9 : .635);
  if(width>limit) el.style.fontSize=(parseFloat(getComputedStyle(el).fontSize)*limit/width)+'px';
}
function renderLanguage(tag) {
  const data=byTag.get(tag);
  const [heading,intro,,,languages,bell]=translations[tag];
  currentTag=tag;
  root.lang=tag;
  root.dir=data.direction;
  root.dataset.script=data.font;
  root.style.setProperty('--native-heading','"'+data.font+'"');
  root.style.setProperty('--native-copy',tag==='en'?'Raleway':'"'+data.font+'Sans"');
  salutation.hidden=showLotus;
  byId('lotus').hidden=!showLotus;
  ornament.title=data.native+' · '+data.name;
  ornament.setAttribute('aria-label', showLotus ? languages : data.greeting+' · '+languages);
  featured.replaceChildren(nativeText(data));
  labels.heading.textContent=heading;
  labels.intro.textContent=intro;
  buttonText();
  labels.languages.textContent=languages;
  labels.chime.textContent=bell;
  labels.languages.dir=labels.chime.dir=data.direction;
  byId('languages').setAttribute('aria-label',languages+' · '+data.native);
  sound.setAttribute('aria-label',bell);
  sound.title=bell;
  document.title='Hindubase — '+heading;
  for(const [key,choice] of options) choice.setAttribute('aria-pressed',String(key===mode));
  byId('reset').setAttribute('aria-pressed',String(showLotus));
  fitHeadline();
  if(document.fonts) document.fonts.ready.then(()=>{if(tag===currentTag)fitHeadline()});
}
window.addEventListener('resize',fitHeadline);
function canRotate(){
  return mode==='auto' && motion.matches && !document.hidden && !picker.open &&
    !ornament.matches(':hover,:focus-visible') && !light.matches(':hover,:focus-visible');
}
function stopTransition(){
  ++transitionId;
  for(const animation of fades)animation.cancel();
  fades=[];
}
async function loadType(tag){
  if(!document.fonts||tag==='en')return;
  const family=byTag.get(tag).font;
  const [heading,intro,first]=translations[tag];
  await Promise.all([
    document.fonts.load('bold 50px "'+family+'"',heading),
    document.fonts.load('16px "'+family+'Sans"',intro),
    document.fonts.load('bold 16px "'+family+'Sans"',first)
  ]);
}
// One change updates the complete message. Never animate the scene, lamps or logo.
async function advance(){
  if(!canRotate())return;
  const id=++transitionId;
  const next=(position+1)%sequence.length;
  const tag=sequence[next];
  const parts=[hero,labels.languages,labels.chime];
  try{
    await loadType(tag);
    if(id!==transitionId||!canRotate())return;
    fades=parts.map(node=>node.animate([{opacity:1},{opacity:0}],{duration:300,fill:'forwards'}));
    await Promise.all(fades.map(a=>a.finished));
    if(id!==transitionId)return;
    for(const a of fades)a.cancel();
    if(!canRotate())return;
    position=next;
    renderLanguage(tag);
    fades=parts.map(node=>node.animate([{opacity:0},{opacity:1}],{duration:400,easing:'ease-out'}));
  }catch{
    // Keep the previous message when a font fails or the visitor interrupted the fade.
    if(id===transitionId)stopTransition();
  }
}
function schedule(){
  clearInterval(timer);
  if(mode==='auto' && motion.matches) timer=setInterval(advance,10000);
}
function choose(value) {
  stopTransition();
  if(value==='lotus'){
    showLotus=!showLotus;
    mode=currentTag;
  }else{
    showLotus=false;
    mode=value;
  }
  if(mode==='auto')position=Math.max(0,sequence.indexOf(currentTag));
  const tag=mode==='auto'?sequence[position]:mode;
  try{
    if(mode==='auto')localStorage.removeItem(preference);
    else localStorage.setItem(preference,JSON.stringify({tag,lotus:showLotus}));
  }catch{ /* In private browsing, a choice can still apply to this visit. */ }
  renderLanguage(tag);
  picker.close();
  announcement.lang=tag;
  announcement.textContent=byTag.get(tag).native+' · '+translations[tag][0];
  schedule();
}
for(const data of greetings){
  const choice=document.createElement('button');
  choice.className='choice';
  choice.type='button';
  const label=document.createElement('small');
  label.textContent=data.name;
  choice.append(nativeText(data,true),label);
  byId('choices').appendChild(choice);
  options.set(data.tag,choice);
}
options.set('en',byId('english'));
options.set('auto',byId('auto'));
for(const [key,choice] of options)choice.addEventListener('click',()=>choose(key));
function openPicker(){
  stopTransition();
  for(const [key,choice] of options){
    if(key===currentTag) choice.setAttribute('aria-current','true');
    else choice.removeAttribute('aria-current');
  }
  picker.showModal();
  picker.scrollTop=0;
}
byId('languages').addEventListener('click',openPicker);
ornament.addEventListener('click',openPicker);
picker.querySelector('.close').addEventListener('click',()=>picker.close());
picker.addEventListener('click',e=>{if(e.target===picker)picker.close()});
byId('reset').addEventListener('click',()=>choose('lotus'));
picker.addEventListener('close',schedule);
motion.addEventListener('change',schedule);
try{
  const saved=JSON.parse(localStorage.getItem(preference));
  if(saved && byTag.has(saved.tag)){
    mode=saved.tag;
    showLotus=saved.lotus===true;
  }
}catch{ /* Use the default cycle if storage is unavailable. */ }
renderLanguage(mode==='auto'?sequence[0]:mode);
schedule();

// Sound starts on. Create the audio context within the first diya or unmute tap.
let audio;
let enabled=sound.getAttribute('aria-pressed')==='true';
let lastChime = -Infinity;
const partials = [[.5,.07,3.2],[1,.28,5.8],[1.004,.13,5.2],[1.494,.072,3.5],[2.017,.046,3],[2.62,.028,1.8],[3.76,.023,1.6],[4.08,.012,1.4],[5.44,.009,.9]];
async function chime(){
  if (!enabled) return;
  let context;
  try {
    if (!audio || audio.state==='closed') {
      audio=new (window.AudioContext||window.webkitAudioContext)();
      lastChime=-Infinity;
    }
    context=audio;
    if (context.state!=='running') await context.resume();
  } catch {
    if (!enabled || context!==audio) return;
    setSound(false);
    announcement.lang='en';
    announcement.textContent='Temple chimes are unavailable on this device.';
    return;
  }
  // A mute or another tap can arrive while the browser resumes playback.
  if (!enabled || context!==audio || audio.currentTime-lastChime<.45) return;
  const start=audio.currentTime+.02;
  lastChime=start;
  for(const [mult,level,life] of partials){
    const tone=audio.createOscillator(),env=audio.createGain();
    tone.frequency.value=440*mult;
    env.gain.setValueAtTime(.00001,start);
    env.gain.exponentialRampToValueAtTime(level*.49,start+.012);
    env.gain.exponentialRampToValueAtTime(.00001,start+life);
    tone.connect(env);env.connect(audio.destination);
    tone.start(start);tone.stop(start+life+.03);
  }
}
function setSound(value){
  enabled=value;
  sound.setAttribute('aria-pressed',String(enabled));
  if (enabled) return chime();
  if (audio && audio.state!=='closed') audio.close().catch(()=>{});
  audio=undefined;
}
sound.addEventListener('click',()=>setSound(!enabled));

const docks=[[49,78],[57,57],[43,46],[60,86],[38,81],[52,35],[67,66],[30,58],[44,91],[54,90],[62,43],[49,57]];
function floatLamp(){
  const index = count%docks.length;
  const [x,y]=docks[index];
  count++;
  const lamp = document.createElement('div');
  const uid='lamp'+count;
  lamp.className='lamp';
  lamp.style.setProperty('--landing',x+'%');
  lamp.style.setProperty('--waterline',y+'%');
  lamp.style.setProperty('--offset',(-count*1.34)+'s');
  lamp.innerHTML=`<svg viewBox="0 0 108 90" fill="none">
    <defs>
      <radialGradient id="${uid}-glow"><stop stop-color="#fff8b0"/><stop offset=".36" stop-color="#ffd24b" stop-opacity=".82"/><stop offset="1" stop-color="#ffa510" stop-opacity="0"/></radialGradient>
      <linearGradient id="${uid}-bowl" x2="0" y2="1"><stop stop-color="#dc6321"/><stop offset=".5" stop-color="#983410"/><stop offset="1" stop-color="#482414"/></linearGradient>
    </defs>
    <ellipse cx="54" cy="61" rx="52" ry="5.1" stroke="#fff9bf" stroke-width=".8" opacity=".7"/>
    <path d="M24 69h57m-42 5h29m-23 5h15m-11 5h13" stroke="#ffdf68" stroke-linecap="round" stroke-width="2.4"/>
    <ellipse cx="54" cy="61" rx="35" ry="3.6" fill="#331e10" opacity=".43"/>
    <path d="M20 47 Q54 40 88 47 Q80 61 54 61 Q28 61 20 47" fill="url(#${uid}-bowl)"/>
    <ellipse cx="54" cy="47" rx="34" ry="3.8" fill="#ffab09" stroke="#71300e" stroke-width=".9"/>
    <ellipse cx="54" cy="47" rx="26" ry="2" fill="#fff661"/>
    <g class="flame">
      <circle cx="54" cy="34" r="42" fill="url(#${uid}-glow)"/>
      <path d="M54 47C40 40 55 28 53 12C60 25 68 44 54 47Z" fill="#ff9e03"/>
      <path d="M54 47C45 41 54 32 54 21C56 31 64 43 54 47Z" fill="#fff390"/>
      <path d="M54 46C48 40 55 39 54 31C60 40 58 45 54 46Z" fill="#fff"/>
    </g>
  </svg>`;
  if (river.children.length>=docks.length) river.firstElementChild.remove();
  river.appendChild(lamp);
  if(motion.matches){
    lamp.animate([
      {opacity:0,translate:'0 2rem',scale:.4},
      {opacity:1,translate:'0 -.25rem',scale:1.24,offset:.37},
      {opacity:1,translate:'0 0',scale:1}
    ],{duration:1150,easing:'ease-out'});
    document.querySelector('.sunlight').animate([{opacity:.55,scale:.8},{opacity:1,scale:1.5},{opacity:1,scale:1}],{duration:1850});
    light.querySelector('svg').animate([{scale:1},{scale:1.22},{scale:1}],{duration:480});
  }
  buttonText();
  announcement.lang='en';
  announcement.textContent='You lit '+(count===1?'a diya':count+' diyas')+' on the river.';
  chime();
}
function waterBounds(){
  const scene=document.querySelector('.scene');
  const fraction=mobile.matches ? .174 : .201;
  river.style.top='auto';
  river.style.height=scene.offsetHeight*fraction+'px';
}
waterBounds();
window.addEventListener('resize',waterBounds);
light.addEventListener('click',floatLamp);
