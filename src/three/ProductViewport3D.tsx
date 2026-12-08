import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { AlertTriangle, Camera, Eye, RefreshCw, RotateCcw } from 'lucide-react';
import { useConfigurator } from '../state/useConfiguratorStore';
import { TentModelViewer } from './TentModelViewer';

type CameraPresetId = 'hero' | 'front' | 'right' | 'back' | 'left' | 'top';

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { label: string; dir: [number, number, number]; targetY: number }
> = {
  hero: { label: '3/4 Hero', dir: [0.68, 0.45, 0.85], targetY: 1.15 },
  front: { label: 'Front', dir: [0, 0.28, 1], targetY: 1.25 },
  right: { label: 'Right', dir: [1, 0.28, 0], targetY: 1.25 },
  back: { label: 'Back', dir: [0, 0.28, -1], targetY: 1.25 },
  left: { label: 'Left', dir: [-1, 0.28, 0], targetY: 1.25 },
  top: { label: 'Top', dir: [0, 1.35, 0.25], targetY: 1.1 },
};

interface SceneRigProps {
  desiredPosition: [number, number, number] | null;
  desiredTarget: [number, number, number] | null;
  transitionTrigger: number;
  onRegisterScreenshot: (fn: (() => string | null) | null) => void;
}

const SceneRig: React.FC<SceneRigProps> = ({
  desiredPosition,
  desiredTarget,
  transitionTrigger,
  onRegisterScreenshot,
}) => {
  const { gl, scene, camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const animatingRef = useRef(false);
  const targetPosVec = useRef(new THREE.Vector3(2.8, 2.1, 3.2));
  const targetLookVec = useRef(new THREE.Vector3(0, 1.15, 0));

  useEffect(() => {
    onRegisterScreenshot(() => {
      try {
        gl.render(scene, camera);
        return gl.domElement.toDataURL('image/png');
      } catch {
        return null;
      }
    });
    return () => onRegisterScreenshot(null);
  }, [gl, scene, camera, onRegisterScreenshot]);

  useEffect(() => {
    if (desiredPosition && desiredTarget && transitionTrigger > 0) {
      targetPosVec.current.set(...desiredPosition);
      targetLookVec.current.set(...desiredTarget);
      animatingRef.current = true;
    }
  }, [desiredPosition, desiredTarget, transitionTrigger]);

  useFrame((_, delta) => {
    if (!animatingRef.current || !controlsRef.current) return;
    const step = 1 - Math.exp(-7 * delta);
    camera.position.lerp(targetPosVec.current, step);
    controlsRef.current.target.lerp(targetLookVec.current, step);
    controlsRef.current.update();

    if (
      camera.position.distanceTo(targetPosVec.current) < 0.02 &&
      controlsRef.current.target.distanceTo(targetLookVec.current) < 0.02
    ) {
      animatingRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      enablePan={false}
      minDistance={1.6}
      maxDistance={8.5}
      minPolarAngle={0.12}
      maxPolarAngle={Math.PI / 2 - 0.03}
      target={[0, 1.15, 0]}
      onStart={() => {
        animatingRef.current = false;
      }}
    />
  );
};

export const ProductViewport3D: React.FC = () => {
  const {
    product,
    configuration,
    activeSize,
    activeSection,
    cameraFocusTick,
    registerScreenshotCapture,
    capture3DScreenshot,
  } = useConfigurator();

  const [loadState, setLoadState] = useState<{
    loading: boolean;
    progress: number;
    error: string | null;
  }>({ loading: true, progress: 0, error: null });
  const [reloadToken, setReloadToken] = useState(0);
  const [modelRadius, setModelRadius] = useState(1.7);

  const [activePreset, setActivePreset] = useState<CameraPresetId>('hero');
  const [transitionTrigger, setTransitionTrigger] = useState(0);
  const [desiredCamera, setDesiredCamera] = useState<{
    pos: [number, number, number];
    target: [number, number, number];
  } | null>(null);

  const frameFinish = useMemo(
    () =>
      product.frameFinishes.find((f) => f.id === configuration.frameFinishId) ??
      product.frameFinishes[0],
    [product.frameFinishes, configuration.frameFinishId]
  );

  // Compute ideal camera distance based on loaded model bounding sphere radius
  const applyPreset = useCallback(
    (presetId: CameraPresetId) => {
      const preset = CAMERA_PRESETS[presetId];
      const dist = Math.max(2.9, modelRadius * 2.15);
      const v = new THREE.Vector3(...preset.dir).normalize().multiplyScalar(dist);
      setActivePreset(presetId);
      setDesiredCamera({
        pos: [v.x, v.y + preset.targetY * 0.45, v.z],
        target: [0, preset.targetY, 0],
      });
      setTransitionTrigger((t) => t + 1);
    },
    [modelRadius]
  );

  // Auto-focus camera when user clicks "Focus 3D" or selects a panel with camera focus
  useEffect(() => {
    if (cameraFocusTick === 0) return;
    const sidePreset = activeSection.side as CameraPresetId;
    applyPreset(sidePreset);
  }, [cameraFocusTick, activeSection.side, applyPreset]);

  // Reframe cleanly when tent size changes
  const handleBoundsReady = useCallback((radius: number) => {
    setModelRadius(radius);
    const dist = Math.max(2.9, radius * 2.15);
    const preset = CAMERA_PRESETS.hero;
    const v = new THREE.Vector3(...preset.dir).normalize().multiplyScalar(dist);
    setActivePreset('hero');
    setDesiredCamera({
      pos: [v.x, v.y + preset.targetY * 0.45, v.z],
      target: [0, preset.targetY, 0],
    });
    setTransitionTrigger((t) => t + 1);
  }, []);

  const handleDownloadSnapshot = useCallback(() => {
    const dataUrl = capture3DScreenshot();
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `canopy-${configuration.sizeId}-${configuration.configId}.png`;
    a.click();
  }, [capture3DScreenshot, configuration.sizeId, configuration.configId]);

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-b from-slate-100 via-slate-50 to-white">
      {/* Top Floating Info & Camera Controls */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-2 rounded-lg border border-slate-200/90 bg-white/90 px-2.5 py-1.5 shadow-sm backdrop-blur-md">
          <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
          <span className="text-xs font-semibold text-slate-800">{activeSize.name}</span>
          <span className="hidden text-xs text-slate-400 sm:inline">•</span>
          <span className="hidden text-xs text-slate-500 sm:inline">
            Editing: <strong className="text-blue-600">{activeSection.shortLabel}</strong>
          </span>
        </div>

        <div className="pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto whitespace-nowrap rounded-lg border border-slate-200/90 bg-white/90 p-1 shadow-sm backdrop-blur-md">
          {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => applyPreset(id)}
              className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                activePreset === id
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
              title={`Move camera to ${CAMERA_PRESETS[id].label} view`}
            >
              {CAMERA_PRESETS[id].label}
            </button>
          ))}
          <div className="mx-0.5 h-4 w-px bg-slate-200" />
          <button
            type="button"
            onClick={handleDownloadSnapshot}
            className="rounded-md p-1 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            title="Capture 3D PNG Snapshot"
          >
            <Camera className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => applyPreset('hero')}
            className="rounded-md p-1 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            title="Reset Camera"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Three.js Canvas */}
      <div className="relative flex-1 min-h-[300px]">
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [2.9, 2.2, 3.3], fov: 40, near: 0.1, far: 50 }}
          gl={{ preserveDrawingBuffer: true, antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
        >
          <color attach="background" args={['#f4f6f9']} />

          {/* Studio Lighting */}
          <ambientLight intensity={0.55} />
          <hemisphereLight args={['#ffffff', '#cbd5e1', 0.65]} />
          <directionalLight
            position={[4.5, 7.5, 5]}
            intensity={1.55}
            castShadow
            shadow-mapSize-width={2048}
            shadow-mapSize-height={2048}
            shadow-camera-near={1}
            shadow-camera-far={20}
            shadow-camera-left={-3}
            shadow-camera-right={3}
            shadow-camera-top={3}
            shadow-camera-bottom={-3}
            shadow-bias={-0.0005}
          />
          <directionalLight position={[-4.5, 4, -4]} intensity={0.55} color="#e2e8f0" />

          {/* Zero-network procedural studio HDRI environment */}
          <Environment resolution={256}>
            <group rotation={[-Math.PI / 3, 0, 1]}>
              <Lightformer
                form="rect"
                intensity={2}
                position={[0, 5, -2]}
                scale={[8, 4, 1]}
                color="#ffffff"
              />
              <Lightformer
                form="rect"
                intensity={1.2}
                position={[-5, 2, 2]}
                scale={[5, 3, 1]}
                target={[0, 0, 0]}
                color="#f1f5f9"
              />
              <Lightformer
                form="rect"
                intensity={1.2}
                position={[5, 2, 2]}
                scale={[5, 3, 1]}
                target={[0, 0, 0]}
                color="#ffffff"
              />
            </group>
          </Environment>

          <TentModelViewer
            modelUrl={activeSize.modelUrl}
            canopyBaseColor={configuration.canopyBaseColor}
            innerLiningColor={configuration.innerLiningColor}
            frameFinish={frameFinish}
            panels={configuration.panels}
            uvLayout={activeSize.uvLayout}
            onLoadStateChange={setLoadState}
            onModelBoundsReady={handleBoundsReady}
            reloadToken={reloadToken}
          />

          <ContactShadows
            position={[0, 0.002, 0]}
            opacity={0.4}
            scale={8}
            blur={2.1}
            far={3.5}
            color="#0f172a"
          />

          <SceneRig
            desiredPosition={desiredCamera?.pos ?? null}
            desiredTarget={desiredCamera?.target ?? null}
            transitionTrigger={transitionTrigger}
            onRegisterScreenshot={registerScreenshotCapture}
          />
        </Canvas>

        {/* Loading Overlay */}
        {loadState.loading && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-white/80 backdrop-blur-sm">
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-5 shadow-soft">
              <div className="h-9 w-9 animate-spin rounded-full border-[3px] border-slate-200 border-t-blue-600" />
              <div className="text-center">
                <p className="text-sm font-semibold text-slate-900">
                  Loading {activeSize.name} 3D Model…
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Preparing geometry & UV texture atlas ({loadState.progress}%)
                </p>
              </div>
              <div className="h-1.5 w-48 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all duration-200"
                  style={{ width: `${Math.max(8, loadState.progress)}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Error Overlay */}
        {loadState.error && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-white/90 p-6 backdrop-blur-sm">
            <div className="max-w-sm rounded-2xl border border-red-200 bg-white p-6 text-center shadow-soft">
              <AlertTriangle className="mx-auto h-10 w-10 text-red-500" />
              <h3 className="mt-3 text-sm font-semibold text-slate-900">3D Model Load Failed</h3>
              <p className="mt-1 text-xs text-slate-600">{loadState.error}</p>
              <button
                type="button"
                onClick={() => setReloadToken((t) => t + 1)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry Loading Model
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Interaction Hint */}
      <div className="flex items-center justify-between border-t border-slate-200/80 bg-white/90 px-3 py-1.5 text-[11px] text-slate-500">
        <span className="flex items-center gap-1.5">
          <Eye className="h-3.5 w-3.5 text-slate-400" />
          Drag to orbit 360° • Scroll / pinch to zoom
        </span>
        <span className="hidden sm:inline font-medium text-slate-600">
          GLB Asset: {activeSize.modelUrl.replace('/models/', '')}
        </span>
      </div>
    </div>
  );
};
