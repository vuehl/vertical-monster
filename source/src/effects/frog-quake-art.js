export const frogQuakeRingStyle = 9;
// This particle ID reuses the ordinary ring tile's exact alpha and footprint.
// It is interpreted only by the ground particle material.
export const frogChargeCircuitShape = -1;
export const frogChargeCircuitFragment = `
  vec4 frogChargeCircuit(vec2 uv, float diameter) {
    vec2 p=(uv-.5)*64.;
    float d=length(p)-24.;
    float aa=clamp(fwidth(d)*.55,.045,.85);
    float angle=atan(p.y,p.x)/6.2831853+.5;
    float panel=angle*12., cell=fract(panel), sector=floor(panel);
    float gap=smoothstep(.045,.098,min(cell,1.-cell));
    float jog=clamp((cell-.22)/.15,0.,1.)-clamp((cell-.63)/.12,0.,1.);
    float lane=-.74+1.12*jog;
    float rail=(1.-smoothstep(.22,.22+aa,abs(d-.99)))*gap;
    float trace=(1.-smoothstep(.24,.24+aa,abs(d-lane)))*gap;
    float inner=(1.-smoothstep(.16,.16+aa,abs(d+1.22)))
               *smoothstep(.11,.18,cell)*(1.-smoothstep(.57,.64,cell));
    float pad=1.-smoothstep(.58,.58+aa,abs((cell-.83)*12.)+abs(d+.55));
    float tick=(1.-smoothstep(.045,.09,abs(cell-.43)))
              *smoothstep(-1.12,-.65,d)*(1.-smoothstep(.54,1.05,d));
    float phase=fract(angle*3.+diameter*.018);
    float pulse=1.-smoothstep(.015,.19,min(phase,1.-phase));
    float accent=step(3.5,mod(sector,5.));
    vec3 copper=mix(vec3(.84,.10,.14),vec3(.94,.18,.28),accent);
    vec3 pigment=mix(vec3(.37,.045,.072),copper,max(trace,max(inner,tick)));
    pigment=mix(pigment,vec3(.99,.39,.34),max(pad,rail*.88));
    pigment=mix(pigment,vec3(1.,.78,.72),pulse*max(trace,rail));
    float alpha=max(.14*gap,max(rail*.94,max(trace,max(inner*.82,max(pad,tick*.84)))));
    return vec4(pigment,alpha);
  }`;

// The rim follows the encounter's projected wave radius. All circuit traces
// sit on the inner side and leave the floor ahead of the wave visible.
export const frogQuakeRingFragment = `
  float quakeLine(float distanceToLine, float halfWidth, float aa) {
    return 1. - smoothstep(max(0.,halfWidth-aa),halfWidth+aa,abs(distanceToLine));
  }
  vec4 frogQuake(vec2 point, float radius) {
    float distanceToCenter = length(point);
    float inset = radius-distanceToCenter;
    float aa = clamp(fwidth(distanceToCenter)*.68,.018,.19);
    float band = clamp(radius*.19,.52,2.15);
    if(inset < -.17-aa || inset > band+.2+aa) discard;
    float progress = max(radius-1.,0.)/26.;
    float turn = atan(point.y,point.x)/6.2831853+.5;
    float sectorPosition = turn*16.;
    float sector = floor(sectorPosition);
    float cell = fract(sectorPosition);
    float pitch = max(.40,radius*.392699);
    float tip = inset/band;
    float appear = smoothstep(.7,4.,radius);
    float scan = fract(turn*3.-progress*1.8+.97);
    float pulse = 1.-smoothstep(.015,.21,min(scan,1.-scan));

    // Narrow pilot light at the leading edge, with a second segmented rail.
    float rim = quakeLine(inset,.079+.045*pulse,aa);
    float rimLight = .68+.32*max(pulse,smoothstep(.034,.14,min(cell,1.-cell)));
    float innerRail = quakeLine(inset-band*.84,.045,aa)
      * smoothstep(.06,.14,min(cell,1.-cell));
    float notch = abs(cell-.52)*2.;
    float plateLength = mix(.13,.31,clamp((tip-.20)/.58,0.,1.));
    float plate = (1.-smoothstep(1.-plateLength,1.02-plateLength,notch))
      *smoothstep(.10,.22,tip)*(1.-smoothstep(.66,.83,tip));

    // The leads change lanes with a pair of chamfered elbows. They join an
    // angular terminal and carry an independently moving bright packet.
    float jog = clamp((cell-.28)/.12,0.,1.)-clamp((cell-.64)/.09,0.,1.);
    float lane = .35+.25*jog;
    float track = quakeLine(inset-band*lane,.060,aa)
      * smoothstep(.06,.12,cell)*(1.-smoothstep(.81,.87,cell));
    vec2 pad = vec2((cell-.85)*pitch,inset-.36*band);
    float diamond = abs(pad.x)*.8+abs(pad.y);
    float padSize = min(.25,.14*band);
    float terminal = 1.-smoothstep(padSize-aa,padSize+aa,diamond);
    float padHole = 1.-smoothstep(.02,padSize*.63+.02,diamond);
    float packetX = fract(progress*3.3+sector*.1875);
    float packet = (1.-smoothstep(.018,.15,abs(cell-packetX)))*track;
    float pads = smoothstep(.50,.80,mod(sector,4.)/3.);
    float tabs = max(0.,1.-abs(fract(cell*5.)-.5)*5.)
      *quakeLine(inset-band*.18,.042,aa);

    vec3 shadow = vec3(.34,.028,.058);
    vec3 red = vec3(1.,.18,.18);
    vec3 paint = mix(shadow,vec3(.56,.055,.083),pulse*.66);
    paint = mix(paint,vec3(.88,.12,.14),max(innerRail,tabs)*appear);
    paint = mix(paint,mix(red,vec3(1.,.31,.41),pads*.88),
                max(track,terminal*(1.-padHole*.70))*appear);
    paint = mix(paint,vec3(1.,.71,.66),max(packet*appear,rim*(.52+.48*pulse)));
    float halo = (1.-smoothstep(.04,.38+aa,abs(inset)))*.38;
    float alpha = max(halo,max(rim*rimLight,
      max(plate*.59,max(tabs*.65,max(innerRail*.86,max(track,terminal))))*appear));
    return vec4(paint,alpha);
  }`;
