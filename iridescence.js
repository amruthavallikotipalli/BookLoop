/**
 * BookLoop — React Bits Iridescence Background (Vanilla JS WebGL2 Implementation)
 * Provides an authentic liquid-chrome / holographic pearl animated surface.
 */
(function () {
  'use strict';

  const VERTEX = `#version 300 es
in vec2 aPosition;
out vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

  const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform float uTime;
uniform vec3 uColor;
uniform vec2 uMouse;
uniform float uAmplitude;
uniform float uScale;
uniform float uRotation;
uniform int uDetail;
uniform float uWarp;
uniform float uHue;
uniform float uSaturation;
uniform float uBrightness;
uniform float uContrast;
uniform float uGrain;
uniform float uSeed;
uniform float uFade;
uniform float uOpacity;
uniform sampler2D uField;
uniform float uStir;
uniform vec3 uPointer;
uniform float uSheen;
uniform vec4 uSwirls[6];
in vec2 vUv;
out vec4 outColor;

vec3 hueRotate(vec3 c, float angle) {
  const vec3 k = vec3(0.57735027);
  float ca = cos(angle);
  return c * ca + cross(k, c) * sin(angle) + k * dot(k, c) * (1.0 - ca);
}

float smootherstep(float edge, float x) {
  float t = clamp(x / edge, 0.0, 1.0);
  return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
}

float hash(vec2 p) {
  p = fract(p * vec2(443.897, 441.423));
  p += dot(p, p.yx + 19.19);
  return fract((p.x + p.y) * p.x);
}

void main() {
  float mr = min(uResolution.x, uResolution.y);
  vec2 aspect = uResolution / mr;
  vec2 st = vUv - texture(uField, vUv).rg * uStir;

  for (int k = 0; k < 6; k++) {
    vec4 swirl = uSwirls[k];
    if (swirl.w == 0.0) continue;
    vec2 delta = (st - swirl.xy) * aspect;
    float angle = swirl.w * exp(-dot(delta, delta) / (swirl.z * swirl.z));
    float ca = cos(angle);
    float sa = sin(angle);
    st = swirl.xy + vec2(ca * delta.x - sa * delta.y, sa * delta.x + ca * delta.y) / aspect;
  }

  vec2 uv = (st * 2.0 - 1.0) * aspect;
  float c = cos(uRotation);
  float s = sin(uRotation);
  uv = mat2(c, -s, s, c) * uv / uScale;
  uv += (uMouse - vec2(0.5)) * uAmplitude;

  float d = -uTime * 0.5;
  float a = 0.0;
  for (int i = 0; i < 24; i++) {
    if (i >= uDetail) break;
    float fi = float(i);
    a += cos(fi - d - a * uv.x * uWarp);
    d += sin(uv.y * fi + a);
  }
  d += uTime * 0.5;
  vec3 col = vec3(cos(uv * vec2(d, a)) * 0.6 + 0.4, cos(a + d) * 0.5 + 0.5);
  col = cos(col * cos(vec3(d, a, 2.5)) * 0.5 + 0.5) * uColor;

  vec2 toPointer = (vUv - uPointer.xy) * aspect;
  col += col * uPointer.z * uSheen * 0.8 * exp(-dot(toPointer, toPointer) / 0.09);

  col = hueRotate(col, uHue);
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(luma), col, uSaturation);
  col = (col - 0.5) * uContrast + 0.5;
  col *= uBrightness;
  col += (hash(gl_FragCoord.xy + uSeed) - 0.5) * uGrain * 0.12;
  col = clamp(col, 0.0, 1.0);

  float alpha = uOpacity;
  if (uFade > 0.0) {
    vec2 px = vUv * uResolution;
    float edge = uFade * mr * 0.5;
    alpha *= smootherstep(edge, px.x) * smootherstep(edge, uResolution.x - px.x);
    alpha *= smootherstep(edge, px.y) * smootherstep(edge, uResolution.y - px.y);
  }
  outColor = vec4(col * alpha, alpha);
}`;

  const FIELD_COLUMNS = 48;
  const MAX_SWIRLS = 6;
  const SWIRL_LIFE = 3.2;

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function compileShader(gl, type, source) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
    console.warn('Shader compile failed:', gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }

  function initIridescence() {
    const container = document.getElementById('iridescence-bg');
    const canvas = document.getElementById('iridescence-canvas');
    if (!container || !canvas) return;

    // Detect mobile for performance optimization
    const isMobile = window.innerWidth < 768;

    // Config: Low saturation, subtle silver/pearl liquid chrome
    const config = Object.assign({
      color: [0.93, 0.95, 0.98], // Cool metallic silver / pearl tint
      speed: 0.55,                // Smooth elegant fluid motion
      amplitude: 0.08,            // Gentle subtle drift
      mouseReact: true,           // Interactive mouse sheen & stir
      scale: 1.25,                // Sweeping broad liquid folds
      detail: isMobile ? 4 : 5,   // Optimized layer count without losing fold richness
      rotation: 0,
      warp: 1.15,
      hueShift: 0,
      saturation: 0.22,           // Low saturation for sophisticated liquid chrome
      brightness: 1.22,           // Luminous without being blinding
      contrast: 1.08,             // Clean definition between folds
      stir: 0.35,                 // Liquid drag on mouse move
      sheen: 0.25,                // Soft metallic highlight around cursor
      clickSwirl: true,           // Interactive ripple on click
      grain: 0.0,
      fade: 0,
      opacity: 1,
      resolution: isMobile ? 0.6 : 0.72,
      paused: false
    }, window.IRIDESCENCE_CONFIG || {});

    // WebGL2 Context
    let gl = null;
    try {
      gl = canvas.getContext('webgl2', {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        powerPreference: 'high-performance'
      });
    } catch (e) {
      gl = null;
    }

    if (!gl) {
      console.warn('BookLoop: WebGL2 not supported. Applying CSS metallic fallback.');
      container.classList.add('iridescence-fallback');
      return;
    }

    // Shaders & Program
    const vertex = compileShader(gl, gl.VERTEX_SHADER, VERTEX);
    const fragment = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT);
    const program = gl.createProgram();
    if (!vertex || !fragment || !program) {
      container.classList.add('iridescence-fallback');
      return;
    }

    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.warn('Program link failed:', gl.getProgramInfoLog(program));
      container.classList.add('iridescence-fallback');
      return;
    }
    gl.useProgram(program);

    // Fullscreen single triangle buffer
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'aPosition');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    // Uniform locations
    const uniforms = {};
    for (const name of [
      'uResolution',
      'uTime',
      'uColor',
      'uMouse',
      'uAmplitude',
      'uScale',
      'uRotation',
      'uDetail',
      'uWarp',
      'uHue',
      'uSaturation',
      'uBrightness',
      'uContrast',
      'uGrain',
      'uSeed',
      'uFade',
      'uOpacity',
      'uField',
      'uStir',
      'uPointer',
      'uSheen',
      'uSwirls'
    ]) {
      uniforms[name] = gl.getUniformLocation(program, name);
    }

    // Dynamic Flow Field Texture
    const fieldTexture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, fieldTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(uniforms.uField, 0);

    // Accessibility check (live-updated on preference change)
    const motionMql = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    let reduceMotion = motionMql ? motionMql.matches : false;

    const pointer = { x: 0.5, y: 0.5, px: 0, py: 0, inside: true, tracked: false };
    const state = {
      width: 1,
      height: 1,
      phase: 0,
      mouse: [0.5, 0.5],
      presence: 0,
      color: config.color,
      cols: 0,
      rows: 0,
      field: new Float32Array(0),
      scratch: new Float32Array(0),
      fieldActive: false,
      fieldDirty: true,
      swirls: [],
      seed: 0
    };
    const swirlData = new Float32Array(MAX_SWIRLS * 4);
    let raf = 0;
    let last = 0;
    let visible = true;
    let alive = true;

    const layoutField = () => {
      const cols = FIELD_COLUMNS;
      const rows = clamp(Math.round((cols * state.height) / state.width), 6, 96);
      if (cols === state.cols && rows === state.rows) return;
      state.cols = cols;
      state.rows = rows;
      state.field = new Float32Array(cols * rows * 2);
      state.scratch = new Float32Array(cols * rows * 2);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, fieldTexture);
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, cols, rows, 0, gl.RG, gl.FLOAT, state.field);
      } catch (err) {
        // Fallback for drivers that prefer RGBA
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      }
    };

    const brush = (x, y, dx, dy) => {
      const { cols, rows, field } = state;
      if (!field.length) return;
      const radius = 0.22;
      const aspect = state.width / state.height;
      const fromCol = Math.max(0, Math.floor((x - radius / aspect) * cols));
      const toCol = Math.min(cols - 1, Math.ceil((x + radius / aspect) * cols));
      const fromRow = Math.max(0, Math.floor((y - radius) * rows));
      const toRow = Math.min(rows - 1, Math.ceil((y + radius) * rows));
      for (let row = fromRow; row <= toRow; row++) {
        for (let col = fromCol; col <= toCol; col++) {
          const ox = ((col + 0.5) / cols - x) * aspect;
          const oy = (row + 0.5) / rows - y;
          const t = 1 - (ox * ox + oy * oy) / (radius * radius);
          if (t <= 0) continue;
          const i = (row * cols + col) * 2;
          const px = field[i] + dx * t * t * 3.2;
          const py = field[i + 1] + dy * t * t * 3.2;
          const length = Math.hypot(px, py);
          const limit = 0.4;
          const k = length > 0 ? (limit * Math.tanh(length / limit)) / length : 0;
          field[i] = px * k;
          field[i + 1] = py * k;
        }
      }
      state.fieldActive = true;
      state.fieldDirty = true;
    };

    const relaxField = dt => {
      const { cols, rows, field, scratch } = state;
      if (!field.length) return;
      const decay = Math.exp(-dt * 1.4);
      let peak = 0;
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const i = (row * cols + col) * 2;
          const l = (row * cols + Math.max(0, col - 1)) * 2;
          const r = (row * cols + Math.min(cols - 1, col + 1)) * 2;
          const u = (Math.max(0, row - 1) * cols + col) * 2;
          const b = (Math.min(rows - 1, row + 1) * cols + col) * 2;
          for (let c = 0; c < 2; c++) {
            const value = (field[i + c] * 12 + field[l + c] + field[r + c] + field[u + c] + field[b + c]) / 16;
            scratch[i + c] = value * decay;
            peak = Math.max(peak, Math.abs(scratch[i + c]));
          }
        }
      }
      field.set(scratch);
      state.fieldDirty = true;
      if (peak < 0.0004) {
        field.fill(0);
        state.fieldActive = false;
      }
    };

    const render = () => {
      gl.viewport(0, 0, canvas.width, canvas.height);
      if (state.fieldDirty && state.cols > 0) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, fieldTexture);
        try {
          gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, state.cols, state.rows, gl.RG, gl.FLOAT, state.field);
        } catch (e) {}
        state.fieldDirty = false;
      }

      swirlData.fill(0);
      for (let k = 0; k < state.swirls.length; k++) {
        const swirl = state.swirls[k];
        const radius = 0.21 * (1 + 0.4 * swirl.age);
        const ease = Math.exp(-swirl.age * 1.35) - Math.exp(-swirl.age * 10);
        const fade = Math.min(1, (SWIRL_LIFE - swirl.age) / 0.8);
        swirlData.set([swirl.x, swirl.y, radius, 3 * ease * fade * (0.21 / radius) ** 2], k * 4);
      }

      gl.uniform2f(uniforms.uResolution, state.width, state.height);
      gl.uniform1f(uniforms.uTime, state.phase);
      gl.uniform3f(uniforms.uColor, state.color[0], state.color[1], state.color[2]);
      gl.uniform2f(uniforms.uMouse, state.mouse[0], state.mouse[1]);
      gl.uniform1f(uniforms.uAmplitude, config.amplitude);
      gl.uniform1f(uniforms.uScale, config.scale);
      gl.uniform1f(uniforms.uRotation, (config.rotation * Math.PI) / 180);
      gl.uniform1i(uniforms.uDetail, config.detail);
      gl.uniform1f(uniforms.uWarp, config.warp);
      gl.uniform1f(uniforms.uHue, (config.hueShift * Math.PI) / 180);
      gl.uniform1f(uniforms.uSaturation, config.saturation);
      gl.uniform1f(uniforms.uBrightness, config.brightness);
      gl.uniform1f(uniforms.uContrast, config.contrast);
      gl.uniform1f(uniforms.uGrain, config.grain);
      gl.uniform1f(uniforms.uSeed, state.seed);
      gl.uniform1f(uniforms.uFade, config.fade);
      gl.uniform1f(uniforms.uOpacity, config.opacity);
      gl.uniform1f(uniforms.uStir, config.mouseReact ? config.stir : 0);
      gl.uniform3f(uniforms.uPointer, pointer.x, pointer.y, config.mouseReact ? state.presence : 0);
      gl.uniform1f(uniforms.uSheen, config.sheen);
      gl.uniform4fv(uniforms.uSwirls, swirlData);

      gl.clearColor(0.04, 0.06, 0.1, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const frame = now => {
      raf = 0;
      if (!alive || !visible || document.body.classList.contains('sheet-open')) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;

      const moving = !config.paused && !reduceMotion;
      if (moving) state.phase += dt * config.speed;

      const tx = config.mouseReact && pointer.tracked ? pointer.x : 0.5;
      const ty = config.mouseReact && pointer.tracked ? pointer.y : 0.5;
      const follow = 1 - Math.exp(-dt * 5);
      state.mouse[0] += (tx - state.mouse[0]) * follow;
      state.mouse[1] += (ty - state.mouse[1]) * follow;
      state.presence += ((pointer.inside ? 1 : 0) - state.presence) * (1 - Math.exp(-dt * 4));

      if (state.fieldActive) relaxField(dt);
      // In-place swirl expiration (zero per-frame array allocation)
      let writeIdx = 0;
      for (let k = 0; k < state.swirls.length; k++) {
        const sw = state.swirls[k];
        sw.age += dt;
        if (sw.age < SWIRL_LIFE) state.swirls[writeIdx++] = sw;
      }
      state.swirls.length = writeIdx;

      if (config.grain > 0 && moving) state.seed = Math.floor(now / 42) % 997;

      render();

      const settling =
        Math.abs(tx - state.mouse[0]) > 0.0005 ||
        Math.abs(ty - state.mouse[1]) > 0.0005 ||
        Math.abs((pointer.inside ? 1 : 0) - state.presence) > 0.002;

      if (moving || settling || state.fieldActive || state.swirls.length) {
        raf = requestAnimationFrame(frame);
      } else {
        last = 0;
      }
    };

    const wake = () => {
      if (raf || !alive || !visible || document.body.classList.contains('sheet-open')) return;
      raf = requestAnimationFrame(frame);
    };

    const locate = event => {
      return {
        x: event.clientX / Math.max(1, state.width),
        y: 1 - event.clientY / Math.max(1, state.height)
      };
    };

    const onPointerMove = event => {
      if (document.body.classList.contains('sheet-open')) return;
      const { x, y } = locate(event);
      if (Math.abs(x - pointer.x) < 0.0015 && Math.abs(y - pointer.y) < 0.0015 && pointer.tracked) return;
      const inside = x >= 0 && x <= 1 && y >= 0 && y <= 1;
      if (inside && config.mouseReact && !reduceMotion && pointer.inside && config.stir > 0) {
        brush(x, y, x - pointer.x, y - pointer.y);
      }
      pointer.x = x;
      pointer.y = y;
      pointer.inside = inside;
      if (inside) pointer.tracked = true;
      wake();
    };

    const onPointerLeave = () => {
      pointer.inside = false;
      wake();
    };

    const onPointerDown = event => {
      if (!config.clickSwirl || reduceMotion) return;
      const { x, y } = locate(event);
      if (x < 0 || x > 1 || y < 0 || y > 1) return;
      if (state.swirls.length >= MAX_SWIRLS) {
        if (state.swirls[0].age < SWIRL_LIFE - 0.4) return;
        state.swirls.shift();
      }
      state.swirls.push({ x, y, age: 0 });
      wake();
    };

    let resizeTimer = 0;
    const resize = () => {
      const mobileNow = window.innerWidth < 768;
      state.width = Math.max(1, window.innerWidth);
      state.height = Math.max(1, window.innerHeight);
      // Cap internal fluid shader framebuffer to keep GPU fill-rate fast at 60fps
      // while CSS hardware bilinear upscaling keeps liquid-chrome waves silky smooth.
      const maxDim = Math.max(state.width, state.height);
      const scaleCap = maxDim > 820 ? (820 / maxDim) : 1.0;
      const dpr = Math.min(window.devicePixelRatio || 1, mobileNow ? 1.0 : 1.1) * Math.min(config.resolution, scaleCap);
      canvas.width = Math.max(1, Math.round(state.width * dpr));
      canvas.height = Math.max(1, Math.round(state.height * dpr));
      layoutField();
      state.fieldDirty = true;
      render();
      wake();
    };

    const onResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 120);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        visible = false;
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
      } else {
        visible = true;
        last = 0;
        wake();
      }
    };

    const onMotionPrefChange = (e) => {
      reduceMotion = !!e.matches;
      render();
      wake();
    };
    if (motionMql && motionMql.addEventListener) {
      motionMql.addEventListener('change', onMotionPrefChange);
    }

    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.documentElement.addEventListener('pointerleave', onPointerLeave, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    resize();
    wake();

    // Expose controller for runtime tweaks / testing / lifecycle control
    window.iridescenceController = {
      config,
      wake,
      pause: () => {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
      },
      render,
      setParam: (key, val) => {
        config[key] = val;
        wake();
      },
      destroy: () => {
        alive = false;
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        clearTimeout(resizeTimer);
        window.removeEventListener('resize', onResize);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerdown', onPointerDown);
        document.documentElement.removeEventListener('pointerleave', onPointerLeave);
        document.removeEventListener('visibilitychange', onVisibilityChange);
        if (motionMql && motionMql.removeEventListener) {
          motionMql.removeEventListener('change', onMotionPrefChange);
        }
      }
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initIridescence);
  } else {
    initIridescence();
  }
})();
