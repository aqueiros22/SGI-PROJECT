// ...existing code...
import * as THREE from 'three';

class MyFlowers extends THREE.Object3D {
    /**
     * options:
     *  - count: número de folhas/planos (default 5)
     *  - size: { w, h } dimensão de cada plano (default {1,2})
     *  - area: { x, y, z } raio de distribuição (default {1,0.5,1})
     *  - texturePath: caminho da textura (default 'textures/ramo.jpg')
     */
    constructor(options = {}) {
        super();
        this.count = options.count || 5;
        this.size = options.size || { w: 1, h: 2 };
        this.area = options.area || { x: 1, y: 0.5, z: 1 };
        this.texturePath = options.texturePath || 'textures/ramo.png';
        this.flowers = [];
        this._loadAndCreate();
    }

    _loadAndCreate() {
        const loader = new THREE.TextureLoader();
        loader.load(
            this.texturePath,
            (texture) => {
                // ajustes úteis
                texture.encoding = THREE.sRGBEncoding;
                texture.transparent = true;
                texture.flipY = false;
                texture.needsUpdate = true;

                const material = new THREE.MeshBasicMaterial({
                    map: texture,
                    transparent: true,
                    side: THREE.DoubleSide,
                    alphaTest: 0.5, // corta pixéis quase transparentes para evitar bordas
                });

                   const startAngle = Math.PI / 6; // 45°
                for (let i = 0; i < 4; i++) {
                    const geom = new THREE.PlaneGeometry(this.size.w, this.size.h);
                    const mesh = new THREE.Mesh(geom, material);

                    // manter todos os centros no mesmo ponto
                    mesh.position.set(0, 0, 0);

                    // rotacionar em Y: 45°, 135°, 225°, 315°
                    mesh.rotation.y = startAngle + i * (Math.PI / 2);

                    // pequeno tilt vertical opcional (naturalidade)
                    mesh.rotation.x = (Math.random() - 0.5) * 0.08;

                    mesh.rotation.z = Math.PI;

                    this.add(mesh);
                    this.flowers.push(mesh);
                }
            },
            undefined,
            (err) => {
                console.error('Failed loading texture', this.texturePath, err);
            }
        );
    }
}

export { MyFlowers };