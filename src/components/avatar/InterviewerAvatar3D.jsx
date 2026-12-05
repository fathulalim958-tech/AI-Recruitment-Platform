import React, { useRef, useEffect, Suspense, Component } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { useGLTF, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { Bot } from 'lucide-react';

class AvatarErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(err) {
    console.warn('3D Avatar fallback activated:', err?.message || err);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-6 text-center">
          <div className="w-20 h-20 rounded-full bg-blue-500/15 text-blue-500 flex items-center justify-center">
            <Bot size={36} />
          </div>
          <div className="text-sm font-semibold">Pewawancara Virtual AI</div>
          <div className="text-xs max-w-xs" style={{ color: 'var(--text-secondary)' }}>
            Rendering 3D tidak tersedia pada perangkat ini. Kontrol audio dan wawancara adaptif tetap berjalan penuh.
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function AvatarModel({ status }) {
  const groupRef = useRef();
  const faceMeshRef = useRef(null);
  const { scene } = useGLTF('/elon_musk.glb');
  const baseY = -1.54;

  useEffect(() => {
    scene.traverse((child) => {
      if (child.isMesh && child.morphTargetInfluences && child.morphTargetInfluences.length > 0) {
        faceMeshRef.current = child;
      }
    });
  }, [scene]);

  useFrame((state) => {
    const time = state.clock.getElapsedTime();

    // Lip synchronization during speech
    let targetMouth = 0;
    if (status === 'speaking') {
      const w1 = Math.sin(time * 14.0);
      const w2 = Math.sin(time * 23.0);
      const w3 = Math.cos(time * 7.5);
      const power = Math.max(0, (w1 * 0.45 + w2 * 0.3 + 0.4) * (0.75 + w3 * 0.25));
      targetMouth = Math.min(1.0, power * 0.92);
    }

    if (faceMeshRef.current?.morphTargetInfluences) {
      faceMeshRef.current.morphTargetInfluences[0] = THREE.MathUtils.lerp(
        faceMeshRef.current.morphTargetInfluences[0] || 0,
        targetMouth,
        0.35
      );
    }

    const breathY = Math.sin(time * 1.6) * 0.003;
    let rotX = -state.pointer.y * 0.03;
    let rotY = state.pointer.x * 0.04;
    let rotZ = 0;

    if (status === 'speaking') {
      rotX += Math.sin(time * 3.6) * 0.02 + Math.sin(time * 6.8) * 0.01;
      rotY += Math.cos(time * 2.4) * 0.016;
      rotZ += Math.sin(time * 1.7) * 0.007;
    } else if (status === 'listening') {
      const nod = (time % 3.2) / 3.2;
      if (nod < 0.25) rotX += Math.sin((nod / 0.25) * Math.PI) * 0.04;
      rotZ += 0.01;
    } else if (status === 'thinking') {
      rotX += -0.025;
      rotY += 0.035;
      rotZ += 0.025;
    } else {
      rotX += Math.sin(time * 0.8) * 0.007;
      rotY += Math.cos(time * 0.6) * 0.009;
    }

    if (groupRef.current) {
      groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, rotX, 0.06);
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, rotY, 0.06);
      groupRef.current.rotation.z = THREE.MathUtils.lerp(groupRef.current.rotation.z, rotZ, 0.06);
      groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, baseY + breathY, 0.08);
    }
  });

  return (
    <group ref={groupRef} position={[0, baseY, 0]}>
      <primitive object={scene} />
    </group>
  );
}

useGLTF.preload('/elon_musk.glb');

export default function InterviewerAvatar3D({ status = 'idle' }) {
  const statusLabel =
    status === 'speaking'
      ? 'Berbicara'
      : status === 'thinking'
        ? 'Mengevaluasi & Menyesuaikan'
        : status === 'listening'
          ? 'Menyimak'
          : 'Siap';

  const statusColor =
    status === 'speaking'
      ? 'bg-blue-500'
      : status === 'thinking'
        ? 'bg-amber-500'
        : status === 'listening'
          ? 'bg-emerald-500'
          : 'bg-slate-400';

  return (
    <div
      className="relative w-full h-full min-h-[300px] rounded-2xl overflow-hidden border"
      style={{
        borderColor: 'var(--border-subtle)',
        backgroundImage: 'linear-gradient(180deg, rgba(15,23,42,0.55), rgba(15,23,42,0.85)), url(/office-background.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      <AvatarErrorBoundary>
        <Canvas
          dpr={[1, 1.5]}
          camera={{ position: [0, 0.12, 0.84], fov: 32 }}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          style={{ width: '100%', height: '100%', background: 'transparent' }}
        >
          <ambientLight intensity={1.7} color="#ffffff" />
          <directionalLight position={[2.4, 3.0, 2.4]} intensity={2.1} color="#fffaf0" />
          <directionalLight position={[-2.4, 1.8, 2.0]} intensity={1.4} color="#e0f2fe" />
          <directionalLight
            position={[0, 2.6, -2.4]}
            intensity={status === 'speaking' ? 2.2 : 1.4}
            color={status === 'speaking' ? '#93c5fd' : '#60a5fa'}
          />
          <pointLight position={[0, 0.2, 1.0]} intensity={0.75} color="#fff8f0" />

          <Suspense fallback={null}>
            <AvatarModel status={status} />
          </Suspense>

          <OrbitControls
            enableZoom={false}
            enablePan={false}
            target={[0, 0.12, 0]}
            minPolarAngle={Math.PI / 2.3}
            maxPolarAngle={Math.PI / 1.8}
            minAzimuthAngle={-Math.PI / 10}
            maxAzimuthAngle={Math.PI / 10}
            rotateSpeed={0.35}
          />
        </Canvas>
      </AvatarErrorBoundary>

      {/* Top status badge */}
      <div className="absolute top-3 left-3 flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-950/75 text-white text-xs font-medium backdrop-blur-md border border-white/10">
        <span className={`w-2 h-2 rounded-full ${statusColor}`} />
        <span>{statusLabel}</span>
      </div>

      {/* Bottom fictional representation notice */}
      <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between pointer-events-none">
        <div className="px-3 py-1.5 rounded-xl bg-slate-950/75 text-white backdrop-blur-md border border-white/10">
          <div className="text-xs font-bold leading-tight">Pewawancara Virtual AI</div>
          <div className="text-[10px] text-slate-300">Persona 3D fiktif bergaya eksekutif</div>
        </div>
      </div>
    </div>
  );
}
