import * as THREE from 'three';
import { MyAxis } from './MyAxis.js';


import { MyFish } from './objects/MyFish.js';
import { MyBoat } from './objects/MyBoat.js';
import { MyStatue } from './objects/MyStatue.js';
import { MyFlock } from './objects/MyFlock.js';
import { MyHeightmapTerrain } from './objects/MyHeightmapTerrain.js';
import { MyRock } from './objects/MyRock.js';
import { MyCoral } from './objects/MyCoral.js';
import { MyCoral2 } from './objects/MyCoral2.js';
import { MySeaweed } from './objects/MySeaweed.js';
import { MyBubbleGroup } from './objects/MyBubbleGroup.js';
import { MySubmarine } from './objects/MySubmarine.js';
import { MyShark } from './objects/MyShark.js';
import { MyMarineSnow } from './objects/MyMarineSnow.js';
import { MySandPuff } from './objects/MySandPuff.js';


// --- BVH IMPORTS & SETUP ---
import { 
    MeshBVH, 
    acceleratedRaycast, 
    MeshBVHHelper, 
    computeBoundsTree, 
    disposeBoundsTree 
} from 'three-mesh-bvh';

import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';

// 2. Aplicar o patch ao BufferGeometry do Three.js
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;

// 3. Aplicar o patch ao Mesh para Raycasting acelerado
THREE.Mesh.prototype.raycast = acceleratedRaycast;

/**
 * This class contains the contents of our application
 */
class MyContents  {

    /**
       constructs the object
       @param {MyApp} app The application object
    */ 
    constructor(app) {
        this.app = app
        this.axis = null

        // polygon mode flag (GUI)
        this.wireframe = false

        // box related attributes
        this.boxMesh = null
        this.boxMeshSize = 1.0
        this.boxEnabled = true
        this.lastBoxEnabled = null
        this.boxDisplacement = new THREE.Vector3(0,2,0)

        // plane related attributes (keeping existing colors)
        this.diffusePlaneColor = "#00ffff"
        this.specularPlaneColor = "#777777"
        this.planeShininess = 30
        this.planeMaterial = new THREE.MeshPhongMaterial({ color: this.diffusePlaneColor, 
            specular: this.specularPlaneColor, emissive: "#000000", shininess: this.planeShininess })

        // scene graph groups
        this.terrainGroup = new THREE.Group()
        this.rocksGroup   = new THREE.Group()
        this.coralsGroup  = new THREE.Group()
        this.seaweedsGroup = new THREE.Group()
        this.bubblesGroup = new THREE.Group()
        this.fishGroup    = new THREE.Group()

        // global sway (wind/current) parameters controlled via GUI
        this.wind = {
            amp: 0.06,    // amplitude
            speed: 1.35,   // speed factor
            freq: 1.5,    // vertical frequency
            angleDeg: 45  // wind direction in degrees
        }

        // camera follow mode
        this.followSubmarine = true;

        // Video background control
        this.videoBackgroundEnabled = true;

        // Sand puffs control (GUI toggle)
        this.sandPuffsEnabled = true;

        // Marine snow control (GUI toggle)
        this.marineSnowEnabled = true;

        // Bubble LOD state (label only)
        this.bubbleLODEnabled = true;
        this.bubbleLODLabel = 'OFF';

        this._tmpVec3 = new THREE.Vector3();

        // HUD cache refs
        this._hud = { 
            el: null, speed: null, depth: null, heading: null,
            speedText: null, depthText: null, speedBar: null, 
            depthBar: null, rollPtr: null, warnDepth: null
        };

        this._depthRefY = null;
        this._depthStartAt = 100; 
        this._depthGaugeMax = 300; 
        this._rollVis = 0;        
        this._prevHeading = null;
        
        // flock animation and UI-tweakable params (used by GUI)
        this.flockCenter = { x: 0.0, y: 5.0, z: 0.0 };
        this.flockParams = { spread: 2.2, avoidRadius: 10, panicFactor: 10.0 };
        this.flockAnim = { enabled: false, radius: 2.5, speed: 0.25, vAmp: 0.6 };
        
        // Fish noise parameters
        this.fishNoiseParams = { enabled: true, scale: 3.0, amp: 1.0, speed: 0.15 };

        this.useBVH = false; // Controlled by GUI
        this.showBVHHelper = false; // Controlled by GUI
        this.bvhHelper = null;
        this.submarineHelpers = []; 
        this.colliderMesh = null; // The merged mesh for flock collision

        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2();
        this.lastPickedObj = null;
        this.lastPickedColorHex = null;

        this.sandPuffs = []; // Active sand puff particle systems

        this.marineSnow = null; // Continuous falling particles

        // Sky dome de vídeo (esfera invertida)
        this.videoSkySphere = null;
    }

    // Apply current fish noise params to all fish materials in the scene
    applyFishNoiseParams() {
        const p = this.fishNoiseParams || { enabled: false, scale: 1.5, amp: 0.0, speed: 0.0 };
        this.fishGroup.traverse(o => {
            if (!o) return;
            const mat = (o.body && o.body.material) ? o.body.material : null;
            if (!mat) return;
            mat.userData = mat.userData || {};
            mat.userData.uNoiseScale = mat.userData.uNoiseScale || { value: p.scale };
            mat.userData.uNoiseAmp = mat.userData.uNoiseAmp || { value: (p.enabled ? p.amp : 0.0) };
            mat.userData.uNoiseSpeed = mat.userData.uNoiseSpeed || { value: p.speed };
            mat.userData.uNoiseScale.value = p.scale;
            mat.userData.uNoiseAmp.value = (p.enabled ? p.amp : 0.0);
            mat.userData.uNoiseSpeed.value = p.speed;
        });
    }

  
    rebuildRocks() {
        while (this.rocksGroup.children.length) {
            this.rocksGroup.remove(this.rocksGroup.children[0]);
        }
        const rp = this.rockParams || {};
        const makeOpts = (size) => ({
            size: size, detail: rp.detail || 1, irregularity: 0.25,
            color: 0x777777, uvRepeat: rp.uvRepeat || 2,
            bumpMap: rp.bumpMap || null, bumpScale: rp.bumpScale,
            displacementMap: rp.useDisplacement ? (rp.displacementMap || null) : null,
            displacementScale: rp.displacementScale
        });

        const r1 = new MyRock(makeOpts(0.8)); r1.position.set(-2.8, 2.3, -1.2);
        const r2 = new MyRock(makeOpts(0.6)); r2.position.set(1.5, 2, 0.5);
        const r3 = new MyRock(makeOpts(1.1)); r3.position.set(3.0, 2.3, -2.0);
        const r4 = new MyRock(makeOpts(0.7)); r4.position.set(-4.0, 2.4, 2.5);
        const r5 = new MyRock(makeOpts(0.9)); r5.position.set(10, 1.8, -1.6);
        const r6 = new MyRock(makeOpts(0.5)); r6.position.set(6, 1.4, 3.0);
        const r7 = new MyRock(makeOpts(0.75)); r7.position.set(-2, 1.3, 5.0);
        const r8 = new MyRock(makeOpts(0.65)); r8.position.set(-10, 2.1, 10);
        const r9 = new MyRock(makeOpts(0.85)); r9.position.set(-6.0, 2, -2.5);
        // Enable shadows for rocks
        [r1, r2, r3, r4, r5, r6, r7, r8, r9].forEach(rock => {
            rock.traverse(child => {
                if (child.isMesh) {
                    child.castShadow = true;
                    child.receiveShadow = true;
                }
            });
        });
        this.rocksGroup.add(r1, r2, r3, r4, r5, r6, r7, r8, r9);
    }

    // Set up a looping video texture as the scene background
    setupVideoBackground(url = 'textures/ocean_bg.mp4') {
        if (typeof document === 'undefined') return;
        try {
            console.log('Setting up video background from:', url);
            const video = document.createElement('video');
            video.src = url;
            video.loop = true;
            video.muted = true;
            video.playsInline = true;
            video.preload = 'auto';
            video.crossOrigin = 'anonymous';
            
            video.addEventListener('loadeddata', () => {
                console.log('Video loaded successfully, dimensions:', video.videoWidth, 'x', video.videoHeight);
            });
            video.addEventListener('error', (e) => {
                console.error('Video failed to load:', e, video.error);
            });
            
  
            video.playbackRate = 2;

            video.play().catch((err) => {
                console.warn('Autoplay blocked; click to start video.', err);
            });

            const tex = new THREE.VideoTexture(video);
            if (THREE.SRGBColorSpace) {
                tex.colorSpace = THREE.SRGBColorSpace;
            } else if (THREE.sRGBEncoding) {
                tex.encoding = THREE.sRGBEncoding;
            }
            tex.minFilter = THREE.LinearFilter;
            tex.magFilter = THREE.LinearFilter;
            tex.generateMipmaps = false;

      

            // Guardar referência à textura de vídeo
            this.videoBackground = { video, texture: tex };

            // Criar uma esfera grande invertida (sky dome) com o vídeo
            const radius = 20;
            const skyGeo = new THREE.SphereGeometry(radius, 64, 64);
            const skyMat = new THREE.MeshBasicMaterial({
                map: tex,
                side: THREE.BackSide,
                // não sofre com fog nem tone mapping, fica mais "vivo"
                fog: false,
                toneMapped: false
            });
            const skySphere = new THREE.Mesh(skyGeo, skyMat);
            skySphere.name = 'VideoSkySphere';
            this.app.scene.add(skySphere);
            this.videoSkySphere = skySphere;

            console.log('Video sky sphere created with ocean background');
        } catch (e) {
            console.error('Video background setup failed:', e);
        }
    }

    setVideoBackgroundEnabled(enabled) {
        this.videoBackgroundEnabled = enabled;
        if (!enabled) {
            // Disable: set to dark color
            this.app.scene.background = new THREE.Color(0x101010);
            if (this.videoSkySphere) this.videoSkySphere.visible = false;
        } else {
            // Enable: mostrar a esfera de vídeo
            if (this.videoSkySphere) this.videoSkySphere.visible = true;
        }
    }

    setWireframe(flag) {
        this.wireframe = flag
        this.app.scene.traverse(obj => {
            if (obj.isMesh && obj.material) obj.material.wireframe = flag
        })
    }

    buildBox() {    
        let boxMaterial = new THREE.MeshPhongMaterial({ color: "#ffff77", specular: "#000000", emissive: "#000000", shininess: 90 })
        let box = new THREE.BoxGeometry( this.boxMeshSize,  this.boxMeshSize,  this.boxMeshSize );
        this.boxMesh = new THREE.Mesh( box, boxMaterial );
        this.boxMesh.rotation.x = -Math.PI / 2;
        this.boxMesh.position.y = this.boxDisplacement.y;
    }

    //  seafloor scene
    buildSeafloor() {
        let maxAniso = 1;
        try { if (this.app.renderer.capabilities) maxAniso = this.app.renderer.capabilities.getMaxAnisotropy(); } catch(e){}

        // heightmap terrain (apply renderer anisotropy to bump texture)
        const terrain = new MyHeightmapTerrain({ width: 50, depth: 50, segments: 100, heightScale: 3, seed: 12345, anisotropy: maxAniso});
        terrain.position.set(0, 0, 0);
        terrain.traverse(child => { if (child.isMesh) child.receiveShadow = true; });
        this.terrainGroup.add(terrain);
        this.terrain = terrain;

        // Rocks
        if (!this.rockParams) {
            this.rockParams = { useDisplacement: true, bumpMap: 'textures/rock_bump.png', displacementMap: 'textures/rock_disp.png', bumpScale: 0.1, displacementScale: 0.0005, detail: 1, uvRepeat: 2 };
        }
        this.rebuildRocks();

        // Corals
        const c1 = new MyCoral({ iterations: 6, length: 0.15, angle: Math.PI/8 }); c1.position.set(-3.0, 1.5, 2.0);
        const c2 = new MyCoral({ iterations: 5, length: 0.12, angle: Math.PI/8 }); c2.position.set(0.5, 1.3, 1.5);
        const c3 = new MyCoral({ iterations: 4, length: 0.2, angle: Math.PI/8 }); c3.position.set(2.5, 1.3, -3.5);
        const c4 = new MyCoral({ iterations: 6, length: 0.1, angle: Math.PI/8 }); c4.position.set(4.0, 0.8, 2.5);
        const c5 = new MyCoral2(); c5.position.set(-4, 1, -5.5);
        const c6 = new MyCoral2(); c6.position.set(3.0, 1.2, 6);
        const c7 = new MyCoral({ iterations: 6, length: 0.18, angle: Math.PI/8 }); c7.position.set(6, 0.8, 9);
        const c8 = new MyCoral({ iterations: 6, length: 0.24, angle: Math.PI/8 }); c8.position.set(5, 0.8, -5);

        // Enable shadows for corals
        [c1, c2, c3, c4, c5, c6, c7, c8].forEach(coral => {
            coral.traverse(child => {
                if (child.isMesh) {
                    child.castShadow = true;
                    child.receiveShadow = true;
                }
            });
        });
        this.coralsGroup.add(c1, c2, c3, c4, c5, c6, c7, c8);

        // Seaweeds
        const s1 = new MySeaweed({ iterations: 7, length: 0.4 }); s1.position.set(-1.0, 1.2, 1.8);
        const s2 = new MySeaweed({ iterations: 8, length: 0.5 }); s2.position.set(1.8, 1.0, -1);
        const s3 = new MySeaweed({ iterations: 6, length: 0.6 }); s3.position.set(-1, 1.1, -0.8);
        const s4 = new MySeaweed({ iterations: 10, length: 0.3 }); s4.position.set(3.5, 0.9, 1.2);
        const s5 = new MySeaweed({ iterations: 13, length: 0.4 }); s5.position.set(0.0, 1.3, -2.0);
        const s6 = new MySeaweed({ iterations: 9, length: 0.5 }); s6.position.set(-3.5, 1.0, 0.5);
        const s7 = new MySeaweed({ iterations: 5, length: 0.5 }); s7.position.set(-6, 1.2, 7);
        const s8 = new MySeaweed({ iterations: 7, length: 0.4 }); s8.position.set(-5, 1.1, 5.0);
        const s9 = new MySeaweed({ iterations: 8, length: 0.6 }); s9.position.set(5, 0.9, 7);
        const s10 = new MySeaweed({ iterations: 6, length: 0.5 }); s10.position.set(-4.0, 1.0, 2.0);
        // Enable shadows for seaweeds
        [s1, s2, s3, s4, s5, s6, s7, s8, s9, s10].forEach(seaweed => {
            seaweed.traverse(child => {
                if (child.isMesh) {
                    child.castShadow = true;
                    child.receiveShadow = true;
                }
            });
        });
        this.seaweedsGroup.add(s1, s2, s3, s4, s5, s6, s7, s8, s9, s10);

        // Bubbles
        const b1 = new MyBubbleGroup({ count: 12, radiusRange: [0.02, 0.05], spread: { x: 0.18, y: 0.6, z: 0.18 }, minSeparation: 0.035, brightness: 0.7, opacity: 0.5 }); b1.position.set(-0.5, 1.5, 1.2);
        const b2 = new MyBubbleGroup({ count: 9, radiusRange: [0.02, 0.05], spread: { x: 0.15, y: 0.5, z: 0.15 }, minSeparation: 0.03, brightness: 0.65, opacity: 0.55 }); b2.position.set(2.0, 1.5, -0.8);
        const b3 = new MyBubbleGroup({ count: 20, radiusRange: [0.015, 0.04], spread: { x: 0.2, y: 0.7, z: 0.2 }, minSeparation: 0.025, brightness: 0.6, opacity: 0.6 }); b3.position.set(0.0, 1.5, 0.0);
        const b4 = new MyBubbleGroup({ count: 15, radiusRange: [0.02, 0.06], spread: { x: 0.1, y: 0.3, z: 0.1 }, minSeparation: 0.05, brightness: 0.5, opacity: 0.4 }); b4.position.set(-2, 1.5, -3.0);
        this.bubblesGroup.add(b1, b2, b3, b4);

        // We collect geometries to merge into one big collider for the flock
        const geometriesToMerge = [];

        // Helper to process groups
        const processGroup = (group) => {
            group.traverse(child => {
                if (child.isMesh && child.geometry) {
                    if (!child.geometry.boundsTree) child.geometry.computeBoundsTree();
                    const cloneGeo = child.geometry.clone();
                    cloneGeo.applyMatrix4(child.matrixWorld);
                    geometriesToMerge.push(cloneGeo);
                }
            });
        };

        // Update matrices first to ensure world transforms are correct
        this.rocksGroup.updateMatrixWorld(true);
        this.coralsGroup.updateMatrixWorld(true);
        this.seaweedsGroup.updateMatrixWorld(true);

        processGroup(this.rocksGroup);
        processGroup(this.coralsGroup);
        processGroup(this.seaweedsGroup);

        // Create the Static World Collider Mesh
        if (geometriesToMerge.length > 0) {
            const mergedGeo = BufferGeometryUtils.mergeGeometries(geometriesToMerge);
            mergedGeo.computeBoundsTree(); // Computed ONCE for the whole static scene
            
            // Invisible mesh used for calculations
            this.colliderMesh = new THREE.Mesh(mergedGeo, new THREE.MeshBasicMaterial({ visible: false, wireframe: true }));
            this.app.scene.add(this.colliderMesh);
        }

        // Submarine setup
        const submarine = new MySubmarine();
        submarine.position.set(0, 5, 10);
        submarine.terrain = this.terrain; // Assign terrain reference for floor collision
        // Enable shadows and BVH for submarine
        submarine.traverse(c => {
            if(c.isMesh) {
                c.castShadow = true;
                c.receiveShadow = true;
                if(c.geometry && !c.geometry.boundsTree) c.geometry.computeBoundsTree();
            }
        });
        this.app.scene.add(submarine);
        this.submarine = submarine;

        // --- FLOCK SETUP ---
        const now = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
        
        // Path generator function
        function generatePath(center, radius, points = 8, duration = 8, height = 0.6) {
            const keyframes = [];
            const rippleFreq = 3;
            const radialAmp = Math.min(0.2, radius * 0.15);
            for (let i = 0; i < points; i++) {
                const a = (i / points) * Math.PI * 2;
                const r = radius + radialAmp * Math.sin(rippleFreq * a);
                const x = center.x + Math.cos(a) * r;
                const z = center.z + Math.sin(a) * r;
                const y = center.y + Math.sin(a * 2) * height * 0.25;
                const t = (i / points) * duration;
                keyframes.push({ time: t, pos: [x, y, z] });
            }
            keyframes.push({ time: duration, pos: keyframes[0].pos });
            return keyframes;
        }

        // Path generator for shark 
        function generateSharkPath(center, radius, points, duration, height) {
            const keyframes = [];
            for (let i = 0; i <= points; i++) {
                const tNorm = i / points;
                const theta = tNorm * Math.PI * 2;
                const x = center.x + radius * Math.sin(theta);
                const z = center.z + (radius * 0.5) * Math.sin(theta * 2);
                const y = center.y + Math.sin(theta * 3) + height;
                const t = tNorm * duration;
                keyframes.push({ time: t, pos: [x, y, z] });
            }
            return keyframes;
        }

        // Create Flock
        this.flock = new MyFlock({ count: 50, center: new THREE.Vector3(0.5, 3.0, 0), spread: 2.2 });
        this.flock.avoidTarget = submarine;
        this.flock.avoidRadius = 10;
        this.flock.panicFactor = 10.0;
        this.flock.terrain = this.terrain; // Assign terrain reference for floor collision

        // Assign the BVH Collider to the flock
        if (this.colliderMesh) {
            this.flock.worldColliderMesh = this.colliderMesh;
        }

        // Also generate the "Old School" soft obstacles list for Brute Force mode fallback
        const softObstacles = [];
        const computeSphere = (obj) => {
            const box = new THREE.Box3();
            obj.traverse(c => {
                if(c.isMesh && c.geometry) {
                    c.geometry.computeBoundingBox();
                    const cb = c.geometry.boundingBox.clone();
                    c.updateMatrixWorld(true);
                    cb.applyMatrix4(c.matrixWorld);
                    box.union(cb);
                }
            });
            if(box.isEmpty()) return { center: obj.position.clone(), radius: 0.5 };
            const s = new THREE.Sphere(); box.getBoundingSphere(s);
            return { center: s.center, radius: s.radius };
        };

        [this.rocksGroup, this.coralsGroup, this.seaweedsGroup].forEach(g => {
            g.children.forEach(c => {
                 if(c.isObject3D) {
                     const b = computeSphere(c);
                     softObstacles.push({ position: b.center, radius: b.radius, object: c });
                 }
            });
        });
        this.flock.softObstacles = softObstacles; // For useBVH = false

        this.fishGroup.add(this.flock);

        // Path following fish
        for (let i = 0; i < 4; i++) {
            const center = new THREE.Vector3(1.0 + (i - 1.5) * 1.4, 3.5 + (Math.random() - 0.5) * 0.8, (i - 1.5) * 0.6);
            const path = generatePath(center, 0.9 + Math.random() * 0.6, 8, 8 + Math.random() * 4, 0.5);
            const bodyColor = Math.floor(Math.random() * 0xffffff);
            const finColor = Math.floor(Math.random() * 0xffffff);
            const fish = new MyFish(1.2, bodyColor, 0.6, finColor, 0.6);
            fish.setPath(path, true, now + Math.random() * 2);
            fish.rotation.y = (Math.random() - 0.5) * 0.5;
            this.fishGroup.add(fish);
        }
        try { this.applyFishNoiseParams(); } catch (e) {}

        // Add Shark
        const shark = new MyShark();
        const sharkPath = generateSharkPath(new THREE.Vector3(0, 3, 0), 10.0, 96, 40, 4);
        shark.setPath(sharkPath, true, now);
        this.app.scene.add(shark);
        this.shark = shark;

        // add boat wreck
        const boat = new MyBoat();
        boat.scale.set(5, 5, 5);
        boat.rotation.y = Math.PI/4;
        boat.position.set(10, 3.5, -4); 
        this.app.scene.add(boat);
        this.boat = boat;

        // add underwater statue
        const statue = new MyStatue();
        statue.scale.set(0.007, 0.007, 0.007);
        statue.position.set(-8, 1.5, 5);
        this.app.scene.add(statue);
        this.statue = statue;
        

        // Make flock panic-avoid both submarine and shark
        if (this.flock) {
            // Only use avoidTargets (same panic for both)
            this.flock.avoidTargets = [submarine, shark];
            this.flock.avoidRadius = 10;
            this.flock.panicFactor = 10;
        }
    }

    /**
     * initializes the contents
     */
    init() {
        if (this.axis === null) {
            this.axis = new MyAxis(this)
            this.app.scene.add(this.axis)
        }

        // === UNDERWATER LIGHTING SETUP ===
        
        // Main directional light simulating sun rays penetrating water (subtle blueish tone)
        const sunLight = new THREE.DirectionalLight(0x9dc5e0, 3.5); // Increased intensity
        sunLight.position.set(10, 30, 15);
        sunLight.castShadow = true;
        sunLight.shadow.mapSize.width = 2048;
        sunLight.shadow.mapSize.height = 2048;
        sunLight.shadow.camera.near = 0.5;
        sunLight.shadow.camera.far = 100;
        sunLight.shadow.camera.left = -50;
        sunLight.shadow.camera.right = 50;
        sunLight.shadow.camera.top = 50;
        sunLight.shadow.camera.bottom = -50;
        sunLight.shadow.bias = -0.0001; // Reduce shadow acne
        this.app.scene.add(sunLight);
        this.sunLight = sunLight;

        // Ambient light for underwater ambience (neutral with slight blue hint)
        const ambientLight = new THREE.AmbientLight(0x557799, 1.2); // Increased intensity
        this.app.scene.add(ambientLight);

        // Faint point light from above to add depth
        const topLight = new THREE.PointLight(0x99bbdd, 120, 80); // Increased intensity and range
        topLight.position.set(0, 25, 0);
        this.app.scene.add(topLight);

        // Optional hemisphere light for sky/ground color variation
        const hemiLight = new THREE.HemisphereLight(0x88b4d4, 0x445566, 0.8); // Increased intensity
        hemiLight.position.set(0, 20, 0);
        this.app.scene.add(hemiLight);

        this.boxMaterial = new THREE.MeshPhongMaterial({ color: "#ff0000"})
        this.box1 = new THREE.Mesh(new THREE.BoxGeometry(1,1,1), this.boxMaterial );
        this.group1 = new THREE.Group(); this.group1.add(this.box1);
        this.group2 = new THREE.Group(); this.group2.scale.set(1.5, 1.5, 1.5); this.group2.position.set(5.0,0.0,0.0); this.group2.add(this.group1);
        let cloned = this.group1.clone(); cloned.children[0].material = new THREE.MeshPhongMaterial({ color: "#00ff00"}); cloned.children[0].material.needsUpdate = true;

        this.app.scene.add(this.terrainGroup)
        this.app.scene.add(this.rocksGroup)
        this.app.scene.add(this.coralsGroup)
        this.app.scene.add(this.seaweedsGroup)
        this.app.scene.add(this.bubblesGroup)
        this.app.scene.add(this.fishGroup)

        // apply looping video background (place file at textures/ocean_bg.mp4)
        this.setupVideoBackground()

        this.buildSeafloor()

        // Marine snow across the scene (mais denso e vis eivel)
        this.marineSnow = new MyMarineSnow({
            count: 2200,
            areaX: 70,
            areaZ: 70,
            topY: 15,
            bottomY: 0.8,
            minFall: 0.015,
            maxFall: 0.08,
            meanderAmp: 0.05,
            meanderFreq: 0.25,
            wind: new THREE.Vector2(0.006, 0.0),
            // flocos ligeiramente maiores para se verem melhor
            size: 0.042
        });
        this.app.scene.add(this.marineSnow);
        if (this.marineSnow) this.marineSnow.visible = !!this.marineSnowEnabled;

        this.count = 0
        this.setWireframe(this.wireframe)

        // Init Picking Listeners
        if (typeof window !== 'undefined') {
            window.addEventListener('pointermove', this.onPointerMove.bind(this));
            window.addEventListener('click', this.onClick.bind(this));
        }
    }

    onPointerMove(event) {
        // Calculate mouse position in normalized device coordinates (-1 to +1)
        this.mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
        this.mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
    }

    onClick() {
        if (!this.app.activeCamera) return;

        this.raycaster.setFromCamera(this.mouse, this.app.activeCamera);
        try { this.raycaster.layers.mask = 0xffffffff; } catch(e) {}
        this.raycaster.firstHitOnly = this.useBVH;

        // First check if we hit the terrain for sand puff effect
        let terrainHit = null;
        if (this.terrain) {
            const terrainIntersects = this.raycaster.intersectObject(this.terrain, true);
            if (terrainIntersects.length > 0 && this.sandPuffsEnabled) {
                terrainHit = terrainIntersects[0];
                // Spawn sand puff at click location
                const puff = new MySandPuff(terrainHit.point);
                this.app.scene.add(puff);
                this.sandPuffs.push(puff);
                console.log('Sand puff spawned at', terrainHit.point);
            }
        }

        // Then check other objects for selection
        const targets = [this.rocksGroup, this.coralsGroup, this.seaweedsGroup, this.submarine, this.shark].filter(t => t != null);
        const intersects = this.raycaster.intersectObjects(targets, true);

        if (intersects.length > 0) {
            const hit = intersects[0];
            let obj = hit.object;

            // Always deselect previous object first
            if (this.lastPickedObj) {
                if (this.lastPickedObj.material && this.lastPickedObj.material.emissive && this.lastPickedColorHex !== null) {
                    this.lastPickedObj.material.emissive.setHex(this.lastPickedColorHex);
                }
            }

            // Select new object (only if it's different from the previous)
            if (obj.material && obj.material.emissive && obj !== this.lastPickedObj) {
                this.lastPickedColorHex = obj.material.emissive.getHex();
                obj.material.emissive.setHex(0xff0000); // Red highlight
                this.lastPickedObj = obj;
                console.log("Selected:", obj.name || obj.type, "at", hit.point);
            } else if (obj === this.lastPickedObj) {
                // Clicking the same object again deselects it
                this.lastPickedObj = null;
                this.lastPickedColorHex = null;
            } else {
                this.lastPickedObj = null;
                this.lastPickedColorHex = null;
            }
        } else {
            if (this.lastPickedObj) {
                if (this.lastPickedObj.material && this.lastPickedObj.material.emissive && this.lastPickedColorHex !== null) {
                    this.lastPickedObj.material.emissive.setHex(this.lastPickedColorHex);
                }
                this.lastPickedObj = null;
                this.lastPickedColorHex = null;
            }
        }
    }


    // BVH Helper Update
    updateBVHHelperState() {
        // Clear existing collider helper
        if (this.bvhHelper) {
            this.app.scene.remove(this.bvhHelper);
            this.bvhHelper = null;
        }
        // Clear existing submarine helpers
        this.submarineHelpers.forEach(helper => this.app.scene.remove(helper));
        this.submarineHelpers = [];
        
        // Add if enabled
        if (this.showBVHHelper) {
            // Add collider helper
            if (this.colliderMesh) {
                this.bvhHelper = new MeshBVHHelper(this.colliderMesh, 10); // Depth 10
                this.bvhHelper.color.set(0x00ff00);
                this.app.scene.add(this.bvhHelper);
            }
            
            // Add submarine helpers
            if (this.submarine) {
                this.submarine.traverse(child => {
                    if (child.isMesh && child.geometry && child.geometry.boundsTree) {
                        const helper = new MeshBVHHelper(child, 8);
                        helper.color.set(0xff0000); // Red for submarine
                        this.app.scene.add(helper);
                        this.submarineHelpers.push(helper);
                    }
                });
            }

            // Add shark helpers (red as well)
            if (this.shark) {
                this.shark.traverse(child => {
                    if (child.isMesh && child.geometry && child.geometry.boundsTree) {
                        const helper = new MeshBVHHelper(child, 8);
                        helper.color.set(0xff0000); // Red for shark
                        this.app.scene.add(helper);
                        this.submarineHelpers.push(helper);
                    }
                });
            }
        }
    }


    onCameraChanged(name) {
        if (name === 'Submarine') {
            this.app.scene.fog = new THREE.Fog(new THREE.Color(0x153b4a), 5, 30)
            this.app.scene.background = new THREE.Color(0x0e2330)
            if (this.app.controls) this.app.controls.enabled = false;
            this._uwCockpitLocal = new THREE.Vector3(2.2, 0.2, 0);
            const curY = (this.submarine && this.submarine.position) ? this.submarine.position.y : 0;
            this._depthRefY = curY + (this._depthStartAt || 0);
            this._ensureHudRefs();
            if (this._hud.el) this._hud.el.classList.remove('hidden');
        } else {
            this.app.scene.fog = null
            // Background simples (cor escura); vídeo só na esfera
            this.app.scene.background = new THREE.Color(0x101010);
            this._uwCockpitLocal = null;
            this._depthRefY = null;
            if (this.app.controls) this.app.controls.enabled = true;
            this._ensureHudRefs();
            if (this._hud.el) this._hud.el.classList.add('hidden');
        }
    }

    _ensureHudRefs() {
        if (this._hud && this._hud.el) return;
        const q = (id) => (typeof document !== 'undefined') ? document.getElementById(id) : null;
        this._hud = {
            el: q('hud'), speed: q('hud-speed'), depth: q('hud-depth'), heading: q('hud-heading'),
            speedText: q('hud-speed-text'), depthText: q('hud-depth-text'), speedBar: q('hud-speed-bar'),
            depthBar: q('hud-depth-bar'), rollPtr: q('hud-roll-pointer'), warnDepth: q('hud-warning-depth')
        };
    }
    
    updateDiffusePlaneColor(value) { this.diffusePlaneColor = value; this.planeMaterial.color.set(this.diffusePlaneColor) }
    updateSpecularPlaneColor(value) { this.specularPlaneColor = value; this.planeMaterial.specular.set(this.specularPlaneColor) }
    updatePlaneShininess(value) { this.planeShininess = value; this.planeMaterial.shininess = this.planeShininess }
    
    rebuildBox() {
        if (this.boxMesh !== undefined && this.boxMesh !== null) { this.app.scene.remove(this.boxMesh) }
        this.buildBox();
        this.lastBoxEnabled = null
    }
    
    updateBoxIfRequired() {
        if (this.boxEnabled !== this.lastBoxEnabled) {
            this.lastBoxEnabled = this.boxEnabled
            if (this.boxEnabled) { this.app.scene.add(this.boxMesh) }
            else { this.app.scene.remove(this.boxMesh) }
        }
    }

    update() {
        this.count += 1;
        if (this.count === 120 && this.boxMaterial) { this.boxMaterial.color.setRGB(0, 1, 1); }
        if (this.boxMesh) {
            this.boxMesh.position.x = this.boxDisplacement.x;
            this.boxMesh.position.y = this.boxDisplacement.y;
            this.boxMesh.position.z = this.boxDisplacement.z;
        }

        const t = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
        if (this._lastTime === undefined) this._lastTime = t;
        let deltaTime = t - this._lastTime;
        deltaTime = Math.max(0, Math.min(deltaTime, 0.1));
        this._lastTime = t;

        const ang = THREE.MathUtils.degToRad(this.wind.angleDeg);
        const windX = Math.cos(ang), windY = Math.sin(ang);
        const activeCam = this.app && this.app.activeCamera;
        let bubbleLodActive = false;

        // Update Corals & Seaweeds
        if (this.coralsGroup) {
            this.coralsGroup.traverse(o => {
                if (typeof o.updateSway === 'function') o.updateSway(t);
                if (o._swayUniforms) {
                    o._swayUniforms.uAmp.value = this.wind.amp;
                    o._swayUniforms.uSpeed.value = this.wind.speed;
                    o._swayUniforms.uFreq.value = this.wind.freq;
                    o._swayUniforms.uWindDir.value.set(windX, windY);
                }
            });
            this.coralsGroup.children.forEach(child => { if (child && child.lod && typeof child.lod.update === 'function') child.lod.update(activeCam); });
        }
        if (this.seaweedsGroup) {
            this.seaweedsGroup.traverse(o => {
                if (typeof o.updateSway === 'function') o.updateSway(t);
                if (o._swayUniforms) {
                    o._swayUniforms.uAmp.value = this.wind.amp;
                    o._swayUniforms.uSpeed.value = this.wind.speed;
                    o._swayUniforms.uFreq.value = this.wind.freq;
                    o._swayUniforms.uWindDir.value.set(windX, windY);
                }
            });
            this.seaweedsGroup.children.forEach(child => { if (child && child.lod && typeof child.lod.update === 'function') child.lod.update(activeCam); });
        }

        if (this.bubblesGroup) {
            const tmp = this._tmpVec3 || (this._tmpVec3 = new THREE.Vector3());
            const near = 8;
            const far = 18;
            const minFrac = 0.0;
            for (const emitter of this.bubblesGroup.children) {
                if (!emitter) continue;
                let frac = 1;
                if (activeCam && this.bubbleLODEnabled && typeof emitter.getWorldPosition === 'function') {
                    emitter.getWorldPosition(tmp);
                    const dist = activeCam.position.distanceTo(tmp);
                    const tLod = THREE.MathUtils.clamp((dist - near) / Math.max(0.0001, far - near), 0, 1);
                    frac = THREE.MathUtils.lerp(1, minFrac, tLod);
                    if (frac < 0.999) bubbleLodActive = true;
                }
                if (typeof emitter.setActiveFraction === 'function') emitter.setActiveFraction(frac);
                if (typeof emitter.update === 'function') emitter.update(deltaTime);
            }
        }
        this.bubbleLODLabel = (this.bubbleLODEnabled && bubbleLodActive) ? 'ON' : 'OFF';

        // Update Flock
        if (this.flock && typeof this.flock.setCamera === 'function') {
            this.flock.setCamera(activeCam);
        }
        if (this.fishGroup && this.fishGroup.children) {
            this.fishGroup.children.forEach(child => {
                if (!child) return;
                // If the child is our MyFlock, we set the BVH state here too (redundancy check)
                if (child.isGroup && child.boids) {
                    child.useBVH = this.useBVH; 
                }
                if (typeof child.update === 'function') child.update(t, activeCam);
            });
        }

        // Flock Center Animation
        if (this.flock) {
            if (this.flockAnim && this.flockAnim.enabled) {
                const orbitRadius = this.flockAnim.radius;
                const orbitSpeed = this.flockAnim.speed;
                const verticalAmp = this.flockAnim.vAmp;
                this.flock.center.x = this.flockCenter.x + Math.cos(t * orbitSpeed) * orbitRadius;
                this.flock.center.z = this.flockCenter.z + Math.sin(t * orbitSpeed) * orbitRadius;
                this.flock.center.y = this.flockCenter.y + Math.sin(t * (orbitSpeed * 1.5)) * verticalAmp;
            } else {
                this.flock.center.x = this.flockCenter.x;
                this.flock.center.y = this.flockCenter.y;
                this.flock.center.z = this.flockCenter.z;
            }
            if (this.flockParams) {
                this.flock.spread = this.flockParams.spread;
                this.flock.avoidRadius = this.flockParams.avoidRadius;
                this.flock.panicFactor = this.flockParams.panicFactor;
            }
        }

        if (this.submarine && typeof this.submarine.update === 'function') {
            this.submarine.update(deltaTime, t);
        }


        // Submarine Camera Follow & HUD
        if (this.followSubmarine && this.submarine && this.app && this.app.activeCameraName === 'Submarine') {
            const cam = this.app.activeCamera;
            const sub = this.submarine;
            const cockpitLocal = this._uwCockpitLocal || new THREE.Vector3(2.2, 0.2, 0);
            const worldPos = sub.localToWorld(cockpitLocal.clone());
            const aheadWorld = sub.localToWorld(cockpitLocal.clone().add(new THREE.Vector3(1.0, 0, 0)));
            cam.position.lerp(worldPos, 0.25);
            cam.lookAt(aheadWorld);

            this._ensureHudRefs();
            if (this._hud.el) {
                const spd = (sub.forwardSpeed !== undefined) ? Math.abs(sub.forwardSpeed) : 0;
                const maxSpd = (typeof sub.maxForwardSpeed === 'number' ? sub.maxForwardSpeed : 5.0);
                const refY = (typeof this._depthRefY === 'number') ? this._depthRefY : (sub.position ? sub.position.y : 0);
                const dep = Math.max(0, refY - (sub.position ? sub.position.y : 0));
                const hdgRad = (sub.heading !== undefined) ? sub.heading : (sub.rotation ? sub.rotation.y : 0) || 0;
                let hdgDeg = THREE.MathUtils.radToDeg(hdgRad);
                hdgDeg = ((hdgDeg % 360) + 360) % 360;

                if (this._hud.speed) this._hud.speed.textContent = spd.toFixed(1);
                if (this._hud.depth) this._hud.depth.textContent = dep.toFixed(1);
                if (this._hud.heading) this._hud.heading.textContent = Math.round(hdgDeg).toString();
                if (this._hud.speedText) this._hud.speedText.textContent = spd.toFixed(1);
                if (this._hud.depthText) this._hud.depthText.textContent = dep.toFixed(1);

                const spdPct = Math.max(0, Math.min(1, spd / Math.max(0.0001, maxSpd)));
                const depPct = Math.max(0, Math.min(1, dep / Math.max(1, this._depthGaugeMax)));
                if (this._hud.speedBar) this._hud.speedBar.style.height = (spdPct * 100).toFixed(0) + '%';
                if (this._hud.depthBar) this._hud.depthBar.style.height = (depPct * 100).toFixed(0) + '%';

                if (this._prevHeading === null) this._prevHeading = hdgRad;
                let dH = hdgRad - this._prevHeading;
                dH = Math.atan2(Math.sin(dH), Math.cos(dH));
                const angVel = deltaTime > 0 ? dH / deltaTime : 0;
                const targetRoll = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(angVel) * 0.5, -30, 30);
                this._rollVis = THREE.MathUtils.lerp(this._rollVis || 0, targetRoll, 0.15);
                this._prevHeading = hdgRad;
                if (this._hud.rollPtr) this._hud.rollPtr.style.transform = `rotate(${(-this._rollVis).toFixed(2)}deg)`;

                if (this._hud.warnDepth) {
                    if (dep > 200) this._hud.warnDepth.classList.add('blink');
                    else this._hud.warnDepth.classList.remove('blink');
                }
            }
        }

        // Update BVH Helpers if exist
        if (this.bvhHelper) {
            this.bvhHelper.update();
        }
        this.submarineHelpers.forEach(helper => helper.update());

        // Update Shark
        if (this.shark && typeof this.shark.update === 'function') {
            this.shark.update(t, activeCam);
        }

        // Update sand puffs (independent of shark)
        for (let i = this.sandPuffs.length - 1; i >= 0; i--) {
            const puff = this.sandPuffs[i];
            puff.update(deltaTime);

            // Remove dead puffs
            if (puff.isDead) {
                this.app.scene.remove(puff);
                puff.dispose();
                this.sandPuffs.splice(i, 1);
            }
        }

        // Update marine snow
        if (this.marineSnow && this.marineSnowEnabled) this.marineSnow.update(deltaTime);
        
    }
}

export { MyContents };