import { useEffect, useRef } from 'react';

export type SceneState = { active: boolean; supported: boolean; ready: boolean };

const RING_SEGMENTS = 72;
const RING_SPECS = [
  { radius: 2.25, rx: 0.42, ry: 0.18, rz: -0.26, width: 1.35 },
  { radius: 2.9, rx: 0.78, ry: -0.52, rz: 0.34, width: 1.75 },
  { radius: 3.55, rx: -0.54, ry: 0.66, rz: 0.58, width: 1.05 },
] as const;

type Palette = {
  coreInner: string;
  coreMid: string;
  coreOuter: string;
  coreEdge: string;
  shellEdge: string;
  ringColors: [string, string, string];
  ringAlphaBack: number;
  ringAlphaFront: number;
  particleCore: string;
  particleGlow: string;
};

const DARK_PALETTE: Palette = {
  coreInner: 'rgba(138, 108, 255, 0.52)',
  coreMid: 'rgba(255, 78, 205, 0.24)',
  coreOuter: 'rgba(0, 245, 255, 0)',
  coreEdge: '154, 134, 255',
  shellEdge: '255, 96, 210',
  ringColors: ['0, 245, 255', '255, 121, 94', '0, 245, 255'],
  ringAlphaBack: 0.22,
  ringAlphaFront: 0.68,
  particleCore: 'rgba(190, 252, 255, 0.95)',
  particleGlow: 'rgba(56, 248, 255, 0)',
};

const LIGHT_PALETTE: Palette = {
  coreInner: 'rgba(109, 74, 255, 0.28)',
  coreMid: 'rgba(14, 165, 233, 0.14)',
  coreOuter: 'rgba(14, 165, 233, 0)',
  coreEdge: '91, 66, 224',
  shellEdge: '2, 132, 199',
  ringColors: ['8, 145, 178', '234, 88, 12', '99, 102, 241'],
  ringAlphaBack: 0.18,
  ringAlphaFront: 0.48,
  particleCore: 'rgba(2, 132, 199, 0.78)',
  particleGlow: 'rgba(124, 58, 237, 0)',
};

function createIcosahedron(): { verts: Float32Array; edges: Uint16Array } {
  const t = (1 + Math.sqrt(5)) / 2;
  const raw = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ];
  const verts = new Float32Array(raw.length * 3);
  for (let i = 0; i < raw.length; i += 1) {
    const [x, y, z] = raw[i];
    const len = Math.hypot(x, y, z);
    verts[i * 3] = x / len;
    verts[i * 3 + 1] = y / len;
    verts[i * 3 + 2] = z / len;
  }
  const pairs: number[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    for (let j = i + 1; j < raw.length; j += 1) {
      const dx = verts[i * 3] - verts[j * 3];
      const dy = verts[i * 3 + 1] - verts[j * 3 + 1];
      const dz = verts[i * 3 + 2] - verts[j * 3 + 2];
      if (Math.hypot(dx, dy, dz) < 1.15) pairs.push(i, j);
    }
  }
  return { verts, edges: new Uint16Array(pairs) };
}

function makeOrbSprite(palette: Palette): HTMLCanvasElement {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d');
  if (!g) return canvas;
  const c = size / 2;
  const grad = g.createRadialGradient(c, c, size * 0.04, c, c, c);
  grad.addColorStop(0, palette.coreInner);
  grad.addColorStop(0.52, palette.coreMid);
  grad.addColorStop(1, palette.coreOuter);
  g.fillStyle = grad;
  g.beginPath();
  g.arc(c, c, c, 0, Math.PI * 2);
  g.fill();
  return canvas;
}

function makeParticleSprite(palette: Palette): HTMLCanvasElement {
  const size = 24;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d');
  if (!g) return canvas;
  const c = size / 2;
  const grad = g.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0, palette.particleCore);
  grad.addColorStop(1, palette.particleGlow);
  g.fillStyle = grad;
  g.beginPath();
  g.arc(c, c, c, 0, Math.PI * 2);
  g.fill();
  return canvas;
}

function getPalette(): Palette {
  return document.documentElement.dataset.theme === 'light' ? LIGHT_PALETTE : DARK_PALETTE;
}

export default function OrbitalScene({ onStateChange }: { onStateChange: (state: SceneState) => void }) {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || process.env.NEXT_PUBLIC_DISABLE_WEBGL === '1') {
      onStateChange({ active: false, supported: false, ready: true });
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';

    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d', { alpha: true, desynchronized: true });
    } catch {
      ctx = null;
    }
    if (!ctx) ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) {
      onStateChange({ active: false, supported: false, ready: true });
      return;
    }
    container.appendChild(canvas);

    let palette = getPalette();
    let orbSprite = makeOrbSprite(palette);
    let particleSprite = makeParticleSprite(palette);

    let width = 1;
    let height = 1;
    let isMobile = window.innerWidth < 1024;
    let dpr = 1;
    let focal = 420;
    const camZ = 8.8;

    const resize = () => {
      width = Math.max(1, container.clientWidth);
      height = Math.max(1, container.clientHeight);
      isMobile = window.innerWidth < 1024;
      dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      focal = Math.min(width, height) * (isMobile ? 0.92 : 1.12);
    };
    resize();

    const ico = createIcosahedron();
    const coreX = new Float32Array(12);
    const coreY = new Float32Array(12);
    const coreZ = new Float32Array(12);
    const shellX = new Float32Array(12);
    const shellY = new Float32Array(12);
    const shellZ = new Float32Array(12);

    // Precompute tilted unit ring coordinates in local space (zero alloc per frame).
    const ringCount = RING_SPECS.length;
    const ringStride = RING_SEGMENTS;
    const ringBase = new Float32Array(ringCount * ringStride * 3);
    const ringProjX = new Float32Array(ringStride);
    const ringProjY = new Float32Array(ringStride);
    const ringProjZ = new Float32Array(ringStride);

    for (let r = 0; r < ringCount; r += 1) {
      const spec = RING_SPECS[r];
      const cx = Math.cos(spec.rx), sx = Math.sin(spec.rx);
      const cy = Math.cos(spec.ry), sy = Math.sin(spec.ry);
      const cz = Math.cos(spec.rz), sz = Math.sin(spec.rz);
      const offset = r * ringStride * 3;
      for (let i = 0; i < ringStride; i += 1) {
        const a = (i / ringStride) * Math.PI * 2;
        let x = Math.cos(a) * spec.radius;
        let y = Math.sin(a) * spec.radius;
        let z = 0;
        // X rotation
        let ny = y * cx - z * sx;
        let nz = y * sx + z * cx;
        y = ny; z = nz;
        // Y rotation
        let nx = x * cy + z * sy;
        nz = -x * sy + z * cy;
        x = nx; z = nz;
        // Z rotation
        nx = x * cz - y * sz;
        ny = x * sz + y * cz;
        ringBase[offset + i * 3] = nx;
        ringBase[offset + i * 3 + 1] = ny;
        ringBase[offset + i * 3 + 2] = nz;
      }
    }

    const maxParticles = isMobile ? 60 : 150;
    let activeParticles = maxParticles;
    const particleRadius = new Float32Array(maxParticles);
    const particleAngle = new Float32Array(maxParticles);
    const particleY = new Float32Array(maxParticles);
    const particleScale = new Float32Array(maxParticles);
    const particlePhase = new Float32Array(maxParticles);

    for (let i = 0; i < maxParticles; i += 1) {
      particleRadius[i] = 2.5 + Math.random() * 4.4;
      particleAngle[i] = Math.random() * Math.PI * 2;
      particleY[i] = (Math.random() - 0.5) * 4.2;
      particleScale[i] = 0.55 + Math.random() * 1.15;
      particlePhase[i] = Math.random() * Math.PI * 2;
    }

    const startedAt = performance.now();
    let pointerX = 0;
    let pointerY = 0;
    let targetPointerX = 0;
    let targetPointerY = 0;
    let scrollVal = 0;
    let scrollTarget = 0;
    let slowStreak = 0;

    const projectAndFillPoly = (
      verts: Float32Array,
      scale: number,
      rx: number,
      ry: number,
      gCosY: number,
      gSinY: number,
      gCosX: number,
      gSinX: number,
      ox: number,
      oy: number,
      outX: Float32Array,
      outY: Float32Array,
      outZ: Float32Array,
    ) => {
      const crx = Math.cos(rx), srx = Math.sin(rx);
      const cry = Math.cos(ry), sry = Math.sin(ry);
      for (let i = 0; i < 12; i += 1) {
        let x = verts[i * 3] * scale;
        let y = verts[i * 3 + 1] * scale;
        let z = verts[i * 3 + 2] * scale;
        // Local X & Y
        let ny = y * crx - z * srx;
        let nz = y * srx + z * crx;
        y = ny; z = nz;
        let nx = x * cry + z * sry;
        nz = -x * sry + z * cry;
        x = nx; z = nz;
        // Root Y & X
        nx = x * gCosY + z * gSinY;
        nz = -x * gSinY + z * gCosY;
        x = nx; z = nz;
        ny = y * gCosX - nz * gSinX;
        nz = y * gSinX + nz * gCosX;
        y = ny; z = nz;
        const depth = camZ - z;
        const p = focal / Math.max(1.5, depth);
        outX[i] = ox + x * p;
        outY[i] = oy - y * p;
        outZ[i] = z;
      }
    };

    const drawWire = (
      px: Float32Array,
      py: Float32Array,
      pz: Float32Array,
      rgb: string,
      baseAlpha: number,
      lineWidth: number,
    ) => {
      ctx!.lineWidth = lineWidth;
      for (let i = 0; i < ico.edges.length; i += 2) {
        const a = ico.edges[i];
        const b = ico.edges[i + 1];
        const avgZ = (pz[a] + pz[b]) * 0.5;
        const depthAlpha = Math.max(0.08, Math.min(1, 0.52 + avgZ * 0.28));
        ctx!.strokeStyle = `rgba(${rgb}, ${(baseAlpha * depthAlpha).toFixed(3)})`;
        ctx!.beginPath();
        ctx!.moveTo(px[a], py[a]);
        ctx!.lineTo(px[b], py[b]);
        ctx!.stroke();
      }
    };

    const drawFrame = (elapsed: number) => {
      const t0 = performance.now();
      ctx!.clearRect(0, 0, width, height);

      pointerX += (targetPointerX - pointerX) * 0.05;
      pointerY += (targetPointerY - pointerY) * 0.05;
      scrollVal += (scrollTarget - scrollVal) * 0.04;

      const ox = width * 0.5 - pointerX * (isMobile ? 0 : 18);
      const oy = height * 0.49 + pointerY * (isMobile ? 0 : 12);

      const rootY = elapsed * 0.14;
      const rootX = pointerY * 0.08 + scrollVal * 0.22;
      const gCosY = Math.cos(rootY), gSinY = Math.sin(rootY);
      const gCosX = Math.cos(rootX), gSinX = Math.sin(rootX);

      // Draw far particles behind core.
      const pRot = elapsed * 0.065 + scrollVal * 0.4;
      for (let i = 0; i < activeParticles; i += 1) {
        const angle = particleAngle[i] + pRot;
        const rad = particleRadius[i];
        const lx = Math.cos(angle) * rad;
        const ly = particleY[i] + Math.sin(elapsed * 0.55 + particlePhase[i]) * 0.08;
        const lz = Math.sin(angle) * rad - 0.8;
        const z = lz * gCosX + ly * gSinX;
        if (z > 0.2) continue;
        const y = ly * gCosX - lz * gSinX;
        const depth = camZ - z;
        const p = focal / Math.max(1.5, depth);
        const sx = ox + lx * p;
        const sy = oy - y * p;
        const size = Math.max(4, particleScale[i] * (p / 46));
        ctx!.globalAlpha = Math.max(0.18, Math.min(0.65, 0.42 + z * 0.06));
        ctx!.drawImage(particleSprite, sx - size * 0.5, sy - size * 0.5, size, size);
      }
      ctx!.globalAlpha = 1;

      // Project rings and draw back arcs (z <= 0).
      for (let r = 0; r < ringCount; r += 1) {
        const offset = r * ringStride * 3;
        for (let i = 0; i < ringStride; i += 1) {
          const lx = ringBase[offset + i * 3];
          const ly = ringBase[offset + i * 3 + 1];
          const lz = ringBase[offset + i * 3 + 2];
          const x = lx * gCosY + lz * gSinY;
          const tz = -lx * gSinY + lz * gCosY;
          const y = ly * gCosX - tz * gSinX;
          const z = ly * gSinX + tz * gCosX;
          const p = focal / Math.max(1.5, camZ - z);
          ringProjX[i] = ox + x * p;
          ringProjY[i] = oy - y * p;
          ringProjZ[i] = z;
        }
        const rgb = palette.ringColors[r];
        ctx!.lineWidth = RING_SPECS[r].width;
        ctx!.strokeStyle = `rgba(${rgb}, ${palette.ringAlphaBack})`;
        ctx!.beginPath();
        let drawing = false;
        for (let i = 0; i <= ringStride; i += 1) {
          const idx = i % ringStride;
          if (ringProjZ[idx] <= 0) {
            if (!drawing) {
              ctx!.moveTo(ringProjX[idx], ringProjY[idx]);
              drawing = true;
            } else {
              ctx!.lineTo(ringProjX[idx], ringProjY[idx]);
            }
          } else {
            drawing = false;
          }
        }
        ctx!.stroke();
      }

      // Draw glowing Fresnel orb sprite + rotating 3D icosahedron wireframe core & shell.
      const breath = 1 + Math.sin(elapsed * 1.6) * 0.028;
      const orbRadius = Math.min(width, height) * (isMobile ? 0.34 : 0.3) * breath;
      ctx!.drawImage(orbSprite, ox - orbRadius, oy - orbRadius, orbRadius * 2, orbRadius * 2);

      projectAndFillPoly(
        ico.verts,
        1.48 * breath,
        elapsed * 0.18,
        elapsed * 0.28,
        gCosY,
        gSinY,
        gCosX,
        gSinX,
        ox,
        oy,
        coreX,
        coreY,
        coreZ,
      );
      drawWire(coreX, coreY, coreZ, palette.coreEdge, 0.56, 1.15);

      projectAndFillPoly(
        ico.verts,
        1.92,
        -elapsed * 0.09,
        -elapsed * 0.14,
        gCosY,
        gSinY,
        gCosX,
        gSinX,
        ox,
        oy,
        shellX,
        shellY,
        shellZ,
      );
      drawWire(shellX, shellY, shellZ, palette.shellEdge, 0.3, 0.85);

      // Draw front ring arcs (z > 0) wrapping in front of the core.
      for (let r = 0; r < ringCount; r += 1) {
        const offset = r * ringStride * 3;
        for (let i = 0; i < ringStride; i += 1) {
          const lx = ringBase[offset + i * 3];
          const ly = ringBase[offset + i * 3 + 1];
          const lz = ringBase[offset + i * 3 + 2];
          const x = lx * gCosY + lz * gSinY;
          const tz = -lx * gSinY + lz * gCosY;
          const y = ly * gCosX - tz * gSinX;
          const z = ly * gSinX + tz * gCosX;
          const p = focal / Math.max(1.5, camZ - z);
          ringProjX[i] = ox + x * p;
          ringProjY[i] = oy - y * p;
          ringProjZ[i] = z;
        }
        const rgb = palette.ringColors[r];
        ctx!.lineWidth = RING_SPECS[r].width;
        ctx!.strokeStyle = `rgba(${rgb}, ${palette.ringAlphaFront})`;
        ctx!.beginPath();
        let drawing = false;
        for (let i = 0; i <= ringStride; i += 1) {
          const idx = i % ringStride;
          if (ringProjZ[idx] > 0) {
            if (!drawing) {
              ctx!.moveTo(ringProjX[idx], ringProjY[idx]);
              drawing = true;
            } else {
              ctx!.lineTo(ringProjX[idx], ringProjY[idx]);
            }
          } else {
            drawing = false;
          }
        }
        ctx!.stroke();
      }

      // Draw near particles in front of core.
      for (let i = 0; i < activeParticles; i += 1) {
        const angle = particleAngle[i] + pRot;
        const rad = particleRadius[i];
        const lx = Math.cos(angle) * rad;
        const ly = particleY[i] + Math.sin(elapsed * 0.55 + particlePhase[i]) * 0.08;
        const lz = Math.sin(angle) * rad - 0.8;
        const z = lz * gCosX + ly * gSinX;
        if (z <= 0.2) continue;
        const y = ly * gCosX - lz * gSinX;
        const depth = camZ - z;
        const p = focal / Math.max(1.5, depth);
        const sx = ox + lx * p;
        const sy = oy - y * p;
        const size = Math.max(5, particleScale[i] * (p / 42));
        ctx!.globalAlpha = Math.max(0.32, Math.min(0.88, 0.52 + z * 0.08));
        ctx!.drawImage(particleSprite, sx - size * 0.5, sy - size * 0.5, size, size);
      }
      ctx!.globalAlpha = 1;

      const drawMs = performance.now() - t0;
      if (drawMs > 24) {
        slowStreak += 1;
        if (slowStreak >= 6 && activeParticles > 24) {
          activeParticles = Math.max(24, Math.floor(activeParticles * 0.5));
          slowStreak = 0;
        }
      } else {
        slowStreak = 0;
      }
    };

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let lastFrame = 0;
    let visible = true;
    let tabVisible = !document.hidden;
    let cancelled = false;

    const refreshTheme = () => {
      palette = getPalette();
      orbSprite = makeOrbSprite(palette);
      particleSprite = makeParticleSprite(palette);
      if (reducedMotion) drawFrame(0.8);
    };

    const themeObserver = new MutationObserver(refreshTheme);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });

    const resizeObserver =
      typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : undefined;
    if (resizeObserver) resizeObserver.observe(container);
    else window.addEventListener('resize', resize);

    if (reducedMotion) {
      drawFrame(0.8);
      onStateChange({ active: false, supported: true, ready: true });
      return () => {
        themeObserver.disconnect();
        if (resizeObserver) resizeObserver.disconnect();
        else window.removeEventListener('resize', resize);
        canvas.remove();
      };
    }

    const render = (now: number) => {
      if (cancelled || !visible || !tabVisible) {
        rafId = 0;
        return;
      }
      rafId = window.requestAnimationFrame(render);
      const minInterval = isMobile ? 33 : 22;
      if (now - lastFrame < minInterval) return;
      lastFrame = now;
      drawFrame((now - startedAt) / 1000);
    };

    const updateActivity = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      const active = visible && tabVisible;
      if (active && !cancelled) rafId = window.requestAnimationFrame(render);
      onStateChange({ active, supported: true, ready: true });
    };

    const observer =
      typeof IntersectionObserver === 'function'
        ? new IntersectionObserver(
            ([entry]) => {
              visible = entry.isIntersecting;
              updateActivity();
            },
            { rootMargin: '80px' },
          )
        : undefined;
    if (observer) observer.observe(container);

    const onVisibilityChange = () => {
      tabVisible = !document.hidden;
      updateActivity();
    };
    const isFinePointer = window.matchMedia('(pointer: fine)').matches;
    const onPointerMove = (event: PointerEvent) => {
      targetPointerX = (event.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      targetPointerY = -(event.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
    };
    const onScroll = () => {
      const denom = Math.max(1, document.body.scrollHeight - window.innerHeight);
      scrollTarget = Math.min(1, Math.max(0, window.scrollY / denom));
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    if (isFinePointer) window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // Paint the first frame synchronously so fade-in starts immediately.
    drawFrame(0);
    updateActivity();

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      themeObserver.disconnect();
      if (resizeObserver) resizeObserver.disconnect();
      else window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (isFinePointer) window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onScroll);
      canvas.remove();
    };
  }, [onStateChange]);

  return <div ref={mountRef} className="flash-canvas" aria-hidden="true" />;
}
