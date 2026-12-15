import * as THREE from 'three';
import type { MaterialTier, PartKey } from '../core/schema';
import { PART_KEYS } from '../core/schema';

export interface PartMaterialSet {
  primary: THREE.Material;
  dark: THREE.Material;
  metal: THREE.Material;
  glass: THREE.Material;
  glow: THREE.Material;
  amberGlow: THREE.Material;
}

export type PartVisualState = MaterialTier | 'partial' | 'locked';

export function createPartMaterials(
  visualState: PartVisualState,
  paintColor: string
): PartMaterialSet {
  if (visualState === 'locked') {
    const wf = new THREE.MeshBasicMaterial({
      color: 0x0284c7,
      wireframe: true,
      transparent: true,
      opacity: 0.45,
    });
    return { primary: wf, dark: wf, metal: wf, glass: wf, glow: wf, amberGlow: wf };
  }

  if (visualState === 'partial') {
    // Sub-parts unlocked (1..4 lessons) before Boss welds the full assembly
    const holo = new THREE.MeshStandardMaterial({
      color: paintColor,
      emissive: 0x0284c7,
      emissiveIntensity: 0.5,
      metalness: 0.4,
      roughness: 0.35,
      transparent: true,
      opacity: 0.55,
    });
    const holoDark = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.25,
      transparent: true,
      opacity: 0.5,
    });
    return {
      primary: holo,
      dark: holoDark,
      metal: holo,
      glass: holo,
      glow: holo,
      amberGlow: holo,
    };
  }

  const isGold = visualState === 'gold';
  const isCarbon = visualState === 'carbon';

  const primaryColor = isGold ? '#f59e0b' : isCarbon ? '#1e293b' : paintColor;
  const primaryEmissive = isGold ? '#b45309' : '#000000';
  const primaryEmissiveIntensity = isGold ? 0.32 : 0;
  const metalness = isGold ? 0.94 : isCarbon ? 0.62 : 0.72;
  const roughness = isGold ? 0.16 : isCarbon ? 0.34 : 0.24;

  return {
    primary: new THREE.MeshStandardMaterial({
      color: primaryColor,
      emissive: primaryEmissive,
      emissiveIntensity: primaryEmissiveIntensity,
      metalness,
      roughness,
    }),
    dark: new THREE.MeshStandardMaterial({
      color: isCarbon ? '#090d16' : '#0f172a',
      metalness: 0.62,
      roughness: 0.38,
    }),
    metal: new THREE.MeshStandardMaterial({
      color: isGold ? '#fde68a' : '#94a3b8',
      metalness: 0.88,
      roughness: 0.2,
    }),
    glass: new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      metalness: 0.18,
      roughness: 0.08,
      transparent: true,
      opacity: 0.68,
    }),
    glow: new THREE.MeshStandardMaterial({
      color: isGold ? '#fde047' : '#38bdf8',
      emissive: isGold ? '#eab308' : '#0284c7',
      emissiveIntensity: isGold ? 1.8 : 1.35,
      metalness: 0.3,
      roughness: 0.2,
    }),
    amberGlow: new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#d97706',
      emissiveIntensity: 1.3,
    }),
  };
}

export const EXPLODE_OFFSETS: Record<PartKey, [number, number, number]> = {
  chassis: [0, -0.55, 0],
  wheels: [0, -0.22, 0.95],
  engine: [0, 0.45, -0.75],
  body: [0, 0.65, 0],
  cockpit: [0, 1.32, 0.25],
  wing: [0, 1.0, -1.15],
};

export function guessPartKeyFromName(name: string, index: number): PartKey {
  const n = (name || '').toLowerCase();
  if (/wheel|tire|tyre|rim|brake|caliper|track|leg|gear/.test(n)) return 'wheels';
  if (/glass|window|windshield|cockpit|cabin|interior|seat|head|visor/.test(n)) return 'cockpit';
  if (/wing|spoiler|exhaust|tail|fin|radar|thruster|roof/.test(n)) return 'wing';
  if (/engine|motor|core|battery|turbo|reactor|piston/.test(n)) return 'engine';
  if (/chassis|frame|base|floor|under|bumper|diffuser|axl/.test(n)) return 'chassis';
  if (/body|hood|door|fender|shell|hull|panel|car/.test(n)) return 'body';
  return PART_KEYS[index % PART_KEYS.length];
}

export function createLicensePlateTexture(plateText: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 56);

  ctx.fillStyle = '#2563eb';
  ctx.fillRect(6, 6, 36, 52);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('VN', 24, 32);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px monospace';
  ctx.fillText((plateText || 'MF-12A1').toUpperCase().slice(0, 10), 146, 34);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}
