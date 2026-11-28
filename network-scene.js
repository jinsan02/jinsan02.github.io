import * as THREE from './assets/three-r160.module.min.js';

const TAU = Math.PI * 2;
const rings = [
  { z: 5.4, r: 2.45, n: 44 },
  { z: 2.2, r: 3.05, n: 52 },
  { z: -1, r: 3.25, n: 60 },
  { z: -4.25, r: 2.82, n: 52 },
  { z: -7.5, r: 2.35, n: 44 }
];

function sample(ring, angle, scale = 1) {
  const radius = ring.r * scale * (1 + .055 * Math.cos(3 * angle + ring.z * .3));
  return new THREE.Vector3(radius * Math.cos(angle), radius * Math.sin(angle),
    ring.z + .16 * Math.sin(3 * angle + ring.z * .28));
}

// These interior neurons are the portfolio entries. Outer contacts describe the layer surfaces.
const ports = [[.14,.65], [.09,.40,.75], [.06,.23,.41,.58,.75,.90]].map((angles,stage)=>
  angles.map((turn,index)=>({
    id:[0,2,5][stage]+index,
    at:sample(rings[stage*2],turn*TAU,[.48,.50,.52][stage])
  }))
);

function geometry(attributes) {
  const buffer = new THREE.BufferGeometry();
  for (const [key, size, data] of attributes) {
    buffer.setAttribute(key, new THREE.Float32BufferAttribute(data, size));
  }
  return buffer;
}

// Three spatial coordinates are retained for every fibre, terminal and signal.
function buildVolume(uniforms) {
  const volume = new THREE.Group();
  const positions = [], colors = [], phases = [], connections = [];
  const points = [], pointColors = [], sizes = [], nodeIds = [];
  const starts=[], bends=[], finishes=[], timings=[], routes=[], packetColors=[];
  const amber = new THREE.Color(.97,.48,.17);
  const pearl = new THREE.Color(.88,.80,.60);
  const jade = new THREE.Color(.26,.78,.69);
  const hue = depth => depth < .5 ? amber.clone().lerp(pearl, depth * 2) :
    pearl.clone().lerp(jade, (depth - .5) * 2);

  function wire(vertices, tint, strength, phase, from=-2, to=-2) {
    for (let i = 1; i < vertices.length; i++) {
      for (const v of [vertices[i - 1], vertices[i]]) {
        positions.push(v.x,v.y,v.z);
        colors.push(tint.r * strength,tint.g * strength,tint.b * strength);
        phases.push(phase);
        connections.push(from,to);
      }
    }
  }
  function terminal(v, tint, size, id=-2) {
    points.push(v.x,v.y,v.z);
    pointColors.push(tint.r,tint.g,tint.b);
    sizes.push(size);
    nodeIds.push(id);
  }

  const resolution = 32;
  rings.forEach((ring, layer) => {
    const tint = hue(layer / 4);
    // Concentric conductors and radial contacts mark the actual layer planes.
    for (const [scale, intensity] of [[.79,.30],[.88,.62],[.96,.48],[1,.92],[1.025,.62],[1.065,.24]]) {
      const hoop = Array.from({ length: 145 }, (_, i) => sample(ring, i / 144 * TAU, scale));
      wire(hoop,tint,intensity,layer * .09);
    }
    for (let j = 0; j < ring.n; j++) {
      const angle = TAU * j / ring.n + layer * .12;
      const base = sample(ring, angle);
      const inner = sample(ring, angle, .79);
      const outer = sample(ring, angle, 1.07);
      wire([inner,outer],tint,.4,j / ring.n);
      terminal(base,tint, j % 4 === 0 ? .22 : .11);
      terminal(inner,tint,.065);
      if (layer === rings.length - 1) continue;
      const next = rings[layer + 1];
      // Different winding directions connect neurons on adjacent cross sections.
      for (const [lane, twist] of [-1.16,-.36,.48,1.26].entries()) {
        const target = Math.round((angle + twist) * next.n / TAU) * TAU / next.n;
        const strand = [];
        for (let k = 0; k <= resolution; k++) {
          const t = k / resolution;
          const envelope = Math.sin(Math.PI * t);
          const a = angle + (target - angle) * t;
          const radius = (ring.r + (next.r - ring.r) * t) *
            (1 - envelope * (.16 + .095 * lane)) * (1 + .055 * Math.cos(3 * a + (ring.z + (next.z - ring.z) * t) * .3));
          const end = sample(next,target);
          strand.push(new THREE.Vector3(Math.cos(a)*radius, Math.sin(a)*radius, base.z + (end.z-base.z)*t));
        }
        wire(strand,hue((layer + .45) / 4), j % 5 === 0 ? .64 : .33, (j % 8) * .061 + lane * .15);
      }
    }
  });

  ports.forEach((layer,s)=>{
    layer.forEach((node,n)=>{
      const tint=hue(s/2);
      const ring=rings[s*2];
      const angle=Math.atan2(node.at.y,node.at.x);
      terminal(node.at,tint,.46,node.id);
      for (let k=-2;k<=2;k++) {
        wire([node.at,sample(ring,angle+k*.17,.88)],tint,.48,.17*n,node.id);
      }
      const next=s===0 ? ports[1] : s===1 ? [ports[2].slice(0,3),ports[2].slice(3,5),ports[2].slice(5)][n] : [];
      next.forEach(end=>{
        const start=node.at, finish=end.at;
        for (let strand=-1;strand<=1;strand++) {
          const mid=start.clone().lerp(finish,.5);
          mid.x+=.35*strand;mid.y+=.17*strand;
          const axon=new THREE.QuadraticBezierCurve3(start,mid,finish);
          wire(axon.getPoints(48),tint,strand===0 ? 1.22 : .43,.12*n,node.id,end.id);
          if(strand===0) {
            starts.push(...start.toArray());bends.push(...mid.toArray());finishes.push(...finish.toArray());
            timings.push(s*.47+(n%3)*.038);routes.push(node.id,end.id);
            packetColors.push(tint.r,tint.g,tint.b);
          }
        }
      });
    });
  });

  const lineMaterial = new THREE.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader:`
      attribute vec3 tint; attribute float phase;
      attribute vec2 ends;uniform float uTime; uniform float uFocus;uniform float uSelect;
      varying vec3 vTint;
      void main() {
        vec4 mv=modelViewMatrix*vec4(position,1.);
        float depth=(5.4-position.z)/12.9;
        float layerLight=.30+.70*exp(-pow((depth-uFocus)*2.45,2.));
        float wave=fract(depth*.91-uTime*.24+phase);
        float pulse=exp(-pow((wave-.5)*15.,2.));
        float fog=clamp(1.40-mv.z*(-.033),.30,1.);
        float selected=1.-step(.1,min(abs(ends.x-uSelect),abs(ends.y-uSelect)));
        vTint=tint*(.54*layerLight+.44*pulse+selected*1.5)*fog;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`varying vec3 vTint;void main(){
      float a=clamp(max(max(vTint.r,vTint.g),vTint.b),.005,1.);
      gl_FragColor=vec4(vTint/a,a);
    }`
  });
  volume.add(new THREE.LineSegments(geometry([['position',3,positions],['tint',3,colors],['phase',1,phases],['ends',2,connections]]),lineMaterial));

  const nodeMaterial = new THREE.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader:`
      attribute vec3 tint;attribute float diameter;attribute float nodeId;uniform float uScale;uniform float uTime;uniform float uFocus;uniform float uSelect;
      varying vec3 vTint;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        float depth=(5.4-position.z)/12.9;
        float glow=.46+.54*exp(-pow((depth-uFocus)*2.3,2.));
        vTint=tint*(glow+.9*(1.-step(.1,abs(nodeId-uSelect))))*(.88+.12*sin(position.z*1.5+uTime*1.3+position.y));
        gl_PointSize=clamp(diameter*uScale/max(.6,-mv.z),2.,100.);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec3 vTint;
      void main(){
        float d=length(gl_PointCoord-.5)*2.;
        if(d>1.)discard;
        float glow=exp(-4.8*d*d);
        float core=1.-smoothstep(.03,.27,d);
        vec3 light=vTint*(glow*.8+core*.65)+vec3(1.,.91,.68)*core*.58;
        float a=clamp(max(max(light.r,light.g),light.b),.005,1.);
        gl_FragColor=vec4(light/a,a);
      }`
  });
  volume.add(new THREE.Points(geometry([['position',3,points],['tint',3,pointColors],['diameter',1,sizes],['nodeId',1,nodeIds]]),nodeMaterial));
  const packetMaterial=new THREE.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`
      attribute vec3 bend;attribute vec3 finish;attribute vec3 tint;attribute vec2 route;attribute float launch;
      uniform float uTime;uniform float uScale;uniform float uSelect;
      varying vec3 vLight;
      void main(){
        float t=fract(uTime*.20-launch)*2.35;
        float visible=step(t,1.);
        t=min(t,1.);
        vec3 spot=mix(mix(position,bend,t),mix(bend,finish,t),t);
        vec4 mv=modelViewMatrix*vec4(spot,1.);
        float emphasis=1.-step(.1,min(abs(route.x-uSelect),abs(route.y-uSelect)));
        gl_PointSize=clamp((.17+.09*emphasis)*uScale/max(.6,-mv.z),2.,70.);
        vLight=tint*visible*(.85+.4*emphasis);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec3 vLight;
      void main(){
        float d=length(gl_PointCoord-.5)*2.;
        float a=exp(-5.*d*d)*min(1.,max(max(vLight.r,vLight.g),vLight.b));
        if(a<.012) discard;
        gl_FragColor=vec4(mix(vLight,vec3(1.,.96,.81),.55*(1.-d)),a);
      }`
  });
  const packets=new THREE.Points(geometry([['position',3,starts],['bend',3,bends],['finish',3,finishes],['launch',1,timings],['route',2,routes],['tint',3,packetColors]]),packetMaterial);
  packets.frustumCulled=false;
  volume.add(packets);
  return volume;
}

const cameras = [
  [10.4,5.6,13.0, 0,0,-.8],
  [4.4,1.7,8.2, -.3,0,-2.5],
  [1.15,.40,3.4, -.30,-.05,-4.5],
  [-.62,-.22,-1.55, .08,-.06,-7.5]
];
const cameraStops = [0,.32,.63,1];

export function createScene(host) {
  const canvas = host.querySelector('canvas');
  const renderer = new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.setClearColor(0,0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(41,1,.12,100);
  const uniforms = {uTime:{value:0},uFocus:{value:0},uScale:{value:700},uSelect:{value:-10}};
  const volume = buildVolume(uniforms);
  scene.add(volume);
  const target = new THREE.Vector3();
  const point = new THREE.Vector3();
  const cameraPath = new THREE.CatmullRomCurve3(cameras.map(s=>new THREE.Vector3(...s.slice(0,3))),false,'catmullrom',.36);
  const lookPath = new THREE.CatmullRomCurve3(cameras.map(s=>new THREE.Vector3(...s.slice(3))),false,'catmullrom',.36);
  let width = 1, height = 1;
  function resize() {
    width = Math.max(1,host.clientWidth); height = Math.max(1,host.clientHeight);
    const ratio = Math.min(window.devicePixelRatio || 1,1.6);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width,height,false);
    camera.aspect = width / height;
    const fitAspect=window.innerWidth<=760 ? 1.12 : 1.45;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(40)/2) / Math.min(1,camera.aspect/fitAspect)));
    camera.updateProjectionMatrix();
    uniforms.uScale.value = height * ratio / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  }
  function draw(progress,time,mouseX,mouseY) {
    const seg=progress<cameraStops[1] ? 0 : progress<cameraStops[2] ? 1 : 2;
    const pathT=(seg + (progress-cameraStops[seg])/(cameraStops[seg+1]-cameraStops[seg]))/3;
    cameraPath.getPoint(pathT,camera.position);
    lookPath.getPoint(pathT,target);
    camera.position.x+=mouseX*.27; camera.position.y+=mouseY*.18;
    camera.up.set(.16 * (1-progress),1,0).normalize();
    camera.lookAt(target); camera.updateMatrixWorld();
    uniforms.uTime.value=time; uniforms.uFocus.value=progress;
    renderer.render(scene,camera);
  }
  // Native links sit on real neurons, so keyboard and touch use the same targets.
  function project(layer,index) {
    point.copy(ports[layer][index].at);
    point.project(camera);
    return {x:(point.x*.5+.5)*width,y:(.5-point.y*.5)*height,visible:point.z>-1 && point.z<1};
  }
  resize();
  return {resize,draw,project,select(layer,index) {
    uniforms.uSelect.value=ports[layer]?.[index]?.id ?? -10;
  },dispose() {
    volume.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
    renderer.dispose();
  }};
}
