import * as THREE from 'three';

// Simple simplex noise generator (self-contained, no external dependencies)
function SimplexNoise(seed = 12345) {
    const F2 = 0.5 * (Math.sqrt(3.0) - 1.0), G2 = (3.0 - Math.sqrt(3.0)) / 6.0;
    const grad3 = [ [1,1,0], [-1,1,0], [1,-1,0], [-1,-1,0], [1,0,1], [-1,0,1], [1,0,-1], [-1,0,-1], [0,1,1], [0,-1,1], [0,1,-1], [0,-1,-1] ];
    
    // Seeded random generator for deterministic noise
    const seededRandom = (function(s) {
        return function() {
            s = Math.sin(s) * 10000;
            return s - Math.floor(s);
        };
    })(seed);
    
    const p = [];
    for (let i=0; i < 256; i++) { p[i] = Math.floor(seededRandom()*256); }
    const perm = []; 
    for(let i=0; i<512; i++) { perm[i]=p[i & 255]; }
    this.noise = function(xin, yin) {
        let n0, n1, n2;
        const s = (xin + yin) * F2;
        const i = Math.floor(xin + s), j = Math.floor(yin + s);
        const t = (i + j) * G2;
        const X0 = i - t, Y0 = j - t;
        const x0 = xin - X0, y0 = yin - Y0;
        let i1, j1;
        if(x0>y0) { i1=1; j1=0; } else { i1=0; j1=1; }
        const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2;
        const x2 = x0 - 1.0 + 2.0 * G2, y2 = y0 - 1.0 + 2.0 * G2;
        const ii = i & 255, jj = j & 255;
        const gi0 = perm[ii+perm[jj]] % 12, gi1 = perm[ii+i1+perm[jj+j1]] % 12, gi2 = perm[ii+1+perm[jj+1]] % 12;
        let t0 = 0.5 - x0*x0-y0*y0;
        if(t0<0) n0 = 0.0; else { t0 *= t0; n0 = t0 * t0 * (grad3[gi0][0] * x0 + grad3[gi0][1] * y0); }
        let t1 = 0.5 - x1*x1-y1*y1;
        if(t1<0) n1 = 0.0; else { t1 *= t1; n1 = t1 * t1 * (grad3[gi1][0] * x1 + grad3[gi1][1] * y1); }
        let t2 = 0.5 - x2*x2-y2*y2;
        if(t2<0) n2 = 0.0; else { t2 *= t2; n2 = t2 * t2 * (grad3[gi2][0] * x2 + grad3[gi2][1] * y2); }
        return 70.0 * (n0 + n1 + n2);
    }
}

class MyHeightmapTerrain extends THREE.Object3D {
    constructor(opts = {}) {
        super();
        
        const width = opts.width ?? 24;          // world units
        const depth = opts.depth ?? 24;
        const segments = opts.segments ?? 64;    // subdivision
        const heightScale = opts.heightScale ?? 0.8;
        const seed = opts.seed ?? 12345;            // deterministic seed

        
        // Generate heightmap data
        const mapSize = 128;
        const heightmapData = new Float32Array(mapSize * mapSize);
        const simplex = new SimplexNoise(seed);
        
        for (let i = 0; i < mapSize * mapSize; i++) {
            const x = i % mapSize;
            const y = Math.floor(i / mapSize);
            
            // Multi-octave noise for natural terrain
            const amp1 = 0.5, freq1 = 64;
            const amp2 = 0.25, freq2 = 32;
            const amp3 = 0.125, freq3 = 16;
            const totalAmplitude = amp1 + amp2 + amp3;
            
            let noise = simplex.noise(x / (freq1 / 2), y / (freq1 / 2)) * amp1;
            noise += simplex.noise(x / (freq2 / 2), y / (freq2 / 2)) * amp2;
            noise += simplex.noise(x / (freq3 / 2), y / (freq3 / 2)) * amp3;
            
            const normalizedNoise = (noise / totalAmplitude) * 0.5 + 0.5;
            heightmapData[i] = normalizedNoise;
        }
        
        // Create plane geometry
        const geometry = new THREE.PlaneGeometry(width, depth, segments, segments);
        const positionAttribute = geometry.getAttribute('position');
        
        // Add vertex colors for height-based variation
        const colors = [];
        const colorLow = new THREE.Color(0xc2b280);
        const colorMid = new THREE.Color(0xd8c39c); 
        const colorHigh = new THREE.Color(0xf2e6b1);

        
        // Apply heightmap to vertices
        for (let i = 0; i < positionAttribute.count; i++) {
            const x = positionAttribute.getX(i);
            const y = positionAttribute.getY(i);
            
            // Map vertex position to heightmap texture coordinates
            const u = (x / width) + 0.5;
            const v = (y / depth) + 0.5;
            const tx = Math.floor(u * (mapSize - 1));
            const ty = Math.floor(v * (mapSize - 1));
            
            const heightValue = heightmapData[ty * mapSize + tx];
            positionAttribute.setZ(i, heightValue * heightScale);
            
            // Interpolate color based on height
            const t = heightValue; // 0 to 1
            const color = new THREE.Color();
            if (t < 0.5) {
                color.lerpColors(colorLow, colorMid, t * 2);
            } else {
                color.lerpColors(colorMid, colorHigh, (t - 0.5) * 2);
            }
            colors.push(color.r, color.g, color.b);
        }
        
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geometry.computeVertexNormals();
        
        // Material with seafloor-like appearance (enable vertex colors)
        const material = new THREE.MeshStandardMaterial({ 
            vertexColors: true,
            metalness: 0.1,
            roughness: 0.9
        });

        // optional bump map (grayscale height texture) - user can provide pw2/textures/terrain_bump.jpeg
        const bumpFile = opts.bumpMap || 'textures/terrain_bump.jpeg';
        const bumpScale = opts.bumpScale !== undefined ? opts.bumpScale : 0.12;
        try {
            const loader = new THREE.TextureLoader();
            const bumpTex = loader.load(bumpFile, (tex) => {
                tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
                // tile bump map a bit more than vertex colors for fine detail
                tex.repeat.set(6, 6);
                tex.encoding = THREE.LinearEncoding;
                // conservative anisotropy value; if you want, replace with renderer.capabilities.getMaxAnisotropy()
                tex.anisotropy = 4;
                material.bumpMap = tex;
                material.bumpScale = bumpScale;
                material.needsUpdate = true;
            });
        } catch (e) {
            // if loading fails, just continue without bump map
            // console.warn can be enabled for debugging
            // console.warn('Failed to load bump map', e);
        }
        
        const mesh = new THREE.Mesh(geometry, material);
        mesh.rotation.x = -Math.PI / 2; // horizontal
        mesh.receiveShadow = true;
        this.add(mesh);
        
        this._mesh = mesh;
        this._heightmapData = heightmapData;
        this._mapSize = mapSize;
        this._width = width;
        this._depth = depth;
        this._heightScale = heightScale;
    }
    
    // Helper to get height at a world position (useful for placing objects)
    getHeightAt(worldX, worldZ) {
        const u = (worldX / this._width) + 0.5;
        const v = (worldZ / this._depth) + 0.5;
        
        if (u < 0 || u > 1 || v < 0 || v > 1) return 0;
        
        const tx = Math.floor(u * (this._mapSize - 1));
        const ty = Math.floor(v * (this._mapSize - 1));
        
        return this._heightmapData[ty * this._mapSize + tx] * this._heightScale;
    }
}

export { MyHeightmapTerrain };
