import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { MaterialTier, PartKey, VehicleModelType } from '../core/schema';
import { createPartMaterials } from './materials';
import { ProceduralVehicle, type Advanced3DModules } from './VehicleModels';
import type { LoadedGlbAsset } from './glb-loader';

export interface GarageCanvasProps {
  modelType: VehicleModelType;
  paintColor: string;
  licensePlate: string;
  assemblyTiers: Partial<Record<PartKey, MaterialTier>>;
  floorSubProgress?: Partial<Record<PartKey, number>>;
  advancedModules?: Advanced3DModules;
  exploded?: boolean;
  autoRotate?: boolean;
  launchMode?: boolean;
  customGlb?: LoadedGlbAsset | null;
  flashMeshId?: string | null;
  compact?: boolean;
}

function CustomGlbScene({
  asset,
  assemblyTiers,
  paintColor,
  exploded,
  flashMeshId,
}: {
  asset: LoadedGlbAsset;
  assemblyTiers: Partial<Record<PartKey, MaterialTier>>;
  paintColor: string;
  exploded: boolean;
  flashMeshId?: string | null;
}) {
  const lockedMat = useMemo(() => createPartMaterials('locked', paintColor).primary, [paintColor]);
  const goldMat = useMemo(() => createPartMaterials('gold', paintColor).primary, [paintColor]);
  const carbonMat = useMemo(() => createPartMaterials('carbon', paintColor).primary, [paintColor]);
  const flashMat = useMemo(() => createPartMaterials('gold', paintColor).amberGlow, [paintColor]);
  const targetVec = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    asset.meshes.forEach((m) => {
      const tier = assemblyTiers[m.partKey];
      if (flashMeshId && m.id === flashMeshId) {
        m.mesh.material = flashMat;
      } else if (!tier) {
        m.mesh.material = lockedMat;
      } else if (tier === 'gold') {
        m.mesh.material = goldMat;
      } else if (tier === 'carbon') {
        m.mesh.material = carbonMat;
      } else {
        m.mesh.material = m.origMat;
      }
    });
  }, [asset, assemblyTiers, flashMeshId, lockedMat, goldMat, carbonMat, flashMat]);

  useFrame(() => {
    asset.meshes.forEach((m) => {
      if (exploded) {
        targetVec.copy(m.origPos).add(m.explodeVec);
      } else {
        targetVec.copy(m.origPos);
      }
      m.mesh.position.lerp(targetVec, 0.12);
    });
  });

  return <primitive object={asset.sceneRoot} />;
}

function StudioPedestal() {
  return (
    <group>
      <gridHelper args={[16, 24, '#38bdf8', '#bae6fd']} position={[0, -0.02, 0]} />
      <mesh position={[0, -0.1, 0]} receiveShadow>
        <cylinderGeometry args={[2.65, 2.85, 0.18, 48]} />
        <meshStandardMaterial color="#e0f2fe" metalness={0.28} roughness={0.35} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
        <ringGeometry args={[2.58, 2.68, 64]} />
        <meshBasicMaterial color="#0284c7" side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

export function GarageCanvas({
  modelType,
  paintColor,
  licensePlate,
  assemblyTiers,
  floorSubProgress = {},
  advancedModules,
  exploded = false,
  autoRotate = true,
  launchMode = false,
  customGlb = null,
  flashMeshId = null,
  compact = false,
}: GarageCanvasProps) {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: compact ? [4.6, 2.5, 4.6] : [4.4, 2.4, 4.6], fov: 42 }}
      gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}
      className="w-full h-full"
    >
      <fog attach="fog" args={['#dbeafe', 11, 28]} />
      <ambientLight intensity={1.05} color="#f0f9ff" />
      <directionalLight position={[6, 10, 7]} intensity={launchMode ? 2.0 : 1.5} color="#ffffff" />
      <directionalLight position={[-7, 5, -6]} intensity={0.95} color="#7dd3fc" />
      <pointLight position={[3, 2.4, -4]} intensity={launchMode ? 1.5 : 0.7} distance={18} color="#f59e0b" />

      <StudioPedestal />

      {customGlb ? (
        <CustomGlbScene
          asset={customGlb}
          assemblyTiers={assemblyTiers}
          paintColor={paintColor}
          exploded={exploded}
          flashMeshId={flashMeshId}
        />
      ) : (
        <ProceduralVehicle
          modelType={modelType}
          paintColor={paintColor}
          licensePlate={licensePlate}
          assemblyTiers={assemblyTiers}
          floorSubProgress={floorSubProgress}
          advancedModules={advancedModules}
          exploded={exploded}
          launchMode={launchMode}
        />
      )}

      <OrbitControls
        enablePan={false}
        enableZoom={!compact}
        minDistance={3.6}
        maxDistance={10.5}
        maxPolarAngle={Math.PI / 2 - 0.04}
        autoRotate={autoRotate}
        autoRotateSpeed={launchMode ? 4.8 : compact ? 1.4 : 1.1}
        target={[0, 0.78, 0]}
      />
    </Canvas>
  );
}
