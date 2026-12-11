import { Rive, RuntimeLoader, Layout, Fit, Alignment, type ViewModelInstanceColor, type ViewModelInstanceEnum } from '@rive-app/canvas-lite';
import wasm from '@rive-app/canvas-lite/rive.wasm?url';
import { ACTIVITIES, LABELS, validateFile, validateEnum, type Activity } from './contract';
import './style.css';

RuntimeLoader.setWasmUrl(wasm);
const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const file = get<HTMLInputElement>('file');
const canvas = get<HTMLCanvasElement>('avatar');
const result = get('result');
const empty = get('empty');
const video = get<HTMLVideoElement>('blu-video');
const background = get<HTMLInputElement>('background');
const controlPanel = get('playground-controls');
let videoMode = false;
const states = get('states');
const stress = get<HTMLButtonElement>('stress');
const stop = get<HTMLButtonElement>('stop');
const clear = get<HTMLButtonElement>('clear');
const motion = get<HTMLInputElement>('motion');
const speed = get<HTMLInputElement>('speed');
const log = get('log');
let player: Rive | undefined;
let binding: ViewModelInstanceEnum | null = null;
let accent: ViewModelInstanceColor | null = null;
const accentInput = get<HTMLInputElement>('accent');
let activity: Activity = 'idle';
let generation = 0;
let interval: number | undefined;
const inspector = get('rig-inspector'), orbitControls = get('orbit-controls');
const yawInput = get<HTMLInputElement>('yaw'), pitchInput = get<HTMLInputElement>('pitch'), zoomInput = get<HTMLInputElement>('zoom');
const resumeButton = get<HTMLButtonElement>('resume-animation');
const wrap = document.querySelector<HTMLElement>('.canvas-wrap')!;
let canOrbit = false, manual = false, yaw = 0, pitch = 0, zoom = 100;
let orbitAnimation='InspectOrbit', orbitYawStep=5;
let drag: {id:number;x:number;y:number;yaw:number;pitch:number} | undefined;
function setZoom(value:number) {
  zoom = Math.min(250, Math.max(50, Math.round(value/5)*5));
  zoomInput.value = String(zoom);
  get('zoom-value').textContent = zoom+'%';
  canvas.style.transform = 'scale('+zoom/100+')';
}
function setOrbit(y:number,p:number) {
  if (!canOrbit || !player) return;
  if(!manual){
    stopStress();
    player.stop('BotAvatarV1');
    player.pause(orbitAnimation);
    manual = true;
    resumeButton.hidden = false;
  }
  yaw = ((y+180)%360+360)%360-180;
  pitch = Math.max(-75,Math.min(75,p));
  const yStep=Math.round(yaw/5), pStep=Math.round(pitch/5);
  yawInput.value=String(yStep*5); pitchInput.value=String(pStep*5);
  get('yaw-value').textContent=yawInput.value+'°';get('pitch-value').textContent=pitchInput.value+'°';
  // InspectOrbit is a separately authored pose grid. The normal activity
  // machine is stopped during inspection. Only the named timeline is scrubbed.
  player.scrub(orbitAnimation,((pStep+15)*(360/orbitYawStep+1)+(yStep*5+180)/orbitYawStep)/60);
}
function resumeAnimation(){
  if(!manual) return;
  manual=false; resumeButton.hidden=true;
  player?.stop(orbitAnimation);
  if(player){
    const vm=player.viewModelInstance;
    player.play('BotAvatarV1');
    player.bindViewModelInstance(vm);
    if(motion.checked||document.hidden) player.pause('BotAvatarV1');
  }
}
wrap.addEventListener('pointerdown',e=>{
  if(!canOrbit || e.button!==0) return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch};
  wrap.setPointerCapture(e.pointerId);wrap.classList.add('dragging');
  setOrbit(yaw,pitch);
});
wrap.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  setOrbit(drag.yaw+(e.clientX-drag.x)*.6,drag.pitch-(e.clientY-drag.y)*.6);
});
function endDrag(e:PointerEvent){
  if(drag?.id===e.pointerId){drag=undefined;wrap.classList.remove('dragging');}
}
wrap.addEventListener('pointerup',endDrag);wrap.addEventListener('pointercancel',endDrag);wrap.addEventListener('lostpointercapture',endDrag);
wrap.addEventListener('wheel',e=>{
  if(!binding)return;
  e.preventDefault();
  setZoom(zoom*Math.exp(-Math.max(-100,Math.min(100,e.deltaY))*.0025));
},{passive:false});
yawInput.addEventListener('input',()=>setOrbit(Number(yawInput.value),pitch));
pitchInput.addEventListener('input',()=>setOrbit(yaw,Number(pitchInput.value)));
zoomInput.addEventListener('input',()=>setZoom(Number(zoomInput.value)));
get('reset-view').addEventListener('click',()=>{setZoom(100);if(manual)setOrbit(0,0);});
resumeButton.addEventListener('click',resumeAnimation);

const resize = new ResizeObserver(() => { if (binding) player?.resizeDrawingSurfaceToCanvas(); });
resize.observe(canvas);
const buttons = ACTIVITIES.map(value => {
  const button = document.createElement('button');
  button.textContent = LABELS[value];
  button.dataset.activity = value;
  button.disabled = true;
  button.setAttribute('aria-pressed', String(value === activity));
  button.addEventListener('click', () => { stopStress(); setActivity(value); });
  states.append(button);
  return button;
});
function setActivity(next: Activity) {
  if (!binding) return;
  resumeAnimation();
  if(next === activity) return;
  binding.value = next;
  activity = next;
  get('status').textContent = LABELS[next];
  for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.activity === next));
  const row = document.createElement('li');
  row.textContent = new Date().toISOString().slice(11, 23) + ' · ' + LABELS[next];
  log.prepend(row);
  while (log.children.length > 16) log.lastElementChild?.remove();
}
function stopStress() {
  if (interval !== undefined) window.clearInterval(interval);
  interval = undefined;
  stop.disabled = true;
  stress.disabled = !binding || motion.checked;
}
function controls(ready: boolean) {
  buttons.forEach(b => b.disabled = !ready);
  stress.disabled = !ready || motion.checked;
  motion.disabled = !ready;
  accentInput.disabled = !ready || !accent;
  speed.disabled = !ready;
  clear.disabled = !player && !ready && !videoMode;
}
function reset() {
  generation++;
  videoMode=false;video.pause();video.removeAttribute('src');video.load();video.hidden=true;canvas.hidden=false;background.disabled=false;controlPanel.removeAttribute('inert');controlPanel.classList.remove('video-only');
  stopStress();
  binding = null;
  accent = null;
  canOrbit=false;manual=false;drag=undefined;yaw=0;pitch=0;
  wrap.classList.remove('orbitable','dragging');
  inspector.hidden=true;orbitControls.hidden=true;resumeButton.hidden=true;
  yawInput.value='0';pitchInput.value='0';get('yaw-value').textContent='0°';get('pitch-value').textContent='0°';
  setZoom(100);
  player?.cleanup();
  player = undefined;
  canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
  activity = 'idle';
  get('status').textContent = LABELS.idle;
  get('filename').textContent = 'No avatar loaded';
  empty.hidden = false;
  log.replaceChildren();
  motion.checked = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  buttons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.activity === 'idle')));
  controls(false);
}
function fail(message: string) {
  reset();
  result.textContent = message;
  result.dataset.kind = 'error';
}
file.addEventListener('change', async () => {
  const selected = file.files?.[0];
  file.value = '';
  if (selected) await loadAvatar(selected);
});
async function loadAvatar(selected: File) {
  reset();
  const token = generation;
  try {
    validateFile(selected.name, selected.size);
    result.textContent = 'Inspecting Rive file…';
    result.dataset.kind = '';
    const buffer = await selected.arrayBuffer();
    if (token !== generation) return;
    if (new TextDecoder().decode(buffer.slice(0, 4)) !== 'RIVE') throw Error('Not a valid Rive file header.');
    let current: Rive;
    current = new Rive({
      buffer, canvas, artboard: 'BotAvatar', stateMachine: 'BotAvatarV1', autoplay: false,
      layout: new Layout({ fit: Fit.Contain, alignment: Alignment.Center }),
      enableRiveAssetCDN: false, shouldDisableRiveListeners: true, shouldDisableGamepad: true,
      onLoad: () => {
        if (generation !== token) return;
        try {
          const artboard = current.contents.artboards?.find(a => a.name === 'BotAvatar');
          if (!artboard?.stateMachines.some(s => s.name === 'BotAvatarV1')) throw Error('Missing BotAvatar artboard or BotAvatarV1 state machine.');
          const vm = current.viewModelByName('BotAvatarV1')?.defaultInstance();
          const prop = vm?.enum('activity');
          if (!vm || !prop) throw Error('Missing BotAvatarV1 default View Model or activity enum.');
          validateEnum(prop.values, prop.value);
          current.bindViewModelInstance(vm);
          current.volume = 0;
          binding = prop;
          orbitAnimation=artboard.animations.includes('InspectOrbitCompact')?'InspectOrbitCompact':'InspectOrbit';
          orbitYawStep=orbitAnimation==='InspectOrbitCompact'?10:5;
          canOrbit=artboard.animations.includes(orbitAnimation);
          inspector.hidden=false;orbitControls.hidden=!canOrbit;
          wrap.classList.toggle('orbitable',canOrbit);
          get('orbit-help').textContent=canOrbit?'Drag to orbit. Scroll to zoom. Use sliders for precise adjustments.':'Scroll to zoom, or use the slider. Orbit requires an InspectOrbit timeline.';
          accent = vm.color('accent');
          if (accent) accentInput.value = '#' + (accent.value & 0xffffff).toString(16).padStart(6, '0');
          current.resizeDrawingSurfaceToCanvas();
          current.play();
          if (motion.checked) requestAnimationFrame(() => { if (generation === token && motion.checked) current.pause(); });
          get('filename').textContent = selected.name;
          empty.hidden = true;
          result.textContent = 'Activity contract detected. Free Rive exports may show a brief splash. Test all states and inspect the motion.';
          result.dataset.kind = 'ok';
          controls(true);
        } catch (error) { fail(error instanceof Error ? error.message : 'Invalid avatar contract.'); }
      },
      onLoadError: () => { if (generation === token) fail('Could not load the Rive file or its required BotAvatar / BotAvatarV1 contract.'); },
    });
    player = current;
    clear.disabled = false;
  } catch (error) { if (generation === token) fail(error instanceof Error ? error.message : 'Could not load file.'); }
}
async function loadBundled(path: string) {
  const token = ++generation;
  try {
    const response = await fetch(new URL('./' + path, document.baseURI));
    if (!response.ok) throw Error('Reference avatar is unavailable.');
    const blob = await response.blob();
    if (token === generation) await loadAvatar(new File([blob], path.split('/').at(-1)!));
  } catch (error) { if (token === generation) fail(error instanceof Error ? error.message : 'Reference could not load.'); }
}
get('sample').addEventListener('click', () => void loadBundled('gourd-reference-avatar.riv'));
const gallery = get<HTMLSelectElement>('gallery');
const galleryLoad = get<HTMLButtonElement>('gallery-load');
const galleryDownload = get<HTMLAnchorElement>('gallery-download');
const galleryFiles = new Set(['openrive-robot.riv','gourd-motion-prototype.riv','gourd-surface-prototype.riv','gourd-solid-prototype.riv','solid/inspect/gourd-bot.riv']);
const expandedGallery = new URLSearchParams(location.search).get('gallery') === 'all';
if(expandedGallery){get('legacy-samples').hidden=false;for(const value of ['gourd-solid-prototype.riv','gourd-surface-prototype.riv','gourd-motion-prototype.riv','openrive-robot.riv'])gallery.add(new Option(value,value));}
function loadBlu(){
  reset();videoMode=true;canvas.hidden=true;empty.hidden=true;video.hidden=false;video.src=new URL('./blu-demo.mp4',document.baseURI).href;video.controls=true;video.muted=true;
  get('filename').textContent='Blu · recorded demonstration';get('status').textContent='Video';result.textContent='Rendered 3D animation demonstration. Interactive controls are unavailable; the licensed source model is not distributed.';result.dataset.kind='ok';background.disabled=true;controlPanel.setAttribute('inert','');controlPanel.classList.add('video-only');controls(false);void video.play().catch(()=>{});
}
video.addEventListener('error',()=>{if(videoMode){result.textContent='The Blu video could not load. Try selecting it again.';result.dataset.kind='error';}});
const solidRuntime = new Map<string,string>();
async function populateGallery(){
  const load=async(path:string)=>{const r=await fetch(new URL(path,document.baseURI));return r.ok?await r.json():[];};
  try{
    const items: {name:string;inspect:string;runtime:string}[]=await load('./solid/index.json');
    const group=document.createElement('optgroup');group.label='Whole-body gourds';
    for(const item of items){
      if(!/^solid\/inspect\/[a-z-]+\.riv$/.test(item.inspect)||!/^solid\/runtime\/[a-z-]+\.riv$/.test(item.runtime))continue;
      galleryFiles.add(item.inspect);galleryFiles.add(item.runtime);solidRuntime.set(item.inspect,item.runtime);
      if(!expandedGallery||item.inspect==='solid/inspect/gourd-bot.riv')continue;
      const opt=document.createElement('option');opt.value=item.inspect;opt.textContent=item.name+' · whole-body';group.append(opt);
    }
    if(group.children.length)gallery.append(group);
  }catch{}
  try{
    const items: {file:string;name:string}[]=await load('./gourds/index.json');
    const group=document.createElement('optgroup');group.label='Original OpenRive gourds';
    for(const item of items){
      if(!/^gourds\/[a-z-]+\.riv$/.test(item.file))continue;
      galleryFiles.add(item.file);if(!expandedGallery)continue;const opt=document.createElement('option');opt.value=item.file;opt.textContent=item.name;group.append(opt);
    }gallery.append(group);
  }catch{}
  gallery.disabled=false;
}
void populateGallery();
const runtimeDownload=get<HTMLAnchorElement>('runtime-download');
const runtimeLoad=get<HTMLButtonElement>('runtime-load');
gallery.addEventListener('change', () => {
  const valid = galleryFiles.has(gallery.value);
  const isBlu=gallery.value==='blu-demo.mp4', isRobot=gallery.value==='robot-glb';galleryLoad.disabled = !valid&&!isBlu&&!isRobot; galleryDownload.hidden = !valid;
  const runtime=solidRuntime.get(gallery.value);
  runtimeDownload.hidden=!runtime;runtimeLoad.hidden=!runtime;
  if(runtime)runtimeDownload.href='./'+runtime;else runtimeDownload.removeAttribute('href');
  if(valid) galleryDownload.href = './' + gallery.value;
  else galleryDownload.removeAttribute('href');
  if(!expandedGallery){if(isRobot)location.href='./glb.html?example=robot';else if(isBlu)loadBlu();else if(valid)void loadBundled(gallery.value);}
});
galleryLoad.addEventListener('click', () => {if(gallery.value==='robot-glb')location.href='./glb.html?example=robot';else if(gallery.value==='blu-demo.mp4')loadBlu();else if(galleryFiles.has(gallery.value)) void loadBundled(gallery.value);});
runtimeLoad.addEventListener('click',()=>{const path=solidRuntime.get(gallery.value);if(path)void loadBundled(path);});
accentInput.addEventListener('input', () => {if(accent) accent.value = (0xff000000 | Number.parseInt(accentInput.value.slice(1),16)) >>> 0;});
get<HTMLInputElement>('background').addEventListener('input', (e) => {document.querySelector<HTMLElement>('.canvas-wrap')!.style.backgroundColor = (e.target as HTMLInputElement).value;});
clear.addEventListener('click', () => { reset(); result.textContent = 'Avatar removed. Choose another .riv file.'; result.dataset.kind = ''; });
speed.addEventListener('input', () => { get('interval').textContent = speed.value + ' ms'; if (interval !== undefined) { stopStress(); startStress(); } });
function startStress() {
  if (!binding || motion.checked) return;
  resumeAnimation();
  let index = 0;
  const sequence: Activity[] = ACTIVITIES.flatMap(from => ACTIVITIES.filter(to => to !== from).flatMap(to => [from, to]));
  stress.disabled = true;
  stop.disabled = false;
  interval = window.setInterval(() => setActivity(sequence[index++ % sequence.length]!), Number(speed.value));
}
stress.addEventListener('click', startStress);
stop.addEventListener('click', stopStress);
motion.addEventListener('change', () => {
  stopStress();
  if (motion.checked) player?.pause();
  else if(!manual) player?.play('BotAvatarV1');
  controls(!!binding);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { stopStress(); player?.pause(); video.pause(); }
  else if(videoMode)void video.play().catch(()=>{});
  else if (!motion.checked && binding && !manual) player?.play('BotAvatarV1');
});
window.addEventListener('pagehide', reset);
reset();
