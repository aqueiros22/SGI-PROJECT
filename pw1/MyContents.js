import * as THREE from 'three';
import { MyAxis } from './MyAxis.js';
import { MyTable } from './MyTable.js';
import { MyChair } from './MyChair.js';
import { MyLamp } from './MyLamp.js';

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
        this.boxEnabled = false
        this.lastBoxEnabled = null
        this.boxDisplacement = new THREE.Vector3(0,2,0)

        // plane related attributes
        this.diffusePlaneColor = "#00ffff"
        this.specularPlaneColor = "#777777"
        this.planeShininess = 30
        this.planeMaterial = new THREE.MeshPhongMaterial({ color: this.diffusePlaneColor, 
            specular: this.specularPlaneColor, emissive: "#000000", shininess: this.planeShininess })

        //walls related attributes
        this.wallMaterial = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        });
        this.wallHeight = 6.0
        this.roomSize = 10.0
        this.wallMeshes = []
    }

    /**
     * builds the box mesh with material assigned
     */
    buildBox() {    
        let boxMaterial = new THREE.MeshPhongMaterial({ color: "#ffff77", 
        specular: "#000000", emissive: "#000000", shininess: 90 })

        // Create a Cube Mesh with basic material
        let box = new THREE.BoxGeometry(  this.boxMeshSize,  this.boxMeshSize,  this.boxMeshSize );
        this.boxMesh = new THREE.Mesh( box, boxMaterial );
        this.boxMesh.position.y = this.boxDisplacement.y;
        //this.boxMesh.rotation.x = -Math.PI / 6;
        //this.boxMesh.rotation.x = -Math.PI / 6;
        this.boxMesh.rotateX(-Math.PI / 6);
        this.boxMesh.rotateX(-Math.PI / 6);
        this.boxMesh.scale.set(3,2,1);
    }

    /** build 4 walls */
    buildWalls() {
        this.wallMeshes = [];

        let halfRoom = this.roomSize / 2.0;

        // Paredes frente e trás (largura = roomSize, altura = wallHeight)
        let wallGeometryFB = new THREE.PlaneGeometry(this.roomSize, this.wallHeight);

        // Frente
        let wallMesh1 = new THREE.Mesh(wallGeometryFB, this.wallMaterial);
        wallMesh1.position.set(0, this.wallHeight/2.0, -halfRoom);
        wallMesh1.rotation.y = 0; // virado para dentro
        this.app.scene.add(wallMesh1);
        this.wallMeshes.push(wallMesh1);

        // Trás
        let wallMesh2 = new THREE.Mesh(wallGeometryFB, this.wallMaterial);
        wallMesh2.position.set(0, this.wallHeight/2.0, halfRoom);
        wallMesh2.rotation.y = Math.PI; // virar para dentro
        this.app.scene.add(wallMesh2);
        this.wallMeshes.push(wallMesh2);

        // Paredes esquerda e direita (largura = roomSize, altura = wallHeight)
        let wallGeometryLR = new THREE.PlaneGeometry(this.roomSize, this.wallHeight);

        // Esquerda
        let wallMesh3 = new THREE.Mesh(wallGeometryLR, this.wallMaterial);
        wallMesh3.position.set(-halfRoom, this.wallHeight/2.0, 0);
        wallMesh3.rotation.y = Math.PI / 2;
        this.app.scene.add(wallMesh3);
        this.wallMeshes.push(wallMesh3);

        // Direita
        let wallMesh4 = new THREE.Mesh(wallGeometryLR, this.wallMaterial);
        wallMesh4.position.set(halfRoom, this.wallHeight/2.0, 0);
        wallMesh4.rotation.y = -Math.PI / 2;
        this.app.scene.add(wallMesh4);
        this.wallMeshes.push(wallMesh4);

        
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

        this.buildBox()

        this.buildWalls()
        
        // Create a Plane Mesh with basic material
        
        let plane = new THREE.PlaneGeometry( 10, 10 );
        this.planeMesh = new THREE.Mesh( plane, this.planeMaterial );
        this.planeMesh.rotation.x = -Math.PI / 2;
        this.planeMesh.position.y = -0;
        this.app.scene.add( this.planeMesh );

        this.myTable = new MyTable(this.app, 5, 3, 2, 0.2, 0.1); // podes alterar dimensões aqui
        this.myTable.position.set(0, 0, 0); // posição da mesa na cena
        this.app.scene.add(this.myTable);


        // Four chairs
      
        const chairData = [
            { pos: [0, 0, 1.2], rotY: Math.PI },      // front chair
            { pos: [0, 0, -1.2], rotY: 0 },           // back chair
            { pos: [2.2, 0, 0], rotY: -Math.PI / 2 }, // right chair
            { pos: [-2.2, 0, 0], rotY: Math.PI / 2 }  // left chair
        ];

        // add chairs to scene
        for (let data of chairData) {
            const chair = new MyChair();
            chair.position.set(data.pos[0], 0, data.pos[2]);
            chair.rotation.y = data.rotY;
            this.app.scene.add(chair);
        }

        // Lamp
        const lamp = new MyLamp();
        lamp.position.set(0.3, this.myTable.height + this.myTable.thickness/2, 0);
        this.app.scene.add(lamp);
    }
    
    /**
     * updates the diffuse plane color and the material
     * @param {THREE.Color} value 
     */
    updateDiffusePlaneColor(value) {
        this.diffusePlaneColor = value
        this.planeMaterial.color.set(this.diffusePlaneColor)
    }
    /**
     * updates the specular plane color and the material
     * @param {THREE.Color} value 
     */
    updateSpecularPlaneColor(value) {
        this.specularPlaneColor = value
        this.planeMaterial.specular.set(this.specularPlaneColor)
    }
    /**
     * updates the plane shininess and the material
     * @param {number} value 
     */
    updatePlaneShininess(value) {
        this.planeShininess = value
        this.planeMaterial.shininess = this.planeShininess
    }
    
    /**
     * rebuilds the box mesh if required
     * this method is called from the gui interface
     */
    rebuildBox() {
        // remove boxMesh if exists
        if (this.boxMesh !== undefined && this.boxMesh !== null) {  
            this.app.scene.remove(this.boxMesh)
        }
        this.buildBox();
        this.lastBoxEnabled = null
    }
    
    /**
     * updates the box mesh if required
     * this method is called from the render method of the app
     * updates are trigered by boxEnabled property changes
     */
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

    /**
     * updates the contents
     * this method is called from the render method of the app
     * 
     */
    update() {
        // check if box mesh needs to be updated
        this.updateBoxIfRequired()

        // sets the box mesh position based on the displacement vector
        this.boxMesh.position.x = this.boxDisplacement.x
        this.boxMesh.position.y = this.boxDisplacement.y
        this.boxMesh.position.z = this.boxDisplacement.z
        
    }

}

export { MyContents };