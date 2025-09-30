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

         // SPOTLIGHT controls
        if (this.contents.spotLight) {
            
            // ângulo em graus para o GUI
            const spotData = {
                color: this.contents.spotLight.color.getHex(),
                angleDeg: THREE.MathUtils.radToDeg(this.contents.spotLight.angle) // converte rad para deg
            };

            const spotFolder = this.datgui.addFolder('SpotLight');

            // cor
            spotFolder.addColor(spotData, 'color').name("color").onChange((value) => {
                this.contents.spotLight.color.set(value);
            });

            // intensidade, distância, penumbra, decay
            spotFolder.add(this.contents.spotLight, 'intensity', 0, 50).name("intensity");
            spotFolder.add(this.contents.spotLight, 'distance', 0, 50).name("distance");
            spotFolder.add(this.contents.spotLight, 'penumbra', 0, 1).name("penumbra");
            spotFolder.add(this.contents.spotLight, 'decay', 0, 5).name("decay");

            // ângulo (graus)
            spotFolder.add(spotData, 'angleDeg', 0, 90).name("angle (deg)").onChange((value) => {
                this.contents.spotLight.angle = THREE.MathUtils.degToRad(value); // converte para rad
                if (this.contents.spotHelper) this.contents.spotHelper.update();
            });

            // posição Y
            spotFolder.add(this.contents.spotLight.position, 'y', -10, 20).name("pos Y");

            // target Y
            spotFolder.add(this.contents.spotLight.target.position, 'y', -10, 20).name("target Y").onChange(() => {
               if (this.contents.spotHelper) this.contents.spotHelper.update();
            });

            // visibilidade
            spotFolder.add(this.contents.spotLight, 'visible').name("visible");

            spotFolder.open();

        }   
        // adds a folder to the gui interface for the wall texture
        const wallFolder = this.datgui.addFolder('Wall Texture')
        wallFolder.add(this.app, 'wrapMode', ['Repeat', 'ClampToEdge']).name("wrap mode").onChange( (value) => { this.contents.updateWallWrapMode(value) } );
        wallFolder.open()
    }
}

export { MyGuiInterface };