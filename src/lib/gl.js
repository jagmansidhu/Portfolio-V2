import { STRIDE } from './bookModel';

/** How far the eye is from the front of the shelves, in px. */
export const EYE = 1500;

// x, y in px from the top left of the canvas, z towards you. At z 0 a px is a px.
const PROJECT = `
uniform vec2 uSize; uniform vec2 uEye; uniform float uDistance;
vec4 project(vec3 p) {
  float d = uDistance - p.z;
  vec2 c = (uEye * d + (p.xy - uEye) * uDistance) / uSize * 2.0 - d;
  float n = 100.0, f = uDistance + 1200.0;
  return vec4(c.x, -c.y, ((f + n) * d - 2.0 * f * n) / (f - n), d);
}`;

const BOOK_VERTEX = `#version 300 es
precision highp float;
layout(location=0) in vec3 aAt; layout(location=1) in vec3 aNormal; layout(location=2) in vec2 aUv; layout(location=3) in float aMaterial;
uniform mat3 uTurn; uniform vec3 uAt; uniform float uScale;
out vec3 vNormal; out vec2 vUv; flat out int vMaterial;
${PROJECT}
void main() {
  vNormal = uTurn * aNormal; vUv = aUv; vMaterial = int(aMaterial + 0.5);
  gl_Position = project(uTurn * (aAt * uScale) + uAt);
}`;

const BOOK_FRAGMENT = `#version 300 es
precision highp float;
in vec3 vNormal; in vec2 vUv; flat in int vMaterial;
uniform sampler2D uCover; uniform sampler2D uSpine; uniform vec3 uColor; uniform vec3 uPage; uniform float uShown; uniform float uLeaves; uniform vec2 uFit;
out vec4 color;
const vec3 LIGHT = normalize(vec3(0.25, -0.45, 1.0));
void main() {
  vec3 n = normalize(vNormal);
  vec3 base = uColor;
  float gloss = 0.0, dark = 0.5;
  if (vMaterial == 1) {
    base = texture(uCover, 0.5 + (vUv - 0.5) * uFit).rgb;
    // The groove where a cover folds away from the spine.
    float x = vUv.x;
    base *= 1.0 - 0.24 * smoothstep(0.012, 0.0, x) - 0.2 * smoothstep(0.018, 0.0, abs(x - 0.045));
    base += 0.1 * smoothstep(0.014, 0.0, abs(x - 0.022));
    gloss = 0.2;
  } else if (vMaterial == 2) {
    // Leaves, fading to an even tone where they'd be finer than a pixel.
    float at = vUv.y * uLeaves;
    float fine = clamp(1.4 - fwidth(at) * 1.6, 0.0, 1.0);
    dark = 0.8;
    base = mix(vec3(0.97, 0.94, 0.88), vec3(0.8, 0.75, 0.66), 0.35 + (abs(fract(at) - 0.5) * 2.0 - 0.5) * 0.7 * fine);
  } else if (vMaterial == 3) {
    base = texture(uSpine, vUv).rgb;
    gloss = 0.14;
  }
  // 1 facing you, less turned away from the light, a little more turned towards it.
  float lit = dot(n, LIGHT) / LIGHT.z;
  float shine = pow(max(dot(n, normalize(LIGHT + vec3(0, 0, 1))), 0.0), 60.0) * gloss;
  vec3 c = base * mix(dark, 1.0, clamp(lit, 0.0, 1.0)) + shine * smoothstep(1.0, 1.25, lit);
  // It fades into the page and not to glass, so you never see through one book to another.
  color = vec4(mix(uPage, c, uShown), 1.0);
}`;

// Flat things: shelves, light, shadows, labels and the veil.
const FLAT_VERTEX = `#version 300 es
precision highp float;
layout(location=0) in vec2 aUv;
uniform vec3 uFrom; uniform vec3 uAcross; uniform vec3 uDown; uniform bool uScreen;
out vec2 vUv;
${PROJECT}
void main() {
  vUv = aUv;
  gl_Position = uScreen ? vec4(aUv.x * 2.0 - 1.0, 1.0 - aUv.y * 2.0, 0.0, 1.0) : project(uFrom + uAcross * aUv.x + uDown * aUv.y);
}`;

const FLAT_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
uniform int uKind; uniform vec4 uA; uniform vec4 uB; uniform sampler2D uImage; uniform vec4 uBox; uniform float uSoft;
out vec4 color;
vec4 erf(vec4 x) {
  vec4 s = sign(x), a = abs(x);
  x = 1.0 + (0.278393 + (0.230389 + 0.078108 * (a * a)) * a) * a;
  x *= x;
  return s - s / (x * x);
}
vec4 pre(vec4 c) { return vec4(c.rgb * c.a, c.a); }
void main() {
  if (uKind == 0) color = pre(uA);
  else if (uKind == 1) color = texture(uImage, vUv) * uA.a;
  else if (uKind == 2) color = pre(vec4(mix(uA.rgb, uB.rgb, uB.a * smoothstep(0.0, 0.3, vUv.y)), 1.0)); // away into the shelf
  else if (uKind == 3) { // light falling down a wall, over a little shade
    float sides = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
    float light = uA.a * max(0.0, 1.0 - length(vec2((vUv.x - 0.5) / 0.7, vUv.y)));
    float shade = uB.a * max(0.0, 1.0 - vUv.y / 0.7);
    vec4 under = pre(vec4(uB.rgb, shade * sides)), over = pre(vec4(uA.rgb, light * sides));
    color = over + under * (1.0 - over.a);
    // A fine grain hides the bands a gradient this faint would show.
    color += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0 * sides;
  } else { // the shadow of a box, softened
    vec2 p = vUv * uBox.zw;
    vec4 edge = 0.5 + 0.5 * erf(vec4(p - uBox.xy, p - (uBox.zw - uBox.xy)) * (0.7071 / uSoft));
    color = pre(vec4(uA.rgb, uA.a * (edge.x - edge.z) * (edge.y - edge.w)));
  }
}`;

function build(gl, vertex, fragment) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
    throw new Error(gl.getAttachedShaders(program).map((s) => gl.getShaderInfoLog(s)).join('\n'));
  }
  const at = {};
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) ?? 0;
  for (let i = 0; i < count; i++) {
    const { name } = gl.getActiveUniform(program, i);
    at[name] = gl.getUniformLocation(program, name);
  }
  return { program, at };
}

/** Everything that talks to the graphics chip. Null where there is no WebGL 2. */
export function createPainter(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl) return null;

  const book = build(gl, BOOK_VERTEX, BOOK_FRAGMENT);
  const flat = build(gl, FLAT_VERTEX, FLAT_FRAGMENT);
  const sharper = gl.getExtension('EXT_texture_filter_anisotropic');
  const finest = sharper && Math.min(8, gl.getParameter(sharper.MAX_TEXTURE_MAX_ANISOTROPY_EXT));

  const square = gl.createVertexArray();
  gl.bindVertexArray(square);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.depthFunc(gl.LEQUAL);
  let using = null;
  let view = {};

  const switchTo = (which) => {
    if (using === which) return;
    using = which;
    gl.useProgram(which.program);
    gl.uniform2f(which.at.uSize, view.width, view.height);
    gl.uniform1f(which.at.uDistance, view.distance);
  };

  return {
    gl,

    mesh(vertices) {
      const array = gl.createVertexArray();
      gl.bindVertexArray(array);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
      let from = 0;
      [3, 3, 2, 1].forEach((size, i) => {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, size, gl.FLOAT, false, STRIDE * 4, from * 4);
        from += size;
      });
      return { array, count: vertices.length / STRIDE };
    },

    /** Uploads a picture, over an old one if given. `plain` pictures are shown at their own size. */
    picture(source, { old, plain = false } = {}) {
      const texture = old ?? gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, plain);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, plain ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR);
      if (!plain) {
        gl.generateMipmap(gl.TEXTURE_2D);
        if (sharper) gl.texParameterf(gl.TEXTURE_2D, sharper.TEXTURE_MAX_ANISOTROPY_EXT, finest);
      }
      return texture;
    },

    forget: (texture) => gl.deleteTexture(texture),

    begin(next) {
      view = next;
      using = null;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.depthMask(true);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);
    },

    /** `depth` is 'none' for things that lie behind or over everything, 'test' to be hidden but not hide, or 'solid'. */
    depth(mode) {
      if (mode === 'none') gl.disable(gl.DEPTH_TEST);
      else gl.enable(gl.DEPTH_TEST);
      gl.depthMask(mode === 'solid');
    },

    flat({ kind, from = [0, 0, 0], across = [0, 0, 0], down = [0, 0, 0], a = [0, 0, 0, 1], b = [0, 0, 0, 0], image, box, soft = 1, screen = false, eye }) {
      switchTo(flat);
      const { at } = flat;
      gl.bindVertexArray(square);
      gl.uniform2f(at.uEye, ...(eye ?? view.eye));
      gl.uniform1i(at.uKind, kind);
      gl.uniform1i(at.uScreen, screen ? 1 : 0);
      gl.uniform3f(at.uFrom, ...from);
      gl.uniform3f(at.uAcross, ...across);
      gl.uniform3f(at.uDown, ...down);
      gl.uniform4f(at.uA, ...a);
      gl.uniform4f(at.uB, ...b);
      if (box) gl.uniform4f(at.uBox, ...box);
      gl.uniform1f(at.uSoft, soft);
      if (image) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, image);
        gl.uniform1i(at.uImage, 0);
      }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },

    book({ mesh, cover, fit, spine, color, leaves, turn, at: where, size, shown, page, eye }) {
      switchTo(book);
      const { at } = book;
      gl.bindVertexArray(mesh.array);
      gl.uniform2f(at.uEye, ...eye);
      gl.uniformMatrix3fv(at.uTurn, false, turn);
      gl.uniform3f(at.uAt, ...where);
      gl.uniform1f(at.uScale, size);
      gl.uniform3f(at.uColor, ...color);
      gl.uniform1f(at.uLeaves, leaves);
      gl.uniform2f(at.uFit, ...fit);
      gl.uniform1f(at.uShown, shown);
      gl.uniform3f(at.uPage, ...page);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, cover);
      gl.uniform1i(at.uCover, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, spine);
      gl.uniform1i(at.uSpine, 1);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    },
  };
}

/** Turns in degrees, about x, then y, then z, as a matrix in the order WebGL reads. */
export function turnMatrix(rx, ry, rz) {
  const [a, b, c] = [rx, ry, rz].map((deg) => (deg * Math.PI) / 180);
  const [sx, cx, sy, cy, sz, cz] = [Math.sin(a), Math.cos(a), Math.sin(b), Math.cos(b), Math.sin(c), Math.cos(c)];
  return [
    cy * cz, cx * sz + sx * sy * cz, sx * sz - cx * sy * cz,
    -cy * sz, cx * cz - sx * sy * sz, sx * cz + cx * sy * sz,
    sy, -sx * cy, cx * cy,
  ];
}
