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
        viewFolder.add(this.contents, 'videoBackgroundEnabled').name('Video Background').onChange(v => this.contents.setVideoBackgroundEnabled(v));
        viewFolder.add(this.contents, 'sandPuffsEnabled').name('Sand Puffs');
        viewFolder.add(this.contents, 'marineSnowEnabled').name('Marine Snow').onChange(v => {
            if (this.contents.marineSnow) this.contents.marineSnow.visible = v;
        });
        viewFolder.add(this.contents, 'bubbleLODLabel').name('Bubble LOD').listen();
        viewFolder.open();

        // adds a folder to the gui interface for the camera
        const cameraFolder = this.datgui.addFolder('Camera')
        cameraFolder.add(this.app, 'activeCameraName', [ 'FreeFly', 'Submarine', 'Fixed', 'Left', 'Top', 'Front' ] ).name("active camera");
        // note that we are using a property from the app 
        cameraFolder.add(this.app.activeCamera.position, 'x', -20, 20).name("x coord");
        cameraFolder.open();

        // Depth of Field controls (for FreeFly camera)
        const dofFolder = this.datgui.addFolder('Depth of Field');
        dofFolder.add(this.app.dofParams, 'enabled').name('Enable DoF');
        dofFolder.add(this.app.dofParams, 'focus', 1.0, 100.0, 0.5).name('Focus Distance');
        dofFolder.add(this.app.dofParams, 'aperture', 0.0, 0.005, 0.00005).name('Aperture');
        dofFolder.add(this.app.dofParams, 'maxblur', 0.0, 0.02, 0.001).name('Max Blur');
        dofFolder.open();

        // Periscope HUD controls (for Submarine camera)
        const periscopeFolder = this.datgui.addFolder('Periscope HUD');
        periscopeFolder.add(this.app.periscopeParams, 'enabled').name('Enable Periscope');
        periscopeFolder.add(this.app.periscopeParams, 'vignetteRadius', 0.5, 1.0, 0.01).name('Viewport Radius');
        periscopeFolder.add(this.app.periscopeParams, 'borderWidth', 0.0, 0.2, 0.01).name('Border Width');
        periscopeFolder.add(this.app.periscopeParams, 'tintStrength', 0.0, 1.0, 0.05).name('Tint Strength');
        periscopeFolder.add(this.app.periscopeParams, 'dirtOpacity', 0.0, 1.0, 0.05).name('Lens Dirt');
        
        // Periscope DoF sub-folder
        const periscopeDofFolder = periscopeFolder.addFolder('Periscope DoF');
        periscopeDofFolder.add(this.app.periscopeParams, 'dofEnabled').name('Enable DoF');
        periscopeDofFolder.add(this.app.periscopeParams, 'dofFocus', 1.0, 50.0, 0.5).name('Focus');
        periscopeDofFolder.add(this.app.periscopeParams, 'dofAperture', 0.0, 0.005, 0.0001).name('Aperture');
        periscopeDofFolder.add(this.app.periscopeParams, 'dofMaxblur', 0.0, 0.02, 0.001).name('Max Blur');
        periscopeDofFolder.open();
        
        periscopeFolder.open();

        // Global Current (wind) controls for coral sway
        const windFolder = this.datgui.addFolder('Current (Sway)');
        windFolder.add(this.contents.wind, 'speed', 0.1, 2.0, 0.05).name('Speed');
        windFolder.add(this.contents.wind, 'freq', 0.5, 3.0, 0.05).name('Vertical Freq');
        windFolder.add(this.contents.wind, 'angleDeg', 0, 360, 1).name('Direction');
        windFolder.open();


        // Small flock controls
        const flockFolder = this.datgui.addFolder('Flock');
        // ensure initial values exist on contents
        if (this.contents.flockCenter === undefined) {
            this.contents.flockCenter = { x: 0.5, y: 3.0, z: 0 };
        }
        if (this.contents.flockParams === undefined) {
            this.contents.flockParams = { spread: 2.2, avoidRadius: 4.0, panicFactor: 5.0 };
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
        flockFolder.add(this.contents.flockParams, 'avoidRadius', 0.0, 10.0, 0.1).name('avoid radius').onChange(v => {
            if (this.contents.flock) {
                this.contents.flock.avoidRadius = v;
            }
        });
        // Combined panic factor: controls repulsion strength and immediacy
        flockFolder.add(this.contents.flockParams, 'panicFactor', 0.0, 10.0, 0.1).name('panic factor').onChange(v => {
            if (this.contents.flock) {
                this.contents.flock.panicFactor = v;
            }
        });
        flockFolder.open();

        // BVH & Optimization folder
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

        // Submarine Lights controls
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

            // Shield controls
            const shieldFolder = this.datgui.addFolder('Submarine Shield');
            const sc = sub.shieldControls;
            
            shieldFolder.add(sc, 'enabled').name('Enable Shield').onChange(v => {
                sub.setShieldEnabled(v);
            });
            
            shieldFolder.addColor(sc, 'color').name('Glow Color').onChange(v => {
                sub.updateShieldParams();
            });
            
            shieldFolder.add(sc, 'c', 0.0, 1.0, 0.01).name('c (Coefficient)').onChange(v => {
                sub.updateShieldParams();
            });
            
            shieldFolder.add(sc, 'p', 0.5, 5.0, 0.1).name('p (Power)').onChange(v => {
                sub.updateShieldParams();
            });
            
            shieldFolder.add(sc, 'pulseSpeed', 0.0, 10.0, 0.1).name('Pulse Speed').onChange(v => {
                sub.updateShieldParams();
            });
            
            shieldFolder.add(sc, 'pulseIntensity', 0.0, 1.0, 0.01).name('Pulse Intensity').onChange(v => {
                sub.updateShieldParams();
            });
            
            shieldFolder.open();
        }
    }
}

export { MyGuiInterface };