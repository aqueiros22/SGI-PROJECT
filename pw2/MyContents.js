import * as THREE from 'three';
import { MyAxis } from './MyAxis.js';

import { MyFish } from './objects/MyFish.js';
import { MyFlock } from './objects/MyFlock.js';
import { MyHeightmapTerrain } from './objects/MyHeightmapTerrain.js';
import { MyRock } from './objects/MyRock.js';
import { MyCoral } from './objects/MyCoral.js';
import { MyCoral2 } from './objects/MyCoral2.js';
import { MySeaweed } from './objects/MySeaweed.js';
import { MyBubbleGroup } from './objects/MyBubbleGroup.js';
import { MySubmarine } from './objects/MySubmarine.js';



/**
 *  This class contains the contents of out application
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

        // plane related attributes
        this.diffusePlaneColor = "#00ffff"
        this.specularPlaneColor = "#777777"
        this.planeShininess = 30
        this.planeMaterial = new THREE.MeshPhongMaterial({ color: this.diffusePlaneColor, 
            specular: this.specularPlaneColor, emissive: "#000000", shininess: this.planeShininess })

        this.planeMaterial2 = new THREE.MeshPhongMaterial({ color: "#ff0000", 
                specular: this.specularPlaneColor, emissive: "#000000", shininess: this.planeShininess })

        this.planeMaterial3 = new THREE.MeshPhongMaterial({ color: "#00ff00", 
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

        // camera follow mode to better visualize submarine movement
        this.followSubmarine = true;

        // HUD cache refs
        this._hud = { 
            el: null,
            speed: null, depth: null, heading: null,
            speedText: null, depthText: null,
            speedBar: null, depthBar: null,
            rollPtr: null,
            warnDepth: null
        };

        this._depthRefY = null;
        this._depthStartAt = 100; // units
        this._depthGaugeMax = 300; 
        this._rollVis = 0;        
        this._prevHeading = null;

        this.flockCenter = { x: 0.0, y: 5.0, z: 0.0 };
        this.flockParams = { spread: 2.2, avoidRadius: 2.2, avoidStrength: 6.0, avoidPanic: 3.0 };
        this.flockAnim = { enabled: false, radius: 2.5, speed: 0.25, vAmp: 0.6 };
        // Acceleration (BVH) properties
        this.accelerationEnabled = false; // GUI toggle: use BVH or brute-force
        this._bvhRoot = null;
        this._bvhLeafSize = 8; // number of objects per leaf
        this._bvhNeedsRebuild = true; // mark to rebuild when toggled
    }

    // polygon mode apply
    setWireframe(flag) {
        this.wireframe = flag
        this.app.scene.traverse(obj => {
            if (obj.isMesh && obj.material) obj.material.wireframe = flag
        })
    }

    setAccelerationEnabled(flag) {
        this.accelerationEnabled = !!flag;
        this._bvhNeedsRebuild = true;
    }

    // Collect meshes from scene and build a simple axis-split BVH over their world bounding boxes
    buildBVH() {
        if (!this.app || !this.app.scene) return;
        // ensure world matrices are up to date
        this.app.scene.updateMatrixWorld(true);

        const items = [];
        this.app.scene.traverse(obj => {
            if (obj && obj.isMesh) {
                // Ensure geometry bounding boxes are computed for BufferGeometry so BVH can index them
                if (obj.geometry && obj.geometry.isBufferGeometry) {
                    if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
                }
                // compute world-space bounding box
                const bbox = new THREE.Box3();
                bbox.setFromObject(obj);
                // skip if invalid
                if (bbox.isEmpty()) return;
                // compute centroid
                const centroid = new THREE.Vector3();
                bbox.getCenter(centroid);
                items.push({ mesh: obj, bbox, centroid });
            }
        });

        const buildNode = (indices) => {
            const node = { bbox: new THREE.Box3(), left: null, right: null, indices: null };
            // compute bbox for this node
            const tmpBox = new THREE.Box3();
            let first = true;
            for (const i of indices) {
                if (first) { node.bbox.copy(items[i].bbox); first = false; }
                else node.bbox.union(items[i].bbox);
            }

            if (indices.length <= this._bvhLeafSize) {
                node.indices = indices.slice();
                return node;
            }

            // compute centroid bounds to choose split axis
            const cmin = new THREE.Vector3(+Infinity, +Infinity, +Infinity);
            const cmax = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
            for (const i of indices) {
                const c = items[i].centroid;
                cmin.min(c); cmax.max(c);
            }
            const ext = new THREE.Vector3().subVectors(cmax, cmin);
            let axis = 0;
            if (ext.y > ext.x && ext.y >= ext.z) axis = 1;
            else if (ext.z > ext.x && ext.z > ext.y) axis = 2;

            // sort indices by centroid along axis
            indices.sort((a, b) => items[a].centroid.getComponent(axis) - items[b].centroid.getComponent(axis));

            const mid = Math.floor(indices.length / 2);
            const leftIdx = indices.slice(0, mid);
            const rightIdx = indices.slice(mid);
            node.left = buildNode(leftIdx);
            node.right = buildNode(rightIdx);
            return node;
        };

        const allIdx = items.map((_, i) => i);
        this._bvhItems = items; // keep reference for leaf tests
        this._bvhRoot = allIdx.length > 0 ? buildNode(allIdx) : null;
        this._bvhNeedsRebuild = false;
    }

    // Query BVH for meshes within a sphere (center: Vector3, radius: number)
    _queryBVHForSphere(center, radius) {
        const results = [];
        if (!this._bvhRoot || !this._bvhItems) return results;
        const r = Math.max(0, radius);
        const stack = [this._bvhRoot];
        while (stack.length) {
            const node = stack.pop();
            if (!node) continue;
            // quick reject by bbox vs sphere: if distance from center to box > r, skip
            const d = node.bbox.distanceToPoint(center);
            if (d > r) continue;
            if (node.indices) {
                for (const idx of node.indices) {
                    const it = this._bvhItems[idx];
                    if (!it) continue;
                    const dist = it.bbox.distanceToPoint(center);
                    if (dist <= r) results.push(it.mesh);
                }
            } else {
                if (node.left) stack.push(node.left);
                if (node.right) stack.push(node.right);
            }
        }
        return results;
    }

    // Query BVH for meshes intersecting a ray (THREE.Ray)
    _queryBVHForRay(ray) {
        const results = [];
        if (!this._bvhRoot || !this._bvhItems) return results;
        const stack = [this._bvhRoot];
        while (stack.length) {
            const node = stack.pop();
            if (!node) continue;
            // quick reject: if ray misses node bbox
            const intersectPt = ray.intersectBox(node.bbox, new THREE.Vector3());
            if (intersectPt === null) continue;
            if (node.indices) {
                for (const idx of node.indices) {
                    const it = this._bvhItems[idx];
                    if (!it) continue;
                    // quick check: ray vs item bbox
                    const p = ray.intersectBox(it.bbox, new THREE.Vector3());
                    if (p !== null) results.push(it.mesh);
                }
            } else {
                if (node.left) stack.push(node.left);
                if (node.right) stack.push(node.right);
            }
        }
        return results;
    }

    // Picking: handle mouse event, use BVH to accelerate intersection tests, highlight selected mesh
    pick(event) {
        if (!this.app || !this.app.renderer || !this.app.activeCamera) return null;
        const rect = this.app.renderer.domElement.getBoundingClientRect();
        const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        const y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
        const mouse = new THREE.Vector2(x, y);
        const raycaster = new THREE.Raycaster();
        raycaster.setFromCamera(mouse, this.app.activeCamera);

        // picking only works when BVH acceleration is enabled
        if (!this.accelerationEnabled) {
            console.warn('Picking disabled while BVH/acceleration is off');
            // clear any selection when picking is disabled
            this._applySelection(null);
            return null;
        }

        // ensure BVH is available if acceleration enabled
        if (this.accelerationEnabled) {
            if (this._bvhNeedsRebuild || !this._bvhRoot) this.buildBVH();
            // get candidate meshes intersecting ray via BVH
            const candidates = this._queryBVHForRay(raycaster.ray);
            if (candidates && candidates.length > 0) {
                const hits = raycaster.intersectObjects(candidates, true);
                if (hits && hits.length > 0) {
                    this._applySelection(hits[0].object);
                    return hits[0];
                }
            }
        }

        // fallback: intersect full scene
        const hits = raycaster.intersectObjects(this.app.scene.children, true);
        if (hits && hits.length > 0) {
            this._applySelection(hits[0].object);
            return hits[0];
        }

        // nothing selected -> clear
        this._applySelection(null);
        return null;
    }

    _applySelection(obj) {
        // restore previous selection
        if (!this._selected) this._selected = null;
        if (this._selected && this._selectedMaterials) {
            try {
                this._selected.traverse(child => {
                    if (child && child.isMesh && this._selectedMaterials.has(child.uuid)) {
                        child.material = this._selectedMaterials.get(child.uuid);
                    }
                });
            } catch (e) { console.warn(e); }
        }
        this._selectedMaterials = new Map();
        this._selected = null;

        if (!obj) return;

        // try to find a top-level parent we consider an entity (boid root, submarine, shark, etc.)
        let root = obj;
        while (root && root.parent && root.parent.type !== 'Scene') root = root.parent;
        if (!root) root = obj;

        // store original materials and apply highlight
        root.traverse(child => {
            if (child && child.isMesh) {
                this._selectedMaterials.set(child.uuid, child.material);
                try {
                    const mat = Array.isArray(child.material) ? child.material.map(m => m.clone()) : child.material.clone();
                    if (mat.emissive !== undefined) {
                        mat.emissive = mat.emissive || new THREE.Color(0x000000);
                        mat.emissive.setHex(0x4444ff);
                    } else if (mat.color) {
                        mat.color = mat.color || new THREE.Color(0xffffff);
                        mat.color.lerp(new THREE.Color(0x4444ff), 0.6);
                    }
                    child.material = mat;
                } catch (e) {
                    // leave original material if cloning fails
                }
            }
        });
        this._selected = root;
    }

    // Public helper: get nearby meshes using BVH when enabled, otherwise brute-force
    getNearbyMeshes(center, radius) {
        if (this.accelerationEnabled) {
            if (this._bvhNeedsRebuild || !this._bvhRoot) this.buildBVH();
            return this._queryBVHForSphere(center, radius);
        }
        // brute-force fallback
        const found = [];
        if (!this.app || !this.app.scene) return found;
        this.app.scene.updateMatrixWorld(true);
        const c = center.clone();
        const r2 = radius * radius;
        this.app.scene.traverse(o => {
            if (o && o.isMesh) {
                const box = new THREE.Box3();
                box.setFromObject(o);
                if (box.isEmpty()) return;
                const d = box.distanceToPoint(c);
                if (d <= radius) found.push(o);
            }
        });
        return found;
    }

    /**
     * builds the box mesh with material assigned
     */
    buildBox() {    
        let boxMaterial = new THREE.MeshPhongMaterial({ color: "#ffff77", 
        specular: "#000000", emissive: "#000000", shininess: 90 })

        let box = new THREE.BoxGeometry(  this.boxMeshSize,  this.boxMeshSize,  this.boxMeshSize );
        this.boxMesh = new THREE.Mesh( box, boxMaterial );
        this.boxMesh.rotation.x = -Math.PI / 2;
        this.boxMesh.position.y = this.boxDisplacement.y;
    }

    //  seafloor scene
    buildSeafloor() {
        // heightmap terrain (replaces flat segments)
        const terrain = new MyHeightmapTerrain({ 
            width: 50, 
            depth: 50, 
            segments: 100,
            heightScale: 3,
            seed: 12345  // fixed seed for deterministic terrain
        });
        terrain.position.set(0, 0, 0);
        this.terrainGroup.add(terrain);
        this.terrain = terrain; // store reference for positioning objects

      

        // algumas rochas
        const r1 = new MyRock({ size: 0.8 });
        r1.position.set(-2.8, 2.3, -1.2);
        const r2 = new MyRock({ size: 0.6 });
        r2.position.set(1.5, 2, 0.5);
        const r3 = new MyRock({ size: 1.1 });
        r3.position.set(3.0, 2.3, -2.0);
        const r4 = new MyRock({ size: 0.7 });
        r4.position.set(-4.0, 2.4, 2.5);
        this.rocksGroup.add(r1, r2, r3, r4);

        // alguns corais 
        const c1 = new MyCoral({ iterations: 6, length: 0.15, angle: Math.PI/8 });
        c1.position.set(-3.0, 1.5, 2.0);
        const c2 = new MyCoral({ iterations: 5, length: 0.12, angle: Math.PI/8 });
        c2.position.set(0.5, 1.3, 1.5);
        const c3 = new MyCoral({ iterations: 4, length: 0.2, angle: Math.PI/8 });
        c3.position.set(2.5, 1.3, -3.5);
        const c4 = new MyCoral({ iterations: 6, length: 0.1, angle: Math.PI/8 });
        c4.position.set(4.0, 0.8, 2.5);
        const c5 = new MyCoral2();
        c5.position.set(-1.5, 1, -2.5);
        this.coralsGroup.add(c1, c2, c3, c4, c5);

        // seaweed plants
        const s1 = new MySeaweed({ iterations: 7, length: 0.4 });
        s1.position.set(-1.0, 1.2, 1.8);
        const s2 = new MySeaweed({ iterations: 8, length: 0.5 });
        s2.position.set(1.8, 1.0, -1.5);
        const s3 = new MySeaweed({ iterations: 6, length: 0.6 });
        s3.position.set(-1, 1.1, -0.8);
        const s4 = new MySeaweed({ iterations: 10, length: 0.3 });
        s4.position.set(3.5, 0.9, 1.2);
        const s5 = new MySeaweed({ iterations: 13, length: 0.4 });
        s5.position.set(0.0, 1.3, -2.0);
        const s6 = new MySeaweed({ iterations: 9, length: 0.5 });
        s6.position.set(-3.5, 1.0, 0.5);
        const s7 = new MySeaweed({ iterations: 5, length: 0.5 });
        s7.position.set(2.2, 1.2, 2.8);
        this.seaweedsGroup.add(s1, s2, s3, s4, s5, s6, s7);

        // bolhas 
        const b1 = new MyBubbleGroup({
            count: 12,
            radiusRange: [0.02, 0.05],
            spread: { x: 0.18, y: 0.6, z: 0.18 },
            minSeparation: 0.035,
            brightness: 0.7,
            opacity: 0.5
        });
        b1.position.set(-0.5, 1.5, 1.2);

        const b2 = new MyBubbleGroup({
            count: 9,
            radiusRange: [0.02, 0.05],
            spread: { x: 0.15, y: 0.5, z: 0.15 },
            minSeparation: 0.03,
            brightness: 0.65,
            opacity: 0.55
        });
        b2.position.set(2.0, 1.5, -0.8);

        const b3 = new MyBubbleGroup({
            count: 20,
            radiusRange: [0.015, 0.04],
            spread: { x: 0.2, y: 0.7, z: 0.2 },
            minSeparation: 0.025,
            brightness: 0.6,
            opacity: 0.6
        });

        b3.position.set(0.0, 1.5, 0.0);

       
        const b4 = new MyBubbleGroup({
            count: 15,
            radiusRange: [0.02, 0.06],
            spread: { x: 0.1, y: 0.3, z: 0.1 },
            minSeparation: 0.05,
            brightness: 0.5,
            opacity: 0.4
        });
        b4.position.set(-2, 1.5, -3.0);
        this.bubblesGroup.add(b1, b2, b3, b4);

       

        // create submarine

        const submarine = new MySubmarine();
        submarine.position.set(0, 5, 10);
        this.app.scene.add(submarine);
        this.submarine = submarine;

   

        // create fish: one flock (many small fish) + 4 individual path-followers
        const now = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;

        // helper: generate a circular-ish path with some vertical variation
        function generatePath(center, radius, points = 8, duration = 8, height = 0.6) {
            const keyframes = [];
            for (let i = 0; i < points; i++) {
                const a = (i / points) * Math.PI * 2;
                const x = center.x + Math.cos(a) * radius + (Math.random() - 0.5) * 0.3;
                const z = center.z + Math.sin(a) * radius + (Math.random() - 0.5) * 0.3;
                const y = center.y + Math.sin(a * 2 + Math.random()) * (height * 0.5) + (Math.random() - 0.5) * 0.2;
                const t = (i / points) * duration;
                keyframes.push({ time: t, pos: [x, y, z] });
            }
            keyframes.push({ time: duration, pos: keyframes[0].pos });
            return keyframes;
        }

        // small flock (flock members are created inside MyFlock using MyFish with size param)
        this.flock = new MyFlock({ count: 12, center: new THREE.Vector3(0.5, 3.0, 0), spread: 2.2 });
        // provide proximity query (uses BVH when acceleration enabled)
        if (this.flock && typeof this.flock.setProximityQuery === 'function') {
            this.flock.setProximityQuery((center, radius) => this.getNearbyMeshes(center, radius));
        }
        this.fishGroup.add(this.flock);

        // wire avoidance: make flock avoid the submarine
        if (this.flock) {
            // avoid both submarine and shark (if present)
            const targets = [submarine];
            if (this.shark) targets.push(this.shark);
            this.flock.avoidTarget = targets;
            this.flock.avoidRadius = 2.2; // how close before fish panic
            this.flock.avoidStrength = 6.0; // repulsion strength
            this.flock.avoidPanic = 3.0; // how abruptly velocity is changed
        }

        // four larger individual fish that follow keyframe paths
        for (let i = 0; i < 4; i++) {
            const center = new THREE.Vector3(
                1.0 + (i - 1.5) * 1.4,
                3.5 + (Math.random() - 0.5) * 0.8,
                (i - 1.5) * 0.6
            );
            const path = generatePath(center, 0.9 + Math.random() * 0.6, 8, 8 + Math.random() * 4, 0.5);
            const bodyColor = Math.floor(Math.random() * 0xffffff);
            const finColor = Math.floor(Math.random() * 0xffffff);
            // make path-assigned fish slightly larger by passing a larger size
            const fish = new MyFish(1.2, bodyColor, 0.6, finColor, 0.6);
            fish.setPath(path, true, now + Math.random() * 2);
            fish.rotation.y = (Math.random() - 0.5) * 0.5;
            this.fishGroup.add(fish);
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

        const pointLight = new THREE.PointLight( 0xffffff, 500, 0 );
        pointLight.position.set( 0, 20, 0 );
        this.app.scene.add( pointLight );

        const sphereSize = 0.5;
        const pointLightHelper = new THREE.PointLightHelper( pointLight, sphereSize );
        this.app.scene.add( pointLightHelper );

        const ambientLight = new THREE.AmbientLight( 0x555555 );
        this.app.scene.add( ambientLight );

        this.boxMaterial = new THREE.MeshPhongMaterial({ color: "#ff0000"})
        this.box1 = new THREE.Mesh(new THREE.BoxGeometry(1,1,1), this.boxMaterial );

        this.group1 = new THREE.Group();
        this.group1.add(this.box1);

        this.group2 = new THREE.Group();
        this.group2.scale.set(1.5, 1.5, 1.5);
        this.group2.position.set(5.0,0.0,0.0)
        this.group2.add(this.group1)

        let cloned = this.group1.clone()
        cloned.children[0].material = new THREE.MeshPhongMaterial({ color: "#00ff00"})
        cloned.children[0].material.needsUpdate = true


        this.app.scene.add(this.terrainGroup)
        this.app.scene.add(this.rocksGroup)
        this.app.scene.add(this.coralsGroup)
        this.app.scene.add(this.seaweedsGroup)
        this.app.scene.add(this.bubblesGroup)
        this.app.scene.add(this.fishGroup)

        this.buildSeafloor()

        this.count = 0

        this.setWireframe(this.wireframe)
    }

    onCameraChanged(name) {
        if (name === 'Submarine') {
            this.app.scene.fog = new THREE.Fog(new THREE.Color(0x153b4a), 5, 30)
            this.app.scene.background = new THREE.Color(0x0e2330)

            if (this.app.controls) this.app.controls.enabled = false;
   
            this._uwCockpitLocal = new THREE.Vector3(2.2, 0.2, 0);
            // set depth reference so initial HUD depth reads `_depthStartAt`
            const curY = (this.submarine && this.submarine.position) ? this.submarine.position.y : 0;
            this._depthRefY = curY + (this._depthStartAt || 0);
            // show HUD overlay
            this._ensureHudRefs();
            if (this._hud.el) this._hud.el.classList.remove('hidden');
        } else {
            this.app.scene.fog = null
            this.app.scene.background = new THREE.Color(0x101010)
            this._uwCockpitLocal = null;
            this._depthRefY = null;
            if (this.app.controls) this.app.controls.enabled = true;
            // hide HUD overlay
            this._ensureHudRefs();
            if (this._hud.el) this._hud.el.classList.add('hidden');
        }
    }

    // Cache DOM references for HUD elements
    _ensureHudRefs() {
        if (this._hud && this._hud.el) return;
        const q = (id) => (typeof document !== 'undefined') ? document.getElementById(id) : null;
        this._hud = {
            el: q('hud'),
            speed: q('hud-speed'),
            depth: q('hud-depth'),
            heading: q('hud-heading'),
            speedText: q('hud-speed-text'),
            depthText: q('hud-depth-text'),
            speedBar: q('hud-speed-bar'),
            depthBar: q('hud-depth-bar'),
            rollPtr: q('hud-roll-pointer'),
            warnDepth: q('hud-warning-depth')
        };
    }
    
    updateDiffusePlaneColor(value) {
        this.diffusePlaneColor = value
        this.planeMaterial.color.set(this.diffusePlaneColor)
    }
    updateSpecularPlaneColor(value) {
        this.specularPlaneColor = value
        this.planeMaterial.specular.set(this.specularPlaneColor)
    }
    updatePlaneShininess(value) {
        this.planeShininess = value
        this.planeMaterial.shininess = this.planeShininess
    }
    
    rebuildBox() {
        if (this.boxMesh !== undefined && this.boxMesh !== null) {  
            this.app.scene.remove(this.boxMesh)
        }
        this.buildBox();
        this.lastBoxEnabled = null
    }
    
    updateBoxIfRequired() {
        if (this.boxEnabled !== this.lastBoxEnabled) {
            this.lastBoxEnabled = this.boxEnabled
            if (this.boxEnabled) {
                this.app.scene.add(this.boxMesh)
            }
            else {
                this.app.scene.remove(this.boxMesh)
            }
        }
    }

    update() {
                this.count += 1;
        // mark BVH rebuild each frame when acceleration is enabled (keeps BVH correct for dynamic objects)
        if (this.accelerationEnabled) this._bvhNeedsRebuild = true;
        if (this.count === 120 && this.boxMaterial) {
          this.boxMaterial.color.setRGB(0, 1, 1);
        }
        if (this.boxMesh) {
          this.boxMesh.position.x = this.boxDisplacement.x;
          this.boxMesh.position.y = this.boxDisplacement.y;
          this.boxMesh.position.z = this.boxDisplacement.z;
        }

        // animate coral and seaweed sway (time in seconds) and apply global wind params
        const t = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
        // compute real delta time for consistent motion
        if (this._lastTime === undefined) this._lastTime = t;
        let deltaTime = t - this._lastTime;
        // clamp to avoid big jumps when tab becomes active
        deltaTime = Math.max(0, Math.min(deltaTime, 0.1));
        this._lastTime = t;
        const ang = THREE.MathUtils.degToRad(this.wind.angleDeg);
        const windX = Math.cos(ang), windY = Math.sin(ang);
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
        }

        // animate bubble groups (vents): pass deltaTime in seconds
        if (this.bubblesGroup) {
            this.bubblesGroup.traverse(o => {
                if (typeof o.update === 'function') o.update(deltaTime);
            });
        }

        // Update fish and flock animation each frame. Provide camera for LOD checks.
        const activeCam = this.app && this.app.activeCamera;
        if (this.flock && typeof this.flock.setCamera === 'function') {
            this.flock.setCamera(activeCam);
        }
        if (this.fishGroup && this.fishGroup.children) {
            this.fishGroup.children.forEach(child => {
                if (!child) return;
                if (typeof child.update === 'function') child.update(t, activeCam);
            });
        }


        // optional flock center animation (orbit) controlled by GUI
        if (this.flock && this.flockAnim && this.flockAnim.enabled) {
            const orbitRadius = this.flockAnim.radius;
            const orbitSpeed = this.flockAnim.speed;
            const verticalAmp = this.flockAnim.vAmp;
            // base center around configured center.x/z and a base y
            const baseX = this.flockCenter.x;
            const baseZ = this.flockCenter.z;
            const baseY = this.flockCenter.y;
            this.flock.center.x = baseX + Math.cos(t * orbitSpeed) * orbitRadius;
            this.flock.center.z = baseZ + Math.sin(t * orbitSpeed) * orbitRadius;
            this.flock.center.y = baseY + Math.sin(t * (orbitSpeed * 1.5)) * verticalAmp;
            // if GUI changed spread/avoid params, keep flock in sync
            if (this.flockParams) {
                this.flock.spread = this.flockParams.spread;
                this.flock.avoidRadius = this.flockParams.avoidRadius;
                this.flock.avoidStrength = this.flockParams.avoidStrength;
                this.flock.avoidPanic = this.flockParams.avoidPanic;
            }
        } else if (this.flock) {
            // if not animating, ensure flock center follows GUI fields
            this.flock.center.x = this.flockCenter.x;
            this.flock.center.y = this.flockCenter.y;
            this.flock.center.z = this.flockCenter.z;
            if (this.flockParams) {
                this.flock.spread = this.flockParams.spread;
                this.flock.avoidRadius = this.flockParams.avoidRadius;
                this.flock.avoidStrength = this.flockParams.avoidStrength;
                this.flock.avoidPanic = this.flockParams.avoidPanic;
            }
        }

        // Update submarine (movement, propellers)
        if (this.submarine && typeof this.submarine.update === 'function') {
            this.submarine.update(deltaTime, t);
        }

        // Submarine camera: first-person do piloto + HUD
        if (this.followSubmarine && this.submarine && this.app && this.app.activeCameraName === 'Submarine') {
            const cam = this.app.activeCamera;
            const sub = this.submarine;
            const cockpitLocal = this._uwCockpitLocal || new THREE.Vector3(2.2, 0.2, 0);
            // world position of cockpit
            const worldPos = sub.localToWorld(cockpitLocal.clone());
            // compute a point slightly à frente no referencial local (+X) para olhar
            const aheadWorld = sub.localToWorld(cockpitLocal.clone().add(new THREE.Vector3(1.0, 0, 0)));
            // smooth camera motion and look
            cam.position.lerp(worldPos, 0.25);
            cam.lookAt(aheadWorld);

            // Update HUD values
            this._ensureHudRefs();
            if (this._hud.el) {
                // base values
                const spd = (sub.forwardSpeed !== undefined) ? Math.abs(sub.forwardSpeed) : 0;
                const maxSpd = (typeof sub.maxForwardSpeed === 'number' ? sub.maxForwardSpeed : 5.0);
                // Depth increases when descending: use reference Y captured on camera switch
                const refY = (typeof this._depthRefY === 'number') ? this._depthRefY : (sub.position ? sub.position.y : 0);
                const dep = Math.max(0, refY - (sub.position ? sub.position.y : 0));
                const hdgRad = (sub.heading !== undefined) ? sub.heading : (sub.rotation ? sub.rotation.y : 0) || 0;
                let hdgDeg = THREE.MathUtils.radToDeg(hdgRad);
                hdgDeg = ((hdgDeg % 360) + 360) % 360; // normalize 0..360

                // update text readouts (both mini and gauges)
                if (this._hud.speed) this._hud.speed.textContent = spd.toFixed(1);
                if (this._hud.depth) this._hud.depth.textContent = dep.toFixed(1);
                if (this._hud.heading) this._hud.heading.textContent = Math.round(hdgDeg).toString();
                if (this._hud.speedText) this._hud.speedText.textContent = spd.toFixed(1);
                if (this._hud.depthText) this._hud.depthText.textContent = dep.toFixed(1);

                // update bars
                const spdPct = Math.max(0, Math.min(1, spd / Math.max(0.0001, maxSpd)));
                const depPct = Math.max(0, Math.min(1, dep / Math.max(1, this._depthGaugeMax)));
                if (this._hud.speedBar) this._hud.speedBar.style.height = (spdPct * 100).toFixed(0) + '%';
                if (this._hud.depthBar) this._hud.depthBar.style.height = (depPct * 100).toFixed(0) + '%';

                // estimate roll from heading rate of change for visual flavor
                if (this._prevHeading === null) this._prevHeading = hdgRad;
                let dH = hdgRad - this._prevHeading;
                // wrap to [-PI, PI]
                dH = Math.atan2(Math.sin(dH), Math.cos(dH));
                const angVel = deltaTime > 0 ? dH / deltaTime : 0; // rad/s
                const targetRoll = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(angVel) * 0.5, -30, 30);
                this._rollVis = THREE.MathUtils.lerp(this._rollVis || 0, targetRoll, 0.15);
                this._prevHeading = hdgRad;
                if (this._hud.rollPtr) this._hud.rollPtr.style.transform = `rotate(${(-this._rollVis).toFixed(2)}deg)`;

                // warnings (e.g., deep depth)
                if (this._hud.warnDepth) {
                    if (dep > 200) this._hud.warnDepth.classList.add('blink');
                    else this._hud.warnDepth.classList.remove('blink');
                }
            }
        }
    }
}

export { MyContents };
