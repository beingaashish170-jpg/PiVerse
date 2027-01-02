import { DepthTexture, FloatType, HalfFloatType, LinearFilter, Matrix4, Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, UnsignedIntType, Vector2, Vector3, WebGLRenderTarget, type Color, type PerspectiveCamera, type WebGLRenderer } from 'three';

/** What a camera and the air add to the picture, on machines that can afford it: mist that lies in the valley, a soft focus, a little glow round what is truly bright, and the grade. Three small passes after the world itself. */
const VERT = 'varying vec2 at; void main(){ at = uv; gl_Position = vec4(position.xy, 0., 1.); }';
/** First pass: a quarter of the size, the glow kept apart in alpha so that one blur serves both the focus and the bloom. */
const SOFT = `varying vec2 at; uniform sampler2D map; uniform vec2 by; uniform float first;
vec4 take(vec2 p){ vec4 c = texture2D(map, p); if (first > .5) { vec2 e = by * .25; c = .25 * (texture2D(map, p + e) + texture2D(map, p - e) + texture2D(map, p + vec2(e.x, -e.y)) + texture2D(map, p + vec2(-e.x, e.y))); c.rgb = min(c.rgb, 4.); float l = max(c.r, max(c.g, c.b)); c.a = smoothstep(.86, 1.25, l) * l; } return c; }
void main(){ vec2 d = first > .5 ? vec2(by.x, 0.) : by; vec4 c = take(at) * .227; c += (take(at + d * 1.385) + take(at - d * 1.385)) * .316; c += (take(at + d * 3.231) + take(at - d * 3.231)) * .0703; gl_FragColor = c; }`;
const FINAL = `varying vec2 at; uniform sampler2D map, soft; uniform highp sampler2D depth; uniform mat4 back; uniform vec3 eye, sun, haze, warm; uniform float focus, blur, mist, glow;
void main(){
  vec4 c = texture2D(map, at), s = texture2D(soft, at); float d = texture2D(depth, at).x; vec4 w = back * vec4(at * 2. - 1., d * 2. - 1., 1.); vec3 ray = w.xyz / w.w - eye; float dist = length(ray); ray /= max(dist, .001); dist = min(dist, 420.);
  float off = clamp(abs(dist - focus) / max(focus, 4.) - .22, 0., 1.) * blur; vec3 rgb = mix(c.rgb, s.rgb, smoothstep(0., .85, off));
  // mist: thick at the valley's floor, thin higher up, summed along the line of sight
  float rise = ray.y * .085, sum = mist * exp(-.085 * max(eye.y + 3., 0.)) * (abs(rise) < .0004 ? dist : (1. - exp(-rise * dist)) / rise); float a = 1. - exp(-clamp(sum, 0., 3.)); a *= smoothstep(40., 130., dist); if (d > .99999) a *= .45;
  rgb = mix(rgb, mix(haze, warm, .5 * pow(max(dot(ray, sun), 0.), 6.)), min(a, .42));
  rgb += s.rgb / max(1., max(s.r, max(s.g, s.b))) * s.a * glow;
  // the grade: warm where it is light, cool where it is dark, a little more of both, and the corners held back
  float l = dot(rgb, vec3(.2126, .7152, .0722)); rgb = max(mix(vec3(l), rgb, 1.1), 0.) * (1.03 + .1 * smoothstep(.1, .5, l)); rgb *= mix(vec3(.965, .99, 1.05), vec3(1.025, 1.005, .965), smoothstep(.02, .62, l));
  vec2 q = at - .5; rgb *= 1. - .2 * smoothstep(.16, .62, dot(q, q) * 1.5);
  gl_FragColor = vec4(rgb, 1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.; // no bands in the sky
}`;

export function buildLens(gl: WebGLRenderer) {
  const size = new Vector2(), flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1), page = new Scene(), sheet = new Mesh(new PlaneGeometry(2, 2)); sheet.frustumCulled = false; page.add(sheet);
  const full = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4, depthTexture: new DepthTexture(4, 4, gl.capabilities.reversedDepthBuffer ? FloatType : UnsignedIntType) });
  const [a, b] = [0, 1].map(() => new WebGLRenderTarget(4, 4, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false })) as [WebGLRenderTarget, WebGLRenderTarget];
  const S = { map: { value: full.texture }, by: { value: new Vector2() }, first: { value: 1 } }, back = new Matrix4();
  const F = { map: { value: full.texture }, soft: { value: a.texture }, depth: { value: full.depthTexture }, back: { value: back }, eye: { value: new Vector3() }, sun: { value: new Vector3() }, haze: { value: null as Color | null }, warm: { value: null as Color | null }, focus: { value: 20 }, blur: { value: 0 }, mist: { value: 0 }, glow: { value: 0.3 } };
  const soft = new ShaderMaterial({ uniforms: S, vertexShader: VERT, fragmentShader: SOFT, depthTest: false, depthWrite: false }), last = new ShaderMaterial({ uniforms: F, vertexShader: VERT, fragmentShader: FINAL, depthTest: false, depthWrite: false });
  const pass = (m: ShaderMaterial, to: WebGLRenderTarget | null) => { sheet.material = m; gl.setRenderTarget(to); gl.render(page, flat); };
  return {
    /** `focus` metres away it is sharp; `blur` 0 is sharp everywhere. */
    draw(world: Scene, cam: PerspectiveCamera, look: { focus: number; blur: number; mist: number; glow: number; haze: Color; warm: Color; sun: Vector3 }) {
      gl.getDrawingBufferSize(size); const w = Math.max(1, size.x), h = Math.max(1, size.y), qw = Math.max(1, w >> 2), qh = Math.max(1, h >> 2);
      if (full.width !== w || full.height !== h) { full.setSize(w, h); a.setSize(qw, qh); b.setSize(qw, qh); }
      gl.setRenderTarget(full); gl.render(world, cam);
      S.first.value = 1; S.map.value = full.texture; S.by.value.set(1 / qw, 1 / qh); pass(soft, b);
      S.first.value = 0; S.map.value = b.texture; S.by.value.set(0, 1 / qh); pass(soft, a);
      S.map.value = a.texture; S.by.value.set(2.1 / qw, 0); pass(soft, b); S.map.value = b.texture; S.by.value.set(0, 2.1 / qh); pass(soft, a);
      back.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); F.eye.value.copy(cam.position); F.sun.value.copy(look.sun).normalize(); F.haze.value = look.haze; F.warm.value = look.warm; F.focus.value = look.focus; F.blur.value = look.blur; F.mist.value = look.mist; F.glow.value = look.glow;
      pass(last, null);
    },
    close() { full.depthTexture?.dispose(); for (const t of [full, a, b]) t.dispose(); soft.dispose(); last.dispose(); sheet.geometry.dispose(); },
  };
}
