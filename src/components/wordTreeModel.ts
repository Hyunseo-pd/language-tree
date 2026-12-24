import { CylinderGeometry, Group, Mesh, MeshLambertMaterial, SphereGeometry, Vector3 } from "three";

// Spline Word Tree snapshot. Parent index (0 = trunk base), x, y, z, tip radius, word.
const branches: [number, number, number, number, number, string?][] = [
  [0, -4, -169, 3, 9],
  [1, 5, -83, -9, 7],
  [2, -8, 8, 6, 5],
  [3, 6, 97, -6, 3.6],
  [4, -7, 182, 8, 2.4],
  [5, 6, 260, 4, 1.5],
  [6, -7, 322, -4, 0.7, "sun"],
  [1, -66, -74, 53, 5],
  [8, -72, 8, 126, 0.85, "bud"],
  [8, -123, -43, 5, 2.8],
  [10, -177, 8, -37, 0.85, "earth"],
  [10, -151, 29, 46, 0.85, "seed"],
  [8, -105, 28, 89, 3],
  [13, -147, 88, 106, 0.85, "rain"],
  [13, -120, 103, 148, 0.85, "dew"],
  [2, 71, -18, -55, 4.6],
  [16, 91, 43, -148, 0.85, "bee"],
  [16, 133, 12, -43, 2.5],
  [18, 185, 65, -28, 0.85, "spring"],
  [18, 133, 92, -103, 0.85, "leaf"],
  [16, 112, 85, 21, 2.6],
  [21, 166, 142, 42, 0.85, "bloom"],
  [21, 72, 167, 94, 0.85, "nest"],
  [3, -55, 88, -67, 3.6],
  [24, -120, 146, -135, 0.85, "wind"],
  [24, -57, 172, -76, 2.2],
  [26, -98, 229, -54, 0.85, "cloud"],
  [26, -33, 246, -117, 0.85, "mist"],
  [4, 56, 157, 54, 2.8],
  [29, 94, 202, 115, 0.85, "bird"],
  [29, 58, 226, 49, 1.8],
  [31, 83, 265, 81, 0.85, "dawn"],
  [31, 53, 287, 14, 0.85, "light"],
  [5, -27, 237, 56, 1.5],
  [34, -58, 283, 85, 0.8, "sky"],
  [6, 31, 299, -39, 0.7, "air"],
];

export const previewWords = branches.flatMap(([, , , , , word]) => word ? [word] : []);

export function createWordTree() {
  const tree = new Group();
  const wood = new MeshLambertMaterial({ color: 0xa5673f });
  const amber = new MeshLambertMaterial({ color: 0xd4904c });
  const joint = new SphereGeometry(1, 12, 8);
  const up = new Vector3(0, 1, 0);
  const points = [new Vector3(0, -300, 0)];
  const tips: Vector3[] = [];
  const cylinders: CylinderGeometry[] = [];

  for (const [parent, x, y, z, radius, word] of branches) {
    const start = points[parent];
    const end = new Vector3(x, y, z);
    points.push(end);
    const direction = end.clone().sub(start);
    const base = Math.min(parent ? branches[parent - 1][4] : 12, radius * 1.55);
    const geometry = new CylinderGeometry(radius, base, direction.length() + 0.6, 12);
    cylinders.push(geometry);
    const branch = new Mesh(geometry, wood);
    branch.position.lerpVectors(start, end, 0.5);
    branch.quaternion.setFromUnitVectors(up, direction.normalize());
    tree.add(branch);
    const fork = !word && branches.filter(([p]) => p === points.length - 1).length > 1;
    const node = new Mesh(joint, fork ? amber : wood);
    node.position.copy(end);
    node.scale.setScalar(radius + (fork ? 1.6 : 0));
    tree.add(node);
    if (word) tips.push(end);
  }

  return { tree, tips, dispose() {
    cylinders.forEach(g => g.dispose());
    joint.dispose();
    wood.dispose();
    amber.dispose();
  }};
}
