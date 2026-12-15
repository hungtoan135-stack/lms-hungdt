import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { MaterialTier, PartKey, VehicleModelType } from '../core/schema';
import { PART_KEYS } from '../core/schema';
import {
  createLicensePlateTexture,
  createPartMaterials,
  EXPLODE_OFFSETS,
  type PartMaterialSet,
  type PartVisualState,
} from './materials';

export interface Advanced3DModules {
  thrusters?: boolean;
  halo?: boolean;
  wingOverdrive?: boolean;
}

export interface ProceduralVehicleProps {
  modelType: VehicleModelType;
  paintColor: string;
  licensePlate: string;
  assemblyTiers: Partial<Record<PartKey, MaterialTier>>;
  floorSubProgress: Partial<Record<PartKey, number>>;
  advancedModules?: Advanced3DModules;
  exploded: boolean;
  launchMode: boolean;
}

function getVisualState(
  partKey: PartKey,
  assemblyTiers: Partial<Record<PartKey, MaterialTier>>,
  floorSubProgress: Partial<Record<PartKey, number>>
): PartVisualState {
  const tier = assemblyTiers[partKey];
  if (tier) return tier;
  if ((floorSubProgress[partKey] ?? 0) > 0) return 'partial';
  return 'locked';
}

interface PartGroupProps {
  partKey: PartKey;
  exploded: boolean;
  children: React.ReactNode;
}

function AnimatedPartGroup({ partKey, exploded, children }: PartGroupProps) {
  const ref = useRef<THREE.Group>(null);
  const targetVec = useMemo(() => new THREE.Vector3(), []);

  useFrame(() => {
    if (!ref.current) return;
    const [ex, ey, ez] = EXPLODE_OFFSETS[partKey];
    if (exploded) {
      targetVec.set(ex, ey, ez);
    } else {
      targetVec.set(0, 0, 0);
    }
    ref.current.position.lerp(targetVec, 0.12);
  });

  return <group ref={ref}>{children}</group>;
}

export function ProceduralVehicle({
  modelType,
  paintColor,
  licensePlate,
  assemblyTiers,
  floorSubProgress,
  advancedModules,
  exploded,
  launchMode,
}: ProceduralVehicleProps) {
  const rootRef = useRef<THREE.Group>(null);
  const haloRef = useRef<THREE.Mesh>(null);

  const matSets = useMemo(() => {
    const map = {} as Record<PartKey, PartMaterialSet>;
    PART_KEYS.forEach((k) => {
      map[k] = createPartMaterials(getVisualState(k, assemblyTiers, floorSubProgress), paintColor);
    });
    return map;
  }, [assemblyTiers, floorSubProgress, paintColor]);

  const plateTexture = useMemo(() => createLicensePlateTexture(licensePlate), [licensePlate]);

  useEffect(() => {
    return () => {
      plateTexture?.dispose();
    };
  }, [plateTexture]);

  useFrame((state) => {
    if (!rootRef.current) return;
    const t = state.clock.elapsedTime;
    rootRef.current.position.y = launchMode
      ? 0.22 + Math.sin(t * 7.5) * 0.08
      : Math.sin(t * 1.8) * 0.025;
    if (haloRef.current) {
      haloRef.current.rotation.z = t * 1.1;
      haloRef.current.position.y = 1.95 + Math.sin(t * 2.5) * 0.06;
    }
  });

  const isCar = modelType === 'hypercar' || modelType === 'gt' || modelType === 'rover';
  const isRover = modelType === 'rover';
  const isHypercar = modelType === 'hypercar';

  return (
    <group ref={rootRef}>
      {isCar && (
        <>
          {/* 1. CHASSIS */}
          <AnimatedPartGroup partKey="chassis" exploded={exploded}>
            <mesh position={[0, 0.38, 0]} material={matSets.chassis.dark} castShadow>
              <boxGeometry args={[1.82, 0.18, 3.85]} />
            </mesh>
            <mesh position={[0, 0.34, 1.88]} material={matSets.chassis.metal}>
              <boxGeometry args={[1.96, 0.08, 0.56]} />
            </mesh>
            <mesh position={[0, 0.36, -1.88]} material={matSets.chassis.metal}>
              <boxGeometry args={[1.92, 0.1, 0.46]} />
            </mesh>
            {/* License Plate on Rear */}
            {plateTexture && assemblyTiers.chassis && (
              <mesh position={[0, 0.48, -2.12]} rotation={[0, Math.PI, 0]}>
                <planeGeometry args={[0.72, 0.19]} />
                <meshBasicMaterial map={plateTexture} />
              </mesh>
            )}
          </AnimatedPartGroup>

          {/* 2. WHEELS */}
          <AnimatedPartGroup partKey="wheels" exploded={exploded}>
            {(
              [
                [-0.98, 1.25],
                [0.98, 1.25],
                [-0.98, -1.25],
                [0.98, -1.25],
              ] as const
            ).map(([wx, wz], i) => {
              const r = isRover ? 0.51 : 0.38;
              return (
                <group key={i} position={[wx, r, wz]}>
                  <mesh rotation={[0, 0, Math.PI / 2]} material={matSets.wheels.dark} castShadow>
                    <cylinderGeometry args={[r, r, 0.32, 24]} />
                  </mesh>
                  <mesh rotation={[0, 0, Math.PI / 2]} material={matSets.wheels.metal}>
                    <cylinderGeometry args={[r * 0.58, r * 0.58, 0.34, 14]} />
                  </mesh>
                  {isHypercar && (
                    <mesh rotation={[0, 0, Math.PI / 2]} material={matSets.wheels.glow}>
                      <cylinderGeometry args={[r * 0.25, r * 0.25, 0.35, 12]} />
                    </mesh>
                  )}
                </group>
              );
            })}
          </AnimatedPartGroup>

          {/* 3. ENGINE / PLASMA CORE */}
          <AnimatedPartGroup partKey="engine" exploded={exploded}>
            <mesh position={[0, 0.66, -0.58]} rotation={[Math.PI / 2, 0, 0]} material={matSets.engine.glow}>
              <cylinderGeometry args={[0.26, 0.26, 1.18, 18]} />
            </mesh>
            <mesh position={[0, 0.58, -0.58]} material={matSets.engine.metal}>
              <boxGeometry args={[0.88, 0.24, 0.92]} />
            </mesh>
            <mesh position={[-0.52, 0.62, -0.58]} material={matSets.engine.amberGlow}>
              <boxGeometry args={[0.22, 0.22, 0.72]} />
            </mesh>
            <mesh position={[0.52, 0.62, -0.58]} material={matSets.engine.amberGlow}>
              <boxGeometry args={[0.22, 0.22, 0.72]} />
            </mesh>
          </AnimatedPartGroup>

          {/* 4. BODY */}
          <AnimatedPartGroup partKey="body" exploded={exploded}>
            <mesh position={[0, isRover ? 0.76 : 0.58, 0.05]} material={matSets.body.primary} castShadow>
              <boxGeometry args={[1.84, isRover ? 0.64 : 0.36, 3.55]} />
            </mesh>
            <mesh
              position={[0, isRover ? 0.96 : 0.72, 1.25]}
              rotation={[0.14, 0, 0]}
              material={matSets.body.primary}
            >
              <boxGeometry args={[1.62, 0.18, 1.14]} />
            </mesh>
            {/* Front LED Strip */}
            <mesh position={[0, 0.64, 1.84]} material={matSets.body.glow}>
              <boxGeometry args={[1.56, 0.08, 0.1]} />
            </mesh>
            {/* Rear Taillight Strip */}
            <mesh position={[0, 0.68, -1.75]} material={matSets.body.amberGlow}>
              <boxGeometry args={[1.56, 0.08, 0.1]} />
            </mesh>
          </AnimatedPartGroup>

          {/* 5. COCKPIT */}
          <AnimatedPartGroup partKey="cockpit" exploded={exploded}>
            <mesh position={[0, isRover ? 1.28 : 0.98, 0.15]} material={matSets.cockpit.glass}>
              <boxGeometry args={[1.24, isRover ? 0.55 : 0.42, 1.48]} />
            </mesh>
            <mesh position={[0, isRover ? 1.56 : 1.18, 0.12]} material={matSets.cockpit.dark}>
              <boxGeometry args={[1.28, 0.07, 1.38]} />
            </mesh>
          </AnimatedPartGroup>

          {/* 6. WING / THRUSTER */}
          <AnimatedPartGroup partKey="wing" exploded={exploded}>
            {isRover ? (
              <>
                <mesh position={[0, 1.68, -0.1]} material={matSets.wing.metal}>
                  <boxGeometry args={[1.26, 0.08, 1.2]} />
                </mesh>
                <mesh position={[0, 1.72, 0.45]} material={matSets.wing.amberGlow}>
                  <boxGeometry args={[1.1, 0.12, 0.12]} />
                </mesh>
              </>
            ) : (
              <>
                <mesh position={[0, 1.2, -1.7]} rotation={[-0.12, 0, 0]} material={matSets.wing.primary}>
                  <boxGeometry args={[1.98, 0.07, 0.38]} />
                </mesh>
                <mesh position={[-0.64, 0.95, -1.64]} material={matSets.wing.dark}>
                  <boxGeometry args={[0.08, 0.44, 0.26]} />
                </mesh>
                <mesh position={[0.64, 0.95, -1.64]} material={matSets.wing.dark}>
                  <boxGeometry args={[0.08, 0.44, 0.26]} />
                </mesh>
                {launchMode && (
                  <>
                    <mesh position={[-0.4, 0.44, -2.05]} rotation={[Math.PI / 2, 0, 0]} material={matSets.wing.glow}>
                      <coneGeometry args={[0.16, 0.75, 14]} />
                    </mesh>
                    <mesh position={[0.4, 0.44, -2.05]} rotation={[Math.PI / 2, 0, 0]} material={matSets.wing.glow}>
                      <coneGeometry args={[0.16, 0.75, 14]} />
                    </mesh>
                  </>
                )}
              </>
            )}
          </AnimatedPartGroup>
        </>
      )}

      {modelType === 'mech' && (
        <>
          <AnimatedPartGroup partKey="chassis" exploded={exploded}>
            <mesh position={[0, 1.15, 0]} material={matSets.chassis.dark}>
              <boxGeometry args={[1.2, 0.35, 0.9]} />
            </mesh>
          </AnimatedPartGroup>
          <AnimatedPartGroup partKey="wheels" exploded={exploded}>
            {[-0.55, 0.55].map((lx, i) => (
              <group key={i}>
                <mesh position={[lx, 0.65, 0]} material={matSets.wheels.metal}>
                  <boxGeometry args={[0.42, 0.9, 0.48]} />
                </mesh>
                <mesh position={[lx, 0.2, 0.1]} material={matSets.wheels.dark}>
                  <boxGeometry args={[0.52, 0.28, 1.15]} />
                </mesh>
              </group>
            ))}
          </AnimatedPartGroup>
          <AnimatedPartGroup partKey="engine" exploded={exploded}>
            <mesh position={[0, 1.75, 0.46]} rotation={[Math.PI / 2, 0, 0]} material={matSets.engine.glow}>
              <cylinderGeometry args={[0.28, 0.28, 0.3, 18]} />
            </mesh>
          </AnimatedPartGroup>
          <AnimatedPartGroup partKey="body" exploded={exploded}>
            <mesh position={[0, 1.78, 0]} material={matSets.body.primary}>
              <boxGeometry args={[1.45, 1.05, 0.95]} />
            </mesh>
            <mesh position={[-0.95, 1.65, 0.1]} rotation={[0.2, 0, 0.12]} material={matSets.body.metal}>
              <boxGeometry args={[0.34, 0.95, 0.34]} />
            </mesh>
            <mesh position={[0.95, 1.65, 0.1]} rotation={[-0.2, 0, -0.12]} material={matSets.body.metal}>
              <boxGeometry args={[0.34, 0.95, 0.34]} />
            </mesh>
          </AnimatedPartGroup>
          <AnimatedPartGroup partKey="cockpit" exploded={exploded}>
            <mesh position={[0, 2.65, 0.05]} material={matSets.cockpit.primary}>
              <boxGeometry args={[0.85, 0.62, 0.72]} />
            </mesh>
            <mesh position={[0, 2.68, 0.4]} material={matSets.cockpit.glass}>
              <boxGeometry args={[0.68, 0.22, 0.1]} />
            </mesh>
          </AnimatedPartGroup>
          <AnimatedPartGroup partKey="wing" exploded={exploded}>
            <mesh position={[0, 1.85, -0.68]} material={matSets.wing.dark}>
              <boxGeometry args={[0.95, 0.8, 0.42]} />
            </mesh>
            <mesh position={[0.52, 2.75, -0.35]} rotation={[0.5, 0, -0.3]} material={matSets.wing.amberGlow}>
              <cylinderGeometry args={[0.26, 0.06, 0.22, 16]} />
            </mesh>
          </AnimatedPartGroup>
        </>
      )}

      {modelType === 'jet' && (
        <>
          <AnimatedPartGroup partKey="chassis" exploded={exploded}>
            <mesh position={[0, 0.85, 0]} material={matSets.chassis.dark}>
              <boxGeometry args={[0.75, 0.28, 3.8]} />
            </mesh>
          </AnimatedPartGroup>
          <AnimatedPartGroup partKey="wheels" exploded={exploded}>
            <mesh position={[0, 0.45, 1.1]} material={matSets.wheels.metal}>
              <boxGeometry args={[0.12, 0.55, 0.12]} />
            </mesh>
            <mesh position={[-0.75, 0.45, -0.6]} material={matSets.wheels.metal}>
              <boxGeometry args={[0.12, 0.55, 0.12]} />
            </mesh>
            <mesh position={[0.75, 0.45, -0.6]} material={matSets.wheels.metal}>
              <boxGeometry args={[0.12, 0.55, 0.12]} />
            </mesh>
          </AnimatedPartGroup>
          <AnimatedPartGroup partKey="engine" exploded={exploded}>
            <mesh position={[-0.25, 0.85, -1.9]} rotation={[Math.PI / 2, 0, 0]} material={matSets.engine.glow}>
              <cylinderGeometry args={[0.22, 0.28, 0.85, 16]} />
            </mesh>
            <mesh position={[0.25, 0.85, -1.9]} rotation={[Math.PI / 2, 0, 0]} material={matSets.engine.glow}>
              <cylinderGeometry args={[0.22, 0.28, 0.85, 16]} />
            </mesh>
          </AnimatedPartGroup>
          <AnimatedPartGroup partKey="body" exploded={exploded}>
            <mesh position={[0, 0.86, -0.35]} material={matSets.body.primary}>
              <boxGeometry args={[3.6, 0.12, 1.4]} />
            </mesh>
            <mesh position={[0, 0.92, 0.4]} material={matSets.body.primary}>
              <boxGeometry args={[1.1, 0.26, 2.6]} />
            </mesh>
          </AnimatedPartGroup>
          <AnimatedPartGroup partKey="cockpit" exploded={exploded}>
            <mesh position={[0, 1.18, 0.75]} material={matSets.cockpit.glass}>
              <boxGeometry args={[0.55, 0.36, 1.15]} />
            </mesh>
          </AnimatedPartGroup>
          <AnimatedPartGroup partKey="wing" exploded={exploded}>
            <mesh position={[-0.58, 1.25, -1.45]} rotation={[0, 0, 0.28]} material={matSets.wing.primary}>
              <boxGeometry args={[0.1, 0.78, 0.75]} />
            </mesh>
            <mesh position={[0.58, 1.25, -1.45]} rotation={[0, 0, -0.28]} material={matSets.wing.primary}>
              <boxGeometry args={[0.1, 0.78, 0.75]} />
            </mesh>
          </AnimatedPartGroup>
        </>
      )}

      {modelType === 'bike' && (
        <>
          <AnimatedPartGroup partKey="chassis" exploded={exploded}>
            <mesh position={[0, 0.75, 0]} material={matSets.chassis.dark}>
              <boxGeometry args={[0.36, 0.45, 2.2]} />
            </mesh>
          </AnimatedPartGroup>
          <AnimatedPartGroup partKey="wheels" exploded={exploded}>
            {[1.35, -1.35].map((wz, i) => (
              <group key={i} position={[0, 0.56, wz]}>
                <mesh rotation={[0, 0, Math.PI / 2]} material={matSets.wheels.dark}>
                  <cylinderGeometry args={[0.56, 0.56, i === 0 ? 0.26 : 0.32, 24]} />
                </mesh>
                <mesh rotation={[0, 0, Math.PI / 2]} material={matSets.wheels.glow}>
                  <cylinderGeometry args={[0.35, 0.35, i === 0 ? 0.28 : 0.34, 16]} />
                </mesh>
              </group>
            ))}
          </AnimatedPartGroup>
          <AnimatedPartGroup partKey="engine" exploded={exploded}>
            <mesh position={[0, 0.68, 0]} material={matSets.engine.amberGlow}>
              <boxGeometry args={[0.46, 0.48, 0.9]} />
            </mesh>
          </AnimatedPartGroup>
          <AnimatedPartGroup partKey="body" exploded={exploded}>
            <mesh position={[0, 1.12, 0.15]} rotation={[-0.12, 0, 0]} material={matSets.body.primary}>
              <boxGeometry args={[0.54, 0.42, 1.75]} />
            </mesh>
          </AnimatedPartGroup>
          <AnimatedPartGroup partKey="cockpit" exploded={exploded}>
            <mesh position={[0, 1.42, 0.85]} rotation={[0.45, 0, 0]} material={matSets.cockpit.glass}>
              <boxGeometry args={[0.42, 0.34, 0.65]} />
            </mesh>
          </AnimatedPartGroup>
          <AnimatedPartGroup partKey="wing" exploded={exploded}>
            <mesh position={[0, 1.38, 0.72]} material={matSets.wing.metal}>
              <boxGeometry args={[0.95, 0.08, 0.12]} />
            </mesh>
            <mesh position={[0, 1.18, -1.15]} rotation={[0.2, 0, 0]} material={matSets.wing.primary}>
              <boxGeometry args={[0.36, 0.14, 0.75]} />
            </mesh>
          </AnimatedPartGroup>
        </>
      )}

      {modelType === 'yacht' && (
        <>
          <AnimatedPartGroup partKey="chassis" exploded={exploded}>
            <mesh position={[0, 0.42, 0]} material={matSets.chassis.dark}>
              <boxGeometry args={[1.55, 0.35, 4.1]} />
            </mesh>
          </AnimatedPartGroup>
          <AnimatedPartGroup partKey="wheels" exploded={exploded}>
            <mesh position={[-0.42, 0.32, -1.95]} rotation={[Math.PI / 2, 0, 0]} material={matSets.wheels.glow}>
              <cylinderGeometry args={[0.2, 0.2, 0.6, 14]} />
            </mesh>
            <mesh position={[0.42, 0.32, -1.95]} rotation={[Math.PI / 2, 0, 0]} material={matSets.wheels.glow}>
              <cylinderGeometry args={[0.2, 0.2, 0.6, 14]} />
            </mesh>
          </AnimatedPartGroup>
          <AnimatedPartGroup partKey="engine" exploded={exploded}>
            <mesh position={[0, 0.65, -0.95]} material={matSets.engine.amberGlow}>
              <boxGeometry args={[0.8, 0.34, 1.0]} />
            </mesh>
          </AnimatedPartGroup>
          <AnimatedPartGroup partKey="body" exploded={exploded}>
            <mesh position={[0, 0.72, 0.1]} material={matSets.body.primary}>
              <boxGeometry args={[1.65, 0.38, 3.8]} />
            </mesh>
          </AnimatedPartGroup>
          <AnimatedPartGroup partKey="cockpit" exploded={exploded}>
            <mesh position={[0, 1.12, 0.1]} material={matSets.cockpit.glass}>
              <boxGeometry args={[1.15, 0.46, 1.65]} />
            </mesh>
          </AnimatedPartGroup>
          <AnimatedPartGroup partKey="wing" exploded={exploded}>
            <mesh position={[0, 1.55, -0.35]} material={matSets.wing.metal}>
              <boxGeometry args={[1.25, 0.09, 0.45]} />
            </mesh>
            <mesh position={[0, 1.85, -0.35]} material={matSets.wing.amberGlow}>
              <boxGeometry args={[0.08, 0.55, 0.08]} />
            </mesh>
          </AnimatedPartGroup>
        </>
      )}

      {/* ADVANCED SKILL 3D OVERDRIVE MODULES (HS KHÁ – GIỎI) */}
      {advancedModules?.thrusters && (
        <group position={[0, 0.62, -2.02]}>
          {[-0.58, 0.58].map((tx, idx) => (
            <group key={idx} position={[tx, 0, 0]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.18, 0.23, 0.65, 18]} />
                <meshStandardMaterial color="#0f172a" metalness={0.85} roughness={0.22} />
              </mesh>
              <mesh position={[0, 0, -0.38]} rotation={[Math.PI / 2, 0, 0]}>
                <coneGeometry args={[0.15, 0.52, 16]} />
                <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={1.9} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {advancedModules?.wingOverdrive && (
        <group position={[0, 1.32, -1.7]}>
          <mesh position={[-1.02, 0.06, 0]}>
            <boxGeometry args={[0.07, 0.34, 0.52]} />
            <meshStandardMaterial color="#f59e0b" metalness={0.9} roughness={0.18} />
          </mesh>
          <mesh position={[1.02, 0.06, 0]}>
            <boxGeometry args={[0.07, 0.34, 0.52]} />
            <meshStandardMaterial color="#f59e0b" metalness={0.9} roughness={0.18} />
          </mesh>
          <mesh position={[0, 0.08, -0.14]}>
            <boxGeometry args={[2.06, 0.05, 0.08]} />
            <meshStandardMaterial color="#fde047" emissive="#eab308" emissiveIntensity={1.6} />
          </mesh>
        </group>
      )}

      {advancedModules?.halo && (
        <mesh ref={haloRef} position={[0, 1.95, 0]} rotation={[Math.PI / 2.2, 0, 0]}>
          <torusGeometry args={[1.65, 0.045, 16, 64]} />
          <meshStandardMaterial
            color="#fbbf24"
            emissive="#f59e0b"
            emissiveIntensity={1.85}
            metalness={0.92}
            roughness={0.14}
          />
        </mesh>
      )}
    </group>
  );
}
