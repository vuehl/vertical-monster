import {
  et as PlaneGeometry, H as InstancedMesh, B as InstanceAttribute,
  j as DynamicDraw, ct as ShaderMaterial,
} from '../vendor/three-DmSYIDKK.js';
import {VFX_SCALE} from './visual-scale.js';
import {frogLayerOrder} from '../actors/boss-glyph-art.js';

const headVertex = `
  attribute vec4 centerSize;
  attribute vec4 directionAge;
  attribute vec2 seedAlpha;
  varying vec2 p;
  varying vec3 state;
  void main() {
    p = 2. * uv - 1.;
    state = vec3(directionAge.w, seedAlpha);
    vec4 center = viewMatrix * vec4(centerSize.xyz, 1.);
    vec2 forward = (viewMatrix * vec4(directionAge.xyz, 0.)).xy;
    forward = dot(forward, forward) > .00001 ? normalize(forward) : vec2(.86, .51);
    vec2 side = vec2(-forward.y, forward.x);
    center.xy += (forward * p.x + side * p.y) * .5 * centerSize.w;
    gl_Position = projectionMatrix * center;
  }`;

export const frogElectricBallShape = -2;
const frogHeadDiameter = 2.22;
const frogHeadInk = `
  const vec3 haloRed = vec3(.43,.004,.012);
  const vec3 rimRed = vec3(.94,.014,.025);
  const vec3 rimHighlight = vec3(1.,.16,.105);
  // A sliver has a short blunt root and a long point. Place a few in pairs
  // and leave open angles between them so the corona reads at phone scale.
  float sliver(vec2 point, vec2 axis, float start, float tip, float width) {
    float along = dot(point, axis);
    float t = clamp((along - start) / (tip - start), 0., 1.);
    float crosswise = abs(dot(point, vec2(-axis.y, axis.x)));
    float inside = width * (1. - t) - crosswise;
    return smoothstep(-.023, .014, inside) * smoothstep(start-.035, start+.015, along)
      * (1. - smoothstep(tip-.036, tip+.01, along));
  }
  float fold(float u,float a,float b,float c) {
    return min(clamp((u-a)/(b-a),0.,1.),clamp((c-u)/(c-b),0.,1.));
  }
  // Sweep a broken filament over a curved section of the shell. Its two
  // kinks travel differently from its endpoints and the adjacent fork.
  vec2 filament(vec2 local,float radius,float span,float bend,float split) {
    float u=local.y/span+.5;
    float ends=smoothstep(.01,.12,u)*(1.-smoothstep(.82,1.,u));
    float path=radius-local.y*local.y/(1.75*radius)
      +bend*fold(u,.14,.29,.39)-.105*fold(u,.34,.53,.63)
      +.075*fold(u,.56,.74,.89);
    float distance=abs(local.x-path);
    float forkPath=path-.126*fold(u,.51,.67,.94);
    float forkMask=smoothstep(.50,.59,u)*(1.-smoothstep(.77,.91,u))*split;
    float line=(1.-smoothstep(.022,.078,distance))*ends;
    float branch=(1.-smoothstep(.014,.064,abs(local.x-forkPath)))*forkMask;
    float field=(1.-smoothstep(.046,.117,distance))*ends;
    return vec2(max(line,branch),max(field,branch));
  }
  vec4 frogElectricHead(vec2 p, vec3 state) {
    float r2 = dot(p,p);
    if (r2 > 1.) discard;
    float time = state.x, seed = state.y;
    float beat = sin(time * 9.1 + seed);
    float turn = seed + .32 * time + .08 * beat;
    float c = cos(turn), s = sin(turn);
    vec2 q = mat2(c,-s,s,c) * p;
    float r = sqrt(r2);
    float rimR = .466 + .020 * beat;
    vec2 ringPoint = q + vec2(.024,-.012);
    float ringR = length(ringPoint * vec2(1.,1.065));
    float ringDist = abs(ringR-rimR);
    // Three discontinuous sweeps at two radii around the central ignition.
    float openA = smoothstep(-.05,.05,q.y+.37*q.x)
                * (1.-smoothstep(.77,.88,dot(q,vec2(.82,.57))/max(r,.02)));
    float openB = smoothstep(.08,.22,q.x-.36*q.y) * (1.-smoothstep(-.09,.04,q.y));
    float ring = (1.-smoothstep(.014,.047,ringDist)) * max(openA,openB);
    float arc = (1.-smoothstep(.009,.032,abs(ringR-.555)))
              * smoothstep(.14,.23,-q.x) * smoothstep(.02,.10,-q.y);
    float tips = max(sliver(q,vec2(.967,.255),.29,.95,.048),
                 max(sliver(q,vec2(.739,.674),.39,.60,.034),
                 max(sliver(q,vec2(-.30,.954),.34,.77,.041),
                 max(sliver(q,vec2(-.915,-.404),.28,.89,.057),
                 max(sliver(q,vec2(-.644,-.765),.40,.63,.030),
                     sliver(q,vec2(.321,-.947),.31,.72,.039))))));
    float shard = sliver(q,vec2(-.931,.365),.50,.66,.041);
    float halo = (1.-smoothstep(.18,.85,r)) * .49 + .085*(1.-smoothstep(.48,1.,r));
    float shell = 1.-smoothstep(.205,.30,r);
    float core = 1.-smoothstep(.125,.193+.010*beat,
                                length(p*vec2(.93,1.07)+vec2(-.015,.008)));
    float stroke = max(max(ring,arc),max(tips,shard));
    vec3 color = mix(vec3(.11,.001,.006),haloRed,1.-smoothstep(.30,.78,r));
    color = mix(color,vec3(.94,.017,.028),shell);
    color = mix(color,mix(rimRed,rimHighlight,
                           clamp(tips+.56*ring,0.,1.)),stroke);
    color = mix(color,vec3(1.,.32,.27),core);
    float alpha = max(max(core,shell*.91), max(max(ring*.96,arc*.83),max(tips,shard*.92)));
    alpha = max(alpha,halo);
    if(r>.105 && r<.72) {
      float surge = sin(time*7.3+seed);
      float angle = seed+3.9*time+.41*sin(time*4.7+seed)+.12*surge;
      vec2 heading = vec2(cos(angle),sin(angle));
      vec2 local = vec2(dot(p,heading),dot(p,vec2(-heading.y,heading.x)));
      vec2 live = filament(local,.423,.71,.091+.039*surge,.57+.43*surge);
      // A shorter secondary current runs against the main one, periodically
      // drawing its bright edge outside the fixed rim on the opposite side.
      float reverse = 2.56-.72*seed-time*2.9+.38*sin(time*5.1-seed);
      vec2 headingB = vec2(cos(reverse),sin(reverse));
      vec2 back = vec2(dot(p,headingB),dot(p,vec2(-headingB.y,headingB.x)));
      vec2 echo = filament(back,.493,.48,-.063+.031*surge,0.);
      float recharge=.68+.32*sin(time*8.7-seed);
      // A short return stroke bridges the core and the moving filament, then
      // opens again while both surface currents keep advancing.
      float along=(local.x-.13)/.32;
      float elbow=.093*fold(along,.06,.35,.51)-.051*fold(along,.38,.68,.96);
      float latch = smoothstep(.27,.79,sin(time*10.1+.72*seed+.59*surge));
      float bridge=(1.-smoothstep(.018,.073,abs(local.y-elbow)))*
        smoothstep(.01,.12,along)*(1.-smoothstep(.84,1.,along))*latch;
      float wire=max(max(live.x,.83*recharge*echo.x),bridge);
      float field=max(live.y,echo.y*recharge);
      color=mix(color,vec3(.67,.005,.019),field*.68);
      vec3 currentColor=mix(vec3(.98,.027,.046),vec3(1.,.22,.14),
                            max(live.x,bridge));
      color=mix(color,currentColor,wire);
      alpha=max(alpha,max(field*.70,wire*.99));
    }
    alpha *= state.z;
    if(alpha < .018) discard;
    return vec4(color,alpha);
  }`;

const headFragment = `
  varying vec2 p;
  varying vec3 state;
  ${frogHeadInk}
  void main() {
    gl_FragColor = frogElectricHead(p,state);
    #include <colorspace_fragment>
  }`;

function headBatch(scene, capacity, material, name, order) {
  const geometry = new PlaneGeometry(1, 1);
  const data = [['centerSize', 4], ['directionAge', 4], ['seedAlpha', 2]].map(([name, size]) => {
    const attribute = new InstanceAttribute(new Float32Array(capacity * size), size).setUsage(DynamicDraw);
    geometry.setAttribute(name, attribute);
    return attribute;
  });
  const mesh = new InstancedMesh(geometry, material, capacity);
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  mesh.count = 0;
  mesh.visible = false;
  scene.add(mesh);
  return {mesh, data};
}

export class BarrageArt {
  constructor(scene, capacity, name = 'frog-barrage-head') {
    this.capacity = Math.min(256, capacity);
    // Both batches ignore floor depth. The actor's cutout covers the rear batch.
    this.material = new ShaderMaterial({vertexShader: headVertex, fragmentShader: headFragment,
      transparent: true, depthTest: false, depthWrite: false, toneMapped: false});
    this.head = headBatch(scene, this.capacity, this.material, name, 8.1);
    this.rear = headBatch(scene, this.capacity, this.material, name+'-rear', frogLayerOrder.rearBarrage);
  }
  begin(frog = null, cameraForward = null) {
    this.head.mesh.count = 0;
    this.rear.mesh.count = 0;
    this.frog = frog;
    this.cameraForward = cameraForward;
  }
  pushHead(x, y, z, size, age, seed, alpha = 1, vx = 1, vy = 0, vz = 0, radial = false) {
    const diameter = Math.min(3.25, Math.max(.40, size)) * frogHeadDiameter * VFX_SCALE;
    this.pushSizedHead(x,y,z,diameter,age,seed,alpha,vx,vy,vz,radial);
  }
  pushSizedHead(x,y,z,diameter,age,seed,alpha,vx,vy,vz,radial) {
    let batch = this.head;
    if (radial && this.frog && this.cameraForward) {
      const forward = this.cameraForward;
      const depth = (x - this.frog.bx) * forward.x + (z - this.frog.bz) * forward.z;
      // At emission all centers coincide. Use travel direction for that frame.
      if ((Math.abs(depth) < .0001 ? vx * forward.x + vz * forward.z : depth) > 0) batch = this.rear;
    }
    const i = batch.mesh.count;
    if (i >= this.capacity || alpha <= 0) return;
    const [center, direction, look] = batch.data;
    center.setXYZW(i, x, y, z, diameter);
    direction.setXYZW(i, vx, vy, vz, age);
    look.setXY(i, seed, alpha);
    batch.mesh.count++;
  }
  drawMines(pool) {
    const position=pool.aA.array, color=pool.aB.array, control=pool.aC.array;
    for(let i=0;i<pool.mesh.count;i++){
      const j=i*4;
      if(control[j]!==frogElectricBallShape)continue;
      this.pushSizedHead(position[j],position[j+1],position[j+2],position[j+3]*frogHeadDiameter,
        control[j+3],control[j+1],color[j+3],pool.vx?.[i]??1,0,pool.vz?.[i]??0,true);
    }
  }
  draw(shots, id, opacity = 1, radial = false) {
    const age = Math.max(0, shots.maxLife[id] - shots.life[id]);
    this.pushHead(shots.x[id], shots.y[id], shots.z[id], shots.size[id], age, shots.rot[id] + id * .731,
      opacity, shots.vx[id], shots.vy[id], shots.vz[id], radial);
  }
  end() {
    this.flush(this.rear);
    this.flush(this.head);
  }
  flush({mesh, data}) {
    mesh.visible = mesh.count > 0;
    if (!mesh.visible) return;
    for (const attribute of data) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, mesh.count * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }
  reset() {
    this.begin();
    this.end();
  }
  dispose() {
    for (const {mesh} of [this.rear, this.head]) {
      mesh.parent?.remove(mesh);
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.material.dispose();
  }
}
