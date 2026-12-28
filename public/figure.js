// The 3D figure, drawn with plain WebGL. It knows muscles by number and nothing about training.
export function createFigure(canvas, mesh, { dark, onHover, onPick }) {
  const M = mesh.muscles.length;
  const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
  const gl = canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true });
  let angle = 0.45, target = null, spin = !matchMedia('(prefers-reduced-motion: reduce)').matches, queued = false, fresh = true, hot = 0, picked = 0, tints = new Float32Array(M * 3), goal = new Float32Array(M * 3), G;
  function setup() {
    const vs = `attribute vec3 p,n;attribute float tag,ao;uniform mat4 view;uniform mat3 rot;uniform float side;uniform vec3 tint[${M}];uniform float glow[${M}];uniform float ids;varying vec3 N,C;varying float A,L;
    void main(){vec3 q=p*vec3(side,1.,1.)*2.047938,m=n*vec3(side,1.,1.);int t=int(tag+.5);N=rot*m;A=ao;C=ids>.5?vec3(tag/255.,0.,0.):tint[t];L=glow[t];gl_Position=view*vec4(q,1.);}`;
    const fs = `precision highp float;uniform float ids,night;varying vec3 N,C;varying float A,L;
    void main(){if(ids>.5){gl_FragColor=vec4(C,1.);return;}vec3 n=normalize(N);float key=max(dot(n,normalize(vec3(-.45,.6,.75))),0.),fill=max(dot(n,normalize(vec3(.8,.1,.45))),0.),sky=.5+.5*n.y,rim=pow(1.-max(n.z,0.),3.);
    vec3 h=normalize(vec3(-.45,.6,1.75));float spec=pow(max(dot(n,h),0.),38.)*.1;
    vec3 c=C*(.52+.2*sky+.46*key+.14*fill)*mix(.55,1.,A)+spec+rim*mix(.04,.13,night);c+=L*(.07+.45*rim);gl_FragColor=vec4(c,1.);}`;
    const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const p = gl.createProgram(); gl.attachShader(p, make(gl.VERTEX_SHADER, vs)); gl.attachShader(p, make(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); gl.useProgram(p);
    const attr = (name, data, size, type, norm) => { const at = gl.getAttribLocation(p, name); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, type, norm, 0, 0); };
    attr('p', new Int16Array(bytes(mesh.pos)), 3, gl.SHORT, true); attr('n', new Int8Array(bytes(mesh.nor)), 3, gl.BYTE, true); attr('tag', new Uint8Array(bytes(mesh.tag)), 1, gl.UNSIGNED_BYTE, false); attr('ao', new Uint8Array(bytes(mesh.shade)), 1, gl.UNSIGNED_BYTE, true);
    const index = new Uint16Array(bytes(mesh.index)); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    gl.enable(gl.DEPTH_TEST);
    const fb = gl.createFramebuffer(), tex = gl.createTexture(), rb = gl.createRenderbuffer();
    G = { count: index.length, u: Object.fromEntries(['view', 'rot', 'side', 'tint', 'glow', 'ids', 'night'].map((k) => [k, gl.getUniformLocation(p, k)])), fb, tex, rb };
  }
  function render(ids) {
    const w = canvas.width, h = canvas.height, c = Math.cos(angle), s = Math.sin(angle);
    const f = 1 / Math.tan(0.17), dist = Math.max(5.7, 3.55 * (h / w) * 1.02), near = 1, far = 20, a = (far + near) / (near - far), b = (2 * far * near) / (near - far), cy = 0.885;
    // Turn about the vertical axis, step back, then add perspective.
    gl.uniformMatrix4fv(G.u.view, false, [f * h / w * c, 0, a * -s, s, 0, f, 0, 0, f * h / w * s, 0, a * c, -c, 0, -f * cy, -a * dist + b, dist]);
    gl.uniformMatrix3fv(G.u.rot, false, [c, 0, -s, 0, 1, 0, s, 0, c]);
    gl.uniform3fv(G.u.tint, tints); gl.uniform1fv(G.u.glow, Float32Array.from({ length: M }, (_, m) => (m && (m === hot || m === picked) ? (m === hot ? 1 : 0.7) : 0)));
    gl.uniform1f(G.u.ids, ids ? 1 : 0); gl.uniform1f(G.u.night, dark.matches ? 1 : 0);
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    for (const side of [1, -1]) { gl.uniform1f(G.u.side, side); gl.drawElements(gl.TRIANGLES, G.count, gl.UNSIGNED_SHORT, 0); }
  }
  function size() {
    const r = canvas.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 2), w = Math.round(r.width * k), h = Math.round(r.height * k);
    if (canvas.width === w && canvas.height === h) return;
    canvas.width = w; canvas.height = h;
    gl.bindTexture(gl.TEXTURE_2D, G.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindRenderbuffer(gl.RENDERBUFFER, G.rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, G.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, G.tex, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, G.rb); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  function muscleAt(e) {
    const r = canvas.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * canvas.width), y = Math.floor((1 - (e.clientY - r.top) / r.height) * canvas.height), px = new Uint8Array(4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, G.fb); render(true); gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null); render(false);
    return px[3] === 255 ? px[0] : 0;
  }
  function draw() { if (!queued && G) { queued = true; requestAnimationFrame(frame); } }
  let lastFrame = 0;
  function frame(t) {
    queued = false; const dt = Math.min(50, t - lastFrame); lastFrame = t; let more = false;
    if (target != null) { const d = target - angle; angle += d * Math.min(1, dt / 140); if (Math.abs(d) < 0.004) { angle = target; target = null; } else more = true; }
    else if (spin) { angle += dt * 0.00022; more = true; }
    for (let i = 0; i < goal.length; i++) { const d = goal[i] - tints[i]; if (Math.abs(d) > 0.002) { tints[i] += d * Math.min(1, dt / 120); more = true; } else tints[i] = goal[i]; }
    size(); render(false); if (more) draw();
  }
  function turnTo(a) { spin = false; const full = Math.PI * 2; target = a + Math.round((angle - a) / full) * full; draw(); }

  let drag = null;
  canvas.onpointerdown = (e) => { drag = { x: e.clientX, a: angle, moved: false }; spin = false; target = null; canvas.setPointerCapture(e.pointerId); canvas.classList.add('drag'); onHover(0); };
  canvas.onpointermove = (e) => {
    if (drag) { if (Math.abs(e.clientX - drag.x) > 4) drag.moved = true; angle = drag.a + (e.clientX - drag.x) * 0.009; draw(); return; }
    if (e.pointerType === 'touch') return;
    const m = muscleAt(e); canvas.classList.toggle('hit', !!m); onHover(m, e);
  };
  canvas.onpointerup = (e) => { const was = drag; drag = null; canvas.classList.remove('drag'); if (was && !was.moved) { const m = muscleAt(e); if (m) onPick(m); } };
  canvas.onpointercancel = () => { drag = null; canvas.classList.remove('drag'); };
  canvas.onpointerleave = () => onHover(0);
  canvas.onkeydown = (e) => { const d = { ArrowLeft: -0.3, ArrowRight: 0.3 }[e.key]; if (d) { e.preventDefault(); spin = false; target = (target ?? angle) + d; draw(); } };

  if (!gl) return null;
  setup(); addEventListener('resize', draw); draw();
  return {
    /** One colour per muscle, as [r, g, b] from 0 to 1. */
    paint(colours) { colours.forEach((c, m) => goal.set(c, m * 3)); if (fresh) tints.set(goal); fresh = false; draw(); },
    mark(over, chosen) { hot = over; picked = chosen; draw(); },
    turnTo,
  };
}
