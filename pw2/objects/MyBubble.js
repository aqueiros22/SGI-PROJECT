import * as THREE from 'three';

class MyBubble extends THREE.Object3D {
  /**
   * @param {object} o
   * @param {number} o.radius        - radius of the bubble (default 0.05)
   * @param {number} o.segments      - sphere segments (default 16)
   * @param {number} o.color         - base color (default 0xaee9ff)
   * @param {number} o.opacity       - opacity [0..1] (default 0.55)
   * @param {number} o.shininess     - phong shininess (default 80)
   * @param {number} o.specular      - specular color (default 0xffffff)
   */
  constructor(o = {}) {
    super();

    const radius    = o.radius    ?? 0.05;
    const segments  = o.segments  ?? 16;
    const color     = o.color     ?? 0xaee9ff;
    const opacity   = o.opacity   ?? 0.55;
    const shininess = o.shininess ?? 80;
    const specular  = o.specular  ?? 0xffffff;

    // reutilize the geometry and material if possible (to save memory)
    if (!MyBubble._geom || MyBubble._geom.parameters?.rad !== radius || MyBubble._geom.parameters?.seg !== segments) {
      const g = new THREE.SphereGeometry(radius, segments, segments);
      g.parameters = { rad: radius, seg: segments };
      MyBubble._geom = g;
    }
    if (!MyBubble._mat) {
      MyBubble._mat = new THREE.MeshPhongMaterial({
        color,
        specular,
        shininess,
        transparent: true,
        opacity,
        reflectivity: 0.25
      });
    } else {
      MyBubble._mat = MyBubble._mat.clone();
      MyBubble._mat.color.set(color);
      MyBubble._mat.opacity = opacity;
      MyBubble._mat.shininess = shininess;
      MyBubble._mat.specular.set(specular);
    }

    const mesh = new THREE.Mesh(MyBubble._geom, MyBubble._mat);
    this.add(mesh);
  }

  setPos(x, y, z) { this.position.set(x, y, z); return this; }
}

export { MyBubble };
