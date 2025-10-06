import { GUI } from 'three/addons/libs/lil-gui.module.min.js';
import { MyApp } from './MyApp.js';
import { MyContents } from './MyContents.js';
import * as THREE from 'three'

/**
    This class customizes the gui interface for the app
*/
class MyGuiInterface  {

    /**
     * 
     * @param {MyApp} app The application object 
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
        // add a folder to the gui interface for the box
        const boxFolder = this.datgui.addFolder( 'Box' );
        // note that we are using a property from the contents object 
        boxFolder.add(this.contents, 'boxMeshSize', 0, 10).name("size").onChange( () => { this.contents.rebuildBox() } );
        boxFolder.add(this.contents, 'boxEnabled', true).name("enabled");
        boxFolder.add(this.contents.boxDisplacement, 'x', -5, 5)
        boxFolder.add(this.contents.boxDisplacement, 'y', -5, 5)
        boxFolder.add(this.contents.boxDisplacement, 'z', -5, 5)
        boxFolder.open()
        
        const data = {  
            'diffuse color': this.contents.diffusePlaneColor,
            'specular color': this.contents.specularPlaneColor,
        };

        // adds a folder to the gui interface for the plane
        const planeFolder = this.datgui.addFolder( 'Plane' );
        planeFolder.addColor( data, 'diffuse color' ).onChange( (value) => { this.contents.updateDiffusePlaneColor(value) } );
        planeFolder.addColor( data, 'specular color' ).onChange( (value) => { this.contents.updateSpecularPlaneColor(value) } );
        planeFolder.add(this.contents, 'planeShininess', 0, 1000).name("shininess").onChange( (value) => { this.contents.updatePlaneShininess(value) } );
        planeFolder.open();

        // adds a folder to the gui interface for the camera
        const cameraFolder = this.datgui.addFolder('Camera')
        cameraFolder.add(this.app, 'activeCameraName', [ 'Perspective', 'Perspective2', 'Left', 'Top', 'Front', 'Right', 'Back' ] ).name("active camera");
        // note that we are using a property from the app 
        cameraFolder.add(this.app.activeCamera.position, 'x', 0, 10).name("x coord")
        cameraFolder.open()
        if (this.contents.directionalLight) {
            // Garantir que o helper existe
            if (!this.contents.directionalLightHelper) {
                this.contents.directionalLightHelper = new THREE.DirectionalLightHelper(
                    this.contents.directionalLight,
                    15
                );
                this.contents.directionalLightHelper.visible = false; // default off
                this.app.scene.add(this.contents.directionalLightHelper);
            }

            // Dados para o GUI
            const dirData = {
                color: this.contents.directionalLight.color.getHex(),
                showHelper: this.contents.directionalLightHelper.visible // valor atual
            };

            const dirFolder = this.datgui.addFolder('Directional Light');

            // Controlo da cor
            dirFolder.addColor(dirData, 'color')
                .name("Color")
                .onChange((value) => {
                    this.contents.directionalLight.color.set(value);
                });

            // Controlo para mostrar/esconder o helper
            dirFolder.add(dirData, 'showHelper')
                .name("Show Helper")
                .onChange((value) => {
                    this.contents.directionalLightHelper.visible = value;
                });

            dirFolder.open();
        }

        // SPOTLIGHT do candeeiro (lamp)
        if (this.contents && this.contents.lamp && this.contents.lamp.spotLight) {
            // criar helper se ainda não existir
            if (!this.contents.lampSpotHelper) {
                this.contents.lampSpotHelper = new THREE.SpotLightHelper(this.contents.lamp.spotLight);
                this.contents.lampSpotHelper.visible = false; // default off
                this.app.scene.add(this.contents.lampSpotHelper);
            }

            const lampSpot = this.contents.lamp.spotLight;
            const spotData = {
                color: lampSpot.color.getHex(),
                angleDeg: THREE.MathUtils.radToDeg(lampSpot.angle),
                showHelper: this.contents.lampSpotHelper.visible
            };

            const spotFolder = this.datgui.addFolder('Lamp SpotLight');

            // cor
            spotFolder.addColor(spotData, 'color').name('color').onChange((value) => {
                lampSpot.color.set(value);
            });

            // intensidade, distância, penumbra, decay
            spotFolder.add(lampSpot, 'intensity', 0, 50).name('intensity').onChange(() => { this.contents.lampSpotHelper.update(); });
            spotFolder.add(lampSpot, 'distance', 0, 50).name('distance').onChange(() => { this.contents.lampSpotHelper.update(); });
            spotFolder.add(lampSpot, 'penumbra', 0, 1).name('penumbra').onChange(() => { this.contents.lampSpotHelper.update(); });
            spotFolder.add(lampSpot, 'decay', 0, 5).name('decay').onChange(() => { this.contents.lampSpotHelper.update(); });

            // ângulo (graus)
            spotFolder.add(spotData, 'angleDeg', 0, 90).name('angle (deg)').onChange((value) => {
                lampSpot.angle = THREE.MathUtils.degToRad(value);
                this.contents.lampSpotHelper.update();
            });

            // posição da luz (X/Y/Z) — relativa ao candeeiro (object space)
            spotFolder.add(lampSpot.position, 'x', -1, 1).name('pos X').onChange(() => { this.contents.lampSpotHelper.update(); });
            spotFolder.add(lampSpot.position, 'y', 0, 2).name('pos Y').onChange(() => { this.contents.lampSpotHelper.update(); });
            spotFolder.add(lampSpot.position, 'z', -1, 1).name('pos Z').onChange(() => { this.contents.lampSpotHelper.update(); });

            // posição do target (X/Y/Z) — relativo ao candeeiro
            spotFolder.add(lampSpot.target.position, 'x', -2, 2).name('target X').onChange(() => { this.contents.lampSpotHelper.update(); });
            spotFolder.add(lampSpot.target.position, 'y', -1, 2).name('target Y').onChange(() => { this.contents.lampSpotHelper.update(); });
            spotFolder.add(lampSpot.target.position, 'z', -2, 2).name('target Z').onChange(() => { this.contents.lampSpotHelper.update(); });

            // helper visibility
            spotFolder.add(spotData, 'showHelper').name('show helper').onChange((value) => {
                this.contents.lampSpotHelper.visible = value;
            });

            // visibilidade da luz
            spotFolder.add(lampSpot, 'visible').name('visible');

            spotFolder.open();
        }
        // adds a folder to the gui interface for the wall texture
        const wallFolder = this.datgui.addFolder('Wall Texture')
        wallFolder.add(this.app, 'wrapMode', ['Repeat', 'ClampToEdge']).name("wrap mode").onChange( (value) => { this.contents.updateWallWrapMode(value) } );
        wallFolder.open()
    }
}

export { MyGuiInterface };