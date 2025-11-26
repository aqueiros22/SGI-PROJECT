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
    // flock animation and UI-tweakable params (used by GUI)
    this.flockCenter = { x: 0.0, y: 5.0, z: 0.0 };
    // combined panicFactor controls both repulsive strength and immediacy
    this.flockParams = { spread: 2.2, avoidRadius: 2.2, panicFactor: 3.0 };
    this.flockAnim = { enabled: false, radius: 2.5, speed: 0.25, vAmp: 0.6 };
    // Fish noise parameters (for shader-driven color variation)
    this.fishNoiseParams = {
        enabled: true,
        scale: 3.0,
        amp: 1.0,
        speed: 0.15
    };
    }

    // Apply current fish noise params to all fish materials in the scene
    applyFishNoiseParams() {
        const p = this.fishNoiseParams || { enabled: false, scale: 1.5, amp: 0.0, speed: 0.0 };
        this.fishGroup.traverse(o => {
            if (!o) return;
            // MyFish stores its skinned mesh in `body`
            const mat = (o.body && o.body.material) ? o.body.material : null;
            if (!mat) return;
            mat.userData = mat.userData || {};
            // ensure uniform objects exist
            mat.userData.uNoiseScale = mat.userData.uNoiseScale || { value: p.scale };
            mat.userData.uNoiseAmp = mat.userData.uNoiseAmp || { value: (p.enabled ? p.amp : 0.0) };
            mat.userData.uNoiseSpeed = mat.userData.uNoiseSpeed || { value: p.speed };
            // write current values
            mat.userData.uNoiseScale.value = p.scale;
            mat.userData.uNoiseAmp.value = (p.enabled ? p.amp : 0.0);
            mat.userData.uNoiseSpeed.value = p.speed;
            // if shader compiled reference exists, update those uniforms too
            if (mat.userData._fishNoiseShader && mat.userData._fishNoiseShader.uniforms) {
                const s = mat.userData._fishNoiseShader.uniforms;
                if (s.uNoiseScale) s.uNoiseScale.value = p.scale;
                if (s.uNoiseAmp) s.uNoiseAmp.value = (p.enabled ? p.amp : 0.0);
                if (s.uNoiseSpeed) s.uNoiseSpeed.value = p.speed;
            }
        });
    }

    // Recreate rocks according to current this.rockParams
    rebuildRocks() {
        // clear existing rocks
        while (this.rocksGroup.children.length) {
            const c = this.rocksGroup.children[0];
            this.rocksGroup.remove(c);
        }

        const rp = this.rockParams || {};
        const makeOpts = (size) => ({
            size: size,
            detail: rp.detail || 1,
            irregularity: 0.25,
            color: 0x777777,
            uvRepeat: rp.uvRepeat || 2,
            // supply bump map always (so bumps can be used without displacement);
            // displacement map still only supplied when requested
            bumpMap: rp.bumpMap || null,
            bumpScale: rp.bumpScale,
            displacementMap: rp.useDisplacement ? (rp.displacementMap || null) : null,
            displacementScale: rp.displacementScale
        });

        const r1 = new MyRock(makeOpts(0.8));
        r1.position.set(-2.8, 2.3, -1.2);
        const r2 = new MyRock(makeOpts(0.6));
        r2.position.set(1.5, 2, 0.5);
        const r3 = new MyRock(makeOpts(1.1));
        r3.position.set(3.0, 2.3, -2.0);
        const r4 = new MyRock(makeOpts(0.7));
        r4.position.set(-4.0, 2.4, 2.5);
        this.rocksGroup.add(r1, r2, r3, r4);
    }

    // polygon mode apply
    setWireframe(flag) {
        this.wireframe = flag
        this.app.scene.traverse(obj => {
            if (obj.isMesh && obj.material) obj.material.wireframe = flag
        })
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
        // rocks are created via rebuildRocks so they can be re-created with different params
        if (!this.rockParams) {
            // sensible defaults; displacement maps are optional textures under `pw2/textures/`
            this.rockParams = {
                useDisplacement: true,
                bumpMap: 'textures/rock_bump.png',
                displacementMap: 'textures/rock_disp.png',
                bumpScale: 0.06,
                displacementScale: 0.01,
                detail: 1,
                uvRepeat: 2
            };
        }
        this.rebuildRocks();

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
        // determine renderer max anisotropy if available (safe fallback)
        let maxAniso = 4;
        try {
            const r = this.app && this.app.renderer;
            if (r && r.capabilities) {
                if (typeof r.capabilities.getMaxAnisotropy === 'function') maxAniso = r.capabilities.getMaxAnisotropy();
                else if (typeof r.capabilities.getMaxAnisotropy === 'number') maxAniso = r.capabilities.getMaxAnisotropy;
            }
        } catch (e) { /* ignore and use default */ }

        const s1 = new MySeaweed({ iterations: 7, length: 0.4, anisotropy: maxAniso });
        s1.position.set(-1.0, 1.2, 1.8);
        const s2 = new MySeaweed({ iterations: 8, length: 0.5, anisotropy: maxAniso });
        s2.position.set(1.8, 1.0, -1.5);
        const s3 = new MySeaweed({ iterations: 6, length: 0.6, anisotropy: maxAniso });
        s3.position.set(-1, 1.1, -0.8);
        const s4 = new MySeaweed({ iterations: 10, length: 0.3, anisotropy: maxAniso });
        s4.position.set(3.5, 0.9, 1.2);
        const s5 = new MySeaweed({ iterations: 13, length: 0.4, anisotropy: maxAniso });
        s5.position.set(0.0, 1.3, -2.0);
        const s6 = new MySeaweed({ iterations: 9, length: 0.5, anisotropy: maxAniso });
        s6.position.set(-3.5, 1.0, 0.5);
        const s7 = new MySeaweed({ iterations: 5, length: 0.5, anisotropy: maxAniso });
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

        // Deterministic, periodic path generator.
        // Uses purely sinusoidal perturbations so position and derivative match at the loop seam.
        function generatePath(center, radius, points = 8, duration = 8, height = 0.6) {
            const keyframes = [];
            // small radial ripple frequency (integer) to create interesting shape but keep periodicity
            const rippleFreq = 3;
            const radialAmp = Math.min(0.2, radius * 0.15);
            for (let i = 0; i < points; i++) {
                const a = (i / points) * Math.PI * 2; // angle around circle
                // radial perturbation is a periodic function of angle -> ensures closure
                const r = radius + radialAmp * Math.sin(rippleFreq * a);
                const x = center.x + Math.cos(a) * r;
                const z = center.z + Math.sin(a) * r;
                // vertical oscillation is also periodic and matches at endpoints
                const y = center.y + Math.sin(a * 2) * height * 0.25;
                const t = (i / points) * duration;
                keyframes.push({ time: t, pos: [x, y, z] });
            }
            // close the loop by repeating the first position at the final time
            keyframes.push({ time: duration, pos: keyframes[0].pos });
            return keyframes;
        }

        // small flock (flock members are created inside MyFlock using MyFish with size param)
        this.flock = new MyFlock({ count: 12, center: new THREE.Vector3(0.5, 3.0, 0), spread: 2.2 });
        this.fishGroup.add(this.flock);

        // wire avoidance: make flock avoid the submarine
        if (this.flock) {
            this.flock.avoidTarget = submarine;
            this.flock.avoidRadius = 2.2; // how close before fish panic
            this.flock.panicFactor = 3.0; // combined repulsion + panic scale
        }

        // four default fish
        for (let i = 0; i < 4; i++) {
            const center = new THREE.Vector3(
                1.0 + (i - 1.5) * 1.4,
                3.5 + (Math.random() - 0.5) * 0.8,
                (i - 1.5) * 0.6
            );
            const path = generatePath(center, 0.9 + Math.random() * 0.6, 8, 8 + Math.random() * 4, 0.5);
            const bodyColor = Math.floor(Math.random() * 0xffffff);
            const finColor = Math.floor(Math.random() * 0xffffff);
            const fish = new MyFish(1.2, bodyColor, 0.6, finColor, 0.6);
            fish.setPath(path, true, now + Math.random() * 2);
            fish.rotation.y = (Math.random() - 0.5) * 0.5;
            this.fishGroup.add(fish);
        }
        // apply configured fish noise shader params to all created fishes
        try { this.applyFishNoiseParams(); } catch (e) { /* ignore if not ready */ }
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
            // Ensure LOD objects inside coralsGroup update their active level
            this.coralsGroup.children.forEach(child => {
                if (child && child.lod && typeof child.lod.update === 'function') {
                    try { child.lod.update(activeCam); } catch (e) { /* ignore */ }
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
            // Update LOD on seaweeds as well
            this.seaweedsGroup.children.forEach(child => {
                if (child && child.lod && typeof child.lod.update === 'function') {
                    try { child.lod.update(activeCam); } catch (e) { /* ignore */ }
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
                this.flock.panicFactor = this.flockParams.panicFactor;
            }
        } else if (this.flock) {
            // if not animating, ensure flock center follows GUI fields
            this.flock.center.x = this.flockCenter.x;
            this.flock.center.y = this.flockCenter.y;
            this.flock.center.z = this.flockCenter.z;
            if (this.flockParams) {
                this.flock.spread = this.flockParams.spread;
                this.flock.avoidRadius = this.flockParams.avoidRadius;
                this.flock.panicFactor = this.flockParams.panicFactor;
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
