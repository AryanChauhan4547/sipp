// Offline canvas shared by the sandboxed web frame and native WebView.
// Only aggregate growth, catalog indices and current conditions enter the frame.
import { newTrees, newBerries } from './catalog';
import type { GardenEvent } from './events';
import type { Conditions } from './weather';
export type Scene = {
  eventData: GardenEvent;
  dormant: boolean;
  thirsty: boolean;
  stage: number;
  reviving: boolean;
  month: number;
  tree: number;
  berryId: number;
  target: number;
  health: number;
  progress: number;
  reduced: boolean;
  weather: string;
  forecast: Conditions | null;
};
export function sceneHTML(state: Scene) {
  return (
    '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; connect-src \'none\'"><style>body{margin:0;overflow:hidden}canvas{width:100%;display:block}</style><canvas width="880" height="880"></canvas><script>const state=' +
    JSON.stringify({
      ...state,
      treeArt: newTrees[state.tree - 84],
      berryArt: newBerries[state.berryId - 24],
    }).replaceAll('<', '\\u003c') +
    ';' +
    renderer +
    '</script>'
  );
}
const renderer = String.raw`
const c = document.querySelector('canvas').getContext('2d'),
  pi = Math.PI;
c.scale(2, 2);
const {
  dormant,reviving,thirsty,stage:level,treeArt,berryArt,month,
  tree,
  berryId,
  target,
  health,
  progress,
  weather: observation,
  eventData,
  forecast: measured,
  reduced,
} = state;
const weather = observation;
const forecast = measured;
const current = () => tree;
const variety =
  berryArt ? berryArt.shape : berryId < 8
    ? berryId
    : [5, 5, 1, 6, 4, 2, 2, 5, 3, 1, 0, 0, 4, 6, 1, 7][berryId - 8];
let g = reduced ? target : Math.max(0,target-.025),
  h = health,
  fill = reduced ? progress : Math.max(0,progress-.1),
  last = -1,
  time = 0,
  light = hour(),
  tap = -5,
  shower = reviving && !reduced ? .15 : -5;
const shapes = [
  1, 2, 5, 5, 1, 4, 6, 3, 11, 0, 3, 4, 6, 2, 3, 4, 1, 3, 6, 3, 3, 3, 7, 6, 2, 1,
  1, 2, 1, 0, 10, 3, 7, 3, 7, 7, 3, 7, 3, 3, 7, 7, 3, 7, 6, 7, 3, 7, 0, 4, 4, 0,
  0, 4, 4, 5, 0, 11, 6, 6, 3, 6, 2, 3, 7, 4, 6, 6, 2, 4, 6, 1,
];
const pigment =
  '92bf43 ef5862 ffa445 f26932 edcf46 52326e f7a236 d4d854 b47745 96bb61 ff8e22 b93e31 95af35 e13539 b68952 693571 96a83d a8bf52 ffd534 a1cc53 c9a146 98816a ff9224 a26035 59234a edb445 ef4056 a02543 649c3c 8da961 71983f f9ac57 7ab338 fb861b e6c619 ffc922 e45d23 8fc546 f98623 a6b635 ebc829 639c39 f99924 d8cb45 688630 d4d452 ef8228 73aa31 d7a354 583980 f9c132 995b35 d23535 a7bc47 8e435b f49843 a4c056 4a693a ffbe27 b57545 b0a154 afb739 e5be6e e7b751 509539 a9c048 93be49 97b43e e03528 432248 a9ba46 c7294c'.split(
    ' ',
  );
function species() {
  return treeArt ? treeArt.shape : current() < 12 ? current() : shapes[current() - 12];
}
const glazes = [
  '#ee9355',
  '#ea8594',
  '#f0c557',
  '#efa28d',
  '#eab252',
  '#b096dc',
  '#d492c1',
  '#b2c867',
  '#e47761',
  '#62b8bb',
  '#71bb86',
  '#84b5df',
];
function grad(y, z, a, b) {
  let f = c.createLinearGradient(0, y, 0, z);
  f.addColorStop(0, a);
  f.addColorStop(1, b);
  return f;
}
function oval(x, y, w, l, color, angle = 0) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, w, l, angle, 0, 2 * pi);
  c.fill();
}
function line(x, y, u, v, a, b, w, color) {
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo(u, v, a, b);
  c.lineWidth = w;
  c.lineCap = 'round';
  c.strokeStyle = color;
  c.stroke();
}
const clamp = (x) => Math.min(1, Math.max(0, x)),
  sin = Math.sin;
function leaf(x, y, len, angle, i, kind = species()) {
  c.save();
  c.translate(x, y);
  c.rotate(angle + 0.055 * sin(time * 2 + i));
  c.scale(len / 40, len / 40);
  let hue = has('Autumn')
      ? 25 + 17 * sin(i)
      : has('Winter', 'Snow')
        ? 163 + 14 * sin(i)
        : 34 + h * 100 + 8 * sin(i),
    l = 30 + 8 * sin(i * 7);
  c.fillStyle = grad(
    -14,
    12,
    'hsl(' + hue + ' 45% ' + (l + 27) + '%)',
    'hsl(' + (hue + 13) + ' 52% ' + l + '%)',
  );
  if (kind === 9)
    c.fill(
      new Path2D(
        'M0 0 Q3 -21 13 -10 Q25 -29 24 -10 Q45 -14 42 0 Q41 8 25 7 Q26 26 13 10 Q4 20 0 0',
      ),
    );
  else {
    if ([5, 6, 8].includes(kind)) c.scale(1.15, 0.55);
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(6, -19, 30, -15, 41, -3);
    c.bezierCurveTo(29, 12, 10, 18, 0, 0);
    c.fill();
  }
  if (has('Snow', 'Winter') && i % 3 === 0) oval(18, -8, 14, 4, '#f5fcffde');
  line(0, 0, 17, -3, 35, -3, 1.2, '#faffb882');
  c.restore();
}
function has(...names) {
  const family={Blizzard:'Snow','Blowing snow':'Snow',Sleet:'Rain',Sandstorm:'Wind','Sea fog':'Fog','Freezing drizzle':'Drizzle','Freezing rain':'Rain','Snow grains':'Snow','Snow showers':'Snow','Showers':'Rain',Frost:'Winter',Mist:'Fog',Dust:'Wind'};
  return names.includes(weather)||names.includes(family[weather]);
}
function breeze() {
  return has('Wind', 'Heavy rain', 'Thunderstorm') ? 2.8 : 1;
}
function atmosphere() {
  c.save();
  const storm = has('Thunderstorm', 'Heavy rain', 'Hail');
  if (has('Spring', 'Autumn', 'Winter', 'Summer')) {
    const top = {
      Spring: '#f7bedb',
      Autumn: '#ffab53',
      Winter: '#d9eeff', Frost: '#b9edf8',
      Summer: '#ffe883',
    }[weather];
    c.globalAlpha = 0.32 * (1 - dark);
    c.fillStyle = grad(0, 440, '#ffffff00', top);
    c.fillRect(0, 0, 440, 440);
    c.globalAlpha = 1;
  }
  if (has('Winter', 'Snow'))
    oval(214, 430, 365, 96, grad(335, 440, '#fff', '#c9e3fa'));
  if (has('Autumn'))
    oval(214, 430, 365, 96, grad(335, 440, '#f6cd75', '#d99349'));
  if (storm || has('Rain', 'Clouds', 'Snow', 'Drizzle', 'Fog')) {
    c.fillStyle = storm ? '#223651bf' : '#6f8eab67';
    c.fillRect(0, 0, 440, 440);
    for (let i = 0; i < 14; i++)
      oval(
        i * 42 - 45 + 20 * sin(time * 0.3 + i),
        25,
        86,
        56 + 24 * sin(i),
        storm ? '#50647e' : '#d5e0eb',
      );
  }
  if (has('Thunderstorm') && time % 8 < 0.65 && !reduced) {
    c.globalAlpha = sin(((time % 8) / 0.65) * pi);
    c.shadowColor = 'white';
    c.shadowBlur = 20;
    c.fillStyle = '#fff';
    c.fill(new Path2D('M320 53L268 133L297 120L251 210L316 108L287 118Z'));
  }
  c.restore();
}
function particles() {
  c.save();
  const snow = has('Snow', 'Winter'),
    rain = has('Rain', 'Thunderstorm', 'Drizzle', 'Heavy rain'),
    fall = has('Autumn', 'Spring');
  if (rain || snow || fall || has('Hail')) {
    c.save();
    if (rain || has('Hail')) {
      c.beginPath();
      c.rect(0, 0, 440, 440);
      c.rect(265, 189, 150, 211);
      c.clip('evenodd');
    }

    const n = has('Heavy rain')
      ? 190
      : fall
        ? 35
        : has('Drizzle', 'Winter')
          ? 48
          : 100;
    for (let i = 0; i < (reduced ? 12 : n); i++) {
      const z = 0.4 + ((i * 79) % 100) / 100,
        v = (reduced ? 0 : time) * z;
      const y =
        ((i * 79 + v * (rain ? 410 : has('Hail') ? 350 : fall ? 51 : 39)) %
          490) -
        25;
      const x =
        ((i * 173 + 560 - y * 0.18 * breeze() + (!rain ? 23 * sin(v + i) : 0)) %
          500) -
        24;
      if (rain) {
        line(
          x,
          y,
          x + z * breeze(),
          y - 6 * z,
          x + z * 2 * breeze(),
          y - 12 * z,
          0.95,
          '#e5f6ffbe',
        );
        if (y > 355) oval(x, 385 + (i % 35), 6 * z, 1.4, '#d5faff88');
      } else if (fall) {
        c.save();
        c.translate(x, y);
        c.rotate(v * 2 + i);
        oval(
          0,
          0,
          7 * z,
          3 * z,
          has('Spring') ? '#ffcedf' : ['#c65120', '#ed952b', '#ffd255'][i % 3],
        );
        c.restore();
      } else oval(x, y, z * 2.4, z * 2.4, '#fffefaed');
    }
    c.restore();
  }
  if (has('Fog'))
    for (let i = 0; i < 4; i++) {
      const y = 120 + i * 86 + 15 * sin(time + i);
      let f = grad(y - 95, y + 95, '#ffffff00', '#ffffff00');
      f.addColorStop(0.5, '#eef5ff8e');
      c.fillStyle = f;
      c.fillRect(0, y - 95, 440, 190);
    }
  if (has('Wind'))
    for (let i = 0; i < 10; i++) {
      let x = ((i * 133 + time * 160) % 650) - 170,
        y = 54 + i * 38;
      line(x, y, x + 60, y - 30, x + 140, y - 10, 2, '#ffffffad');
    }
  if (has('Summer'))
    for (let i = 0; i < 8; i++) {
      let x = 15 + i * 61;
      line(x, 410, x + 13 * sin(time * 2 + i), 370, x, 350, 3, '#fff4bc88');
    }
  c.restore();
}

let dark = 0,
  pulse = 0;
function hour() {
  let n = new Date();
  return n.getHours() + n.getMinutes() / 60;
}
function sky(k) {
  let v = hour();
  light = (light + 24 + (((v - light + 36) % 24) - 12) * k) % 24;
  dark = forecast
    ? 1 - forecast.is_day
    : clamp((Math.abs(light - 12) - 5.3) / 2.2);
  pulse = clamp(1 - (time - tap) / 1.3);
  c.fillStyle = grad(0, 390, '#82d4f4', '#fff7ca');
  c.fillRect(0, 0, 440, 440);
  c.globalAlpha = clamp(1 - Math.abs(Math.abs(light - 12) - 6) / 2.1);
  c.fillStyle = grad(0, 326, light < 12 ? '#ac96de' : '#b46699', '#ffba74');
  c.fillRect(0, 0, 440, 440);
  c.globalAlpha = dark;
  c.fillStyle = grad(0, 400, '#10173f', '#7167aa');
  c.fillRect(0, 0, 440, 440);
  for (let i = 1; i < 75; i++)
    oval(
      (i * 137) % 440,
      (i * i * 13) % 263,
      0.9 + 0.65 * sin(i + time * 2),
      1.3,
      '#fffdef',
    );
  c.globalAlpha = 1;
  let moon = dark > 0.65,
    x = moon ? 343 : 65 + clamp((light - 6) / 12) * 305,
    y = moon ? 94 : 179 - 104 * sin(pi * clamp((light - 6) / 12));
  c.save();
  c.shadowColor = moon ? '#c7eaff' : '#ffec86';
  c.shadowBlur = 52;
  oval(x, y, 29, 29, moon ? '#fffbed' : '#fff7bd');
  c.restore();
  if (moon) {
    oval(x - 10, y - 9, 7, 7, '#dddde5');
    oval(x + 9, y + 8, 5, 5, '#e8e4dc');
  }
  for (let i = 0; i < 4; i++) {
    let a = ((i * 173 + time * 6) % 680) - 110,
      b = 98 + i * 27;
    c.globalAlpha = 0.42 - dark * 0.33;
    oval(a, b, 63, 9, 'white');
    oval(a - 10, b - 5, 24, 13, 'white');
    c.globalAlpha = 1;
  }
}
function fruit(x, y, s, i) {
  let type = species();
  c.save();
  c.translate(x, y);
  c.rotate(0.1 * sin(time * 1.8 + i));
  c.scale(s * 1.14, s * 1.14);
  let f = c.createRadialGradient(-6, -7, 1, 0, 0, 19);
  let colors = [
    ['#ff9781', '#ed2837', '#9a1027'],
    ['#ffff9e', '#bdce32', '#6b9222'],
    ['#ff8794', '#db173e', '#800025'],
    ['#ffe588', '#ff9918', '#d94d0c'],
    ['#deafff', '#8353b6', '#44265e'],
    ['#fff094', '#ff9b60', '#e35759'],
    ['#fff387', '#ffb72a', '#e76515'],
    ['#fffda4', '#ffdf20', '#c6a611'],
    ['#ff7a66', '#c51933', '#700d30'],
    ['#eea6df', '#804381', '#3d224e'],
    ['#b3db64', '#508f3c', '#18543b'],
    ['#ffc154', '#fb6c16', '#c7480f'],
  ][type];
  if (current() >= 12)
    colors = ['#fff5a9', treeArt?.color ?? '#' + pigment[current() - 12], '#603629'];
  colors.forEach((a, j) => f.addColorStop(j / 2, a));
  line(0, -9, 1, -20, 5, -23, 2, '#64462b');
  if (type === 2) {
    for (let a of [-1, 1]) {
      line(3, -21, a * 4, -17, a * 10, 1, 1.7, '#537125');
      oval(a * 10, 3, 9, 10, f);
      oval(a * 10 - 3, 0, 2, 2, '#ffc9d5');
    }
  } else {
    c.fillStyle = f;
    if (type === 6)
      c.fill(new Path2D('M-5 -16 C-23 -10 -9 24 12 17 C6 9 23 -17 -5 -16'));
    else if (type === 7)
      c.fill(
        new Path2D(
          'M-18 5 Q-22 1 -16 -2 C-13 -17 11 -17 16 -6 Q23 -6 17 1 C14 14 -10 20 -18 5',
        ),
      );
    else if (type === 8) {
      oval(0, 0, 16, 16, f);
      c.fillStyle = '#9c1934';
      c.fill(new Path2D('M-5 13L-7 22L-1 18L4 22L6 13Z'));
    } else if (type === 9 || type === 10) {
      c.fill(
        new Path2D('M-3 -20 Q-4 -13 -12 -5 C-28 27 28 27 12 -5 Q4 -13 3 -20Z'),
      );
      if (type === 9) line(1, -14, 8, 4, 2, 15, 1, '#e4aec8');
    } else if (type === 11) {
      oval(0, 1, 18, 14, f);
      for (let a of [-1, 1]) oval(a * 5, -11, 8, 3, '#46782e', a * 0.4);
    } else if (type === 1) {
      c.fillStyle = f;
      c.fill(
        new Path2D(
          'M0 -18 C10 -18 6 -9 14 1 Q24 19 0 19 Q-24 19 -14 1 C-6 -9 -10 -18 0 -18',
        ),
      );
    } else if (type === 0 || type === 5) {
      c.fillStyle = f;
      c.fill(new Path2D('M0 -12 C26 -24 20 19 0 15 C-19 21 -27 -23 0 -12'));
      if (type === 5) line(0, -12, 10, 0, 0, 15, 1, '#df653c');
    } else oval(0, 0, type === 4 ? 13 : 16, 17, f);
    oval(-7, -6, 3, 1.7, '#ffffddac', -0.8);
  }
  leaf(3, -20, 17, 0.24, i);
  c.restore();
}
// The event sky sits behind the trees. The real observation remains in the app header.
function weatherDetails(){
  c.save()
  c.globalAlpha=eventData?.intensity??.86
  if(has('Blizzard','Blowing snow','Sandstorm','Sleet')){
    const sand=has('Sandstorm'), dense=has('Blizzard','Sandstorm')
    c.fillStyle=sand?'#df9f4a42':'#d8edff33';c.fillRect(0,0,440,440)
    for(let i=0;i<(dense?86:45);i++){
      const x=(i*47+time*(sand?100:175))%460-10
      const y=has('Blowing snow')?385+28*sin(i+time):(i*71+time*(has('Sleet')?320:56))%440
      line(x,y,x+6,y+1,x+12,y+(has('Sleet')?19:3),1+i%2,sand?'#c9964f':'#f9fcff')
    }
  }
  if(has('Haze','Sea fog','Heat shimmer','Sun halo')){
    if(has('Sun halo')){
      for(let i=0;i<4;i++){c.strokeStyle=['#fff6b8','#fdddc2','#ffffff','#b9e6fc'][i];c.beginPath();c.arc(145,92,40+2*i+3*sin(time),0,2*pi);c.stroke()}
    }else for(let i=0;i<14;i++){
      const x=220+60*sin(i+time*.4),y=(has('Sea fog')?235:80)+i*12
      if(has('Heat shimmer'))line(x+i*27-170,350,x+i*27-150+12*sin(time*2),297,x+i*27-170,250,3,'#fff3b660')
      else oval(x,y,300,21,has('Haze')?'#ffdf9422':'#f0fcff38')
    }
  }
  if(has('Sunbeams')){
    for(let i=0;i<5;i++){
      c.fillStyle='#ffed9255';c.beginPath();c.moveTo(290+i*22,0)
      c.lineTo(15+i*74+20*sin(time*.6),360);c.lineTo(50+i*74,360);c.fill()
    }
  }
  if(has('Freezing drizzle','Freezing rain','Snow grains','Snow showers','Frost','Showers','Dust','Mist','Dew')){
    const ice=has('Freezing drizzle','Freezing rain','Snow grains','Snow showers','Frost')
    for(let i=0;i<36;i++){
      const t=(time*.34+i*.137)%1,x=(i*83+time*(has('Dust')?67:0))%440
      if(has('Dew'))oval(x,365+i%6*11,2+t,3+t,'#ccf7ff')
      if(has('Mist'))oval(x+24*sin(time*.5),100+i*8,110,9,'#ffffff13')
      if(has('Dust'))oval(x,186+120*sin(i+time*.6),4,2,'#edb350aa')
      if(has('Showers')){c.strokeStyle='#ceefff';c.beginPath();c.ellipse(x,355+i%7*10,12*t,3*t,0,0,2*pi);c.stroke()}
      if(ice){
        const y=has('Frost')?370+i%6*9:t*410
        const r=has('Snow grains')?1.6:has('Snow showers')?5:3
        for(let a=0;a<3;a++){const dx=r*sin(a*pi/3),dy=r*Math.cos(a*pi/3);line(x-dx,y-dy,x,y,x+dx,y+dy,1.3,'#ebffff')}
      }
    }
  }
  c.restore()
}
function storySky(){
 if(!eventData)return
 const {name,tier,stage}=eventData
 const peak=stage==='Peak'
 const fading=stage==='Afterglow'
 c.save()
 c.globalAlpha=eventData.intensity
 if(tier==='Monthly'){
   c.fillStyle=grad(0,355,'#0d1846',fading?'#f6ad8c77':'#3d437766')
   c.fillRect(0,0,440,355)
   for(let i=0;i<62;i++){
     const r=1+.6*sin(time*2+i)
     oval(i*137%440,(i*i*37)%202,r,r,'#fff6cd')
   }
 }
 if(name==='Aurora snowfall'||name==='Polar lights'){
   for(let band=0;band<3;band++){
     const y=85+band*34+18*sin(time*.6+band)
     c.fillStyle=grad(0,y+36,'#4e77ff00',['#51ffe9cc','#b68bffa6','#80ffc887'][band])
     c.beginPath()
     c.moveTo(0,0)
     c.lineTo(0,y)
     c.bezierCurveTo(145,y+95*sin(time*.45+band),265,y-88,440,y+18)
     c.lineTo(440,0)
     c.fill()
   }
 }
 if(name==='Midnight meteors'||name==='Starfall showers'||(tier==='Monthly'&&fading)){
   for(let i=0;i<(peak?8:3);i++){
     const u=(time*.36+i*.347)%1,x=(i*113)%550+90-u*350,y=u*255
     c.globalAlpha=sin(pi*u)
     line(x,y,x+43,y-31,x+87,y-63,1.8,'#ffe8b390')
     oval(x,y,3,3,'#fffce2')
   }
 }
 if(['Ice halo','Harvest moon','Winter crown'].includes(name)){
   const size=name==='Harvest moon'?45:26
   oval(288,96,size,size,name==='Harvest moon'?'#ffc981':'#e6f6ff')
   for(let i=0;i<3;i++){c.beginPath();c.arc(288,96,size+10+i*9+4*sin(time+i),0,2*pi);c.strokeStyle='#fffadc77';c.stroke()}
 }
 if(name==='Firefly festival'||name==='Diamond dust'){
   for(let i=0;i<64;i++){
     const r=2+1.8*sin(time*2+i)
     oval(i*41%440+10*sin(i+time),120+i*31%230+17*sin(i-time),r,r,name==='Firefly festival'?'#ffec70':'#befaff')
   }
 }
 if(name==='Moonlit lanterns'){
   for(let i=0;i<13;i++){
    const x=(i*137)%440+14*sin(time+i),y=340-(i*73+time*(12+i%7))%380
    const glow=c.createRadialGradient(x,y,1,x,y,28)
    glow.addColorStop(0,'#ffcd58b0');glow.addColorStop(1,'#ffcd5800')
    oval(x,y,28,28,glow);oval(x,y,7,10,'#ffad43');oval(x,y+6,5,3,'#fff5a3')
   }
 }
 if(name==='Rainbow rain'||name==='Moonbow'||(name==='Sun shower'&&fading)){
  c.globalAlpha=fading?.85:.5
  ;['#ff776e','#ffb555','#ffe989','#84dc99','#74bff1','#b99bec'].forEach((tone,i)=>{
    c.beginPath();c.arc(234,256,209-i*7,pi,2*pi);c.strokeStyle=tone;c.lineWidth=7;c.stroke()
  })
 }
 if(name==='Whirling petals'||name==='Golden gusts'){
   for(let i=0;i<40;i++){
    const a=time*1.1+i*.35
    oval(222+180*sin(a),175+46*Math.cos(a)+i*2,6,3,name==='Golden gusts'?'#ffb13d':'#ffb5d7',a)
   }
 }
 c.restore()
}
function draw(ms) {
  if (!reduced && ms - last < 15) return requestAnimationFrame(draw);
  time = reduced ? 0 : ms / 1000;
  last = ms;
  const k = 0.085;
  g += (target-g)*k;
  sky(k);
  oval(65, 363, 260, 112, '#aed6bc80');
  oval(390, 392, 270, 130, '#8fc8b28a');
  oval(220, 450, 390, 118, grad(332, 440, '#d6eaaa', '#9cc998'));
  for (let i = 1; i < 49; i++) {
    let x = (i * 79) % 440,
      y = 355 + ((i * 17) % 84);
    oval(x, y, 2 + (i % 3), 2, i % 3 ? '#fffadaaa' : '#6ba47d80', -0.6);
  }
  atmosphere();
  c.fillStyle = 'rgba(12,24,72,' + 0.66 * dark + ')';
  c.fillRect(0, 0, 440, 440);
  c.save();
  storySky();
  c.translate(174, 373);
  c.scale(0.86, 0.94);
  c.translate(-220, -370);
  const t = species(),
    pot = current() === 7,
    bush = t === 8 || t === 9;
  if (pot) {
    oval(220, 398, 100, 14, '#40775129');
    oval(220, 397, 69, 8, '#34574140');
    oval(220, 317, 69, 14, '#ae5538');
    oval(220, 317, 61, 10, '#68422f');
  } else {
    oval(220, 372, 120, 17, '#49784942');
    oval(220, 370, 55, 9, '#86624180');
  }

  const buds = [],
    base = pot ? 317 : 370,
    scale = Math.sqrt(g);
  const high = [275, 300, 258, 268, 280, 242, 285, 205, 193, 206, 306, 278][t];
  const wide = [140, 96, 142, 131, 126, 153, 151, 105, 158, 150, 122, 135][t];
  const H = (target>0?27:0) + scale * high,
    W = scale * wide,
    wind = 5 * breeze() * sin(time * 1.4) + 9 * pulse * sin((time - tap) * 7);
  if(target>0){
  const fork = base - H * (bush ? 0.025 : t === 5 ? 0.26 : 0.36);
  const stem = Math.max(1, H * (bush ? 0.022 : 0.063));
  line(220, base, 212, base - H * 0.13, 220, fork, stem, '#72452c');
  line(
    219 - stem * 0.22,
    base,
    212 - stem * 0.22,
    base - H * 0.13,
    219 - stem * 0.22,
    fork,
    stem * 0.21,
    '#ac7545',
  );
  const points = [];
  for (let j = 0; j < 7; j++) {
    const u = (j - 3) / 3,
      open = t === 5 || t === 4;
    const x = 220 + W * u + wind * scale,
      y =
        base -
        H *
          (0.98 -
            (t === 1 ? 0.48 : bush ? 0.29 : 0.32) * Math.abs(u) ** 1.6 -
            (open ? 0.28 * (1 - Math.abs(u)) : 0) +
            0.045 * sin(j * 4 + t));
    const a = clamp((g - 0.025 * Math.abs(j - 3)) * 8);
    const xx = 220 + (x - 220) * a,
      yy = fork + (y - fork) * a;
    const mid = 220 + (xx - 220) * (bush ? 0.84 : 0.42);
    line(
      220,
      fork,
      mid,
      yy + H * 0.27,
      xx,
      yy,
      Math.max(1, stem * (bush ? 0.82 : 0.38) * a),
      '#815135',
    );
    points.push([xx, yy, a, mid]);
  }
  for (let j of [3, 1, 5, 0, 6, 2, 4]) {
    const [x, y, a, mid] = points[j];
    for (let z = 0; z < (bush ? 8 : 5); z++) {
      const u = 1 - z * 0.11,
        xx = (1 - u) ** 2 * 220 + 2 * u * (1 - u) * mid + u * u * x,
        yy = (1 - u) ** 2 * fork + 2 * u * (1 - u) * (y + H * 0.27) + u * u * y;
      const side = (j + z) % 2 ? 1 : -1,
        dx = xx + side * (z ? 26 : 0) * a,
        dy = yy - (z ? 12 : 0) * a + 2 * sin(j + time);
      line(xx, yy, dx, yy, dx, dy, 2 * a + 0.1, '#80552e');
      if(dormant)continue;
      for (let n = 0; n < 5; n++) {
        const angle =
          -pi +
          0.81 * n +
          0.4 * sin(j + z) +
          ((1 - h) * 1.03 + (t === 6 ? 0.35 : 0)) * (n < 2 ? -1 : 1);
        leaf(
          dx,
          dy,
          (a * (26 + 7 * sin(n * 7 + j + z)) + (j === 3 && z === 0 ? 9 : 0)) *
            (t === 9 ? 1.16 : 1),
          angle,
          j * 16 + n + z,
        );
      }
    }
    const offset = t === 6 ? 40 : 17;
    buds.push([x, y + offset + H * (j % 2 ? 0.16 : 0.07), buds.length * 2, a]);
  }
  } else oval(220,base-3,8,4,"#96653b",-.28);
  if (!pot)
    for (let j = -12; j <= 12; j++) {
      let x = 220 + j * 3;
      line(
        x,
        375,
        x + j * 0.2,
        373,
        x + j * 0.6 + sin(time),
        367 + 4 * sin(j * 3),
        2,
        '#608a42',
      );
    }
  for (let [x, y, i, a] of buds) {
    let f = clamp((g - 0.48 - i * 0.0175) * 10),
      b = clamp((g - 0.25 - i * 0.015) * 15) * (1 - f) * a;
    if (!dormant && b > 0.01 && t !== 9) {
      for (let j = 0; j < 5; j++) {
        let r = j * pi * 0.4;
        oval(
          x + 7 * b * Math.cos(r),
          y + 7 * b * sin(r),
          7 * b,
          4 * b,
          t === 8 ? '#ff5943' : [0, 2, 5].includes(t) ? '#ffd7dc' : '#fffef0',
          r,
        );
      }
      oval(x, y, 4 * b, 4 * b, '#ffba37');
    }
    if (!dormant && f > 0.01) {
      if (t === 6) line(x, y - 44, x, y - 26, x, y, 1.6, '#657939');
      fruit(x, y + 8 * f, f, i / 2);
    }
  }
  c.save();
  if (pot) {
    const glaze = glazes[month];
    c.fillStyle = grad(325, 400, glaze, '#fff0cc');
    c.beginPath();
    c.moveTo(155, 323);
    c.lineTo(285, 323);
    c.lineTo(273, 388);
    c.bezierCurveTo(270, 405, 170, 405, 167, 388);
    c.fill();
    oval(220, 329, 70, 13, '#b95d3c');
    oval(220, 325, 71, 12, glaze);
    c.save();
    c.translate(220, 0);
    for (let j = -4; j <= 4; j++) {
      let x = j * 11;
      let y = 386 + 2 * Math.cos(j * 0.7);
      if (month % 3 === 0) oval(x, y, 2, 2, '#fffdf3');
      else if (month % 3 === 1)
        line(x - 5, y, x, y + 6, x + 5, y, 2, '#fffdf3');
      else oval(x, y, 2, 4, '#fffdf3', j % 2 ? 0.6 : -0.6);
    }
    c.restore();
  }
  c.restore();
  c.restore();
  fill += (progress - fill) * k;
  const wet = has('Rain', 'Drizzle', 'Heavy rain', 'Thunderstorm', 'Hail'),
    cold =
      has('Winter', 'Snow', 'Hail') ||
      (forecast && forecast.temperature_2m < 5);
  const gust = has('Wind', 'Heavy rain') || forecast?.wind_speed_10m >= 25,
    hot = has('Summer'),
    startled = !reduced && ((has('Thunderstorm') && time % 8 < 0.85) ||
       (eventData?.mood === 'Startled' && time % 6 < 1.35));
  const curious=eventData?.mood==='Curious', content=eventData?.mood==='Content';
  const delight=eventData?.mood==='Delighted' ? .45+.38*sin(time*1.6) : 0;
  const tP = reduced ? 0 : time;
  const revival = reviving && !reduced && tP<3.4 ? sin(pi*tP/3.4) : 0;
  const resting=revival<.12 && pulse<.1;
  const sad=dormant||(level===0 && resting);
  const hopeful=level===1 && resting && !dormant;
  const steady=level===2 && resting && !dormant;
  const playful=level===3 && resting && !dormant;
  const proud=level===4 && !dormant;
  const sigh = sad && !reduced ? Math.pow(Math.max(0,sin(tP*1.65)),4) : 0;
  const react = reduced?0:Math.pow(Math.max(0,sin(tP*.92)),3)
  const look=has('Fog','Clouds')?4*sin(tP*1.3):wet?2*sin(tP*3):0
  const flinch=has('Hail','Heavy rain')?Math.pow(Math.abs(sin(tP*4)),6):0
  const sway=has('Spring','Autumn')?.075*sin(tP*2):hot?-.06*react:0
  const hop=has('Snow','Spring','Drizzle')&&!dormant?react*7:0
  oval(341, 400, 69, 10, '#254a4938');
  c.save();
  c.translate(341+look, 402 - hop - 10*revival - (startled ? 5 : 0));
  c.rotate(sway)
  if(hopeful)c.rotate(-.055+.035*sin(tP*1.9))
  if(playful)c.rotate(.065*sin(tP*2.5))
  if(proud)c.translate(0,-5*(1-Math.cos(tP*3)))
  if(dormant){
    c.rotate(.09+.025*sin(tP)+.018*sigh*sin(tP*22))
    c.scale(1+.018*sigh,1-.045*sigh)
  }
  if(curious)c.rotate(-.12);
  c.rotate(gust ? -0.105 + 0.04 * sin(tP * 5) : 0.016 * sin(tP * 2));
  if (cold) c.translate(1.45 * sin(tP * 26), 0);
  const squash = startled ? 0.9 : 1 + 0.012 * sin(tP * 2.5) - flinch*.065 - (hot?.05*react:0);
  c.scale(0.79 / squash, 0.79 * squash);
  c.translate(-220, -400);
  if (wet) {
    c.save();
    c.translate(220, 156 + 4 * sin(tP * 3));
    c.rotate((gust ? -0.15 : 0.05)+.06*sin(tP*2));
    line(0, -10, 0, 70, 0, 155, 4, '#895027');
    c.fillStyle = '#ef8653';
    c.fill(
      new Path2D(
        'M-103 12Q-88 -42 0 -44Q88 -42 103 12Q80 -1 52 12Q25 -2 0 12Q-28 -2 -52 12Q-78 -1 -103 12',
      ),
    );
    c.fillStyle = '#ffd583';
    c.fill(
      new Path2D(
        'M-52 12Q-39 -38 0 -44L0 12Q-26 -2 -52 12M52 12Q42 -33 0 -44Q88 -42 103 12Q80 -1 52 12',
      ),
    );
    oval(0, -46, 5, 7, '#704036');
    for (let i of [-1, 1])
      oval(i * 101, 14 + ((tP * 95 + i * 16) % 55), 2, 4, '#a5e9ff');
    c.restore();
  }
  c.fillStyle = grad(309, 405, '#cc7449', '#f5b381');
  c.fill(
    new Path2D('M149 311L291 311L277 380Q276 405 220 402Q164 405 163 380Z'),
  );
  oval(220, 318, 73, 14, '#ab5433');
  oval(220, 311, 75, 15, '#ffbd8a');
  oval(220, 310, 64, 10, '#684231');
  const tone =
    berryArt ? berryArt.color : berryId >= 8
      ? [
          '#fff4d4',
          '#f58fa6',
          '#3c5396',
          '#ff953b',
          '#7b2448',
          '#bb1845',
          '#ab3144',
          '#d82738',
          '#c41e41',
          '#3c3878',
          '#ed354b',
          '#fff3d2',
          '#382435',
          '#ff8547',
          '#443d7d',
          '#63224f',
        ][berryId - 8]
      : [
          '#f03e42',
          '#3655a3',
          '#e12e67',
          '#add036',
          '#49275b',
          '#ed293a',
          '#ffb82b',
          '#352d52',
        ][variety];
  if(dormant){
    const bend=reduced?1:clamp(time/1.4)
    for(const side of [-1,1]){
      line(220,306,220+side*18,225,220+side*51,238+56*bend,4,'#916041')
      oval(220+side*51,244+56*bend,7,13,'#b47d3d',-side*.4)
    }
  }else if(progress>0){
  const size = 0.13 + 0.87 * Math.sqrt(fill);
  for (let j = -2; j <= 2; j++) {
    const x = 220 + j * 35 * size + sin(time * 2 + j) * 3,
      y =
        311 -
        size *
          ((variety === 0 ? 85 : 130) -
            Math.abs(j) * 19 +
            11 * sin(j + variety));
    line(220, 309, x, y - 5, x, y, 3, '#457234');
    for (let n = 0; n < 4; n++) {
      const side = n % 2 ? 1 : -1;
      leaf(
        x + ((220 - x) * n * n) / 22,
        y + n * size * 14,
        size * (26 + 5 * sin(j + n)),
        (side === 1 ? 0 : pi) + side * (-1 + n * 0.33 + (1 - h) * 0.9),
        j + n,
        variety === 0 ? 9 : 0,
      );
    }
    const ripen = clamp((fill - 0.24 - Math.abs(j) * 0.09) * 5);
    if (!ripen) {
      if (fill > 0.12) {
        for (let n = 0; n < 5; n++)
          oval(
            x + 5 * sin(n * 1.257),
            y + 5 * Math.cos(n * 1.257),
            4,
            4,
            '#fffefa',
          );
        oval(x, y, 3, 3, '#ffb02c');
      }
      continue;
    }
    c.save();
    c.translate(x, y + 10);
    c.scale(ripen, ripen);
    if (variety === 0) {
      c.fillStyle = tone;
      c.fill(new Path2D('M0 18 Q-31 -10 0 -10 Q31 -10 0 18'));
      for (let n = 0; n < 8; n++)
        oval(((n % 3) - 1) * 6, Math.floor(n / 3) * 6 - 4, 1, 1.5, '#ffdc86');
      for (let n = -1; n <= 1; n++) oval(5 * n, -9, 6, 3, '#387c38', n * 0.5);
    } else {
      const cluster = [2, 4, 6].includes(variety);
      for (let n = 0; n < (cluster ? 9 : variety === 3 ? 1 : 5); n++) {
        let r = cluster ? 5 : variety === 3 ? 11 : 7,
          xx = cluster
            ? ((n % 3) - 1) * (7 - Math.floor(n / 3))
            : sin(n * 2.5) * 7,
          yy = cluster ? Math.floor(n / 3) * 7 : n * 5;
        oval(xx, yy, r, r, tone);
        oval(xx - 2, yy - 2, 2, 1.5, '#ffffff88');
      }
    }
    c.restore();
  }
  }else oval(220,305,8,5,"#bd894f");
  let blink = clamp(Math.abs(sin(time * 0.91)) * 19),
    joy = sad?0:Math.max(proud?.7:0,revival, delight, pulse, clamp(1 - (time - shower) / 1.4)),
    sleep = !sad && !startled && (!eventData || content) && dark > 0.8 && joy < 0.1;
  for (let s of [-1, 1]) {
    let x = 220 + s * 26,
      y = 359 + 1.3 * sin(time * 2.5);
    oval(x + s * 10, y + 11, 9, 4.8, '#ffb09d');
    if(hopeful||steady||playful||proud){
      const lid=reduced?1:clamp(Math.abs(Math.cos(tP*.85))*10);
      if(proud||playful&&s===1){
        line(x-8,y+1,x,y-13,x+8,y+1,3.6,'#492431')
      }else{
        const size=hopeful?9:7;
        oval(x,y,size,Math.max(1.4,(size+1)*lid),'#382538')
        if(lid>.55){
          oval(x-2.5,y-2,2.8,2.8,'#fffaf2')
          oval(x+2,y+2,1.25,1.25,'white')
          if(hopeful)oval(x,y+6,6,2,'#ade5f7')
        }
      }
      if(hopeful){
        line(x-s*7,y-14,x,y-10,x+s*7,y-11,2.1,'#804031')
        if(s===1)oval(x+4,y+10+5*(1+sin(tP*1.8)),2.8,4.5,'#a2e8fc')
      }
      if(steady&&thirsty&&s===1)oval(x+5,y+8,2.1,2.9,'#ade5f7')
      if(proud){
        const z=4+1.2*sin(tP*3);
        line(x+s*20-z,y-9,x+s*20,y-9,x+s*20+z,y-9,2,'#fff6a8')
        line(x+s*20,y-9-z,x+s*20,y-9,x+s*20,y-9+z,2,'#fff6a8')
      }
    }else if(sad){
      const lid=reduced?1:clamp(Math.abs(Math.cos(tP*.83))*10);
      line(x-s*8,y-17,x,y-11,x+s*8,y-12,2.7,'#74382f');
      if(lid<.15)line(x-9,y,x,y+8,x+9,y,3,'#542639');
      else {
        oval(x,y,10,11*lid,'#39243a');
        oval(x-3,y-3*lid,3.8,3.8*lid,'#fffcf5');
        oval(x+4,y+lid,1.7,1.7*lid,'white');
        oval(x,y+7*lid,8,3*lid,'#86d9f4');
      }
      const u=reduced?.19:(tP*(dormant?.37:.19)+(s>0?.48:0))%1;
      const tx=x+s*6, ty=y+9+39*u*u;
      c.save();
      if(!dormant && (s<0||u<.42)){c.restore();continue}
      if(u<.82){
        c.globalAlpha=clamp(u*9);
        oval(tx,ty,3.5,4+u*3,'#86d9f4');
        oval(tx-1,ty-1,1.3,2,'white');
      }else{
        const ring=(u-.82)/.18;
        c.globalAlpha=1-ring;
        oval(tx,y+36,3+12*ring,2,'#b6efff');
      }
      c.restore();
    }else if (!startled && (sleep || content || (gust && !curious) || joy > 0.35 || blink < 0.1))
      line(x - 8, y, x, y + (sleep ? 9 : -13), x + 8, y, 3.5, '#42242c');
    else {
      if(curious){x+=4*sin(time*1.3);y-=3}
      if(startled)oval(x,y,12,14,'#fffaf5')
      oval(x, y, startled?6:8, 10 * blink, '#3b2230');
      oval(x + 2, y + 4, 4, 3 * blink, '#86453e');
      oval(x - 2, y - 3, 3, 3 * blink, 'white');
      oval(x + 3, y + 1, 1.4, 1.4, 'white');
    }
    if (!sad && h < 0.57 && !content && joy<.35 && !cold)
      line(
        x - 7,
        y - 13 - s * 3,
        x,
        y - 12,
        x + 7,
        y - 13 + s * 3,
        2,
        '#663332',
      );
  }
  if(hopeful)oval(220,372,3.6,3.8+sin(tP*2),'#552433');
  else if(steady)line(213,369,220,379,227,369,3,'#522c36');
  else if(playful)line(211,369,222,383,230,365,3.4,'#522c36');
  else if(proud){oval(220,371,10,8,'#522137');oval(220,375,6,3.5,'#ff9aaa')}
  else if(sad)line(212,375,220,364+2*sigh*sin(tP*19),228,375,3,"#663332");else if (startled) oval(220, 372, 6, 8, '#522c36');
  else if (curious) oval(220,370,3,4,'#5c3032');
  else if (content || eventData?.mood==='Cozy') line(211,368,220,381,229,368,3,'#522c36');
  else if (joy > 0.35 || (!sleep && h > 0.88)) {
    oval(220, 370, 8, 7, '#582138');
    oval(220, 373, 5, 3, '#ff99a7');
  } else if (sleep) oval(220, 370, 3, 3 + sin(time * 2), '#5c3032');
  else line(213, 371, 220, 357 + h * 28, 227, 371, 3, '#50212d');
  if (cold) {
    line(161, 380, 220, 396, 279, 380, 15, '#ae3450');
    line(259, 386, 265, 395, 278, 402, 13, '#cf4755');
    for (let i = -2; i <= 2; i++)
      line(220 + 22 * i, 381 - i * i, 220 + 22 * i, 390 - i * i, 4, '#ffe8b0');
    oval(220, 318, 71, 9, '#f4faff');
    for (let j = 0; j < 3; j++) {
      const u = (tP * 0.8 + j / 3) % 1;
      c.globalAlpha = 1 - u;
      oval(235 + u * 50, 370 - 24 * u, 4 + 11 * u, 4 + 7 * u, '#eefaff');
      c.globalAlpha = 1;
    }
  }
  if (hot && !sleep && !sad && !revival) {
    c.save();c.translate(0,-28);
    line(189, 355, 220, 350, 251, 355, 5, '#233040');
    for (let s of [-1, 1]) {
      oval(220 + s * 27, 358, 20, 14, '#173749');
      line(
        212 + s * 27,
        357,
        215 + s * 27,
        353,
        221 + s * 27,
        351,
        3,
        '#94c8ce',
      );
    }
    c.restore();
    oval(271, 350 + ((tP * 22) % 23), 3, 6, '#c6f2ff');
  }
  if (has('Spring')) {
    for (let j = 0; j < 5; j++)
      oval(
        165 + 9 * sin(j * 1.257 + tP * 0.3),
        318 + 9 * Math.cos(j * 1.257 + tP * 0.3),
        7,
        7,
        '#ffbad5',
      );
    oval(165, 318, 6, 6, '#ffb631');
  }
  if (has('Autumn')) {
    c.save();
    c.translate(169, 321);
    c.rotate(-0.4 + 0.17 * sin(tP * 3));
    c.fillStyle = '#c24b20';
    c.fill(
      new Path2D(
        'M0 7L-19 -4L-11 -6L-15 -17L-4 -11L0 -26L6 -10L15 -15L12 -4L18 -2Z',
      ),
    );
    c.restore();
  }
  if (has('Fog')) {
    for (let s of [-1, 1]) {
      c.strokeStyle = '#6d4237';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(220 + s * 26, 359, 19, 0, 2 * pi);
      c.stroke();
    }
    line(213, 358, 220, 353, 227, 358, 3, '#6d4237');
  }
  if (sleep) {
    c.fillStyle = '#fff';
    c.font = 'bold 19px system-ui';
    c.fillText('z', 272, 336 - 6 * sin(tP * 2));
    c.fillText('Z', 287, 317 - 6 * sin(tP * 2));
  }
  if (has('Clear') && !sleep && !sad && react>.05){
    c.save();c.globalAlpha=react
    for(let i=0;i<3;i++){const x=286+sin(tP+i)*12,y=323-i*18-22*react;line(x-5,y,x,y,x+5,y,2,'#fff6b1');line(x,y-5,x,y,x,y+5,2,'#fff6b1')}
    c.restore()
  }
  if (joy > 0) {
    c.save();
    c.globalAlpha = joy;
    c.fillStyle = '#f64d68';
    for (let j of [-1, 1]) {
      c.save();
      c.translate(220 + j * (83 + 10 * sin(time * 3)), 300 + joy * 57);
      c.fill(new Path2D('M0 7 C-25 -9 -5 -15 0 -6 C5 -15 25 -9 0 7'));
      c.restore();
    }
    c.restore();
  }
  c.restore();
  for (let i = 0; i < 19; i++) {
    let x = ((i * 113) % 440) + 6 * sin(time + i),
      y = 310 - ((i * 37 + time * 9) % 250);
    oval(
      x,
      y,
      2,
      2,
      'rgba(255,255,225,' + (0.5 + 0.48 * sin(i + time * 2)) + ')',
    );
  }
  for (let i = 0; i < 15; i++) {
    let r = (time - shower - i * 0.035) * 1.6;
    if (r > 0 && r < 1)
      oval(
        i % 2 ? 124 + ((i * 39) % 114) : 305 + ((i * 19) % 70),
        55 + 250 * r * r,
        3,
        6,
        '#4aa7d7',
      );
  }

  if(revival>0){
    c.save();
    for(let i=0;i<12;i++){
      const u=clamp((tP-.075*i)/2.4),x=(i%2?341:155)+62*sin(i*2.4+u),y=375-130*u;
      const r=5*sin(pi*u);
      c.globalAlpha=sin(pi*u);
      line(x-r,y,x,y,x+r,y,2,'#fff8b3');
      line(x,y-r,x,y,x,y+r,2,'#fff8b3');
    }
    c.restore();
  }
  if(dormant&&target>0){
    for(let i=0;i<7;i++){const u=reduced?1:clamp((time-i*.21)/2.3)
      oval(105+i*23+sin(u*9+i)*12,370-(1-u)*(30+scale*120),8,3,'#b87738',u*6+i)}
  }
  particles();
  weatherDetails();
  if (!reduced) requestAnimationFrame(draw);
}
document.addEventListener('click', () => {
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage('pip-tap');
  else if (parent !== window) parent.postMessage('pip-tap','*');
  tap = time;
  shower = time;
});
requestAnimationFrame(draw);
`;
