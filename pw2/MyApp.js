import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { PeriscopePass } from './shaders/PeriscopePass.js';
import { createFogPass } from './shaders/FogPass.js';
import { PeriscopeHUD } from './shaders/PeriscopeHUD.js';
import { MyContents } from './MyContents.js';
import { MyGuiInterface } from './MyGuiInterface.js';
import Stats from 'three/addons/libs/stats.module.js'

/**
 * This class contains the application object
 */
class MyApp  {
    /**
     * the constructor
     */
    constructor() {
        this.scene = null
        this.stats = null

        // camera related attributes
        this.activeCamera = null
        this.activeCameraName = null
        this.lastCameraName = null
        this.cameras = []
        this.frustumSize = 20

        // other attributes
        this.renderer = null
        this.controls = null
        this.gui = null
        this.axis = null
        this.contents = null

        // Post-processing
        this.composer = null
        this.bokehPass = null
        this.dofParams = {
            enabled: true,
            focus: 10.0,
            aperture: 0.0,
            maxblur: 0.005
        }

        // Periscope post-processing
        this.periscopeComposer = null
        this.periscopePass = null
        this.periscopeHUD = null
        this.periscopeParams = {
            enabled: true,
            vignetteRadius: 0.85,
            vignetteSoftness: 0.05,
            borderWidth: 0.08,
            tintStrength: 0.4,
            dirtOpacity: 0.5,
            dofEnabled: true,
            dofFocus: 8.0,
            dofAperture: 0.001,
            dofMaxblur: 0.008
        }
    }
    /**
     * initializes the application
     */
    init() {
        // Create an empty scene
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color( 0x101010 );

        this.stats = new Stats()
        this.stats.showPanel(1) // 0: fps, 1: ms, 2: mb, 3+: custom
        document.body.appendChild(this.stats.dom)

        this.initCameras();
        this.setActiveCamera('FreeFly')

        // Create a renderer with Antialiasing
        this.renderer = new THREE.WebGLRenderer({antialias:true});
        this.renderer.setPixelRatio( window.devicePixelRatio );
        this.renderer.setClearColor("#000000");

        // Enable shadow mapping
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap; // Soft shadows

        // Configure renderer size
        this.renderer.setSize( window.innerWidth, window.innerHeight );

        // Append Renderer to DOM
        document.getElementById("canvas").appendChild( this.renderer.domElement );

        // manage window resizes
        window.addEventListener('resize', this.onResize.bind(this), false );

        // Initialize post-processing (will be fully set up after contents are ready)
        this.initPostProcessing();
    }

    /**
     * initializes post-processing effects (EffectComposer with Depth of Field)
     */
    initPostProcessing() {
        // Create EffectComposer for FreeFly camera
        this.composer = new EffectComposer(this.renderer);


        // RenderPass renders the scene normally first
        const renderPass = new RenderPass(this.scene, this.activeCamera);
        this.composer.addPass(renderPass);
        this.renderPass = renderPass;

        // Fog pass (underwater fog effect)
        this.fogPass = createFogPass(0x3a6ea5, 0.05); // blueish fog
        this.composer.addPass(this.fogPass);


        // BokehPass for Depth of Field effect
        this.bokehPass = new BokehPass(this.scene, this.activeCamera, {
            focus: this.dofParams.focus,
            aperture: this.dofParams.aperture,
            maxblur: this.dofParams.maxblur
        });
        this.composer.addPass(this.bokehPass);

        // Create separate EffectComposer for Periscope/Submarine camera
        this.initPeriscopePostProcessing();
    }

    /**
     * initializes periscope post-processing effects
     */
    initPeriscopePostProcessing() {
        this.periscopeComposer = new EffectComposer(this.renderer);


        // RenderPass for periscope
        const periscopeRenderPass = new RenderPass(this.scene, this.cameras['Submarine']);
        this.periscopeComposer.addPass(periscopeRenderPass);
        this.periscopeRenderPass = periscopeRenderPass;

        // Fog pass for periscope view
        this.periscopeFogPass = createFogPass(0x3a6ea5, 0.05);
        this.periscopeComposer.addPass(this.periscopeFogPass);

        // Bokeh pass for periscope DoF
        this.periscopeBokehPass = new BokehPass(this.scene, this.cameras['Submarine'], {
            focus: this.periscopeParams.dofFocus,
            aperture: this.periscopeParams.dofAperture,
            maxblur: this.periscopeParams.dofMaxblur
        });
        this.periscopeComposer.addPass(this.periscopeBokehPass);

        // Periscope effect pass (tint, vignette, crosshair, dirt, circular clip)
        this.periscopePass = new PeriscopePass({
            vignetteRadius: this.periscopeParams.vignetteRadius,
            vignetteSoftness: this.periscopeParams.vignetteSoftness,
            borderWidth: this.periscopeParams.borderWidth,
            tintColor: new THREE.Color(0.7, 1.0, 0.6),
            tintStrength: this.periscopeParams.tintStrength,
            dirtOpacity: this.periscopeParams.dirtOpacity
        });
        this.periscopeComposer.addPass(this.periscopePass);

        // Create HUD for coordinates display
        this.periscopeHUD = new PeriscopeHUD({
            fontSize: 24,
            color: '#00ff66'
        });
        this.periscopeHUD.setVisible(false);
    }

    /**
     * initializes all the cameras
     */
    initCameras() {
        const aspect = window.innerWidth / window.innerHeight;

        // Free-fly (perspective "normal")
        const free = new THREE.PerspectiveCamera( 70, aspect, 0.1, 1000 )
        free.position.set(0, 10, 15)
        free.lookAt(0,0,0)
        this.cameras['FreeFly'] = free

        // Submarine view (perspective, firtst-person)
        const underwater = new THREE.PerspectiveCamera( 70, aspect, 0.1, 1000 )
        underwater.position.set(0.5, 0.8, 2.0)
        underwater.lookAt(1.5, 0.8, 2.0);
        this.cameras['Submarine'] = underwater

        // Fixed aquarium view (estática, mais afastada)
        const fixed = new THREE.PerspectiveCamera( 70, aspect, 0.3, 2000 )
        fixed.position.set(0, 10, 20)
        fixed.lookAt(0,0,0)
        this.cameras['Fixed'] = fixed

        // Ortho helpers (mantidos)
        const left = -this.frustumSize / 2 * aspect
        const right = this.frustumSize /2 * aspect 
        const top = this.frustumSize / 2 
        const bottom = -this.frustumSize / 2
        const near = -this.frustumSize /2
        const far =  this.frustumSize

        const orthoLeft = new THREE.OrthographicCamera( left, right, top, bottom, near, far);
        orthoLeft.zoom = 1.3
        orthoLeft.updateProjectionMatrix()
        orthoLeft.up = new THREE.Vector3(0,1,0);
        orthoLeft.position.set(-this.frustumSize /4,2,0) 
        orthoLeft.lookAt( new THREE.Vector3(0,0,0) );
        this.cameras['Left'] = orthoLeft

        const orthoTop = new THREE.OrthographicCamera( left, right, top, bottom, near, far);
        orthoTop.zoom = 0.7
        orthoTop.up = new THREE.Vector3(0,0,1);
        orthoTop.position.set(0, this.frustumSize /4, 0) 
        orthoTop.lookAt( new THREE.Vector3(0,0,0) );
        this.cameras['Top'] = orthoTop

        const orthoFront = new THREE.OrthographicCamera( left, right, top, bottom, near, far);
        orthoFront.up = new THREE.Vector3(0,1,0);
        orthoFront.position.set(0,0, this.frustumSize /4) 
        orthoFront.lookAt( new THREE.Vector3(0,0,0) );
        this.cameras['Front'] = orthoFront
    }

    /**
     * sets the active camera by name
     * @param {String} cameraName 
     */
    setActiveCamera(cameraName) {   
        this.activeCameraName = cameraName
        this.activeCamera = this.cameras[this.activeCameraName]
    }

    /**
     * updates the active camera if required
     * this function is called in the render loop
     * when the active camera name changes
     * it updates the active camera and the controls
     */
    updateCameraIfRequired() {

        // camera changed?
        if (this.lastCameraName !== this.activeCameraName) {
            this.lastCameraName = this.activeCameraName;
            this.activeCamera = this.cameras[this.activeCameraName]
            document.getElementById("camera").innerHTML = this.activeCameraName
           
            // call on resize to update the camera aspect ratio
            // among other things
            this.onResize()

            // are the controls yet?
            if (this.controls === null) {
                // Orbit controls allow the camera to orbit around a target.
                this.controls = new OrbitControls( this.activeCamera, this.renderer.domElement );
                this.controls.enableZoom = true;
                this.controls.update();
            }

            // Update post-processing camera reference
            if (this.renderPass) {
                this.renderPass.camera = this.activeCamera;
            }
            if (this.bokehPass) {
                this.bokehPass.camera = this.activeCamera;
            }
            else {
                this.controls.object = this.activeCamera
            }

            // notify contents para efeitos (e.g., underwater fog)
            if (this.contents && typeof this.contents.onCameraChanged === 'function') {
                this.contents.onCameraChanged(this.activeCameraName)
            }
        }
    }

    /**
     * the window resize handler
     */
    onResize() {
        if (this.activeCamera !== undefined && this.activeCamera !== null) {
            this.activeCamera.aspect = window.innerWidth / window.innerHeight;
            this.activeCamera.updateProjectionMatrix();
            this.renderer.setSize( window.innerWidth, window.innerHeight );

            // Update composer size
            if (this.composer) {
                this.composer.setSize(window.innerWidth, window.innerHeight);
            }
            
            // Update periscope composer size
            if (this.periscopeComposer) {
                this.periscopeComposer.setSize(window.innerWidth, window.innerHeight);
            }
        }
    }
    /**
     * 
     * @param {MyContents} contents the contents object 
     */
    setContents(contents) {
        this.contents = contents;
    }

    /**
     * @param {MyGuiInterface} contents the gui interface object
     */
    setGui(gui) {   
        this.gui = gui
    }

    /**
    * the main render function. Called in a requestAnimationFrame loop
    */
    render () {
        this.stats.begin()
        this.updateCameraIfRequired()

        // update the animation if contents were provided
        if (this.activeCamera !== undefined && this.activeCamera !== null) {
            this.contents.update()
        }

        // update orbit controls only when enabled (disabled in Underwater view)
        if (this.controls && this.controls.enabled) {
            this.controls.update();
        }

        // render the scene (use composer for DoF on FreeFly camera, periscope for Submarine, else standard render)
        if (this.activeCameraName === 'Submarine' && this.periscopeComposer && this.periscopeParams.enabled) {
            // Update periscope camera reference
            if (this.periscopeRenderPass) {
                this.periscopeRenderPass.camera = this.activeCamera;
            }
            if (this.periscopeBokehPass) {
                this.periscopeBokehPass.camera = this.activeCamera;
                // Update DoF params
                if (this.periscopeParams.dofEnabled && this.periscopeBokehPass.uniforms) {
                    this.periscopeBokehPass.uniforms['focus'].value = this.periscopeParams.dofFocus;
                    this.periscopeBokehPass.uniforms['aperture'].value = this.periscopeParams.dofAperture;
                    this.periscopeBokehPass.uniforms['maxblur'].value = this.periscopeParams.dofMaxblur;
                } else if (this.periscopeBokehPass.uniforms) {
                    this.periscopeBokehPass.uniforms['aperture'].value = 0;
                }
            }
            // Update periscope pass params
            if (this.periscopePass && this.periscopePass.uniforms) {
                this.periscopePass.uniforms.uVignetteRadius.value = this.periscopeParams.vignetteRadius;
                this.periscopePass.uniforms.uVignetteSoftness.value = this.periscopeParams.vignetteSoftness;
                this.periscopePass.uniforms.uBorderWidth.value = this.periscopeParams.borderWidth;
                this.periscopePass.uniforms.uTintStrength.value = this.periscopeParams.tintStrength;
                this.periscopePass.uniforms.uDirtOpacity.value = this.periscopeParams.dirtOpacity;
            }
            
            // Update HUD
            if (this.periscopeHUD && this.contents && this.contents.submarine) {
                this.periscopeHUD.updateCoordinates(this.contents.submarine);
                this.periscopeHUD.setVisible(true);
                this.periscopeHUD.render(true);
            }
            
            this.periscopeComposer.render();
        } else if (this.composer && this.dofParams.enabled && this.activeCameraName === 'FreeFly') {
            // Hide periscope HUD when not in submarine view
            if (this.periscopeHUD) {
                this.periscopeHUD.setVisible(false);
                this.periscopeHUD.render(false);
            }
            
            // Update BokehPass uniforms from dofParams
            if (this.bokehPass && this.bokehPass.uniforms) {
                this.bokehPass.uniforms['focus'].value = this.dofParams.focus;
                this.bokehPass.uniforms['aperture'].value = this.dofParams.aperture;
                this.bokehPass.uniforms['maxblur'].value = this.dofParams.maxblur;
            }
            this.composer.render();
        } else {
            // Hide periscope HUD for other cameras
            if (this.periscopeHUD) {
                this.periscopeHUD.setVisible(false);
                this.periscopeHUD.render(false);
            }
            
            this.renderer.render(this.scene, this.activeCamera);
        }

        // subsequent async calls to the render loop
        requestAnimationFrame( this.render.bind(this) );

        this.lastCameraName = this.activeCameraName
        this.stats.end()
    }
}

export { MyApp };
