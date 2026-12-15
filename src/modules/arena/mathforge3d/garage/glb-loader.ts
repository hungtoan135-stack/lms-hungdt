import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { evaluate3DAssetBudget, type PartKey } from '../core/schema';
import { guessPartKeyFromName } from './materials';

export interface ParsedGlbMesh {
  id: string;
  name: string;
  mesh: THREE.Mesh;
  triangles: number;
  partKey: PartKey;
  origMat: THREE.Material | THREE.Material[];
  origPos: THREE.Vector3;
  explodeVec: THREE.Vector3;
}

export interface LoadedGlbAsset {
  filename: string;
  fileBytes: number;
  sceneRoot: THREE.Object3D;
  meshes: ParsedGlbMesh[];
  totalTriangles: number;
  budgetPassed: boolean;
  budgetWarnings: string[];
}

export async function parseGlbArrayBuffer(
  buffer: ArrayBuffer,
  filename: string
): Promise<LoadedGlbAsset> {
  const loader = new GLTFLoader();
  const draco = new DRACOLoader();
  draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
  loader.setDRACOLoader(draco);

  return new Promise((resolve, reject) => {
    loader.parse(
      buffer,
      '',
      (gltf) => {
        const model = gltf.scene || gltf.scenes?.[0];
        if (!model) {
          reject(new Error('File .glb không chứa cảnh 3D hợp lệ.'));
          return;
        }

        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = 3.6 / maxDim;
        model.scale.setScalar(scale);
        model.position.set(-center.x * scale, -box.min.y * scale + 0.02, -center.z * scale);
        model.updateMatrixWorld(true);

        const meshes: ParsedGlbMesh[] = [];
        let totalTriangles = 0;
        let idx = 0;

        model.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mObj = obj as THREE.Mesh;
            const name = mObj.name?.trim() || `Mesh_${idx + 1}`;
            const geo = mObj.geometry;
            const tris = geo
              ? geo.index
                ? Math.round(geo.index.count / 3)
                : Math.round((geo.attributes.position?.count ?? 0) / 3)
              : 0;
            totalTriangles += tris;

            const mBox = new THREE.Box3().setFromObject(mObj);
            const mCenter = new THREE.Vector3();
            mBox.getCenter(mCenter);
            const dir = mCenter.clone().sub(new THREE.Vector3(0, 0.6, 0));
            if (dir.lengthSq() < 0.01) dir.set(0, 1, 0);
            dir.normalize().multiplyScalar(0.75 / scale);

            meshes.push({
              id: `m-${idx}`,
              name,
              mesh: mObj,
              triangles: tris,
              partKey: guessPartKeyFromName(name, idx),
              origMat: mObj.material,
              origPos: mObj.position.clone(),
              explodeVec: dir,
            });
            idx += 1;
          }
        });

        if (meshes.length === 0) {
          reject(new Error('Không tìm thấy mesh 3D nào trong file .glb này.'));
          return;
        }

        const budget = evaluate3DAssetBudget(totalTriangles, buffer.byteLength);
        resolve({
          filename,
          fileBytes: buffer.byteLength,
          sceneRoot: model,
          meshes,
          totalTriangles,
          budgetPassed: budget.passed,
          budgetWarnings: budget.warnings,
        });
      },
      (err) => {
        reject(err instanceof Error ? err : new Error('Không thể giải mã file .glb chuẩn glTF 2.0.'));
      }
    );
  });
}

/** Export mesh-to-partKey mapping as `meshmap.json` for teacher 3D asset studio pipelines. */
export function exportMeshMapJson(asset: LoadedGlbAsset): string {
  const mapping = {
    schema: 'mathforge-meshmap/v1',
    filename: asset.filename,
    totalTriangles: asset.totalTriangles,
    fileBytes: asset.fileBytes,
    budgetPassed: asset.budgetPassed,
    exportedAt: new Date().toISOString(),
    meshes: asset.meshes.map((m) => ({
      id: m.id,
      name: m.name,
      partKey: m.partKey,
      triangles: m.triangles,
    })),
  };
  return JSON.stringify(mapping, null, 2);
}
