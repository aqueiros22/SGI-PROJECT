import * as THREE from 'three';

/**
 * MySandPuff - Sand particle puff effect spawned on terrain clicks
 */
class MySandPuff extends THREE.Group {
    constructor(position, opts = {}) {
        super();
        this.particleCount = opts.particleCount || 80;
        this.lifetime = opts.lifetime || 3.0; // seconds
        this.spawnRadius = opts.spawnRadius || 0.45;
        this.initialSpeed = opts.initialSpeed || 0.6;
        this.gravity = opts.gravity || -0.25;
        this.drag = opts.drag || 2.8; 
        this.turbulenceAmp = opts.turbulenceAmp || 0.35;
        this.turbulenceFreq = opts.turbulenceFreq || 0.8;
        this.particleSize = opts.particleSize || 0.025;
        this.color = opts.color || 0xE7D8B3;
        
        this.position.copy(position);
        this.age = 0;
        this.isDead = false;

        // Create particle geometry and material
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(this.particleCount * 3);
        const velocities = [];
        const lifetimes = [];
        const sizes = new Float32Array(this.particleCount);
        const noiseDirs = new Float32Array(this.particleCount * 3);
        const noisePhases = new Float32Array(this.particleCount);

        for (let i = 0; i < this.particleCount; i++) {
            // Initial position with slight random offset
            positions[i * 3] = (Math.random() - 0.5) * this.spawnRadius;
            positions[i * 3 + 1] = 0;
            positions[i * 3 + 2] = (Math.random() - 0.5) * this.spawnRadius;

            // Hemisphere velocity distribution
            const theta = Math.random() * Math.PI * 2; // Azimuthal angle
            const phi = Math.random() * Math.PI * 0.5; // Polar angle (0 to PI/2 for hemisphere)
            
            // Add noise to the angles
            const noiseTheta = (Math.random() - 0.5) * 0.3;
            const noisePhi = (Math.random() - 0.5) * 0.3;
            
            const adjustedTheta = theta + noiseTheta;
            const adjustedPhi = Math.max(0, Math.min(Math.PI * 0.5, phi + noisePhi));
            
            // Convert to cartesian velocity
            const speedVariation = this.initialSpeed * (0.7 + Math.random() * 0.6);
            const vx = speedVariation * Math.sin(adjustedPhi) * Math.cos(adjustedTheta);
            const vy = speedVariation * Math.cos(adjustedPhi); // Upward component
            const vz = speedVariation * Math.sin(adjustedPhi) * Math.sin(adjustedTheta);
            
            velocities.push(new THREE.Vector3(vx, vy, vz));
            
            // Random lifetime variation
            lifetimes.push(this.lifetime * (0.8 + Math.random() * 0.4));
            
            // Random size variation
            sizes[i] = this.particleSize * (0.6 + Math.random() * 0.8);

            // Per-particle turbulence drift direction (unit-ish) and phase
            const ndx = (Math.random() - 0.5);
            const ndz = (Math.random() - 0.5);
            const ndy = 0.15 * Math.random();
            const len = Math.max(0.0001, Math.sqrt(ndx*ndx + ndy*ndy + ndz*ndz));
            noiseDirs[i * 3] = ndx / len;
            noiseDirs[i * 3 + 1] = ndy / len;
            noiseDirs[i * 3 + 2] = ndz / len;
            noisePhases[i] = Math.random() * Math.PI * 2;
        }

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
        // Store turbulence arrays for update
        this.noiseDirs = noiseDirs;
        this.noisePhases = noisePhases;

        // Create point material for sand particles
        const material = new THREE.PointsMaterial({
            color: this.color,
            size: this.particleSize,
            sizeAttenuation: true,
            transparent: true,
            opacity: 0.9,
            depthWrite: false,
            depthTest: true,
            blending: THREE.NormalBlending,
            fog: true
        });

        this.particles = new THREE.Points(geometry, material);
        this.add(this.particles);

        this.velocities = velocities;
        this.lifetimes = lifetimes;
        this.initialPositions = new Float32Array(positions);
    }

    update(deltaTime) {
        if (this.isDead) return;

        this.age += deltaTime;

        const positions = this.particles.geometry.attributes.position.array;
        let allDead = true;

        // Smooth global size evolution: gentle growth then fade
        const lifeNorm = Math.min(1, this.age / this.lifetime);
        const easeInOut = (x) => (x < 0.5 ? 2*x*x : -1 + (4 - 2*x) * x);
        const sizeScale = 1.0 + 0.5 * easeInOut(Math.min(1, lifeNorm * 1.2));
        if (this.particles.material) this.particles.material.size = this.particleSize * sizeScale;

        for (let i = 0; i < this.particleCount; i++) {
            const particleLifetime = this.lifetimes[i];
            
            if (this.age < particleLifetime) {
                allDead = false;
                
                // Get velocity
                const vel = this.velocities[i];
                
                // Apply gravity
                vel.y += this.gravity * deltaTime;

                // Apply water drag (exponential damping)
                const dragFactor = Math.max(0, 1 - this.drag * deltaTime);
                vel.multiplyScalar(dragFactor);

                // Turbulence drift
                const ndx = this.noiseDirs[i * 3];
                const ndy = this.noiseDirs[i * 3 + 1];
                const ndz = this.noiseDirs[i * 3 + 2];
                const phase = this.noisePhases[i];
                const turb = this.turbulenceAmp * Math.sin((this.age + phase) * this.turbulenceFreq);
                const dx = ndx * turb * deltaTime;
                const dy = ndy * turb * deltaTime;
                const dz = ndz * turb * deltaTime;
                
                // Update position (parabolic motion)
                positions[i * 3] += vel.x * deltaTime + dx;
                positions[i * 3 + 1] += vel.y * deltaTime + dy;
                positions[i * 3 + 2] += vel.z * deltaTime + dz;
                
                // Stop at ground level
                if (positions[i * 3 + 1] < 0) {
                    positions[i * 3 + 1] = 0;
                    vel.y = 0;
                    // Extra ground damping for settling (more gentle)
                    vel.x *= 0.2;
                    vel.z *= 0.2;
                }
                
                // Fade out based on lifetime progress
                const lifeProgress = this.age / particleLifetime;
                const fadeStart = 0.8; // Fade much later for underwater lingering
                
                if (lifeProgress > fadeStart) {
                    const fadeFactor = 1.0 - ((lifeProgress - fadeStart) / (1.0 - fadeStart));
                    // Update opacity in material (affects all particles, but individual timing makes it look varied)
                    if (this.particles.material) {
                        this.particles.material.opacity = Math.max(0, fadeFactor * 0.85);
                    }
                }
            } else {
                // Particle is dead - move it far away or set alpha to 0
                positions[i * 3 + 1] = -1000;
            }
        }

        this.particles.geometry.attributes.position.needsUpdate = true;

        // Mark system as dead when all particles are done
        if (allDead || this.age > this.lifetime * 1.8) {
            this.isDead = true;
        }
    }

    dispose() {
        if (this.particles) {
            if (this.particles.geometry) this.particles.geometry.dispose();
            if (this.particles.material) this.particles.material.dispose();
        }
    }
}

export { MySandPuff };
