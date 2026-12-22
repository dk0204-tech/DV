import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { NOISE_GLSL } from '../../engine/noise.glsl';
import { cn } from '../../lib/utils';
import { usePrefersReducedMotion } from '../../hooks/useEnvironment';

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uTex;
uniform float uTime, uReveal, uHover, uAmount, uCanvasAspect, uImgAspect;
varying vec2 vUv;
${NOISE_GLSL}
vec2 coverUv(vec2 uv) {
  vec2 s = uCanvasAspect > uImgAspect
    ? vec2(1.0, uImgAspect / uCanvasAspect)
    : vec2(uCanvasAspect / uImgAspect, 1.0);
  return (uv - 0.5) * s + 0.5;
}
void main() {
  float n = fbm(vUv * 3.2 + vec2(uTime * 0.12, 0.0));
  float n2 = fbm(vUv * 7.0 - vec2(0.0, uTime * 0.1) + 4.7);

  // organic sweep reveal: noise-displaced diagonal wipe
  float edge = uReveal * 1.42 - 0.2;
  float boundary = vUv.x * 0.72 + (1.0 - vUv.y) * 0.28 + (n - 0.5) * 0.42;
  float m = smoothstep(edge + 0.13, edge - 0.13, boundary);
  float revealing = step(0.0001, uReveal) * step(uReveal, 0.9999);
  float prox = smoothstep(0.34, 0.0, abs(boundary - edge)) * revealing;

  vec2 uv = coverUv(vUv);
  // subtle push-in while hovered
  uv = (uv - 0.5) * (1.03 - uHover * 0.045) + 0.5;
  vec2 disp = vec2(n - 0.5, n2 - 0.5);
  uv += disp * (prox * 0.2 + uHover * 0.024 + (1.0 - m) * 0.05) * uAmount;

  float ca = (prox * 0.028 + uHover * 0.007) * uAmount;
  vec3 col;
  col.r = texture2D(uTex, uv + vec2(ca, 0.0)).r;
  col.g = texture2D(uTex, uv).g;
  col.b = texture2D(uTex, uv - vec2(ca, 0.0)).b;

  col *= mix(0.35, 1.0, m);
  // warm light sweep on the reveal edge
  col += vec3(1.0, 0.66, 0.46) * prox * 0.7;
  gl_FragColor = vec4(col, 1.0);
}
`;

interface ShaderImageProps {
  src: string;
  alt: string;
  className?: string;
  /** Wrapper background shown before the image reveals. */
  bgClassName?: string;
  /** Animate a noise-displacement reveal when scrolled into view. */
  reveal?: boolean;
  /** Extra displacement strength (1 = default). */
  intensity?: number;
  eager?: boolean;
}

/**
 * Image with a custom GLSL displacement reveal and hover distortion.
 * Falls back to a plain <img> when WebGL or motion is not available.
 */
export function ShaderImage({
  src,
  alt,
  className,
  bgClassName = 'bg-[#1a0d14]',
  reveal = true,
  intensity = 1,
  eager = false,
}: ShaderImageProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = usePrefersReducedMotion();
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (reduced || failed) return;
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: false, antialias: false, powerPreference: 'low-power' });
    } catch {
      setFailed(true);
      return;
    }
    renderer.setClearColor(0x1a0d14, 1);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const uniforms = {
      uTex: { value: null as THREE.Texture | null },
      uTime: { value: Math.random() * 10 },
      uReveal: { value: reveal ? 0 : 1 },
      uHover: { value: 0 },
      uAmount: { value: intensity },
      uCanvasAspect: { value: 1 },
      uImgAspect: { value: 1.5 },
    };
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: VERT,
      fragmentShader: FRAG,
      depthTest: false,
      depthWrite: false,
    });
    const geometry = new THREE.PlaneGeometry(2, 2);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    scene.add(mesh);

    let disposed = false;
    let visible = false;
    let needsRender = true;
    let revTarget = reveal ? 0 : 1;
    let revCur = revTarget;
    let hovTarget = 0;
    let hovCur = 0;
    let last = performance.now();
    let raf = 0;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const resize = () => {
      const w = Math.max(1, wrap.clientWidth);
      const h = Math.max(1, wrap.clientHeight);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      uniforms.uCanvasAspect.value = w / h;
      needsRender = true;
    };
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();

    const loader = new THREE.TextureLoader();
    loader.load(
      src,
      (tex) => {
        if (disposed) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = true;
        uniforms.uTex.value = tex;
        if (tex.image && tex.image.width) uniforms.uImgAspect.value = tex.image.width / tex.image.height;
        setLoaded(true);
        needsRender = true;
      },
      undefined,
      () => {
        if (!disposed) setFailed(true);
      },
    );

    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        visible = entry.isIntersecting;
        if (visible) {
          if (reveal) revTarget = 1;
          needsRender = true;
        }
      },
      { threshold: 0.05, rootMargin: '0px 0px -8% 0px' },
    );
    io.observe(wrap);

    const onEnter = () => {
      hovTarget = 1;
    };
    const onLeave = () => {
      hovTarget = 0;
    };
    wrap.addEventListener('pointerenter', onEnter);
    wrap.addEventListener('pointerleave', onLeave);

    const tick = (now: number) => {
      if (disposed) return;
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      if (!visible) return;
      revCur += (revTarget - revCur) * (1 - Math.exp(-dt * 2.6));
      hovCur += (hovTarget - hovCur) * (1 - Math.exp(-dt * 5));
      if (Math.abs(revTarget - revCur) < 0.002) revCur = revTarget;
      if (Math.abs(hovTarget - hovCur) < 0.003) hovCur = hovTarget;
      const animating = revCur !== revTarget || hovCur !== hovTarget;
      if (animating || needsRender || hovCur > 0.001) {
        uniforms.uReveal.value = revCur;
        uniforms.uHover.value = hovCur;
        uniforms.uTime.value += dt;
        if (uniforms.uTex.value) renderer.render(scene, camera);
        needsRender = animating;
      }
    };
    raf = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      wrap.removeEventListener('pointerenter', onEnter);
      wrap.removeEventListener('pointerleave', onLeave);
      geometry.dispose();
      material.dispose();
      uniforms.uTex.value?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, reveal, intensity, reduced, failed]);

  const useFallback = reduced || failed;

  return (
    <div ref={wrapRef} className={cn('relative overflow-hidden', bgClassName, className)}>
      {useFallback ? (
        <img
          src={src}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <>
          <canvas
            ref={canvasRef}
            role="img"
            aria-label={alt}
            className={cn('absolute inset-0 h-full w-full transition-opacity duration-700', loaded ? 'opacity-100' : 'opacity-0')}
          />
          {!loaded && (
            <img src={src} alt="" aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-0" />
          )}
        </>
      )}
      <span className="sr-only">{useFallback ? '' : alt}</span>
    </div>
  );
}
