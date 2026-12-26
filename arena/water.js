// Sea and lakes, drawn by one shader: colour by depth, foam at the edge, the sky mirrored in it and glints of sun.
import * as T from "./lib/three.js?v=15";
import { seeded, picture, air } from "./build.js?v=15";

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
let ripples;
/** Slopes of small waves, in a picture that repeats. */
function waves() {
  if (ripples) return ripples; const S = 256, h = new Float32Array(S * S), r = seeded(8), list = Array.from({ length: 46 }, () => { const k = 1 + Math.floor(r() * 11), j = Math.floor((r() - 0.5) * 18); return [k, j, r() * 6.28, 1 / (Math.hypot(k, j) + 1.5)]; });
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let v = 0; for (const [k, j, p, a] of list) v += Math.sin(((x * k + y * j) / S) * Math.PI * 2 + p) * a; h[y * S + x] = v; }
  ripples = picture(S, S, (g) => { const d = g.createImageData(S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4, dx = h[y * S + ((x + 1) % S)] - h[y * S + ((x + S - 1) % S)], dy = h[((y + 1) % S) * S + x] - h[((y + S - 1) % S) * S + x]; d.data[i] = 128 + clamp(dx * 0.9, -1, 1) * 127; d.data[i + 1] = 128 + clamp(dy * 0.9, -1, 1) * 127; d.data[i + 2] = 128 + clamp(h[y * S + x] * 0.35, -1, 1) * 127; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); });
  ripples.colorSpace = T.NoColorSpace; return ripples;
}
/** shore: a shader function inland(vec2) that gives metres from the waterline, less than zero in the water.
    Water: clear at the edge, turquoise over the sand and blue further out, with foam that comes and goes and glints of sun. */
export function sea(sky, shore, y, g = new T.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2)) {
  const c = (v) => new T.Color(v);
  const m = new T.Mesh(g, new T.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { t: air, map: { value: waves() }, sun: { value: new T.Vector3(...sky.sun).normalize() }, sunC: { value: c(sky.sunColor) }, high: { value: c(sky.top) }, mid: { value: c(sky.mid) }, low: { value: c(sky.low) } },
    vertexShader: "varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}",
    fragmentShader: `varying vec3 p;uniform float t;uniform sampler2D map;uniform vec3 sun,sunC,high,mid,low;${shore}
      float h(vec2 q){q=fract(q*vec2(.1031,.1030));q+=dot(q,q.yx+33.33);return fract((q.x+q.y)*q.x*q.y*.5+q.x*17.);}
      void main(){
        vec2 q=p.xz;float far=length(cameraPosition-p),u=-inland(q),near=1./(1.+far*.012+far*far*.00018);
        vec3 a=texture2D(map,q*.085+vec2(t*.021,t*.013)).rgb-.5,b=texture2D(map,q*.031-vec2(t*.009,t*-.012)).rgb-.5,e=texture2D(map,q*.27+vec2(-t*.05,t*.031)).rgb-.5;
        vec2 s=(a.xy*.55+b.xy*.6+e.xy*.35*near)*(.35+.65*near)*smoothstep(-.5,5.,u);
        vec3 n=normalize(vec3(-s.x,1.,-s.y)),v=normalize(cameraPosition-p),r=reflect(-v,n);r.y=abs(r.y);
        float deep=u+b.z*5.+a.z*2.;
        vec3 water=mix(vec3(.30,.78,.70),vec3(.03,.50,.55),smoothstep(0.,11.,deep));water=mix(water,vec3(.012,.24,.42),smoothstep(13.,46.,deep));water=mix(water,vec3(.008,.13,.30),smoothstep(46.,170.,deep));
        water*=.86+.5*b.z+.3*a.z;                                                                    // patches of reef and sand
        float net=pow(clamp(1.-abs(a.z+e.z*.7)*3.2,0.,1.),5.)*smoothstep(9.,.5,u)*near;water+=net*.22;   // sunlight dancing on the bottom
        vec3 up=mix(mix(low,mid,smoothstep(0.,.2,r.y)),high,smoothstep(.12,.7,r.y));
        float f=.03+.8*pow(1.-max(dot(v,n),0.),5.);vec3 k=mix(water,up,f);
        float m=max(dot(r,sun),0.);k+=sunC*(pow(m,420.)*2.2+pow(m,26.)*.12);
        vec2 cell=floor(q*(7.+3.*near));float flash=step(1.-pow(m,9.)*.09,h(cell+floor(t*5.+h(cell)*7.)));k+=sunC*flash*1.6*smoothstep(130.,12.,far);   // small mirrors
        float swell=sin(u*.62-t*.75+b.z*7.+a.z*3.),roll=smoothstep(.80,.99,swell)*smoothstep(11.,1.5,u)*smoothstep(-.4,.9,u);
        float reef=sin(u*.2-t*.42+b.z*9.);roll+=smoothstep(.90,1.,reef)*smoothstep(20.,28.,u)*smoothstep(52.,34.,u)*.8;
        float edge=smoothstep(.95,.0,u+a.z*1.1),lace=smoothstep(-.10,.26,e.z+a.z*.8+.12);
        float foam=clamp(max(roll*(.35+.65*lace),edge*(.4+.6*lace)),0.,1.);k=mix(k,vec3(.97,1.,1.),foam*.9);
        float alpha=clamp(smoothstep(-.15,1.2,u)*.35+smoothstep(.2,9.,u)*.62+f*.4,0.,1.);alpha=max(alpha,foam*.92)*smoothstep(-.35,.05,u+a.z*.3);
        k=mix(k,mix(low,mid,.25),smoothstep(150.,640.,far));
        gl_FragColor=vec4(k,max(alpha,smoothstep(20.,30.,u)));
        #include <colorspace_fragment>
      }`,
  }));
  m.renderOrder = 1; m.frustumCulled = false; m.position.y = y; return m;
}

