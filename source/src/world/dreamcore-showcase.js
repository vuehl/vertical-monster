import {K as Mesh, y as BufferGeometry, v as Attribute, ct as ShaderMaterial} from '../vendor/three-DmSYIDKK.js';

// One clip-space triangle covers every aspect ratio. HUD and input are drawn independently.
export function setDreamcoreVignette(run, enabled) {
  const previous = run.dreamcoreVignette;
  if (previous) {
    if (enabled) return;
    previous.removeFromParent();
    previous.geometry.dispose();
    previous.material.dispose();
    run.dreamcoreVignette = null;
    return;
  }
  if (!enabled) return;
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Attribute(new Float32Array([-1,-1,0, 3,-1,0, -1,3,0]), 3));
  const material = new ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: {uPhase: {value: 0}, uPixelRatio: {value: 1}, uStrength: {value: 1}, uHeight: {value: 1}},
    vertexShader: 'varying vec2 uvScreen; void main(){uvScreen=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 uvScreen;
      uniform float uPhase,uPixelRatio,uStrength,uHeight;
      void main(){
        vec2 p=uvScreen-vec2(.5,.52),px=gl_FragCoord.xy/uPixelRatio;
        float e=smoothstep(.2,.73,length(p)), a=6.2831853*uPhase;
        float line=.5+.5*cos(2.0943951*px.y+.06*sin(a));
        float track=(1.-uvScreen.y)*uHeight-mix(-130.,uHeight+130.,uPhase);
        float band=exp(-track*track/4100.);
        float ink=.047*e+uStrength*.033*line*line;
        float mist=uStrength*(.024*band+e*(.009+.005*sin(a)));
        float opacity=ink+mist*(1.-ink);
        vec3 colour=(vec3(.105,.162,.154)*ink*(1.-mist)+vec3(.94,.95,.86)*mist)/max(opacity,.0001);
        gl_FragColor=vec4(colour,opacity);
      }`,
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = 'dreamcore-vignette';
  mesh.frustumCulled = false;
  // The mini-game paints its HUD in a separate pass. Draw after the terrain and
  // before the native HUD, without creating an input surface.
  mesh.renderOrder = 1000000;
  mesh.onBeforeRender = renderer => {
    const uniforms = material.uniforms;
    const ratio = renderer.getPixelRatio();
    uniforms.uPhase.value = ((run.time || 0) % 7.2) / 7.2;
    uniforms.uPixelRatio.value = ratio;
    uniforms.uHeight.value = renderer.domElement.height / ratio;
  };
  run.r.scene.add(mesh);
  run.dreamcoreVignette = mesh;
}
