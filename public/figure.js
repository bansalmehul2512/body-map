// The 3D figure, drawn with plain WebGL. It knows muscles by number and nothing about training.
export function createFigure(canvas, mesh, { dark, onHover, onPick }) {
  const M = mesh.muscles.length;
  const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
  const gl = canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true });
  let angle = 0.45, target = null, spin = !matchMedia('(prefers-reduced-motion: reduce)').matches, queued = false, fresh = true, hot = 0, picked = 0, pair = false, fitted = false, tints = new Float32Array(M * 6), goal = new Float32Array(M * 6), G;
  function setup() {
    fitted = false;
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
    const w = pair ? canvas.width >> 1 : canvas.width, h = canvas.height, c = Math.cos(angle), s = Math.sin(angle);
    const f = 1 / Math.tan(0.17), dist = Math.max(5.7, 2.75 * (h / w)), near = 1, far = 20, a = (far + near) / (near - far), b = (2 * far * near) / (near - far), cy = 0.885;
    // Turn about the vertical axis, step back, then add perspective.
    gl.uniformMatrix4fv(G.u.view, false, [f * h / w * c, 0, a * -s, s, 0, f, 0, 0, f * h / w * s, 0, a * c, -c, 0, -f * cy, -a * dist + b, dist]);
    gl.uniformMatrix3fv(G.u.rot, false, [c, 0, -s, 0, 1, 0, s, 0, c]);
    gl.uniform1fv(G.u.glow, Float32Array.from({ length: M }, (_, m) => (m && (m === hot || m === picked) ? (m === hot ? 1 : 0.7) : 0)));
    gl.uniform1f(G.u.ids, ids ? 1 : 0); gl.uniform1f(G.u.night, dark.matches ? 1 : 0);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // With two figures the earlier one is on the left. They turn together.
    for (let pane = 0; pane < (pair ? 2 : 1); pane++) {
      gl.viewport(pane * w, 0, w, h); gl.uniform3fv(G.u.tint, tints.subarray(pane * M * 3, (pane + 1) * M * 3));
      for (const side of [1, -1]) { gl.uniform1f(G.u.side, side); gl.drawElements(gl.TRIANGLES, G.count, gl.UNSIGNED_SHORT, 0); }
    }
  }
  function size() {
    const r = canvas.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 2), w = Math.round(r.width * k), h = Math.round(r.height * k);
    if (fitted && canvas.width === w && canvas.height === h) return;
    canvas.width = w; canvas.height = h; fitted = true;
    gl.bindTexture(gl.TEXTURE_2D, G.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindRenderbuffer(gl.RENDERBUFFER, G.rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, G.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, G.tex, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, G.rb); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  const earlierSide = (e) => pair && e.clientX < canvas.getBoundingClientRect().left + canvas.clientWidth / 2;
  function muscleAt(e) {
    if (!G) return 0;
    const r = canvas.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * canvas.width), y = Math.floor((1 - (e.clientY - r.top) / r.height) * canvas.height), px = new Uint8Array(4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, G.fb); render(true); gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null); render(false);
    return px[3] === 255 ? px[0] : 0;
  }
  function draw() { if (!queued && G) { queued = true; requestAnimationFrame(frame); } }
  let lastFrame = 0;
  function frame(t) {
    queued = false; if (!G) return;
    const dt = Math.min(50, t - lastFrame); lastFrame = t; let more = false;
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
    const m = muscleAt(e); canvas.classList.toggle('hit', !!m); onHover(m, e, earlierSide(e));
  };
  canvas.onpointerup = (e) => { const was = drag; drag = null; canvas.classList.remove('drag'); if (was && !was.moved) { const m = muscleAt(e); if (m) onPick(m, e, earlierSide(e)); } };
  canvas.onpointercancel = () => { drag = null; canvas.classList.remove('drag'); };
  canvas.onpointerleave = (e) => { if (e.pointerType !== 'touch') onHover(0); }; // lifting a finger is not leaving
  canvas.onkeydown = (e) => { const d = { ArrowLeft: -0.3, ArrowRight: 0.3 }[e.key]; if (d) { e.preventDefault(); spin = false; target = (target ?? angle) + d; draw(); } };

  if (!gl) return null;
  setup(); addEventListener('resize', draw); draw();
  // Phones take the graphics away from pages left in the background, and give them back later.
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); G = null; });
  canvas.addEventListener('webglcontextrestored', () => { setup(); draw(); });
  return {
    /** One colour per muscle, as [r, g, b] from 0 to 1. Give two sets to see two figures side by side. */
    paint(...sets) {
      sets.forEach((colours, i) => colours.forEach((c, m) => goal.set(c, (i * M + m) * 3)));
      if (fresh || pair !== (sets.length > 1)) tints.set(goal);
      fresh = false; pair = sets.length > 1; draw();
    },
    /** A still copy from one side, for the saved picture. */
    shot(from, colours, w, h) {
      if (!G) throw new Error('The graphics are not available right now');
      const was = [angle, tints, hot, picked, pair], copy = document.createElement('canvas');
      angle = from; tints = Float32Array.from(colours.flat()); hot = picked = 0; pair = false;
      canvas.width = copy.width = w; canvas.height = copy.height = h;
      render(false); copy.getContext('2d').drawImage(canvas, 0, 0);
      [angle, tints, hot, picked, pair] = was;
      size(); render(false);
      return copy;
    },
    mark(over, chosen) { hot = over; picked = chosen; draw(); },
    turnTo,
  };
}
