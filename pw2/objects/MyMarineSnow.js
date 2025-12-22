import * as THREE from 'three';

// Marine Snow: slow-falling organic particles with gentle horizontal meandering
class MyMarineSnow extends THREE.Group {
    constructor(opts = {}) {
        super();

        this.count = opts.count ?? 1000;
        this.areaX = opts.areaX ?? 120; // width of region in X
        this.areaZ = opts.areaZ ?? 120; // width of region in Z
        this.topY = opts.topY ?? 35;    // spawn ceiling
        this.bottomY = opts.bottomY ?? 0; // seabed level to recycle

        this.minFall = opts.minFall ?? 0.02; // units/sec
        this.maxFall = opts.maxFall ?? 0.12; // units/sec
        this.meanderAmp = opts.meanderAmp ?? 0.04; // horizontal meander strength
        this.meanderFreq = opts.meanderFreq ?? 0.3; // Hz
        this.wind = opts.wind ?? new THREE.Vector2(0.01, 0.0); // constant horizontal drift (x,z)

        this.size = opts.size ?? 0.025;
        this.color = opts.color ?? 0xEEF2F5; // soft off-white

        // Buffers
        const positions = new Float32Array(this.count * 3);
        this.speeds = new Float32Array(this.count); // downward speed per particle
        this.dirs = new Float32Array(this.count * 2); // meander direction (nx, nz)
        this.phases = new Float32Array(this.count); // phase for meander

        // Init positions and per-particle params
        for (let i = 0; i < this.count; i++) {
            const ix = i * 3;
            positions[ix] = (Math.random() - 0.5) * this.areaX;
            positions[ix + 1] = this.bottomY + Math.random() * (this.topY - this.bottomY);
            positions[ix + 2] = (Math.random() - 0.5) * this.areaZ;

            this.speeds[i] = this.minFall + Math.random() * (this.maxFall - this.minFall);

            // random 2D direction
            const ang = Math.random() * Math.PI * 2;
            this.dirs[i * 2] = Math.cos(ang);
            this.dirs[i * 2 + 1] = Math.sin(ang);
            this.phases[i] = Math.random() * Math.PI * 2;
        }

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

        const material = new THREE.PointsMaterial({
            color: this.color,
            size: this.size,
            sizeAttenuation: true,
            transparent: true,
            opacity: 0.95,
            depthWrite: false,
            depthTest: true,
            fog: false,
            blending: THREE.NormalBlending,
            toneMapped: false
        });

        this.points = new THREE.Points(geometry, material);
        this.add(this.points);

        this._time = 0;
    }

    update(deltaTime) {
        if (!this.points) return;
        this._time += Math.max(0, deltaTime);

        const pos = this.points.geometry.attributes.position.array;
        const t = this._time;
        const twoPi = Math.PI * 2;

        for (let i = 0; i < this.count; i++) {
            const ix = i * 3;

            // vertical fall
            pos[ix + 1] -= this.speeds[i] * deltaTime;

            // horizontal meander + light wind
            const nx = this.dirs[i * 2];
            const nz = this.dirs[i * 2 + 1];
            const ph = this.phases[i];
            const m = this.meanderAmp * Math.sin(twoPi * this.meanderFreq * t + ph);
            pos[ix] += (nx * m + this.wind.x) * deltaTime;
            pos[ix + 2] += (nz * m + this.wind.y) * deltaTime;

            // Wrap X/Z horizontally to keep density stable
            if (pos[ix] < -this.areaX * 0.5) pos[ix] += this.areaX;
            else if (pos[ix] > this.areaX * 0.5) pos[ix] -= this.areaX;
            if (pos[ix + 2] < -this.areaZ * 0.5) pos[ix + 2] += this.areaZ;
            else if (pos[ix + 2] > this.areaZ * 0.5) pos[ix + 2] -= this.areaZ;

            // Recycle at seabed
            if (pos[ix + 1] <= this.bottomY) {
                pos[ix] = (Math.random() - 0.5) * this.areaX;
                pos[ix + 1] = this.topY + Math.random();
                pos[ix + 2] = (Math.random() - 0.5) * this.areaZ;

                // New personal params for variation
                this.speeds[i] = this.minFall + Math.random() * (this.maxFall - this.minFall);
                const ang = Math.random() * Math.PI * 2;
                this.dirs[i * 2] = Math.cos(ang);
                this.dirs[i * 2 + 1] = Math.sin(ang);
                this.phases[i] = Math.random() * Math.PI * 2;
            }
        }

        this.points.geometry.attributes.position.needsUpdate = true;
    }
}

export { MyMarineSnow };
