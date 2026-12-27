import { Palette } from "@/constants/palette";
import {
  CylinderGeometry, DirectionalLight, HemisphereLight, InstancedMesh,
  MeshStandardMaterial, Object3D, OrthographicCamera, Scene, Vector3, WebGLRenderer,
} from "three";
import type { Limb } from "./wordTreeModel";

export function createTreeRenderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!gl) return null;
  const renderer = new WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  const camera = new OrthographicCamera(-1, 1, 1, -1, 1, 400);
  const scene = new Scene();
  const sun = new DirectionalLight(0xfff1d7, 3.2);
  sun.position.set(-5, 7, 4);
  const rim = new DirectionalLight(0xffdfad, 1.35);
  rim.position.set(4, 2, -3);
  scene.add(sun, rim, new HemisphereLight(0xfff9ef, 0xe3c3ac, 1.25));

  const geometry = new CylinderGeometry(0.72, 1, 1, 16);
  const wood = new MeshStandardMaterial({ color: Palette.treeBranch, roughness: 0.72 });
  const part = new Object3D();
  const up = new Vector3(0, 1, 0);
  const direction = new Vector3();
  let mesh: InstancedMesh | undefined;

  return {
    resize(width: number, height: number, unit: number, ratio: number) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      camera.right = width * unit / 2;
      camera.left = -camera.right;
      camera.top = height * unit / 2;
      camera.bottom = -camera.top;
      camera.updateProjectionMatrix();
    },
    draw(limbs: Limb[], base: number, unit: number) {
      // A fixed front view keeps projected endpoints aligned with the HTML labels.
      camera.position.set(0, base + camera.top, 180);
      if (!mesh || limbs.length > mesh.instanceMatrix.count) {
        if (mesh) {
          scene.remove(mesh);
          mesh.dispose();
        }
        mesh = new InstancedMesh(geometry, wood, Math.max(128, limbs.length * 2));
        mesh.frustumCulled = false;
        scene.add(mesh);
      }
      mesh.count = limbs.length;
      for (const [i, { from, to, width }] of limbs.entries()) {
        direction.set(to.x - from.x, to.y - from.y, to.z - from.z);
        const radius = Math.max(width * 0.58, unit * 0.8);
        part.position.set((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
        part.scale.set(radius, direction.length() + radius * 0.45, radius);
        part.quaternion.setFromUnitVectors(up, direction.normalize());
        part.updateMatrix();
        mesh.setMatrixAt(i, part.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      renderer.render(scene, camera);
    },
    dispose() {
      mesh?.dispose();
      geometry.dispose();
      wood.dispose();
      renderer.dispose();
    },
  };
}
