import { GUI } from 'three/addons/libs/lil-gui.module.min.js';
import * as THREE from 'three';
import { MyApp } from './MyApp.js';
import { MyContents } from './MyContents.js';

/**
    This class customizes the gui interface for the app
*/
class MyGuiInterface  {

    /**
     * * @param {MyApp} app The application object 
     */
    constructor(app) {
        this.app = app
        this.datgui =  new GUI();
        this.contents = null
    }

    /**
     * Set the contents object
     * @param {MyContents} contents the contents objects 
     */
    setContents(contents) {
        this.contents = contents
    }

    /**
     * Initialize the gui interface
     */
    init() {
        //  polygon mode toggle (fill/wireframe)
        const viewFolder = this.datgui.addFolder('View');
        viewFolder.add(this.contents, 'wireframe').name('wireframe').onChange(v => this.contents.setWireframe(v));
        viewFolder.open();

        // adds a folder to the gui interface for the camera
        const cameraFolder = this.datgui.addFolder('Camera')
        cameraFolder.add(this.app, 'activeCameraName', [ 'FreeFly', 'Submarine', 'Fixed', 'Left', 'Top', 'Front' ] ).name("active camera");
        // note that we are using a property from the app 
        cameraFolder.add(this.app.activeCamera.position, 'x', -20, 20).name("x coord");
        cameraFolder.open();

        // Global Current (wind) controls for coral sway
        const windFolder = this.datgui.addFolder('Current (Sway)');
        windFolder.add(this.contents.wind, 'speed', 0.1, 2.0, 0.05).name('Speed');
        windFolder.add(this.contents.wind, 'freq', 0.5, 3.0, 0.05).name('Vertical Freq');
        windFolder.add(this.contents.wind, 'angleDeg', 0, 360, 1).name('Direction');
        windFolder.open();

        // Bubbles controls (apply to all MyBubbleGroup instances in bubblesGroup)
        const bubblesFolder = this.datgui.addFolder('Bubbles (Vents)');
        // default values match typical MyBubbleGroup defaults
        this._bubbleParams = {
            riseHeight: 20.0,
            ascendSpeed: 1,
            lifeMin: 5,
            lifeMax: 10,
            swirlStrength: 0.8,
            spawnRate: 8
        };

        const applyToAll = () => {
            if (!this.contents || !this.contents.bubblesGroup) return;
            this.contents.bubblesGroup.traverse(obj => {
                // target MyBubbleGroup instances (they have a _bubbles array)
                if (!obj || !obj._bubbles) return;
                obj._riseHeight = this._bubbleParams.riseHeight;
                obj._ascendSpeed = this._bubbleParams.ascendSpeed;
                obj._lifeRange = [this._bubbleParams.lifeMin, this._bubbleParams.lifeMax];
                obj._swirlStrength = this._bubbleParams.swirlStrength;
                obj._spawnRate = this._bubbleParams.spawnRate;
                // also update existing bubbles' userData.speed and life so changes take effect immediately
                for (const b of obj._bubbles) {
                    if (!b.userData) continue;
                    b.userData.life = THREE.MathUtils.lerp(obj._lifeRange[0], obj._lifeRange[1], Math.random());
                    b.userData.speed = obj._ascendSpeed * THREE.MathUtils.lerp(0.9, 1.2, Math.random());
                }
            });
        };

    bubblesFolder.add(this._bubbleParams, 'riseHeight', 0.5, 100.0, 0.1).name('Rise Height').onChange(applyToAll);
    bubblesFolder.add(this._bubbleParams, 'ascendSpeed', 0.01, 2.0, 0.01).name('Ascend Speed').onChange(applyToAll);
    bubblesFolder.add(this._bubbleParams, 'lifeMin', 0.1, 20.0, 0.1).name('Life Min').onChange(v => { if (v > this._bubbleParams.lifeMax) this._bubbleParams.lifeMax = v; applyToAll(); });
    bubblesFolder.add(this._bubbleParams, 'lifeMax', 0.1, 60.0, 0.1).name('Life Max').onChange(v => { if (v < this._bubbleParams.lifeMin) this._bubbleParams.lifeMin = v; applyToAll(); });
    bubblesFolder.add(this._bubbleParams, 'swirlStrength', 0.0, 10.0, 0.05).name('Swirl Strength').onChange(applyToAll);
    bubblesFolder.add(this._bubbleParams, 'spawnRate', 0.0, 20.0, 0.1).name('Spawn Rate (b/s)').onChange(applyToAll);
    bubblesFolder.add({ randomize: () => { this._bubbleParams.lifeMin = 1.6; this._bubbleParams.lifeMax = 3.2; this._bubbleParams.riseHeight = 4.0; this._bubbleParams.swirlStrength = 0.8; this._bubbleParams.spawnRate = 4.0; applyToAll(); } }, 'randomize').name('Reset Bubbles');
        bubblesFolder.open();

        // Small flock controls
        const flockFolder = this.datgui.addFolder('Flock');
        // ensure initial values exist on contents
        if (this.contents.flockCenter === undefined) {
            this.contents.flockCenter = { x: 0.5, y: 3.0, z: 0 };
        }
        if (this.contents.flockParams === undefined) {
            this.contents.flockParams = { spread: 2.2, avoidRadius: 2.2, panicFactor: 3.0 };
        }

        flockFolder.add(this.contents.flockParams, 'spread', 0.5, 8.0, 0.1).name('spread').onChange(v => {
            if (this.contents.flock) {
                // prefer a proper API if available so redistribution can be handled safely
                if (typeof this.contents.flock.setSpread === 'function') {
                    this.contents.flock.setSpread(v, true);
                } else {
                    this.contents.flock.spread = v;
                }
            }
        });
        // avoidance controls: radius, repulsion strength, panic impulse
        flockFolder.add(this.contents.flockParams, 'avoidRadius', 0.2, 8.0, 0.05).name('avoid radius').onChange(v => {
            if (this.contents.flock) {
                this.contents.flock.avoidRadius = v;
            }
        });
        // Combined panic factor: controls repulsion strength and immediacy
        flockFolder.add(this.contents.flockParams, 'panicFactor', 0.0, 8.0, 0.1).name('panic factor').onChange(v => {
            if (this.contents.flock) {
                this.contents.flock.panicFactor = v;
            }
        });
        flockFolder.open();

        // --- NEW FOLDER: OPTIMIZATION & BVH ---
        const bvhFolder = this.datgui.addFolder('Optimization & BVH');
        
        bvhFolder.add(this.contents, 'useBVH').name('Enable Acceleration').onChange(val => {
            // Propagate the change to the Flock
            if (this.contents.flock) {
                this.contents.flock.useBVH = val;
            }
            console.log("BVH Acceleration:", val ? "ON" : "OFF");
        });

        bvhFolder.add(this.contents, 'showBVHHelper').name('Show Helper').onChange(val => {
            // Helper logic is handled inside MyContents
            this.contents.updateBVHHelperState();
        });
        
        bvhFolder.open();

        // --- SUBMARINE LIGHTS FOLDER ---
        const lightsFolder = this.datgui.addFolder('Submarine Lights');
        
        if (this.contents.submarine) {
            const sub = this.contents.submarine;
            const lc = sub.lightControls;
            
            // Front spotlight controls
            const frontFolder = lightsFolder.addFolder('Front Light');
            frontFolder.add(lc, 'frontLightOn').name('Enable').onChange(v => {
                if (sub.spotLight) sub.spotLight.visible = v;
                // Update dome glass material
                if (sub.dome && sub.dome.material) {
                    if (v) {
                        // Light on: make glass emissive with spotlight color
                        sub.dome.material.emissive.copy(sub.spotLight.color);
                        sub.dome.material.emissiveIntensity = 1;
                    } else {
                        // Light off: remove emissive
                        sub.dome.material.emissive.setHex(0x000000);
                        sub.dome.material.emissiveIntensity = 0;
                    }
                }
            });
            
            frontFolder.addColor(lc, 'frontLightColor').name('Color').onChange(v => {
                if (sub.spotLight) {
                    sub.spotLight.color.set(v);
                    // Update dome emissive color if light is on
                    if (lc.frontLightOn && sub.dome && sub.dome.material) {
                        sub.dome.material.emissive.copy(sub.spotLight.color);
                    }
                }
            });
            frontFolder.add(lc, 'frontLightIntensity', 50, 400, 10).name('Intensity').onChange(v => {
                if (sub.spotLight) sub.spotLight.intensity = v;
            });
            frontFolder.add(lc, 'frontLightDecay', 1.0, 5.0, 0.1).name('Decay (Attenuation)').onChange(v => {
                if (sub.spotLight) sub.spotLight.decay = v;
            });
            frontFolder.open();
            
            // Warning light controls
            const warningFolder = lightsFolder.addFolder('Warning Light');
            warningFolder.add(lc, 'warningLightOn').name('Enable').onChange(v => {
                if (sub.warningLight) sub.warningLight.visible = v;
                if (sub.warningBulb) sub.warningBulb.visible = v;
            });
            warningFolder.add(lc, 'warningFlashSpeed', 0.5, 5.0, 0.1).name('Flash Speed (Hz)');
            warningFolder.open();
            
            lightsFolder.open();
        }

        // --- SHARK CONTROLS ---
        if (this.contents.shark) {
            const shark = this.contents.shark;
            const sp = shark.swimPath || { center: new THREE.Vector3(0, 4, 0), radius: 8, height: 0 };
            const sharkFolder = this.datgui.addFolder('Shark');

            // Backing params for GUI
            const p = {
                centerX: sp.center.x,
                centerY: sp.center.y,
                centerZ: sp.center.z,
                radius: sp.radius,
                duration: shark.pathDuration || 120,
                speed: shark.swimSpeed || 1.0,
                height: sp.height || 0,
                headingFix: (shark.model && shark.model.rotation) ? shark.model.rotation.y : 0,
                showGizmo: !!(shark.forwardGizmo ? shark.forwardGizmo.visible : true),
                gizmoLength: shark.forwardGizmoLength || 2.0,
                gizmoOffset: shark.forwardGizmoOffset || 0.5,
                gizmoMode: shark.gizmoMode || 'model'
            };

            const applyCenter = () => {
                if (!shark.swimPath) shark.setPatrolPath(new THREE.Vector3(0, 4, 0), 8, 0);
                shark.swimPath.center.set(p.centerX, p.centerY, p.centerZ);
            };
            const applyRadius = () => { if (shark.swimPath) shark.swimPath.radius = Math.max(0.01, p.radius); };
            const applyHeight = () => { if (shark.swimPath) shark.swimPath.height = Math.max(0, p.height); };
            const applyTiming = () => { shark.pathDuration = Math.max(0.1, p.duration); shark.swimSpeed = Math.max(0.001, p.speed); };
            const applyHeading = () => { if (shark.model) shark.model.rotation.y = p.headingFix; };
            const applyGizmo = () => {
                shark.forwardGizmoLength = p.gizmoLength;
                shark.forwardGizmoOffset = p.gizmoOffset;
                shark.gizmoMode = p.gizmoMode;
                if (shark.forwardGizmo) {
                    shark.forwardGizmo.visible = p.showGizmo;
                    if (typeof shark.forwardGizmo.setLength === 'function') shark.forwardGizmo.setLength(p.gizmoLength);
                    // Position/orientation is updated every frame in MyShark.update
                }
            };

            sharkFolder.add(p, 'centerX', -50, 50, 0.1).name('Center X').onChange(applyCenter);
            sharkFolder.add(p, 'centerY', -10, 50, 0.1).name('Center Y').onChange(applyCenter);
            sharkFolder.add(p, 'centerZ', -50, 50, 0.1).name('Center Z').onChange(applyCenter);
            sharkFolder.add(p, 'radius', 0.1, 50, 0.1).name('Radius').onChange(applyRadius);
            sharkFolder.add(p, 'duration', 5, 600, 1).name('Lap Duration (s)').onChange(applyTiming);
            sharkFolder.add(p, 'speed', 0.1, 5.0, 0.05).name('Speed Factor').onChange(applyTiming);
            sharkFolder.add(p, 'height', 0, 10, 0.05).name('Height').onChange(applyHeight);
            sharkFolder.add(p, 'headingFix', -Math.PI, Math.PI, 0.01).name('Heading Fix (rad)').onChange(applyHeading);
            // Forward gizmo controls
            sharkFolder.add(p, 'showGizmo').name('Show Forward Gizmo').onChange(applyGizmo);
            sharkFolder.add(p, 'gizmoMode', [ 'model', 'path' ]).name('Gizmo Mode').onChange(applyGizmo);
            sharkFolder.add(p, 'gizmoLength', 0.1, 10.0, 0.1).name('Gizmo Length').onChange(applyGizmo);
            sharkFolder.add(p, 'gizmoOffset', -5.0, 5.0, 0.05).name('Gizmo Offset Z').onChange(applyGizmo);

            // Utility: set center to current position quickly
            sharkFolder.add({ setCenterHere: () => {
                p.centerX = shark.position.x;
                p.centerY = shark.position.y;
                p.centerZ = shark.position.z;
                applyCenter();
            }}, 'setCenterHere').name('Center Here');

            sharkFolder.open();
        }
    }
}

export { MyGuiInterface };