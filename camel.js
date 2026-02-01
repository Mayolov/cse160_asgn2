// Vertex shader
const VSHADER_SOURCE = `
  attribute vec4 a_Position;
  uniform mat4 u_ModelMatrix;
  uniform mat4 u_GlobalRotation;
  void main() {
    gl_Position = u_GlobalRotation * u_ModelMatrix * a_Position;
  }`;

// Fragment shader
const FSHADER_SOURCE = `
  precision mediump float;
  uniform vec4 u_FragColor;
  void main() {
    gl_FragColor = u_FragColor;
  }`;

// Global variables
let canvas, gl;
let a_Position, u_ModelMatrix, u_GlobalRotation, u_FragColor;

// Rotation angles
let g_globalAngle = 0;
let g_flUpperAngle = 0, g_flLowerAngle = 0, g_flHoofAngle = 0;
let g_neckAngle = 0, g_headAngle = 0;

// Animation
let g_animating = false;
let g_startTime = performance.now();
let g_poking = false;
let g_pokeStart = 0;

// Mouse rotation
let g_mouseAngleX = 0, g_mouseAngleY = 0;
let g_dragging = false;
let g_lastX = 0, g_lastY = 0;

// Performance - reuse buffer
let g_vertexBuffer = null;

// FPS tracking
let g_frameCount = 0;
let g_lastFPSTime = performance.now();

function main() {
  canvas = document.getElementById('webgl');
  gl = canvas.getContext('webgl');
  if (!gl) { console.log('Failed to get WebGL context'); return; }

  if (!initShaders(gl, VSHADER_SOURCE, FSHADER_SOURCE)) {
    console.log('Failed to init shaders'); return;
  }

  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0.1, 0.1, 0.2, 1.0);

  // Get shader locations
  a_Position = gl.getAttribLocation(gl.program, 'a_Position');
  u_ModelMatrix = gl.getUniformLocation(gl.program, 'u_ModelMatrix');
  u_GlobalRotation = gl.getUniformLocation(gl.program, 'u_GlobalRotation');
  u_FragColor = gl.getUniformLocation(gl.program, 'u_FragColor');

  // Create reusable buffer
  g_vertexBuffer = gl.createBuffer();

  setupUI();
  setupMouse();
  tick();
}

function setupUI() {
  document.getElementById('camAngle').oninput = function() { g_globalAngle = this.value; };
  document.getElementById('flUpper').oninput = function() { g_flUpperAngle = this.value; };
  document.getElementById('flLower').oninput = function() { g_flLowerAngle = this.value; };
  document.getElementById('flHoof').oninput = function() { g_flHoofAngle = this.value; };
  document.getElementById('neck').oninput = function() { g_neckAngle = this.value; };
  document.getElementById('head').oninput = function() { g_headAngle = this.value; };
  document.getElementById('animBtn').onclick = function() { g_animating = !g_animating; };
}

function setupMouse() {
  canvas.onmousedown = function(ev) {
    if (ev.shiftKey) {
      g_poking = true;
      g_pokeStart = performance.now();
    } else {
      g_dragging = true;
      g_lastX = ev.clientX;
      g_lastY = ev.clientY;
    }
  };
  canvas.onmouseup = function() { g_dragging = false; };
  canvas.onmousemove = function(ev) {
    if (g_dragging) {
      let dx = ev.clientX - g_lastX;
      let dy = ev.clientY - g_lastY;
      g_mouseAngleX += dy * 0.5;
      g_mouseAngleY += dx * 0.5;
      g_lastX = ev.clientX;
      g_lastY = ev.clientY;
    }
  };
}

function tick() {
  updateFPS();
  updateAnimationAngles();
  renderScene();
  requestAnimationFrame(tick);
}

function updateFPS() {
  g_frameCount++;
  let now = performance.now();
  if (now - g_lastFPSTime >= 1000) {
    document.getElementById('fps').textContent = 'FPS: ' + g_frameCount;
    g_frameCount = 0;
    g_lastFPSTime = now;
  }
}

function updateAnimationAngles() {
  if (g_poking) {
    let elapsed = (performance.now() - g_pokeStart) / 1000;
    if (elapsed > 1.5) {
      g_poking = false;
    }
  }

  if (g_animating) {
    let t = (performance.now() - g_startTime) / 1000;
    // Walking animation
    g_flUpperAngle = 25 * Math.sin(t * 3);
    g_flLowerAngle = 15 * Math.sin(t * 3 + 0.5);
    g_flHoofAngle = 10 * Math.sin(t * 3 + 1);
    g_neckAngle = 5 * Math.sin(t * 2);
    g_headAngle = 8 * Math.sin(t * 2.5);
  }
}

function renderScene() {
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

  // Global rotation matrix
  let globalMat = new Matrix4();
  globalMat.rotate(g_globalAngle, 0, 1, 0);
  globalMat.rotate(g_mouseAngleX, 1, 0, 0);
  globalMat.rotate(g_mouseAngleY, 0, 1, 0);
  gl.uniformMatrix4fv(u_GlobalRotation, false, globalMat.elements);

  // Poke animation - make camel jump/shake
  let pokeOffset = 0;
  let pokeShake = 0;
  if (g_poking) {
    let t = (performance.now() - g_pokeStart) / 1000;
    pokeOffset = Math.abs(Math.sin(t * 10)) * 0.15 * (1 - t / 1.5);
    pokeShake = Math.sin(t * 30) * 0.05 * (1 - t / 1.5);
  }

  // Colors
  const bodyColor = [0.76, 0.6, 0.42, 1];    // tan
  const darkColor = [0.55, 0.4, 0.25, 1];    // darker tan
  const hoofColor = [0.3, 0.2, 0.1, 1];      // brown

  // BODY
  let bodyMat = new Matrix4();
  bodyMat.translate(pokeShake, -0.1 + pokeOffset, 0);
  bodyMat.scale(0.5, 0.25, 0.25);
  drawCube(bodyMat, bodyColor);

  // HUMP 1
  let humpMat = new Matrix4();
  humpMat.translate(pokeShake + 0.1, 0.02 + pokeOffset, 0);
  drawCone(humpMat, 0.12, 0.2, darkColor);

  // HUMP 2
  let humpMat2 = new Matrix4();
  humpMat2.translate(pokeShake - 0.1, 0.02 + pokeOffset, 0);
  drawCone(humpMat2, 0.12, 0.2, darkColor)

  // NECK
  let neckMat = new Matrix4();
  neckMat.translate(pokeShake + 0.25, 0.05 + pokeOffset, 0);
  neckMat.rotate(g_neckAngle - 30, 0, 0, 1);
  neckMat.scale(0.08, 0.3, 0.08);
  neckMat.translate(0, 0.5, 0);
  drawCube(neckMat, bodyColor);

  // HEAD
  let headMat = new Matrix4();
  headMat.translate(pokeShake + 0.25, 0.05 + pokeOffset, 0);
  headMat.rotate(g_neckAngle - 30, 0, 0, 1);
  headMat.translate(0, 0.3, 0);
  headMat.rotate(g_headAngle, 0, 0, 1);
  headMat.scale(0.12, 0.1, 0.1);
  headMat.translate(0.3, 0.5, 0);
  drawCube(headMat, darkColor);

// TAIL
  let tailMat = new Matrix4();
  tailMat.translate(pokeShake - 0.2, 0.0 + pokeOffset, 0);
  tailMat.rotate(-45 + (g_animating ? 20 * Math.sin(performance.now()/200) : 0), 0, 0, 1);
  tailMat.scale(0.05, 0.2, 0.05);
  tailMat.translate(0, -0.5, 0);
  drawCube(tailMat, darkColor);

  // LEGS
  // Front Left
  drawLeg(0.15 + pokeShake, -0.2 + pokeOffset, 0.1, g_flUpperAngle, g_flLowerAngle, g_flHoofAngle, bodyColor, hoofColor);
  // Front Right
  drawLeg(0.15 + pokeShake, -0.2 + pokeOffset, -0.1, -g_flUpperAngle, -g_flLowerAngle, -g_flHoofAngle, bodyColor, hoofColor);
  // Back Left
  drawLeg(-0.15 + pokeShake, -0.2 + pokeOffset, 0.1, -g_flUpperAngle * 0.8, -g_flLowerAngle * 0.8, -g_flHoofAngle * 0.8, bodyColor, hoofColor);
  // Back Right
  drawLeg(-0.15 + pokeShake, -0.2 + pokeOffset, -0.1, g_flUpperAngle * 0.8, g_flLowerAngle * 0.8, g_flHoofAngle * 0.8, bodyColor, hoofColor);
}

function drawLeg(x, y, z, upperAngle, lowerAngle, hoofAngle, color, hoofColor) {
  // Upper leg
  let upperMat = new Matrix4();
  upperMat.translate(x, y, z);
  upperMat.rotate(upperAngle, 0, 0, 1);
  upperMat.scale(0.06, 0.15, 0.06);
  upperMat.translate(0, -0.5, 0);
  drawCube(upperMat, color);

  // Lower leg
  let lowerMat = new Matrix4();
  lowerMat.translate(x, y, z);
  lowerMat.rotate(upperAngle, 0, 0, 1);
  lowerMat.translate(0, -0.15, 0);
  lowerMat.rotate(lowerAngle, 0, 0, 1);
  lowerMat.scale(0.05, 0.12, 0.05);
  lowerMat.translate(0, -0.5, 0);
  drawCube(lowerMat, color);

  // Hoof
  let hoofMat = new Matrix4();
  hoofMat.translate(x, y, z);
  hoofMat.rotate(upperAngle, 0, 0, 1);
  hoofMat.translate(0, -0.15, 0);
  hoofMat.rotate(lowerAngle, 0, 0, 1);
  hoofMat.translate(0, -0.12, 0);
  hoofMat.rotate(hoofAngle, 0, 0, 1);
  hoofMat.scale(0.04, 0.04, 0.04);
  hoofMat.translate(0, -0.5, 0);
  drawCube(hoofMat, hoofColor);
}

function drawCube(matrix, color) {
  gl.uniform4f(u_FragColor, color[0], color[1], color[2], color[3]);
  gl.uniformMatrix4fv(u_ModelMatrix, false, matrix.elements);

  const vertices = new Float32Array([
    // Front
    -0.5, -0.5,  0.5,   0.5, -0.5,  0.5,   0.5,  0.5,  0.5,
    -0.5, -0.5,  0.5,   0.5,  0.5,  0.5,  -0.5,  0.5,  0.5,
    // Back
    -0.5, -0.5, -0.5,  -0.5,  0.5, -0.5,   0.5,  0.5, -0.5,
    -0.5, -0.5, -0.5,   0.5,  0.5, -0.5,   0.5, -0.5, -0.5,
    // Top
    -0.5,  0.5, -0.5,  -0.5,  0.5,  0.5,   0.5,  0.5,  0.5,
    -0.5,  0.5, -0.5,   0.5,  0.5,  0.5,   0.5,  0.5, -0.5,
    // Bottom
    -0.5, -0.5, -0.5,   0.5, -0.5, -0.5,   0.5, -0.5,  0.5,
    -0.5, -0.5, -0.5,   0.5, -0.5,  0.5,  -0.5, -0.5,  0.5,
    // Right
     0.5, -0.5, -0.5,   0.5,  0.5, -0.5,   0.5,  0.5,  0.5,
     0.5, -0.5, -0.5,   0.5,  0.5,  0.5,   0.5, -0.5,  0.5,
    // Left
    -0.5, -0.5, -0.5,  -0.5, -0.5,  0.5,  -0.5,  0.5,  0.5,
    -0.5, -0.5, -0.5,  -0.5,  0.5,  0.5,  -0.5,  0.5, -0.5
  ]);

  gl.bindBuffer(gl.ARRAY_BUFFER, g_vertexBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.DYNAMIC_DRAW);
  gl.vertexAttribPointer(a_Position, 3, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(a_Position);
  gl.drawArrays(gl.TRIANGLES, 0, 36);
}

//Cone for the hump
function drawCone(matrix, radius, height, color) {
  gl.uniform4f(u_FragColor, color[0], color[1], color[2], color[3]);
  gl.uniformMatrix4fv(u_ModelMatrix, false, matrix.elements);

  let vertices = [];
  const segments = 12;
  const angleStep = 360 / segments;

  for (let angle = 0; angle < 360; angle += angleStep) {
    let a1 = angle * Math.PI / 180;
    let a2 = (angle + angleStep) * Math.PI / 180;
    
    // Base triangle
    vertices.push(0, 0, 0);
    vertices.push(Math.cos(a1) * radius, 0, Math.sin(a1) * radius);
    vertices.push(Math.cos(a2) * radius, 0, Math.sin(a2) * radius);
    
    // Side triangle
    vertices.push(0, height, 0);
    vertices.push(Math.cos(a2) * radius, 0, Math.sin(a2) * radius);
    vertices.push(Math.cos(a1) * radius, 0, Math.sin(a1) * radius);
  }

  gl.bindBuffer(gl.ARRAY_BUFFER, g_vertexBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.DYNAMIC_DRAW);
  gl.vertexAttribPointer(a_Position, 3, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(a_Position);
  gl.drawArrays(gl.TRIANGLES, 0, vertices.length / 3);
}

window.onload = main;