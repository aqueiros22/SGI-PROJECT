// pw2/objects/MyBubbleGroup.js
import * as THREE from 'three';
import { MyBubble } from './MyBubble.js';

class MyBubbleGroup extends THREE.Object3D {
  /**
   * @param {object} o
   * @param {number} o.count              - nº de bolhas (default 8)
   * @param {[number,number]} o.radiusRange - [min,max] raio (default [0.02,0.06])
   * @param {{x:number,y:number,z:number}} o.spread - meia-extensão do volume (default {x:0.2,y:0.5,z:0.2})
   * @param {number} o.minSeparation      - distância mínima entre centros (default 0.04)
   * @param {number} o.ascendSpeed        - vel. ascensão (unid/seg) para futuro (default 0.25)
   * @param {number} o.brightness         - 0..1 afeta specular/shine (default 0.6)
   * @param {number} o.opacity            - opacidade das bolhas (default 0.55)
   * @param {number} o.color              - cor base (default 0xaee9ff)
   */
  constructor(o = {}) {
    super();

    const count         = o.count         ?? 8;
    const radiusRange   = o.radiusRange   ?? [0.02, 0.06];
    const spread        = o.spread        ?? { x: 0.2, y: 0.5, z: 0.2 };
    const minSep        = o.minSeparation ?? 0.04;
    const ascendSpeed   = o.ascendSpeed   ?? 0.25;
    const brightness    = o.brightness    ?? 0.6;
    const baseOpacity   = o.opacity       ?? 0.55;
    const baseColor     = o.color         ?? 0xaee9ff;

    // material “partilhado” para grupo (eficiência)
    const mat = new THREE.MeshPhongMaterial({
      color: baseColor,
      specular: new THREE.Color().setScalar(brightness),
      shininess: 60 + 80 * brightness,
      transparent: true,
      opacity: baseOpacity,
      reflectivity: 0.25
    });

    const pts = [];
    const tryPlace = () => {
      for (let t = 0; t < 40; t++) {
        const x = (Math.random() * 2 - 1) * spread.x;
        const y = (Math.random() * 2 - 1) * spread.y;
        const z = (Math.random() * 2 - 1) * spread.z;
        let ok = true;
        for (const p of pts) {
          if (p.distanceToSquared(new THREE.Vector3(x, y, z)) < minSep * minSep) { ok = false; break; }
        }
        if (ok) return new THREE.Vector3(x, y, z);
      }
      return null;
    };

    // cria as bolhas
    for (let i = 0; i < count; i++) {
      const p = tryPlace();
      if (!p) continue;
      pts.push(p);

      // raio aleatório dentro do intervalo
      const r = THREE.MathUtils.lerp(radiusRange[0], radiusRange[1], Math.random());

      // cada bolha tem a sua própria malha mas reaproveita material
      const b = new MyBubble({ radius: r, opacity: baseOpacity, color: baseColor });
      // força uso do material do grupo 
      b.traverse(o => { if (o.isMesh) o.material = mat; });

      b.position.copy(p);
      this.add(b);
    }

    // guarda controlos para futuro (animação de subida, etc.)
    this._ascendSpeed = ascendSpeed;
    this._spread = spread;
    this._boundsTop = spread.y;
  }

  // chamada futura (podemos ligar isto no loop quando formos animar isto)
  update(dt = 0) {
    if (!dt) return;
    this.children.forEach(b => {
      b.position.y += this._ascendSpeed * dt;
      if (b.position.y > this._boundsTop) {
        b.position.y = -this._boundsTop; // reaparece em baixo pra reutilizar e isso
      }
    });
  }

  setPos(x, y, z) { this.position.set(x, y, z); return this; }
}

export { MyBubbleGroup };
