import * as THREE from 'three';
import { MyAxis } from './MyAxis.js';
import { MyCircle } from './geometries/MyCircle.js';
import { MyBox } from './geometries/MyBox.js';
import { MySphere } from './geometries/MySphere.js';
import { MyCylinder } from './geometries/MyCylinder.js';
import { MyCone } from './geometries/MyCone.js';
import { MyPolyhedron } from './geometries/MyPolyhedron.js';
import { MyTable } from './objects/MyTable.js';
import { MyAquarium } from './objects/MyAquarium.js';
import { MyOpenBook } from './objects/MyOpenBook.js';
import { MyLamp } from './objects/MyLamp.js';
import { MyChair } from './objects/MyChair.js';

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
        this.diffusePlaneColor = "#ffffff"
        this.specularPlaneColor = "#777777"
        this.planeShininess = 30
        this.planeMaterial = new THREE.MeshPhongMaterial({ color: this.diffusePlaneColor, 
            specular: this.specularPlaneColor, emissive: "#000000", shininess: this.planeShininess })

        const floorTexture = new THREE.TextureLoader().load('textures/floor.png');
        floorTexture.wrapS = THREE.RepeatWrapping;
        floorTexture.wrapT = THREE.RepeatWrapping;
        floorTexture.repeat.set(4, 4);
        this.planeMaterial.map = floorTexture;

        //walls related attributes
        this.wallMaterial = new THREE.MeshPhongMaterial({
            color: 0x808080,
            specular: 0x222222,
            shininess: 30
        });
        this.wallHeight = 5.0
        this.roomSize = 10.0
        this.wallMeshes = []
    this.wrapMode = 'ClampToEdge'
    this.windowMesh = null
    }

    /**
     * builds the box mesh with material assigned
     */
    buildBox() {    
        let boxMaterial = new THREE.MeshPhongMaterial({ color: "#ffff77", 
        specular: "#ffffff", emissive: "#ffffff", shininess: 90 })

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
        // remove previous walls from scene if any
        if (this.wallMeshes && this.wallMeshes.length) {
            for (const wm of this.wallMeshes) {
                this.app.scene.remove(wm);
            }
        }
        this.wallMeshes = [];
        // remove previous window overlay if any
        if (this.windowMesh) {
            this.app.scene.remove(this.windowMesh);
            this.windowMesh = null;
        }

        let halfRoom = this.roomSize / 2.0;

        // Paredes frente e trás (largura = roomSize, altura = wallHeight)
        let wallGeometryFB = new THREE.PlaneGeometry(this.roomSize, this.wallHeight);

        // Frente
        let wallMesh1 = new THREE.Mesh(wallGeometryFB, this.wallMaterial);
        wallMesh1.position.set(0, this.wallHeight/2.0, -halfRoom);
        wallMesh1.rotation.y = 0; // virado para dentro

        // keep front wall with the plain wall material
        this.app.scene.add(wallMesh1);
        this.wallMeshes.push(wallMesh1);

        // add a centered window overlay as a smaller plane in front of the wall
        const windowTex = new THREE.TextureLoader().load('textures/window.jpg');
        if (this.wrapMode === 'Repeat') {
            windowTex.wrapS = THREE.RepeatWrapping;
            windowTex.wrapT = THREE.RepeatWrapping;
            windowTex.repeat.set(4, 2);
            windowTex.offset.set(-2, -1);
        } else { // ClampToEdge
            windowTex.wrapS = THREE.ClampToEdgeWrapping;
            windowTex.wrapT = THREE.ClampToEdgeWrapping;
            windowTex.repeat.set(1, 1);
            windowTex.offset.set(0, 0);
            windowTex.generateMipmaps = false;
            windowTex.minFilter = THREE.LinearFilter;
        }
        windowTex.needsUpdate = true;

        const windowWidth = this.roomSize * 0.3;
        const windowHeight = this.wallHeight * 0.4;
        const windowGeom = new THREE.PlaneGeometry(windowWidth, windowHeight);
        const windowMat = new THREE.MeshPhongMaterial({ color: 0xffffff, map: windowTex, specular: 0x000000, shininess: 0, transparent: true });
        const windowMesh = new THREE.Mesh(windowGeom, windowMat);
        windowMesh.position.set(0, this.wallHeight * 0.5, -halfRoom + 0.001);
        this.app.scene.add(windowMesh);
        this.windowMesh = windowMesh;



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
        // const pointLight = new THREE.PointLight( 0xffffff, 500, 0 );
        // pointLight.position.set( 0, 20, 0 );
        // this.app.scene.add( pointLight );

        // // add a point light helper for the previous point light
        // const sphereSize = 0.5;
        // const pointLightHelper = new THREE.PointLightHelper( pointLight, sphereSize );
        // this.app.scene.add( pointLightHelper );

        // add an ambient light
        const ambientLight = new THREE.AmbientLight( 0xffffff);
        this.app.scene.add(ambientLight);


        const directionalLight = new THREE.DirectionalLight( 0xffffff, 4 );
        directionalLight.position.set(5, 10, 2);
        directionalLight.target.position.set(1, 0, 1);

        // adicionar o target à cena
        this.app.scene.add(directionalLight.target);
        // adicionar a luz à cena
        this.app.scene.add(directionalLight);
        // criar helper DEPOIS de definir o target
        // const helper = new THREE.DirectionalLightHelper(directionalLight, 15);
        // this.app.scene.add(helper);

        // criar spotlight
        // this.spotLight = new THREE.SpotLight(
        //     0xffffff,        // cor: branco
        //     15,              // intensidade
        //     14,              // distância limite
        //     THREE.MathUtils.degToRad(20), // ângulo em radianos
        //     0,               // penumbra
        //     0                // decay
        // );  

        // // posição da luz
        // this.spotLight.position.set(5, 10, 2);

        // // definir target
        // this.spotLight.target.position.set(1, 0, 1);
        // this.app.scene.add(this.spotLight.target);

        // // adicionar luz à cena
        // this.app.scene.add(this.spotLight);

        // // criar helper (depois de definir target)
        // this.spotHelper = new THREE.SpotLightHelper(this.spotLight);
        // this.app.scene.add(this.spotHelper);

       


        this.buildBox()

        this.buildWalls()
        
        // Create a Plane Mesh with basic material
        let plane = new THREE.PlaneGeometry( 10, 10 );
        this.planeMesh = new THREE.Mesh( plane, this.planeMaterial );
        this.planeMesh.rotation.x = -Math.PI / 2;
        this.planeMesh.position.y = -0;
        this.app.scene.add( this.planeMesh );

        const table = new MyTable();
        this.app.scene.add(table);

        const chair = new MyChair();
        chair.position.set(0.95, 0, -0.9);
        this.app.scene.add(chair);

        const aquarium = new MyAquarium();
        aquarium.position.set(-0.5, 1.061, 0.5); 
        this.app.scene.add(aquarium);


        const pBox = new MyBox().mesh; 
        pBox.position.set(-3.0, 0.5, 0.0);  
    
        const pBoxTexture = new THREE.TextureLoader().load('textures/floor.png');
        pBoxTexture.wrapS = THREE.MirroredRepeatWrapping;
        pBoxTexture.wrapT = THREE.MirroredRepeatWrapping;
        pBoxTexture.repeat.set(5, 5);
        pBoxTexture.anisotropy = 16;

        let pBoxMaterial = new THREE.MeshPhongMaterial({ 
            color: "#808080", 
            specular: "#ffffff", 
            emissive: "#000000", 
            shininess: 100,
            map: pBoxTexture // assign texture here
        });
        pBox.material = pBoxMaterial;
        this.app.scene.add(pBox);


        const pSphere = new MySphere().mesh; 
        pSphere.position.set( 3.0, 0.8, 0.0); 
        this.app.scene.add(pSphere);

        const pCylinder = new MyCylinder().mesh; 
        pCylinder.position.set(0.0, 0.6, -3.0); 
        this.app.scene.add(pCylinder);
        
        const pCone = new MyCone().mesh;     
        pCone.position.set(0.0, 0.45,  3.0); 
        this.app.scene.add(pCone);

        const pPoly = new MyPolyhedron().mesh; 
        pPoly.position.set(3.0, 0.8,  3.0); 
        this.app.scene.add(pPoly);        

        const pCircle = new MyCircle().mesh; 
        pCircle.rotation.x = -Math.PI/2; 
        pCircle.position.set(0, 0.01, 2.6); 
        this.app.scene.add(pCircle);

        const book = new MyOpenBook();    
        book.position.set(0.95, 1.071, -0.45);
        this.app.scene.add(book);

        const lamp = new MyLamp();
        lamp.position.set(1, 1.061, 0.1); 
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

    updateWallWrapMode(value) {
        this.wrapMode = value;
        this.buildWalls();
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