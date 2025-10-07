import * as THREE from 'three';
import { MyAxis } from './MyAxis.js';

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
    }

    
    /**
     * initializes the contents
     */
    init() {
       
        // create once 
        if (this.axis === null) {
            // create and attach the axis to the scene
            this.axis = new MyAxis(this)
            this.app.scene.add(this.axis)
        }

        // add a point light on top of the model
        const pointLight = new THREE.PointLight( 0xffffff, 500, 0 );
        pointLight.position.set( 0, 20, 0 );
        this.app.scene.add( pointLight );

        // add a point light helper for the previous point light
        const sphereSize = 0.5;
        const pointLightHelper = new THREE.PointLightHelper( pointLight, sphereSize );
        this.app.scene.add( pointLightHelper );

        // add an ambient light
        const ambientLight = new THREE.AmbientLight( 0x555555 );
        this.app.scene.add( ambientLight );

        // criação de um "grafo" em jeito de exemplo de dois nós ascendentes para o mesmo nó descendente.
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

        this.group3 = new THREE.Group();
        this.group3.scale.set(0.5, 0.5, 0.5);
        this.group3.position.set(-5.0,0.0,0.0)
        this.group3.add(cloned)

        this.app.scene.add(this.group2)
        this.app.scene.add(this.group3)

        this.count = 0

    }
    
    /**
     * updates the diffuse plane color and the material
     * @param {THREE.Color} value 
     */
    updateDiffusePlaneColor(value) {
       
    }
    /**
     * updates the specular plane color and the material
     * @param {THREE.Color} value 
     */
    updateSpecularPlaneColor(value) {
        
    }
    /**
     * updates the plane shininess and the material
     * @param {number} value 
     */
    updatePlaneShininess(value) {
      
    }
    
    /**
     * rebuilds the box mesh if required
     * this method is called from the gui interface
     */
    rebuildBox() {
    }
    

    /**
     * updates the contents
     * this method is called from the render method of the app
     * 
     */
    update() {
        this.count += 1
        // depois de 2 segundos
	    if (this.count === 120) { // aprox 2 segundos (60fps)
	        // troca a propriedade cor do material da box.
            // isto troca o aspeto de todos os objetos a quem foi atribuído
            // este material (no exemplo, apenas 1 objeto)
            this.boxMaterial.color.setRGB( 0 ,1, 1 )
        }
        
    }

}

export { MyContents };