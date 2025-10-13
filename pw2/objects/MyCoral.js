import * as THREE from 'three';

class MyCoral extends THREE.Object3D {
  constructor(opts = {}) {
    super();
    const color = opts.color ?? 0xff7f50;
    const baseRadius = opts.baseRadius ?? 0.06;
    const height = opts.height ?? 0.8;
    const mainBranches = opts.branches ?? 5;
    const maxDepth = opts.depth ?? 2;

    const mat = new THREE.MeshPhongMaterial({ color, shininess: 25 });

    function createBranch(length, radius, depth) {
      const topRadius = Math.max(0.01, radius * (0.4 + Math.random() * 0.6));
      const radialSegs = 12;
      const heightSegs = 4;
      const geom = new THREE.CylinderGeometry(topRadius, radius, length, radialSegs, heightSegs, false);
      const mesh = new THREE.Mesh(geom, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      // position so base sits at y=0 of its parent
      mesh.position.y = length / 2;
      // slight random lean
      mesh.rotation.x = (Math.random() - 0.5) * 0.6;
      mesh.rotation.z = (Math.random() - 0.5) * 0.6;

      const group = new THREE.Object3D();
      group.add(mesh);

      if (depth > 0) {
        const forks = 1 + Math.floor(Math.random() * 2); // 1 or 2 forks
        for (let i = 0; i < forks; i++) {
          const childLen = length * (0.45 + Math.random() * 0.6);
          const childRad = radius * (0.45 + Math.random() * 0.6);
          const child = createBranch(childLen, childRad, depth - 1);
          // attach at top of this branch
          child.position.y = length;
          child.rotation.y = Math.random() * Math.PI * 2;
          // tilt child outward
          child.rotation.x = (Math.random() - 0.5) * 0.6;
          group.add(child);
        }
      } else {
        // small tip sphere for nicer endings
        const tip = new THREE.Mesh(new THREE.SphereGeometry(Math.max(0.005, radius * 0.35), 8, 6), mat);
        tip.position.y = length;
        group.add(tip);
      }

      return group;
    }

    // base mound
    const baseGeom = new THREE.SphereGeometry(baseRadius * 1.2, 16, 12);
    const base = new THREE.Mesh(baseGeom, mat);
    base.position.y = baseRadius * 0.6;
    this.add(base);

    // main branches arranged around the base
    for (let i = 0; i < mainBranches; i++) {
      const len = height * (0.6 + Math.random() * 0.8);
      const rad = baseRadius * (0.7 + Math.random() * 0.9);
      const branch = createBranch(len, rad, maxDepth);
      // spread around
      branch.position.y = baseRadius * 1.2;
      branch.rotation.y = (i / mainBranches) * Math.PI * 2 + Math.random() * 0.4;
      // small outward offset so branches don't all start at exact center
      const offset = 0.01 + Math.random() * baseRadius * 0.4;
      branch.position.x = Math.cos(branch.rotation.y) * offset;
      branch.position.z = Math.sin(branch.rotation.y) * offset;
      this.add(branch);
    }

    this._height = height + baseRadius;
  }
}

export { MyCoral };
