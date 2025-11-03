import * as THREE from 'three';

// l-system rules for seaweed with more branches on the stem
const seaweedRules = {
  X: [
    { prob: 0.40, rule: 'F[+X][-X]F[+X]' },
    { prob: 0.30, rule: 'F[+X][-X]F[&X]' },
    { prob: 0.20, rule: 'FF[+X][-X]' },
    { prob: 0.10, rule: 'F[+X]F[-X]F' }
  ],
  F: [
    { prob: 0.70, rule: 'FF' },
    { prob: 0.20, rule: 'F'  },
    { prob: 0.10, rule: 'F[+F]' }
  ]
};

function applyStochasticRule(char, rules) {
  const arr = rules[char];
  if (!arr) return char;
  let r = Math.random();
  for (const { prob, rule } of arr) {
    r -= prob;
    if (r <= 0) return rule;
  }
  return char;
}

function generateLSystemString(axiom, rules, iterations) {
  let s = axiom;
  for (let i = 0; i < iterations; i++) {
    let next = '';
    for (let j = 0; j < s.length; j++) next += applyStochasticRule(s[j], rules);
    s = next;
  }
  return s;
}

// shared helper vectors
const AX_X = new THREE.Vector3(1,0,0);
const AX_Y = new THREE.Vector3(0,1,0);
const AX_Z = new THREE.Vector3(0,0,1);
const TMP_Q = new THREE.Quaternion();
const TMP_V = new THREE.Vector3();

const pickTiltAxis = () => (Math.random() > 0.5 ? AX_X : AX_Z);

function turn(quat, axis, radians) {
  return quat.multiply(TMP_Q.setFromAxisAngle(axis, radians));
}

// move forward one segment, return start position and direction
function stepForward(turtle, length) {
  const dir = TMP_V.set(0, length, 0).applyQuaternion(turtle.quaternion);
  if (dir.y < 0.5 * length) dir.y = 0.5 * length;
  const start = turtle.position.clone();
  turtle.position.add(dir);
  return [start, dir];
}

class MySeaweed extends THREE.Object3D {
  constructor(params = {}) {
    super();

    const {
      axiom = 'X',
      iterations = 3,
      length = 0.16,
      angle = Math.PI / 8,
      lodDistance = 25,
      midLodDistance = 8,
      pruneDepth = 1,
      swayAmp = 0.12,
      swaySpeed = 1.0,
      swayFreq = 2.0,
      greenHue = 0.25 + Math.random() * 0.15
    } = params;

    // create geometries
    const geomDetail = new THREE.CylinderGeometry(0.006, 0.010, length, 6);
    const geomMid    = new THREE.CylinderGeometry(0.007, 0.011, length, 4);

    // random green color
    const color = new THREE.Color().setHSL(
      greenHue,
      0.6 + Math.random() * 0.3,
      0.3 + Math.random() * 0.25
    );

    const material = new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0.1 });

    // sway animation via shader
    const maxY = Math.max(0.2, iterations * length * 1.5);
    const windAngle = Math.random() * Math.PI * 2;
    const windDir = new THREE.Vector2(Math.cos(windAngle), Math.sin(windAngle));
    this._swayUniforms = {
      uTime:   { value: 0 },
      uAmp:    { value: swayAmp },
      uSpeed:  { value: swaySpeed },
      uFreq:   { value: swayFreq },
      uPhase:  { value: Math.random() * Math.PI * 2 },
      uWindDir:{ value: windDir },
      uMaxY:   { value: maxY }
    };

    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this._swayUniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
uniform float uTime,uAmp,uSpeed,uFreq,uPhase,uMaxY;
uniform vec2  uWindDir;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
vec3 worldPos = (modelMatrix * vec4(transformed,1.0)).xyz;
float h = clamp(worldPos.y / max(uMaxY, 0.0001), 0.0, 1.0);
float s = sin(uTime*uSpeed + uPhase + worldPos.y*uFreq) * uAmp * h*h;
transformed.x += uWindDir.x * s;
transformed.z += uWindDir.y * s;`);
    };
    material.needsUpdate = true;

    // generate l-system string
    const lsys = generateLSystemString(axiom, seaweedRules, iterations);

    // lod level 0: full detail
    const g0 = new THREE.Group();
    this.buildSeaweed(lsys, geomDetail, material, length, angle, g0);

    // lod level 1: pruned branches
    const g1 = new THREE.Group();
    this._geomMidShared = geomMid;
    this.buildSeaweedPruned(lsys, material, length, angle, g1, pruneDepth);

    // lod level 2: simple trunk only
    const g2 = new THREE.Group();
    const totalH = Math.max(0.15, iterations * length * 1.2);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.015, totalH, 4), material);
    trunk.position.y = totalH * 0.5;
    g2.add(trunk);

    const lod = new THREE.LOD();
    lod.addLevel(g0, 0);
    lod.addLevel(g1, midLodDistance);
    lod.addLevel(g2, lodDistance);
    this.add(lod);

    // store references
    this.lod = lod;
    this._detailedGroup = g0;
    this._midGroup = g1;
    this._simpleGroup = g2;
    this._lodDistance = lodDistance;
    this._midLodDistance = midLodDistance;
    this._pruneDepth = pruneDepth;

    // update animation
    this.updateSway = (t) => { this._swayUniforms.uTime.value = t; };
  }

  buildSeaweed(lsystemString, geometry, material, length, angle, targetGroup) {
    const stack = [];
    const turtle = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() };

    for (let i = 0; i < lsystemString.length; i++) {
      const c = lsystemString[i];
      if (c === 'F') {
        const [start, dir] = stepForward(turtle, length);
        const m = new THREE.Mesh(geometry, material);
        m.applyQuaternion(turtle.quaternion);
        m.position.copy(start).addScaledVector(dir, 0.5);
        targetGroup.add(m);
        continue;
      }
      if (c === '+' || c === '-') {
        turn(turtle.quaternion, pickTiltAxis(), (c === '+' ? 1 : -1) * angle);
        continue;
      }
      if (c === '&' || c === '^') {
        turn(turtle.quaternion, AX_Y, (c === '&' ? 1 : -1) * angle * 0.5);
        continue;
      }
      if (c === '[') { stack.push({ p: turtle.position.clone(), q: turtle.quaternion.clone() }); continue; }
      if (c === ']') {
        const s = stack.pop();
        if (s) { turtle.position.copy(s.p); turtle.quaternion.copy(s.q); }
      }
    }
  }

  buildSeaweedPruned(lsystemString, material, length, angle, targetGroup, maxDepth = 1) {
    const geomMid = this._geomMidShared || new THREE.CylinderGeometry(0.007, 0.011, length, 4);

    const stack = [];
    let depth = 0;
    const turtle = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() };

    for (let i = 0; i < lsystemString.length; i++) {
      const c = lsystemString[i];
      if (c === 'F') {
        const [start, dir] = stepForward(turtle, length);
        if (depth <= maxDepth) {
          const m = new THREE.Mesh(geomMid, material);
          m.applyQuaternion(turtle.quaternion);
          m.position.copy(start).addScaledVector(dir, 0.5);
          targetGroup.add(m);
        }
        continue;
      }
      if (c === '+' || c === '-') {
        turn(turtle.quaternion, pickTiltAxis(), (c === '+' ? 1 : -1) * angle);
        continue;
      }
      if (c === '&' || c === '^') {
        turn(turtle.quaternion, AX_Y, (c === '&' ? 1 : -1) * angle * 0.5);
        continue;
      }
      if (c === '[') { stack.push({ p: turtle.position.clone(), q: turtle.quaternion.clone(), d: depth }); depth++; continue; }
      if (c === ']') {
        const s = stack.pop();
        if (s) { turtle.position.copy(s.p); turtle.quaternion.copy(s.q); depth = s.d; }
        else depth = Math.max(0, depth - 1);
      }
    }
  }
}

export { MySeaweed };
