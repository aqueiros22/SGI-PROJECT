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
import { MyVase } from './objects/MyVase.js';
import { MyFlowers } from './objects/MyFlowers.js';
import { MyCrystalTerrarium } from './objects/MyCrystalTerrarium.js';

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
        
        const wallTexture = new THREE.TextureLoader().load('textures/beige_fabric.png');
        wallTexture.wrapS = THREE.RepeatWrapping;
        wallTexture.wrapT = THREE.RepeatWrapping;
        wallTexture.repeat.set(3, 2);

        //walls related attributes
        this.wallMaterial = new THREE.MeshPhongMaterial({
            color: 0xffffff,
            map: wallTexture,
            specular: 0x222222,
            shininess: 10
        });
        this.wallHeight = 5.0
        this.roomSize = 10.0
        this.wallMeshes = []
        this.wrapMode = 'ClampToEdge'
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
      

        let halfRoom = this.roomSize / 2.0;

        // Paredes frente e trás (largura = roomSize, altura = wallHeight)
        let wallGeometryB = new THREE.PlaneGeometry(this.roomSize, this.wallHeight);

        // Frente (parede com grossura e abertura central)
        let wallWidth = this.roomSize;
        let wallThickness = 0.3;      

        let windowWidth = 4;
        let windowHeight = 3;
        let windowBottom = 1.2;

        windowWidth = Math.min(windowWidth, wallWidth - 0.2);
        windowHeight = Math.min(windowHeight, this.wallHeight - 0.2);
        if (windowBottom + windowHeight > this.wallHeight) {
            windowBottom = Math.max(0.1, this.wallHeight - windowHeight - 0.1);
        }

        // Topo da parede
        let topHeight = this.wallHeight - (windowHeight + windowBottom);
        let wallTop = new THREE.Mesh(
        new THREE.BoxGeometry(wallWidth, topHeight, wallThickness),
        this.wallMaterial
        );
        wallTop.position.set(0, this.wallHeight - topHeight / 2, -halfRoom);
        this.app.scene.add(wallTop);
        this.wallMeshes.push(wallTop);

        // Base da parede
        let wallBottom = new THREE.Mesh(
        new THREE.BoxGeometry(wallWidth, windowBottom, wallThickness),
        this.wallMaterial
        );
        wallBottom.position.set(0, windowBottom / 2, -halfRoom);
        this.app.scene.add(wallBottom);
        this.wallMeshes.push(wallBottom);

        // Lado esquerdo/direito da janela
        let sideWidth = Math.max(0.01, (wallWidth - windowWidth) / 2);
        let wallLeft = new THREE.Mesh(
        new THREE.BoxGeometry(sideWidth, windowHeight, wallThickness),
        this.wallMaterial
        );
        wallLeft.position.set(- (windowWidth/2 + sideWidth/2), windowBottom + windowHeight/2, -halfRoom);
        this.app.scene.add(wallLeft);
        this.wallMeshes.push(wallLeft);

        // Lado direito da janela
        let wallRight = new THREE.Mesh(
        new THREE.BoxGeometry(sideWidth, windowHeight, wallThickness),
        this.wallMaterial
        );
        wallRight.position.set(windowWidth/2 + sideWidth/2, windowBottom + windowHeight/2, -halfRoom);
        this.app.scene.add(wallRight);
        this.wallMeshes.push(wallRight);

        // Moldura da janela
        const woodTex = new THREE.TextureLoader().load('textures/carvalho.jpeg');
        woodTex.wrapS = THREE.RepeatWrapping;
        woodTex.wrapT = THREE.RepeatWrapping;
        woodTex.repeat.set(2, 2); // repetir um pouco para não esticar
        const frameMat = new THREE.MeshPhongMaterial({ map: woodTex, color: 0xffffff });
        const frameDepth = wallThickness; // atravessa a espessura da parede
        const frameWidth = 0.1; // espessura da moldura/travessas
        const windowCenterY = windowBottom + windowHeight / 2;

        // Perímetro da moldura (dentro do vão)
        const stileGeom = new THREE.BoxGeometry(frameWidth, windowHeight, frameDepth);
        const railGeom  = new THREE.BoxGeometry(windowWidth, frameWidth, frameDepth);

        const leftStile = new THREE.Mesh(stileGeom, frameMat);
        leftStile.position.set(-windowWidth / 2 + frameWidth / 2, windowCenterY, -halfRoom);
        this.app.scene.add(leftStile); this.wallMeshes.push(leftStile);

        const rightStile = new THREE.Mesh(stileGeom, frameMat);
        rightStile.position.set( windowWidth / 2 - frameWidth / 2, windowCenterY, -halfRoom);
        this.app.scene.add(rightStile); this.wallMeshes.push(rightStile);

        const topRail = new THREE.Mesh(railGeom, frameMat);
        topRail.position.set(0, windowBottom + windowHeight - frameWidth / 2, -halfRoom);
        this.app.scene.add(topRail); this.wallMeshes.push(topRail);

        const bottomRail = new THREE.Mesh(railGeom, frameMat);
        bottomRail.position.set(0, windowBottom + frameWidth / 2, -halfRoom);
        this.app.scene.add(bottomRail); this.wallMeshes.push(bottomRail);

        // Travessas cruzadas (uma vertical e outra horizontal) ao centro
        const mullionV = new THREE.Mesh(stileGeom, frameMat);
        mullionV.position.set(0, windowCenterY, -halfRoom);
        this.app.scene.add(mullionV); this.wallMeshes.push(mullionV);

        const mullionH = new THREE.Mesh(railGeom, frameMat);
        mullionH.position.set(0, windowCenterY, -halfRoom);
        this.app.scene.add(mullionH); this.wallMeshes.push(mullionH);

        // Plano de paisagem do tamanho da abertura e colado atrás da parede
        const backdropZ = -halfRoom - wallThickness / 2 - 6; // imediatamente atrás da face exterior
        const landscapeTex = new THREE.TextureLoader().load('textures/forest.jpeg');
        landscapeTex.wrapS = THREE.RepeatWrapping;
        landscapeTex.wrapT = THREE.RepeatWrapping;
        landscapeTex.repeat.set(1, 1);

        const landscapeMat = new THREE.MeshPhongMaterial({ color: 0xffffff, map: landscapeTex }); 
        // interior livre da moldura
        const openW = Math.max(0.01, windowWidth - 2 * frameWidth);
        const openH = Math.max(0.01, windowHeight - 2 * frameWidth);
        const landscapeGeom = new THREE.PlaneGeometry(openW*10, openH*6);
        const landscapePlane = new THREE.Mesh(landscapeGeom, landscapeMat);
        landscapePlane.position.set(0, windowCenterY + 2, backdropZ);
        this.app.scene.add(landscapePlane);
        this.wallMeshes.push(landscapePlane);

        // Trás
        let wallMesh2 = new THREE.Mesh(wallGeometryB, this.wallMaterial);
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

        // Valores auxiliares para os tamanhos dos quadros e molduras
        const quadroAltura = 1.5;
        const quadroLargura = 2.0;
        const molduraEspessura = 0.12;
        const molduraLargura = 2.12;
        const molduraAltura = 1.58;

        // Carregar a textura da madeira para a moldura
        const molduraTex = new THREE.TextureLoader().load('textures/carvalho.jpeg');
        molduraTex.wrapS = THREE.RepeatWrapping;
        molduraTex.wrapT = THREE.RepeatWrapping;
        molduraTex.repeat.set(1, 1);

        // Função para criar moldura com respetivo quadro
        function criarQuadroComMoldura(texturePath, quadroX, quadroY, quadroZ) {
            // Moldura
            const molduraGeom = new THREE.BoxGeometry(molduraEspessura, molduraAltura, molduraLargura);
            const molduraMat = new THREE.MeshPhongMaterial({ map: molduraTex, color: 0xffffff });
            const molduraMesh = new THREE.Mesh(molduraGeom, molduraMat);
            molduraMesh.position.set(quadroX, quadroY, quadroZ);
            this.app.scene.add(molduraMesh);
            this.wallMeshes.push(molduraMesh);
            // only layer 1 receives the directional light
            molduraMesh.layers.enable(1);

            // Quadro
            const quadroGeom = new THREE.PlaneGeometry(quadroLargura, quadroAltura);
            const quadroTex = new THREE.TextureLoader().load(texturePath);
            quadroTex.wrapS = THREE.ClampToEdgeWrapping;
            quadroTex.wrapT = THREE.ClampToEdgeWrapping;
            const quadroMat = new THREE.MeshPhongMaterial({ map: quadroTex, color: 0xffffff });
            const quadroMesh = new THREE.Mesh(quadroGeom, quadroMat);
            quadroMesh.position.set(
                quadroX + molduraEspessura / 2 + 0.01, // um pouco à frente da moldura
                quadroY,
                quadroZ
            );
            quadroMesh.rotation.y = Math.PI / 2;
            this.app.scene.add(quadroMesh);
            this.wallMeshes.push(quadroMesh);
            // painting surface also on layer 1
            quadroMesh.layers.enable(1);
        }

        criarQuadroComMoldura.call(this, 'textures/quadro_1.png', -halfRoom + molduraEspessura / 2 + 0.001, 2.5, -2);
        criarQuadroComMoldura.call(this, 'textures/quadro_2.png', -halfRoom + molduraEspessura / 2 + 0.001, 2.5, 2);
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

        //add a point light on top of the model
        const pointLight = new THREE.PointLight( 0xffffff, 500, 0 );
        pointLight.position.set( 0, 20, 0 );
        this.app.scene.add( pointLight );

        // add a point light helper for the previous point light
        const sphereSize = 0.5;
        const pointLightHelper = new THREE.PointLightHelper( pointLight, sphereSize );
        this.app.scene.add( pointLightHelper );

        // add an ambient light
        const ambientLight = new THREE.AmbientLight( 0xffffff);
        this.app.scene.add(ambientLight);


        this.directionalLight = new THREE.DirectionalLight( 0xfefebe, 4 );
        this.directionalLight.position.set(5, 10, 2);
        // aim towards the left wall where the paintings are
        const halfRoomDL = this.roomSize / 2.0;
        this.directionalLight.target.position.set(-halfRoomDL + 0.2, 2.5, 0);
        // adicionar o target à cena
        this.app.scene.add(this.directionalLight.target);
        // adicionar a luz à cena
        this.app.scene.add(this.directionalLight);
        // criar helper DEPOIS de definir o target
        this.directionalLightHelper = new THREE.DirectionalLightHelper(this.directionalLight, 15);
        this.directionalLightHelper.visible = false; // off by default
        this.app.scene.add(this.directionalLightHelper);    


        this.buildBox()

        this.buildWalls()
        
        // Create a Plane Mesh with basic material
        let plane = new THREE.PlaneGeometry( 10, 10 );
        this.planeMesh = new THREE.Mesh( plane, this.planeMaterial );
        this.planeMesh.rotation.x = -Math.PI / 2;
        this.planeMesh.position.y = -0;
        this.app.scene.add( this.planeMesh );

        const table = new MyTable();
        const woodTexture = new THREE.TextureLoader().load('textures/wood.jpg');
        woodTexture.wrapS = THREE.RepeatWrapping;
        woodTexture.wrapT = THREE.RepeatWrapping;
        woodTexture.repeat.set(1, 1);

        if (table.mesh && table.mesh.material) {
            table.mesh.material.map = woodTexture;
            table.mesh.material.needsUpdate = true;
        }

        // Applying wood texture to all table parts
        if (table.children) {
            table.traverse((child) => {
                if (child.isMesh && child.material) {
                    child.material.map = woodTexture;
                    child.material.needsUpdate = true;
                }
            });
        }
        this.app.scene.add(table);


        const chair = new MyChair();
        chair.position.set(0.95, 0, -0.9);

        const chairFabric = new THREE.TextureLoader().load('textures/fabric.png');
        chairFabric.wrapS = THREE.RepeatWrapping;
        chairFabric.wrapT = THREE.RepeatWrapping;
        chairFabric.repeat.set(2, 2);

        const chairMetal = new THREE.TextureLoader().load('textures/dark_metal.png');
        chairMetal.wrapS = THREE.RepeatWrapping;
        chairMetal.wrapT = THREE.RepeatWrapping;
        chairMetal.repeat.set(1, 1);

        chair.traverse((child) => {
            if (child.isMesh && child.material) {
                if (child.geometry && child.geometry.type === 'BoxGeometry') {
                    child.material.map = chairFabric;
                    child.material.color.set(0x000000);
                    child.material.shininess = 10;
                } else if (child.geometry && child.geometry.type === 'CylinderGeometry') {
                    child.material.map = chairMetal;
                    child.material.color.set(0xffffff);
                    child.material.shininess = 60;
                }
                child.material.needsUpdate = true;
            }
            
        });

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
        // aplicar textura de 'carpete' ao círculo
        const carpetTex = new THREE.TextureLoader().load('textures/fabric.jpeg');
        carpetTex.wrapS = THREE.RepeatWrapping;
        carpetTex.wrapT = THREE.RepeatWrapping;
        carpetTex.repeat.set(4, 4);
        const carpetMat = new THREE.MeshPhongMaterial({ map: carpetTex, color: 0xffffff });
        // substituir o material do mesh do círculo
        pCircle.material = carpetMat;
        pCircle.material.needsUpdate = true;
        pCircle.rotation.x = -Math.PI/2;
        pCircle.position.set(0, 0.01, 2.6);
        this.app.scene.add(pCircle);

        const book = new MyOpenBook();    
        book.position.set(0.95, 1.071, -0.45);
        this.app.scene.add(book);

        const flowers = new MyFlowers();
        flowers.position.set(-4.3, 1.5, -4.2);
        this.app.scene.add(flowers);    

        const lamp = new MyLamp();
        lamp.position.set(1, 1.061, 0.1);
        this.app.scene.add(lamp);
        // expor a instância do candeeiro para a GUI poder controlar o seu spotlight
        this.lamp = lamp;

        const floorVase = new MyVase();
        floorVase.position.set(-4.3, 0, -4.2);
        this.app.scene.add(floorVase);

        // const terrarium = new MyCrystalTerrarium({ scale: 0.9 });
        // terrarium.position.set(2, 2, 2);
        // this.app.scene.add(terrarium);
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