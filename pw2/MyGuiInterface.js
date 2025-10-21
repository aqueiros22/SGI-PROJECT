import { GUI } from 'three/addons/libs/lil-gui.module.min.js';
import { MyApp } from './MyApp.js';
import { MyContents } from './MyContents.js';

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
        //  polygon mode toggle (fill/wireframe)
        const viewFolder = this.datgui.addFolder('View');
        viewFolder.add(this.contents, 'wireframe').name('wireframe').onChange(v => this.contents.setWireframe(v));
        viewFolder.open();

        // adds a folder to the gui interface for the camera
        const cameraFolder = this.datgui.addFolder('Camera')
        cameraFolder.add(this.app, 'activeCameraName', [ 'FreeFly', 'Underwater', 'Fixed', 'Left', 'Top', 'Front' ] ).name("active camera");
        // note that we are using a property from the app 
        cameraFolder.add(this.app.activeCamera.position, 'x', -20, 20).name("x coord");
        cameraFolder.open();

        // adds a folder to the gui interface for the fish
        const fishFolder = this.datgui.addFolder('Fish')
        //body lenght, color, fin size, fin color
        fishFolder.add(this.contents.fishGroup.children[0], 'body_length', 0.5, 3.0).name('Body length')
        .onChange(value => {
            this.contents.fishGroup.children[0] = value;
            this.contents.update();
        });
        fishFolder.open();
    }
}

export { MyGuiInterface };
