import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

interface LusionHeroCanvasProps {
  theme: 'light' | 'dark';
}

// Pre-allocated math helpers (zero GC inside render loop)
const _dummy = new THREE.Object3D();
const _targetColor = new THREE.Color();

function createRoundedSlabGeometry(width: number, height: number, depth: number, radius: number): THREE.ExtrudeGeometry {
  const w = width / 2;
  const h = height / 2;
  const r = Math.min(radius, w, h);
  const shape = new THREE.Shape();
  shape.moveTo(-w + r, -h);
  shape.lineTo(w - r, -h);
  shape.quadraticCurveTo(w, -h, w, -h + r);
  shape.lineTo(w, h - r);
  shape.quadraticCurveTo(w, h, w - r, h);
  shape.lineTo(-w + r, h);
  shape.quadraticCurveTo(-w, h, -w, h - r);
  shape.lineTo(-w, -h + r);
  shape.quadraticCurveTo(-w, -h, -w + r, -h);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.045,
    bevelSegments: 4,
    curveSegments: 14,
  });
  geo.center();
  return geo;
}

function createDocumentTexture(isDark: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 680;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = isDark ? '#171429' : '#FFFFFF';
  ctx.fillRect(0, 0, 512, 680);

  // Subtle architectural header stripe
  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, '#7C3AED');
  grad.addColorStop(1, '#3B82F6');
  ctx.fillStyle = grad;
  ctx.fillRect(48, 56, 128, 12);

  // Abstract document typography lines
  ctx.fillStyle = isDark ? 'rgba(226, 232, 240, 0.25)' : 'rgba(15, 23, 42, 0.16)';
  ctx.fillRect(48, 96, 300, 22);
  ctx.fillRect(48, 134, 210, 14);

  ctx.fillStyle = isDark ? 'rgba(167, 139, 250, 0.18)' : 'rgba(109, 40, 217, 0.12)';
  ctx.fillRect(48, 190, 416, 140);

  ctx.fillStyle = isDark ? 'rgba(148, 163, 184, 0.18)' : 'rgba(51, 65, 85, 0.12)';
  for (let i = 0; i < 8; i++) {
    const w = i % 3 === 2 ? 260 : 416;
    ctx.fillRect(48, 372 + i * 32, w, 10);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const LusionHeroCanvas: React.FC<LusionHeroCanvasProps> = ({ theme }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || 680;

    const scene = new THREE.Scene();
    const initBg = themeRef.current === 'dark' ? 0x07060d : 0xf4f3fb;
    scene.background = new THREE.Color(initBg);
    scene.fog = new THREE.FogExp2(initBg, 0.048);

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 60);
    camera.position.set(0, 0.35, 9.6);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = false;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    // Studio environment reflection (RoomEnvironment)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // Three-point warm/cool studio lighting rig
    const hemi = new THREE.HemisphereLight(0xd8b4fe, 0x0f172a, 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(5, 7, 6);
    scene.add(keyLight);

    const rimViolet = new THREE.PointLight(0x8b5cf6, 26, 22, 1.5);
    rimViolet.position.set(-4.5, 2.5, 3.5);
    scene.add(rimViolet);

    const rimBlue = new THREE.PointLight(0x38bdf8, 18, 22, 1.5);
    rimBlue.position.set(5.2, -2.5, 2.5);
    scene.add(rimBlue);

    // Sculptural hero assembly
    const heroGroup = new THREE.Group();
    scene.add(heroGroup);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const docTexLight = createDocumentTexture(false);
    const docTexDark = createDocumentTexture(true);
    docTexLight.anisotropy = maxAniso;
    docTexDark.anisotropy = maxAniso;

    // 1. Floating layered beveled PDF slabs (composite 4-layer stack)
    const slabGeo = createRoundedSlabGeometry(2.35, 3.05, 0.07, 0.16);
    const frameGeo = createRoundedSlabGeometry(2.44, 3.14, 0.04, 0.18);

    const slabs: THREE.Group[] = [];
    const slabColorsLight = [0xede9fe, 0xffffff, 0xf5f3ff, 0xe0e7ff];
    const slabColorsDark = [0x1e1b4b, 0x241d46, 0x17142e, 0x2e1065];

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: themeRef.current === 'dark' ? 0x6d28d9 : 0xffffff,
      roughness: 0.08,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      iridescence: 0.9,
      iridescenceIOR: 1.45,
      transmission: isSoftwareGl ? 0 : 0.85,
      thickness: 0.9,
      transparent: true,
      opacity: isSoftwareGl ? 0.52 : 1,
      depthWrite: false,
    });

    const docSurfaceMat = new THREE.MeshPhysicalMaterial({
      map: themeRef.current === 'dark' ? docTexDark : docTexLight,
      roughness: 0.42,
      metalness: 0.08,
      clearcoat: 0.35,
      color: 0xffffff,
    });

    const metalTrimMat = new THREE.MeshPhysicalMaterial({
      color: 0x8b5cf6,
      roughness: 0.18,
      metalness: 0.92,
      clearcoat: 0.8,
      iridescence: 0.75,
    });

    const slabCount = 4;
    const extraSlabMats: Array<{ mat: THREE.MeshPhysicalMaterial; lightHex: number; darkHex: number }> = [];
    for (let i = 0; i < slabCount; i++) {
      const layer = new THREE.Group();
      let mat: THREE.MeshPhysicalMaterial;
      if (i === 1) {
        mat = docSurfaceMat;
      } else if (i === 2) {
        mat = glassMat;
      } else {
        mat = new THREE.MeshPhysicalMaterial({
          color: themeRef.current === 'dark' ? slabColorsDark[i] : slabColorsLight[i],
          roughness: 0.25 + i * 0.12,
          metalness: i === 0 ? 0.38 : 0.16,
          clearcoat: 0.7,
          iridescence: i === 3 ? 0.65 : 0.25,
        });
        extraSlabMats.push({ mat, lightHex: slabColorsLight[i], darkHex: slabColorsDark[i] });
      }
      const slabMesh = new THREE.Mesh(slabGeo, mat);
      layer.add(slabMesh);

      if (i === 1 || i === 2) {
        const edgeMesh = new THREE.Mesh(frameGeo, metalTrimMat);
        edgeMesh.scale.set(1.01, 1.01, 0.55);
        edgeMesh.position.z = -0.04;
        layer.add(edgeMesh);
      }

      const zOff = (i - 1.5) * 0.58;
      layer.position.set((i - 1.5) * 0.16, (1.5 - i) * 0.1, zOff);
      layer.rotation.set(-0.08 * i, 0.05 * i, -0.06 * i);
      layer.userData = { baseZ: zOff, baseX: (i - 1.5) * 0.16, baseY: (1.5 - i) * 0.1, index: i };
      heroGroup.add(layer);
      slabs.push(layer);
    }

    // 2. Sculptural fluid Lusion torus-knot ribbon looping around the stack
    const knotGeo = new THREE.TorusKnotGeometry(2.35, 0.125, 180, 24, 2, 3);
    const knotMat = new THREE.MeshPhysicalMaterial({
      color: 0x7c3aed,
      roughness: 0.14,
      metalness: 0.88,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      iridescence: 1.0,
      iridescenceIOR: 1.55,
      iridescenceThicknessRange: [180, 520],
    });
    const knotMesh = new THREE.Mesh(knotGeo, knotMat);
    knotMesh.rotation.set(0.35, -0.45, 0.2);
    heroGroup.add(knotMesh);

    // 3. Secondary sleek precision orbital ring
    const ringGeo = new THREE.TorusGeometry(3.25, 0.025, 16, 128);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.18,
      metalness: 0.95,
      emissive: 0x4f46e5,
      emissiveIntensity: 0.35,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = Math.PI * 0.38;
    ringMesh.rotation.y = Math.PI * 0.18;
    heroGroup.add(ringMesh);

    // 4. Instanced floating kinetic chrome/violet beads (zero draw-call bloat)
    const particleCount = 68;
    const beadGeo = new THREE.IcosahedronGeometry(0.065, 1);
    const beadMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.16,
      metalness: 0.9,
      clearcoat: 0.9,
      iridescence: 0.85,
    });
    const beads = new THREE.InstancedMesh(beadGeo, beadMat, particleCount);
    beads.frustumCulled = false;

    const seeds = Array.from({ length: particleCount }, (_, i) => ({
      radius: 3.1 + (i % 7) * 0.42 + Math.sin(i * 1.7) * 0.35,
      angle: (i / particleCount) * Math.PI * 2,
      yOff: Math.sin(i * 2.3) * 2.4,
      speed: 0.16 + (i % 5) * 0.045,
      scale: 0.55 + (i % 4) * 0.28,
      phase: i * 0.9,
    }));

    const palette = [0x8b5cf6, 0x6366f1, 0x38bdf8, 0xc4b5fd, 0xffffff];
    for (let i = 0; i < particleCount; i++) {
      _targetColor.setHex(palette[i % palette.length]);
      beads.setColorAt(i, _targetColor);
    }
    if (beads.instanceColor) beads.instanceColor.needsUpdate = true;
    scene.add(beads);

    // Position sculpture on the right side on wide screens
    const updateLayoutPosition = (w: number) => {
      if (w >= 1024) {
        heroGroup.position.set(2.35, 0.1, 0);
        heroGroup.scale.setScalar(1.0);
      } else if (w >= 640) {
        heroGroup.position.set(0.8, 0.3, -1.2);
        heroGroup.scale.setScalar(0.82);
      } else {
        heroGroup.position.set(0, 0.55, -2.1);
        heroGroup.scale.setScalar(0.72);
      }
    };
    updateLayoutPosition(width);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Pointer & Scroll tracking with exponential damping
    let ptrX = 0;
    let ptrY = 0;
    let dampX = 0;
    let dampY = 0;
    let scrollNorm = 0;
    let dampScroll = 0;

    const onPointerMove = (e: PointerEvent) => {
      ptrX = (e.clientX / window.innerWidth) * 2 - 1;
      ptrY = -(e.clientY / window.innerHeight) * 2 + 1;
    };

    const onScroll = () => {
      scrollNorm = Math.min(1, window.scrollY / Math.max(400, window.innerHeight));
    };

    let currentWidth = width;
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || 680;
      currentWidth = w;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      updateLayoutPosition(w);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);

    // Loop with software WebGL afterDraw pacing
    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();

      const dark = themeRef.current === 'dark';
      const targetBgHex = dark ? 0x07060d : 0xf4f3fb;
      _targetColor.setHex(targetBgHex);
      (scene.background as THREE.Color).lerp(_targetColor, Math.min(1, dt * 6));
      (scene.fog as THREE.FogExp2).color.copy(scene.background as THREE.Color);

      docSurfaceMat.map = dark ? docTexDark : docTexLight;
      glassMat.color.setHex(dark ? 0x7c3aed : 0xffffff);
      for (let i = 0; i < extraSlabMats.length; i++) {
        const entry = extraSlabMats[i];
        _targetColor.setHex(dark ? entry.darkHex : entry.lightHex);
        entry.mat.color.lerp(_targetColor, Math.min(1, dt * 6));
      }

      dampX = THREE.MathUtils.damp(dampX, ptrX, 3.6, dt);
      dampY = THREE.MathUtils.damp(dampY, ptrY, 3.6, dt);
      dampScroll = THREE.MathUtils.damp(dampScroll, scrollNorm, 4.2, dt);

      // Gentle hypnotic floating + cursor tilt + scroll rotation
      heroGroup.rotation.y = elapsed * 0.16 + dampX * 0.42 + dampScroll * 1.15;
      heroGroup.rotation.x = Math.sin(elapsed * 0.35) * 0.08 - dampY * 0.25 + dampScroll * 0.35;

      // Scroll-driven exploded separation of PDF slabs
      const explode = 1 + dampScroll * 2.1;
      for (let i = 0; i < slabs.length; i++) {
        const s = slabs[i];
        const ud = s.userData as { baseZ: number; baseX: number; baseY: number; index: number };
        const wave = Math.sin(elapsed * 1.15 + ud.index * 0.85) * 0.09;
        s.position.z = ud.baseZ * explode + wave;
        s.position.x = ud.baseX * (1 + dampScroll * 0.7) + dampX * (ud.index - 1.5) * 0.08;
        s.position.y = ud.baseY + wave * 0.8 + dampY * 0.08;
      }

      knotMesh.rotation.z = elapsed * 0.22 + dampScroll * 0.8;
      knotMesh.rotation.x = 0.35 + Math.sin(elapsed * 0.45) * 0.12;
      ringMesh.rotation.z = -elapsed * 0.32;

      for (let i = 0; i < particleCount; i++) {
        const seed = seeds[i];
        const a = seed.angle + elapsed * seed.speed + dampScroll * 0.9;
        const rx = Math.cos(a) * seed.radius + dampX * 0.45;
        const rz = Math.sin(a) * (seed.radius * 0.7);
        const ry = seed.yOff + Math.sin(elapsed * 0.9 + seed.phase) * 0.35 + dampY * 0.35;
        _dummy.position.set(rx + (currentWidth >= 1024 ? 2.2 : 0), ry, rz - 0.8);
        _dummy.rotation.set(elapsed * 0.6 + seed.phase, elapsed * 0.4, 0);
        const pulse = seed.scale * (0.9 + Math.sin(elapsed * 2 + seed.phase) * 0.12);
        _dummy.scale.setScalar(pulse);
        _dummy.updateMatrix();
        beads.setMatrixAt(i, _dummy.matrix);
      }
      beads.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      slabGeo.dispose();
      frameGeo.dispose();
      knotGeo.dispose();
      ringGeo.dispose();
      beadGeo.dispose();
      glassMat.dispose();
      docSurfaceMat.dispose();
      metalTrimMat.dispose();
      extraSlabMats.forEach((entry) => entry.mat.dispose());
      knotMat.dispose();
      ringMat.dispose();
      beadMat.dispose();
      docTexLight.dispose();
      docTexDark.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
      aria-hidden="true"
    />
  );
};
