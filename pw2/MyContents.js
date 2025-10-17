import * as THREE from 'three';
import { MyAxis } from './MyAxis.js';

import { MyFish } from './objects/MyFish.js';
import { MyTerrainSegment } from './objects/MyTerrainSegment.js';
import { MyRock } from './objects/MyRock.js';
import { MyCoral } from './objects/MyCoral.js';
import { MyBubbles } from './objects/MyBubbles.js';
import { MyCoral2 } from './objects/MyCoral2.js';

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

        // polygon mode flag (GUI)
        this.wireframe = false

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

        // scene graph groups
        this.terrainGroup = new THREE.Group()
        this.rocksGroup   = new THREE.Group()
        this.coralsGroup  = new THREE.Group()
        this.bubblesGroup = new THREE.Group()
        this.fishGroup    = new THREE.Group()
    }

    // polygon mode apply
    setWireframe(flag) {
        this.wireframe = flag
        this.app.scene.traverse(obj => {
            if (obj.isMesh && obj.material) obj.material.wireframe = flag
        })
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
        this.boxMesh.rotation.x = -Math.PI / 2;
        this.boxMesh.position.y = this.boxDisplacement.y;
    }

    //  seafloor scene
    buildSeafloor() {
        // terrain (2 segmentos)
        const t1 = new MyTerrainSegment({ w: 12, d: 12, h: 0.05, color: 0x225566 })
        t1.position.set(0, 0, 0)
        this.terrainGroup.add(t1)

        const t2 = new MyTerrainSegment({ w: 12, d: 12, h: 0.05, color: 0x1f4a5a })
        t2.position.set(12, 0, 0)
        this.terrainGroup.add(t2)

        // algumas rochas
        const r1 = new MyRock({ size: 0.8 }).setPos(-2, 0.4, -1.2)
        const r2 = new MyRock({ size: 0.6 }).setPos( 1.5, 0.3,  0.5)
        const r3 = new MyRock({ size: 1.1 }).setPos( 3.0, 0.55, -2.0)
        this.rocksGroup.add(r1, r2, r3)

        // alguns corais
        const c1 = new MyCoral({ iterations: 6, length: 0.15, angle: Math.PI/8 })
        c1.position.set( -3.0, 0.0,  2.0 )
        const c2 = new MyCoral({ iterations: 5, length: 0.12, angle: Math.PI/8 })
        c2.position.set(  0.5, 0.0,  1.5 )
        const c3 = new MyCoral({ iterations: 4, length: 0.2, angle: Math.PI/8 })
        c3.position.set(  2.5, 0.0, -3.5 )
        const c4 = new MyCoral({ iterations: 7, length: 0.07, angle: Math.PI/8 })
        c4.position.set(  4.0, 0.0,  2.5 )
        this.coralsGroup.add(c1, c2, c3, c4);

        const c5 = new MyCoral2()
        c5.position.set( -1.5, -1, -2.5 )
        this.coralsGroup.add(c5);



        // bolhas 
        const b1 = new MyBubbles().setPos( -0.5, 0.1, 1.2 )
        const b2 = new MyBubbles().setPos(  2.0, 0.1, -0.8 )
        this.bubblesGroup.add(b1, b2)

        // peixes (MyFish do projeto 1)
        const s = 0.2
        const fishDims = { bodyLength: 0.45*s, bodyHeight: 0.18*s, bodyWidth: 0.14*s }
        const palette = [0x5cc0ff,0xff6b6b,0x58e38c,0xffb347]

        const f1 = new MyFish({ ...fishDims, bodyColor: palette[0] })
        f1.position.set(-1.2, 0.8, -1.0); f1.rotation.y = 0.3

        const f2 = new MyFish({ ...fishDims, bodyColor: palette[1] })
        f2.position.set( 0.6, 0.7,  0.8); f2.rotation.y = -0.4

        const f3 = new MyFish({ ...fishDims, bodyColor: palette[2] })
        f3.position.set(-0.2, 0.9,  0.2); f3.rotation.y =  0.8

        const f4 = new MyFish({ ...fishDims, bodyColor: palette[3] })
        f4.position.set( 1.1, 0.75,-0.6); f4.rotation.y = -1.1

        this.fishGroup.add(f1, f2, f3, f4)
    }

    /**
     * initializes the contents
     */
    init() {
        if (this.axis === null) {
            this.axis = new MyAxis(this)
            this.app.scene.add(this.axis)
        }

        const pointLight = new THREE.PointLight( 0xffffff, 500, 0 );
        pointLight.position.set( 0, 20, 0 );
        this.app.scene.add( pointLight );

        const sphereSize = 0.5;
        const pointLightHelper = new THREE.PointLightHelper( pointLight, sphereSize );
        this.app.scene.add( pointLightHelper );

        const ambientLight = new THREE.AmbientLight( 0x555555 );
        this.app.scene.add( ambientLight );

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

        this.app.scene.add(this.terrainGroup)
        this.app.scene.add(this.rocksGroup)
        this.app.scene.add(this.coralsGroup)
        this.app.scene.add(this.bubblesGroup)
        this.app.scene.add(this.fishGroup)
        this.app.scene.add(this.coralsGroup)

        this.buildSeafloor()

        this.count = 0

        this.setWireframe(this.wireframe)
    }

    onCameraChanged(name) {
        if (name === 'Underwater') {
            this.app.scene.fog = new THREE.Fog(new THREE.Color(0x153b4a), 5, 30)
            this.app.scene.background = new THREE.Color(0x0e2330)
        } else {
            this.app.scene.fog = null
            this.app.scene.background = new THREE.Color(0x101010)
        }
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
        this.count += 1;
        if (this.count === 120 && this.boxMaterial) {
          this.boxMaterial.color.setRGB(0, 1, 1);
        }
        if (this.boxMesh) {
          this.boxMesh.position.x = this.boxDisplacement.x;
          this.boxMesh.position.y = this.boxDisplacement.y;
          this.boxMesh.position.z = this.boxDisplacement.z;
        }
    }
}

export { MyContents };
