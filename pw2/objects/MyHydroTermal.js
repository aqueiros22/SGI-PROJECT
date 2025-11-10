import * as THREE from 'three';

class MyHydroTermal extends THREE.Object3D {
	/**
	 * Create a small hydrothermal vent model (mound, rim and some rocks).
	 * @param {object} o
	 * @param {number} o.scale - overall scale (default 1)
	 * @param {number} o.moundHeight - mound height (default 0.5)
	 * @param {number} o.moundRadius - mound base radius (default 0.6)
	 * @param {number} o.rockCount - number of surrounding rocks (default 6)
	 * @param {number} o.color - base color (hex) default 0x443322
	 */
	constructor(o = {}) {
		super();
		const scale = o.scale ?? 1.0;
		const moundH = o.moundHeight ?? 0.5;
		const moundR = o.moundRadius ?? 0.6;
		const rockCount = o.rockCount ?? 6;
		const color = o.color ?? 0x443322;

		// Mound: a slightly tapered cylinder (wider base)
		const moundMat = new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0.0 });
		const moundGeo = new THREE.CylinderGeometry(moundR * 0.4 * scale, moundR * scale, moundH * scale, 20, 1);
		const mound = new THREE.Mesh(moundGeo, moundMat);
		mound.rotation.x = Math.PI; // flip so top is slightly concave visually
		mound.receiveShadow = true;
		mound.castShadow = false;
		this.add(mound);

		// Rim / vent opening: torus sitting on top
		const rimMat = new THREE.MeshStandardMaterial({ color: 0x2b2b2b, roughness: 0.7 });
		const rimGeo = new THREE.TorusGeometry(moundR * 0.18 * scale, moundR * 0.06 * scale, 8, 24);
		const rim = new THREE.Mesh(rimGeo, rimMat);
		rim.rotation.x = Math.PI / 2;
		rim.position.y = (moundH * scale) * 0.45;
		rim.receiveShadow = true;
		this.add(rim);

		// Inner dark disk (opening)
		const holeGeo = new THREE.CircleGeometry(moundR * 0.14 * scale, 16);
		const holeMat = new THREE.MeshStandardMaterial({ color: 0x0b0b0b, roughness: 1.0, metalness: 0.0 });
		const hole = new THREE.Mesh(holeGeo, holeMat);
		hole.rotation.x = -Math.PI / 2;
		hole.position.y = (moundH * scale) * 0.455;
		this.add(hole);

		// Scattered rocks around the base
		const rockMat = new THREE.MeshStandardMaterial({ color: 0x332922, roughness: 0.95 });
		const rockGeo = new THREE.DodecahedronGeometry(0.08 * scale);
		for (let i = 0; i < rockCount; i++) {
			const r = rockGeo.clone();
			const rock = new THREE.Mesh(r, rockMat);
			const a = Math.random() * Math.PI * 2;
			const radius = moundR * (0.6 + Math.random() * 0.6) * scale;
			rock.position.set(Math.cos(a) * radius, -0.02 * scale, Math.sin(a) * radius);
			rock.rotation.set(Math.random() * 1, Math.random() * 1, Math.random() * 1);
			rock.scale.multiplyScalar(0.6 + Math.random() * 1.2);
			rock.castShadow = false;
			rock.receiveShadow = true;
			this.add(rock);
		}

		// subtle bobbing animation parameter
		this._time = 0;
		this._bobbing = true;
		this.scale.setScalar(scale);
	}

	// optional update to animate the vent slightly (call from scene update)
	update(dt = 0) {
		if (!this._bobbing || !dt) return;
		this._time += dt;
		const bob = Math.sin(this._time * 1.5) * 0.01;
		// apply a tiny vertical wobble to the rim/hole by adjusting children positions
		for (let i = 0; i < this.children.length; i++) {
			const c = this.children[i];
			// only modify rim and hole (approx index 1 and 2) but be safe and apply small offset to all
			c.position.y += bob * 0.4;
		}
	}

	setPos(x, y, z) { this.position.set(x, y, z); return this; }
}

export { MyHydroTermal };
