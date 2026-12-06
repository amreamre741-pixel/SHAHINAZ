(() => {
  "use strict";

  const FOG_COLOR = [0.749, 0.886, 1.0]; // #bfe2ff crisp horizon mist
  const SUN_DIR = (() => {
    const x = 0.38, y = 0.30, z = -0.87;
    const len = Math.hypot(x, y, z);
    return [x / len, y / len, z / len];
  })();

  function mat4Perspective(fovRad, aspect, near, far) {
    const f = 1 / Math.tan(fovRad / 2);
    const nf = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0,
    ]);
  }

  function mat4LookBasis(eye, fwd) {
    // World Up = (0, 1, 0); zAxis points backward (-fwd)
    const zx = -fwd[0], zy = -fwd[1], zz = -fwd[2];
    let rx = fwd[1] * 0 - fwd[2] * 1; // fwd x worldUp
    let ry = fwd[2] * 0 - fwd[0] * 0;
    let rz = fwd[0] * 1 - fwd[1] * 0;
    const rLen = Math.hypot(rx, ry, rz) || 1;
    rx /= rLen; ry /= rLen; rz /= rLen;

    // up = cross(zAxis, right)
    const ux = zy * rz - zz * ry;
    const uy = zz * rx - zx * rz;
    const uz = zx * ry - zy * rx;

    const view = new Float32Array([
      rx, ux, zx, 0,
      ry, uy, zy, 0,
      rz, uz, zz, 0,
      -(rx * eye[0] + ry * eye[1] + rz * eye[2]),
      -(ux * eye[0] + uy * eye[1] + uz * eye[2]),
      -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
      1,
    ]);
    return { view, right: [rx, ry, rz], up: [ux, uy, uz] };
  }

  function mat4Multiply(a, b) {
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        out[c * 4 + r] =
          a[0 * 4 + r] * b[c * 4 + 0] +
          a[1 * 4 + r] * b[c * 4 + 1] +
          a[2 * 4 + r] * b[c * 4 + 2] +
          a[3 * 4 + r] * b[c * 4 + 3];
      }
    }
    return out;
  }

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      throw new Error("Shader compile error: " + gl.getShaderInfoLog(sh));
    }
    return sh;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    const prog = gl.createProgram();
    gl.attachShader(prog, compileShader(gl, gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(prog, compileShader(gl, gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error("Program link error: " + gl.getProgramInfoLog(prog));
    }
    return prog;
  }

  // Deterministic pattern of blocky Minecraft cloud rectangles in 256x256 tile space
  function buildCloudSlabBuffer(gl) {
    const boxes = [
      [12, 18, 22, 10],
      [20, 24, 16, 12],
      [64, 42, 26, 12],
      [78, 36, 14, 16],
      [128, 20, 24, 10],
      [142, 28, 14, 12],
      [188, 66, 28, 12],
      [42, 114, 24, 12],
      [108, 134, 30, 14],
      [120, 144, 16, 10],
      [196, 122, 22, 12],
      [26, 194, 28, 12],
      [96, 208, 22, 10],
      [164, 198, 26, 14],
      [216, 224, 20, 10],
    ];
    const verts = [];
    const indices = [];
    let vc = 0;
    const h = 1.4;
    const y0 = 24.0;
    const y1 = y0 + h;

    for (const [bx, bz, bw, bd] of boxes) {
      const x0 = bx - 128, x1 = x0 + bw;
      const z0 = bz - 128, z1 = z0 + bd;
      const faces = [
        { sh: 1.0, p: [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]] }, // +Y
        { sh: 0.78, p: [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]] }, // -Y
        { sh: 0.90, p: [[x0, y1, z1], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1]] }, // +Z
        { sh: 0.90, p: [[x1, y1, z0], [x1, y0, z0], [x0, y0, z0], [x0, y1, z0]] }, // -Z
        { sh: 0.84, p: [[x1, y1, z1], [x1, y0, z1], [x1, y0, z0], [x1, y1, z0]] }, // +X
        { sh: 0.84, p: [[x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]] }, // -X
      ];
      for (const f of faces) {
        for (const pt of f.p) {
          verts.push(pt[0], pt[1], pt[2], f.sh);
        }
        indices.push(vc, vc + 1, vc + 2, vc, vc + 2, vc + 3);
        vc += 4;
      }
    }

    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);

    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

    return { vbo, ibo, indexCount: indices.length };
  }

  function buildWireframeCubeBuffer(gl) {
    const e = 0.004;
    const min = -e, max = 1 + e;
    const pts = [
      // bottom square
      min, min, min, max, min, min,
      max, min, min, max, min, max,
      max, min, max, min, min, max,
      min, min, max, min, min, min,
      // top square
      min, max, min, max, max, min,
      max, max, min, max, max, max,
      max, max, max, min, max, max,
      min, max, max, min, max, min,
      // vertical edges
      min, min, min, min, max, min,
      max, min, min, max, max, min,
      max, min, max, max, max, max,
      min, min, max, min, max, max,
    ];
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
    return vbo;
  }

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      const gl =
        canvas.getContext("webgl", { antialias: true, alpha: false, powerPreference: "high-performance" }) ||
        canvas.getContext("experimental-webgl");
      if (!gl) throw new Error("WebGL not supported");
      this.gl = gl;

      this.fovRad = (72 * Math.PI) / 180;
      this.atlasTex = window.BW_TEXTURES.createAtlasTexture(gl);
      this.cloudMesh = buildCloudSlabBuffer(gl);
      this.wireVbo = buildWireframeCubeBuffer(gl);

      // 1. Sky Shader (Gradient Sky + Square Minecraft Sun)
      this.skyProg = createProgram(
        gl,
        `attribute vec2 aPos;
         varying vec2 vNdc;
         void main() {
           vNdc = aPos;
           gl_Position = vec4(aPos, 0.9999, 1.0);
         }`,
        `precision mediump float;
         varying vec2 vNdc;
         uniform vec3 uCamFwd;
         uniform vec3 uCamRight;
         uniform vec3 uCamUp;
         uniform vec3 uSunDir;
         uniform vec3 uFogCol;
         uniform float uAspect;
         uniform float uTanHalfFov;
         void main() {
           vec3 dir = normalize(uCamFwd + vNdc.x * uAspect * uTanHalfFov * uCamRight + vNdc.y * uTanHalfFov * uCamUp);
           float y = dir.y;
           vec3 horizonCol = uFogCol;
           vec3 midSky = vec3(0.45, 0.70, 1.0);
           vec3 zenithCol = vec3(0.28, 0.54, 0.96);
           vec3 sky = y >= 0.0
             ? mix(horizonCol, mix(midSky, zenithCol, smoothstep(0.18, 0.85, y)), smoothstep(0.0, 0.28, y))
             : mix(horizonCol, vec3(0.64, 0.80, 0.95), clamp(-y * 2.0, 0.0, 1.0));

           // Square pixelated Minecraft Sun along uSunDir
           vec3 sFwd = normalize(uSunDir);
           vec3 sRight = normalize(cross(vec3(0.0, 1.0, 0.0), sFwd));
           vec3 sUp = cross(sFwd, sRight);
           float dz = dot(dir, sFwd);
           if (dz > 0.2) {
             float sx = dot(dir, sRight) / dz;
             float sy = dot(dir, sUp) / dz;
             float box = max(abs(sx), abs(sy));
             float glow = exp(-box * 11.0) * 0.34;
             sky += vec3(1.0, 0.92, 0.65) * glow;
             if (box < 0.068) {
               vec3 sunCore = box < 0.052 ? vec3(1.0, 0.98, 0.88) : vec3(1.0, 0.90, 0.56);
               sky = mix(sky, sunCore, 0.96);
             }
           }
           gl_FragColor = vec4(sky, 1.0);
         }`
      );
      this.skyQuadVbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.skyQuadVbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

      // 2. Voxel Terrain Shader
      this.voxelProg = createProgram(
        gl,
        `attribute vec3 aPos;
         attribute vec2 aUv;
         attribute vec3 aColor;
         attribute float aShade;
         uniform mat4 uViewProj;
         uniform vec3 uCamPos;
         varying vec2 vUv;
         varying vec3 vTint;
         varying float vDist;
         void main() {
           vec4 wp = vec4(aPos, 1.0);
           gl_Position = uViewProj * wp;
           vUv = aUv;
           vTint = aColor * aShade;
           vDist = length(aPos.xz - uCamPos.xz);
         }`,
        `precision mediump float;
         uniform sampler2D uAtlas;
         uniform vec3 uFogCol;
         uniform float uFogStart;
         uniform float uFogEnd;
         varying vec2 vUv;
         varying vec3 vTint;
         varying float vDist;
         void main() {
           vec4 tex = texture2D(uAtlas, vUv);
           vec3 col = tex.rgb * vTint;
           float fog = clamp((vDist - uFogStart) / (uFogEnd - uFogStart), 0.0, 1.0);
           fog = fog * fog;
           col = mix(col, uFogCol, fog);
           gl_FragColor = vec4(col, 1.0);
         }`
      );

      // 3. Drifting Clouds Shader
      this.cloudProg = createProgram(
        gl,
        `attribute vec3 aPos;
         attribute float aShade;
         uniform mat4 uViewProj;
         uniform vec3 uOffset;
         uniform vec3 uCamPos;
         varying float vShade;
         varying float vDist;
         void main() {
           vec3 wp = aPos + uOffset;
           gl_Position = uViewProj * vec4(wp, 1.0);
           vShade = aShade;
           vDist = length(wp.xz - uCamPos.xz);
         }`,
        `precision mediump float;
         uniform vec3 uFogCol;
         varying float vShade;
         varying float vDist;
         void main() {
           vec3 cloudCol = vec3(1.0, 1.0, 1.0) * mix(0.88, 1.0, vShade);
           float fog = clamp((vDist - 60.0) / 145.0, 0.0, 1.0);
           cloudCol = mix(cloudCol, uFogCol, fog);
           float alpha = 0.84 * (1.0 - fog);
           if (alpha < 0.02) discard;
           gl_FragColor = vec4(cloudCol, alpha);
         }`
      );

      // 4. Aimed Block Selection Wireframe Shader
      this.wireProg = createProgram(
        gl,
        `attribute vec3 aPos;
         uniform mat4 uViewProj;
         uniform vec3 uBlockOrigin;
         void main() {
           gl_Position = uViewProj * vec4(aPos + uBlockOrigin, 1.0);
         }`,
        `precision mediump float;
         void main() {
           gl_FragColor = vec4(0.05, 0.05, 0.05, 0.62);
         }`
      );

      this.resize();
    }

    resize() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.floor((this.canvas.clientWidth || window.innerWidth) * dpr));
      const h = Math.max(1, Math.floor((this.canvas.clientHeight || window.innerHeight) * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    }

    uploadChunk(world, chunk) {
      const gl = this.gl;
      const mesh = world.buildChunkMesh(chunk);
      if (!chunk.vbo) chunk.vbo = gl.createBuffer();
      if (!chunk.ibo) chunk.ibo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, chunk.vbo);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, chunk.ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
      chunk.indexCount = mesh.indices.length;
      chunk.dirty = false;
    }

    render(world, cam, hitBlock, timeSec) {
      const gl = this.gl;
      this.resize();
      const aspect = this.canvas.width / Math.max(1, this.canvas.height);
      const proj = mat4Perspective(this.fovRad, aspect, 0.1, 220.0);
      const { view, right, up } = mat4LookBasis(cam.pos, cam.fwd);
      const viewProj = mat4Multiply(proj, view);

      gl.clearColor(FOG_COLOR[0], FOG_COLOR[1], FOG_COLOR[2], 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      // 1. Sky Pass
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      gl.disable(gl.BLEND);
      gl.useProgram(this.skyProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.skyQuadVbo);
      const skyPosLoc = gl.getAttribLocation(this.skyProg, "aPos");
      gl.enableVertexAttribArray(skyPosLoc);
      gl.vertexAttribPointer(skyPosLoc, 2, gl.FLOAT, false, 0, 0);
      gl.uniform3fv(gl.getUniformLocation(this.skyProg, "uCamFwd"), cam.fwd);
      gl.uniform3fv(gl.getUniformLocation(this.skyProg, "uCamRight"), right);
      gl.uniform3fv(gl.getUniformLocation(this.skyProg, "uCamUp"), up);
      gl.uniform3fv(gl.getUniformLocation(this.skyProg, "uSunDir"), SUN_DIR);
      gl.uniform3fv(gl.getUniformLocation(this.skyProg, "uFogCol"), FOG_COLOR);
      gl.uniform1f(gl.getUniformLocation(this.skyProg, "uAspect"), aspect);
      gl.uniform1f(gl.getUniformLocation(this.skyProg, "uTanHalfFov"), Math.tan(this.fovRad * 0.5));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      // 2. Voxel Terrain Pass
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);

      gl.useProgram(this.voxelProg);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.voxelProg, "uViewProj"), false, viewProj);
      gl.uniform3fv(gl.getUniformLocation(this.voxelProg, "uCamPos"), cam.pos);
      gl.uniform3fv(gl.getUniformLocation(this.voxelProg, "uFogCol"), FOG_COLOR);
      gl.uniform1f(gl.getUniformLocation(this.voxelProg, "uFogStart"), 54.0);
      gl.uniform1f(gl.getUniformLocation(this.voxelProg, "uFogEnd"), 96.0);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
      gl.uniform1i(gl.getUniformLocation(this.voxelProg, "uAtlas"), 0);

      const aPos = gl.getAttribLocation(this.voxelProg, "aPos");
      const aUv = gl.getAttribLocation(this.voxelProg, "aUv");
      const aColor = gl.getAttribLocation(this.voxelProg, "aColor");
      const aShade = gl.getAttribLocation(this.voxelProg, "aShade");
      gl.enableVertexAttribArray(aPos);
      gl.enableVertexAttribArray(aUv);
      gl.enableVertexAttribArray(aColor);
      gl.enableVertexAttribArray(aShade);

      const stride = 9 * 4;
      for (const ch of world.chunks.values()) {
        if (ch.dirty) this.uploadChunk(world, ch);
        if (ch.indexCount === 0) continue;
        gl.bindBuffer(gl.ARRAY_BUFFER, ch.vbo);
        gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, stride, 0);
        gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, stride, 3 * 4);
        gl.vertexAttribPointer(aColor, 3, gl.FLOAT, false, stride, 5 * 4);
        gl.vertexAttribPointer(aShade, 1, gl.FLOAT, false, stride, 8 * 4);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ch.ibo);
        gl.drawElements(gl.TRIANGLES, ch.indexCount, gl.UNSIGNED_SHORT, 0);
      }

      // 3. Drifting Blocky Clouds Pass
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.useProgram(this.cloudProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.cloudMesh.vbo);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.cloudMesh.ibo);
      const cPos = gl.getAttribLocation(this.cloudProg, "aPos");
      const cShade = gl.getAttribLocation(this.cloudProg, "aShade");
      gl.enableVertexAttribArray(cPos);
      gl.enableVertexAttribArray(cShade);
      gl.vertexAttribPointer(cPos, 3, gl.FLOAT, false, 4 * 4, 0);
      gl.vertexAttribPointer(cShade, 1, gl.FLOAT, false, 4 * 4, 3 * 4);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.cloudProg, "uViewProj"), false, viewProj);
      gl.uniform3fv(gl.getUniformLocation(this.cloudProg, "uCamPos"), cam.pos);
      gl.uniform3fv(gl.getUniformLocation(this.cloudProg, "uFogCol"), FOG_COLOR);

      const driftX = (timeSec * 0.9) % 256;
      const snapX = Math.floor(cam.pos[0] / 256) * 256;
      const snapZ = Math.floor(cam.pos[2] / 256) * 256;
      const uOff = gl.getUniformLocation(this.cloudProg, "uOffset");
      for (let ox = -1; ox <= 1; ox++) {
        for (let oz = -1; oz <= 1; oz++) {
          gl.uniform3f(uOff, snapX + ox * 256 + driftX - 128, 0, snapZ + oz * 256);
          gl.drawElements(gl.TRIANGLES, this.cloudMesh.indexCount, gl.UNSIGNED_SHORT, 0);
        }
      }

      // 4. Aimed Grass Block Wireframe Outline Pass
      if (hitBlock) {
        gl.useProgram(this.wireProg);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.wireVbo);
        const wPos = gl.getAttribLocation(this.wireProg, "aPos");
        gl.enableVertexAttribArray(wPos);
        gl.vertexAttribPointer(wPos, 3, gl.FLOAT, false, 0, 0);
        gl.uniformMatrix4fv(gl.getUniformLocation(this.wireProg, "uViewProj"), false, viewProj);
        gl.uniform3f(gl.getUniformLocation(this.wireProg, "uBlockOrigin"), hitBlock.x, hitBlock.y, hitBlock.z);
        gl.lineWidth(1.5);
        gl.drawArrays(gl.LINES, 0, 24);
      }

      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
  }

  window.BW_RENDERER = { Renderer };
})();
