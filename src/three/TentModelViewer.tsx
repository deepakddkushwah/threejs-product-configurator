import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { CANOPY_TENT_PRODUCT } from '../config/canopyProduct';
import {
  CanopyPanelId,
  FrameFinishOption,
  PanelDesignState,
  UVPanelMapping,
} from '../types/configurator';
import { TentTextureComposer } from './TentTextureComposer';

interface TentModelViewerProps {
  modelUrl: string;
  canopyBaseColor: string;
  innerLiningColor: string;
  frameFinish: FrameFinishOption;
  panels: Record<CanopyPanelId, PanelDesignState>;
  uvLayout: Record<CanopyPanelId, UVPanelMapping>;
  onLoadStateChange: (state: { loading: boolean; progress: number; error: string | null }) => void;
  onModelBoundsReady?: (radius: number) => void;
  reloadToken: number;
}

const gltfSceneCache = new Map<string, THREE.Group>();
const gltfInFlight = new Map<string, Promise<THREE.Group>>();

function loadGlbCached(
  url: string,
  onProgress: (pct: number) => void
): Promise<THREE.Group> {
  const cached = gltfSceneCache.get(url);
  if (cached) {
    return Promise.resolve(cached.clone(true));
  }

  let promise = gltfInFlight.get(url);
  if (!promise) {
    const loader = new GLTFLoader();
    promise = new Promise<THREE.Group>((resolve, reject) => {
      loader.load(
        encodeURI(url),
        (gltf) => {
          gltfSceneCache.set(url, gltf.scene);
          gltfInFlight.delete(url);
          resolve(gltf.scene);
        },
        (progressEvent) => {
          const pct =
            progressEvent.total > 0
              ? Math.min(99, Math.round((progressEvent.loaded / progressEvent.total) * 100))
              : 50;
          onProgress(pct);
        },
        (err) => {
          gltfInFlight.delete(url);
          reject(err);
        }
      );
    });
    gltfInFlight.set(url, promise);
  }

  return promise.then((scene) => scene.clone(true));
}

export const TentModelViewer: React.FC<TentModelViewerProps> = ({
  modelUrl,
  canopyBaseColor,
  innerLiningColor,
  frameFinish,
  panels,
  uvLayout,
  onLoadStateChange,
  onModelBoundsReady,
  reloadToken,
}) => {
  const [sceneRoot, setSceneRoot] = useState<THREE.Group | null>(null);
  const fabricMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const innerMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const metalMatRef = useRef<THREE.MeshStandardMaterial | null>(null);

  const composer = useMemo(() => new TentTextureComposer(), []);

  useEffect(() => {
    return () => {
      composer.dispose();
    };
  }, [composer]);

  // Load GLB using Three.js GLTFLoader (deduplicated & cached across StrictMode/size switches)
  useEffect(() => {
    let cancelled = false;
    if (reloadToken > 0) {
      gltfSceneCache.delete(modelUrl);
    }

    onLoadStateChange({ loading: true, progress: 0, error: null });
    setSceneRoot(null);

    loadGlbCached(modelUrl, (pct) => {
      if (!cancelled) {
        onLoadStateChange({ loading: true, progress: pct, error: null });
      }
    })
      .then((root) => {
        if (cancelled) return;

        // Normalize ground placement (yMin = 0) and center X/Z
        const box = new THREE.Box3().setFromObject(root);
        const center = new THREE.Vector3();
        const size = new THREE.Vector3();
        box.getCenter(center);
        box.getSize(size);
        root.position.set(-center.x, -box.min.y, -center.z);

        const sphere = new THREE.Sphere();
        box.getBoundingSphere(sphere);
        onModelBoundsReady?.(sphere.radius);

        // Clone & configure PBR materials cleanly
        fabricMatRef.current = null;
        innerMatRef.current = null;
        metalMatRef.current = null;

        root.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          obj.castShadow = true;
          obj.receiveShadow = true;

          const applyToMaterial = (mat: THREE.Material): THREE.Material => {
            if (!(mat instanceof THREE.MeshStandardMaterial)) return mat;
            const cloned = mat.clone();
            cloned.side = THREE.DoubleSide;

            if (mat.name === 'fabric_Mat') {
              cloned.map = composer.texture;
              cloned.color.set('#ffffff');
              cloned.roughness = 0.84;
              cloned.metalness = 0.02;
              cloned.needsUpdate = true;
              fabricMatRef.current = cloned;
            } else if (mat.name === 'Inner_fabric') {
              cloned.map = null;
              cloned.color.set(innerLiningColor);
              cloned.roughness = 0.9;
              cloned.metalness = 0;
              cloned.needsUpdate = true;
              innerMatRef.current = cloned;
            } else if (mat.name === 'Metal_mat') {
              cloned.map = null;
              cloned.color.set(frameFinish.hex);
              cloned.metalness = frameFinish.metalness;
              cloned.roughness = frameFinish.roughness;
              cloned.needsUpdate = true;
              metalMatRef.current = cloned;
            }
            return cloned;
          };

          if (Array.isArray(obj.material)) {
            obj.material = obj.material.map(applyToMaterial);
          } else if (obj.material) {
            obj.material = applyToMaterial(obj.material);
          }
        });

        setSceneRoot(root);
        onLoadStateChange({ loading: false, progress: 100, error: null });
      })
      .catch((err) => {
        if (cancelled) return;
        console.error('GLTFLoader error:', err);
        onLoadStateChange({
          loading: false,
          progress: 0,
          error: `Unable to load 3D model (${modelUrl}). Please check network or retry.`,
        });
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelUrl, reloadToken]);

  // Dispose cloned materials when sceneRoot is replaced or unmounted (keep cached geometries intact)
  useEffect(() => {
    const rootToDispose = sceneRoot;
    return () => {
      if (!rootToDispose) return;
      rootToDispose.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          m?.dispose();
        }
      });
    };
  }, [sceneRoot]);

  // Update inner lining material color immediately
  useEffect(() => {
    if (innerMatRef.current) {
      innerMatRef.current.color.set(innerLiningColor);
      innerMatRef.current.needsUpdate = true;
    }
  }, [innerLiningColor, sceneRoot]);

  // Update frame metal finish immediately
  useEffect(() => {
    if (metalMatRef.current) {
      metalMatRef.current.color.set(frameFinish.hex);
      metalMatRef.current.metalness = frameFinish.metalness;
      metalMatRef.current.roughness = frameFinish.roughness;
      metalMatRef.current.needsUpdate = true;
    }
  }, [frameFinish, sceneRoot]);

  // Re-composite 2D panels onto the 3D UV texture whenever panels, base color, or UV layout changes
  const panelSignature = useMemo(() => {
    return JSON.stringify(
      CANOPY_TENT_PRODUCT.sections.map((s) => ({
        id: s.id,
        bg: panels[s.id]?.backgroundColor ?? null,
        url: panels[s.id]?.overlayDataUrl ?? null,
      }))
    );
  }, [panels]);

  useEffect(() => {
    void composer.composite(canopyBaseColor, panels, uvLayout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canopyBaseColor, panelSignature, uvLayout, composer, sceneRoot]);

  if (!sceneRoot) return null;
  return <primitive object={sceneRoot} />;
};
