import { useEffect, useRef } from 'react';

const VERTEX_SHADER = `
  attribute vec2 aPosition;
  void main() {
    gl_Position = vec4(aPosition, 0.0, 1.0);
  }
`;

// 2-stage domain-warped FBM fluid-light shader (WebGL1 / GLSL ES 1.00 compatible).
const FRAGMENT_SHADER = `
  precision mediump float;
  uniform vec2 uResolution;
  uniform float uTime;
  uniform vec2 uMouse;
  uniform float uLightMode;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.02 + vec2(13.7, 7.3);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 res = max(uResolution, vec2(1.0));
    vec2 uv = gl_FragCoord.xy / res;
    vec2 aspect = vec2(res.x / res.y, 1.0);
    vec2 p = (uv - 0.5) * aspect * 1.65;

    // Gentle damped pointer refraction across frosted glass.
    vec2 m = (uMouse - 0.5) * aspect * 0.32;
    p -= m * smoothstep(1.4, 0.0, length(p - m));

    float t = uTime;
    vec2 q = vec2(
      fbm(p + vec2(t * 0.085, -t * 0.055)),
      fbm(p + vec2(5.2, 1.3) + vec2(-t * 0.06, t * 0.07))
    );
    vec2 r = vec2(
      fbm(p + 2.1 * q + vec2(1.7, 9.2) + vec2(t * 0.045, t * 0.032)),
      fbm(p + 2.1 * q + vec2(8.3, 2.8) + vec2(-t * 0.038, -t * 0.05))
    );
    float f = fbm(p + 1.8 * r);

    // Smooth silk caustic veil peaks.
    float veilA = smoothstep(0.28, 0.86, f);
    float veilB = smoothstep(0.32, 0.92, length(q));
    float caustic = pow(clamp(dot(r, vec2(0.7, 0.7)) * 0.82, 0.0, 1.0), 2.2);

    // Dark luxury palette: deep obsidian, slate-twilight, celadon mist, subtle champagne gold.
    vec3 darkBase = vec3(0.020, 0.021, 0.026);
    vec3 darkSlate = vec3(0.062, 0.082, 0.145);
    vec3 darkCeladon = vec3(0.085, 0.220, 0.225);
    vec3 darkGold = vec3(0.920, 0.790, 0.350);

    vec3 darkCol = mix(darkBase, darkSlate, veilA * 0.88);
    darkCol = mix(darkCol, darkCeladon, veilB * 0.34);
    darkCol += darkGold * caustic * 0.18;

    // Light luxury palette: warm alabaster, champagne silk, morning sky-stone, pearl shadow.
    vec3 lightBase = vec3(0.980, 0.976, 0.961);
    vec3 lightPearl = vec3(0.928, 0.920, 0.898);
    vec3 lightMist = vec3(0.875, 0.916, 0.932);
    vec3 lightSilk = vec3(0.962, 0.916, 0.780);

    vec3 lightCol = mix(lightBase, lightPearl, veilA * 0.65);
    lightCol = mix(lightCol, lightMist, veilB * 0.36);
    lightCol = mix(lightCol, lightSilk, caustic * 0.42);

    vec3 color = mix(darkCol, lightCol, uLightMode);
    vec3 edgeBase = mix(darkBase, lightBase, uLightMode);

    // Smooth radial + vertical edge vignette to melt seamlessly into --site-bg.
    float radial = smoothstep(1.32, 0.22, length((uv - vec2(0.5, 0.48)) * vec2(1.08, 1.25)));
    float vertical = smoothstep(0.0, 0.24, uv.y) * smoothstep(1.0, 0.76, uv.y);
    float mask = clamp(radial * 0.86 + vertical * 0.14, 0.0, 1.0) * vertical;
    color = mix(edgeBase, color, mask);

    // Subtle photographic micro-grain dithering to eliminate 8-bit gradient banding.
    float grain = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.014;
    color = clamp(color + grain, 0.0, 1.0);

    gl_FragColor = vec4(color, 1.0);
  }
`;

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export default function HeroAtmosphere({ onReady }: { onReady?: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const opts: WebGLContextAttributes = {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
      preserveDrawingBuffer: false,
    };
    const gl =
      (canvas.getContext('webgl', opts) as WebGLRenderingContext | null) ||
      (canvas.getContext('experimental-webgl', opts) as WebGLRenderingContext | null);
    if (!gl) return;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }

    gl.useProgram(program);

    // Single full-screen clip-space triangle.
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    const posLoc = gl.getAttribLocation(program, 'aPosition');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const uResolution = gl.getUniformLocation(program, 'uResolution');
    const uTime = gl.getUniformLocation(program, 'uTime');
    const uMouse = gl.getUniformLocation(program, 'uMouse');
    const uLightMode = gl.getUniformLocation(program, 'uLightMode');

    let targetLight = document.documentElement.dataset.theme === 'light' ? 1 : 0;
    let currentLight = targetLight;
    let targetMouseX = 0.5;
    let targetMouseY = 0.5;
    let mouseX = 0.5;
    let mouseY = 0.5;
    let contextLost = false;
    let visible = true;
    let tabVisible = !document.hidden;
    let disposed = false;
    let rafId = 0;
    let lastFrame = 0;
    const startedAt = performance.now();

    const resize = () => {
      if (!canvas || contextLost) return;
      const parent = canvas.parentElement;
      const cssW = Math.max(1, parent ? parent.clientWidth : window.innerWidth);
      const cssH = Math.max(1, parent ? parent.clientHeight : window.innerHeight);
      // 0.5x CSS resolution (capped dpr = 1): silky soft atmosphere at 1/4 fragment cost.
      const w = Math.max(240, Math.round(cssW * 0.5));
      const h = Math.max(180, Math.round(cssH * 0.5));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.uniform2f(uResolution, w, h);
    };

    const draw = (elapsedSec: number) => {
      if (disposed || contextLost) return;
      mouseX += (targetMouseX - mouseX) * 0.035;
      mouseY += (targetMouseY - mouseY) * 0.035;
      currentLight += (targetLight - currentLight) * 0.08;
      if (Math.abs(targetLight - currentLight) < 0.002) currentLight = targetLight;
      gl.uniform1f(uTime, elapsedSec);
      gl.uniform2f(uMouse, mouseX, mouseY);
      gl.uniform1f(uLightMode, currentLight);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    resize();
    draw(0);
    onReady?.();

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const render = (now: number) => {
      if (disposed || contextLost || !visible || !tabVisible || reducedMotion) {
        rafId = 0;
        return;
      }
      rafId = window.requestAnimationFrame(render);
      if (now - lastFrame < 33) return;
      lastFrame = now;
      draw((now - startedAt) / 1000);
    };

    const syncLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (!disposed && !contextLost && !reducedMotion && visible && tabVisible) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    const themeObserver = new MutationObserver(() => {
      targetLight = document.documentElement.dataset.theme === 'light' ? 1 : 0;
      if (reducedMotion) {
        currentLight = targetLight;
        draw(0);
      }
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });

    const resizeObserver =
      typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : undefined;
    if (resizeObserver && canvas.parentElement) resizeObserver.observe(canvas.parentElement);
    else window.addEventListener('resize', resize);

    const visibilityObserver =
      typeof IntersectionObserver === 'function' && canvas.parentElement
        ? new IntersectionObserver(
            ([entry]) => {
              visible = entry.isIntersecting;
              syncLoop();
            },
            { rootMargin: '80px' },
          )
        : undefined;
    if (visibilityObserver && canvas.parentElement) visibilityObserver.observe(canvas.parentElement);

    const onVisibilityChange = () => {
      tabVisible = !document.hidden;
      syncLoop();
    };
    const onPointerMove = (event: PointerEvent) => {
      targetMouseX = event.clientX / Math.max(1, window.innerWidth);
      targetMouseY = 1 - event.clientY / Math.max(1, window.innerHeight);
    };
    const onContextLost = (event: Event) => {
      event.preventDefault();
      contextLost = true;
      syncLoop();
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    canvas.addEventListener('webglcontextlost', onContextLost);

    if (!reducedMotion) syncLoop();

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      themeObserver.disconnect();
      visibilityObserver?.disconnect();
      if (resizeObserver) resizeObserver.disconnect();
      else window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      if (!contextLost) {
        if (buffer) gl.deleteBuffer(buffer);
        gl.deleteProgram(program);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
      }
    };
  }, [onReady]);

  return <canvas ref={canvasRef} className="hero-atmosphere-canvas" aria-hidden="true" />;
}
