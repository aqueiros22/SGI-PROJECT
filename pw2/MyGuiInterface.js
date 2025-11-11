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
            this.contents.flockParams = { spread: 2.2, avoidRadius: 2.2, avoidStrength: 6.0, avoidPanic: 3.0 };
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
        flockFolder.open();
    }
}

export { MyGuiInterface };
