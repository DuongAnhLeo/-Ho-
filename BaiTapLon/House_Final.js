// House_L_Shape_Smoke.js - PHIÊN BẢN HOÀN THIỆN & TỐI ƯU (NO LAG)

// --- SHADERS ---
var VSHADER_SOURCE =
  "attribute vec4 a_Position;\n" +
  "attribute vec2 a_TexCoord;\n" +
  "attribute vec4 a_Normal;\n" +
  "uniform mat4 u_MvpMatrix;\n" +
  "uniform mat4 u_ModelMatrix;\n" +
  "uniform mat4 u_NormalMatrix;\n" +
  "uniform vec3 u_LightColor;\n" +
  "uniform vec3 u_LightDirection;\n" +
  "uniform vec3 u_AmbientLight;\n" +
  "uniform vec3 u_Eye;\n" +
  "varying vec2 v_TexCoord;\n" +
  "varying vec3 v_LightWeighting;\n" +
  "varying float v_Dist;\n" +
  "void main() {\n" +
  "  gl_Position = u_MvpMatrix * a_Position;\n" +
  "  v_TexCoord = a_TexCoord;\n" +
  "  vec3 normal = normalize(vec3(u_NormalMatrix * a_Normal));\n" +
  "  float nDotL = max(dot(normal, u_LightDirection), 0.0);\n" +
  "  vec3 diffuse = u_LightColor * nDotL;\n" +
  "  v_LightWeighting = diffuse + u_AmbientLight;\n" +
  "  v_Dist = distance(u_ModelMatrix * a_Position, vec4(u_Eye, 1.0));\n" +
  "}\n";

var FSHADER_SOURCE =
  "#ifdef GL_ES\n" +
  "precision mediump float;\n" +
  "#endif\n" +
  "uniform sampler2D u_Sampler;\n" +
  "uniform vec3 u_FogColor;\n" +
  "uniform vec2 u_FogDist;\n" +
  "uniform bool u_UseTexture;\n" +
  "uniform vec4 u_Color;\n" +
  "varying vec2 v_TexCoord;\n" +
  "varying vec3 v_LightWeighting;\n" +
  "varying float v_Dist;\n" +
  "void main() {\n" +
  "  vec4 finalColor;\n" +
  "  if (u_UseTexture) {\n" +
  "     vec4 texColor = texture2D(u_Sampler, v_TexCoord);\n" +
  "     finalColor = vec4(texColor.rgb * v_LightWeighting, texColor.a);\n" +
  "  } else {\n" +
  "     finalColor = vec4(u_Color.rgb * v_LightWeighting, u_Color.a);\n" +
  "  }\n" +
  "  float fogFactor = clamp((u_FogDist.y - v_Dist) / (u_FogDist.y - u_FogDist.x), 0.0, 1.0);\n" +
  "  vec3 color = mix(u_FogColor, finalColor.rgb, fogFactor);\n" +
  "  gl_FragColor = vec4(color, finalColor.a);\n" +
  "}\n";

// --- BIẾN TOÀN CỤC ---
var gl, program;
var g_buffers = {};
var g_textures = {};
var g_fogEnabled = true;

// Camera
var g_eyeX = 10.0;
var g_eyeY = 7.0;
var g_eyeZ = 15.0;

// Trạng thái
var g_doorOpen = false;
var g_isNight = false;
var g_doorAngle = 0;
var g_roofAngle = 0;
var g_dragging = false;
var g_lastX = 0;

// Quản lý Texture
var total = 3;
var loaded = 0;

// Hệ thống hạt khói
var g_particles = [];

function main() {
  var canvas = document.getElementById("webgl");
  canvas.setAttribute("tabindex", "0");
  canvas.focus();

  gl = getWebGLContext(canvas);
  if (!gl) {
    console.log("Lỗi: Không lấy được WebGL context");
    return;
  }

  if (!initShaders(gl, VSHADER_SOURCE, FSHADER_SOURCE)) return;

  program = gl.program;
  getShaderVariables(program);

  // --- KHỞI TẠO HÌNH KHỐI ---
  g_buffers.cube = initCubeBuffer(gl);
  g_buffers.roof = initGableRoofBuffer(gl);

  initTextures(gl);

  gl.enable(gl.DEPTH_TEST);

  // Bật chế độ trộn màu (Blending) để vẽ kính và khói trong suốt
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  gl.clearColor(0.6, 0.8, 0.9, 1.0);

  // Đăng ký sự kiện
  window.addEventListener("keydown", function (ev) {
    handleKeyDown(ev);
  });
  canvas.onmousedown = function (ev) {
    g_dragging = true;
    g_lastX = ev.clientX;
  };
  canvas.onmouseup = function () {
    g_dragging = false;
  };
  canvas.onmousemove = function (ev) {
    if (!g_dragging) return;
    var dx = ev.clientX - g_lastX;
    g_roofAngle += dx * 0.5;
    g_lastX = ev.clientX;
  };

  // --- KHỞI TẠO CÁC HẠT KHÓI (TỐI ƯU HÓA) ---
  // Chỉ tạo 25 hạt để đảm bảo hiệu năng mượt mà
  for (var i = 0; i < 25; i++) {
    g_particles.push(createParticle());
  }

  var tick = function () {
    drawScene(canvas);
    requestAnimationFrame(tick);
  };
  tick();
}

function createParticle() {
  return {
    x: -2.0 + (Math.random() - 0.5) * 0.2,
    y: 4.1,
    z: -1.0 + (Math.random() - 0.5) * 0.2,
    speed: 0.03 + Math.random() * 0.04,
    scale: 0.1 + Math.random() * 0.15,
    life: 1.0,
  };
}

function updateStatus() {
  loaded++;
  console.log("Texture loaded:", loaded);
  if (loaded === total) {
    var status = document.getElementById("status");
    if (status) status.innerText = "Trạng thái: Sẵn sàng";
  }
}

function handleKeyDown(ev) {
  var step = 0.5;
  switch (ev.keyCode) {
    case 37:
      g_eyeX -= step;
      break; // Left
    case 39:
      g_eyeX += step;
      break; // Right
    case 38:
      g_eyeZ -= step;
      break; // Up
    case 40:
      g_eyeZ += step;
      break; // Down
    case 79:
      g_doorOpen = !g_doorOpen;
      break; // 'O'
    case 76:
      g_isNight = !g_isNight;
      break; // 'L'
    case 70:
      g_fogEnabled = !g_fogEnabled;
      break; // 'F'
  }
}

// --- HÀM VẼ CHÍNH ---
function drawScene(canvas) {
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  setupEnvironment();

  var viewProjMatrix = new Matrix4();
  viewProjMatrix.setPerspective(40.0, canvas.width / canvas.height, 1.0, 100.0);
  viewProjMatrix.lookAt(g_eyeX, g_eyeY, g_eyeZ, 0, 2, 0, 0, 1, 0);
  gl.uniform3f(program.u_Eye, g_eyeX, g_eyeY, g_eyeZ);

  var modelMatrix = new Matrix4();

  // === NỀN CỎ ===
  modelMatrix.setIdentity();
  modelMatrix.setTranslate(0.0, -0.5, 0.0);
  modelMatrix.scale(20.0, 0.01, 20.0);
  drawObject(
    g_buffers.cube,
    g_textures.grass,
    null,
    modelMatrix,
    viewProjMatrix
  );

  // --- PHẦN NHÀ PHỤ (Main Block) ---
  modelMatrix.setTranslate(-1.0, 1.0, -1.0);
  modelMatrix.scale(3.5, 1.2, 1.5);
  drawObject(
    g_buffers.cube,
    g_textures.wall,
    [0.9, 0.9, 0.9, 1.0],
    modelMatrix,
    viewProjMatrix
  );

  // MÁI NHÀ PHỤ
  modelMatrix.setIdentity();
  modelMatrix.setTranslate(-1.0, 3.2, -1.0);
  modelMatrix.rotate(-90, 0, 1, 0);
  modelMatrix.rotate(90, 0, 1, 0);
  modelMatrix.scale(3.5, 1.0, 1.6);
  drawObject(
    g_buffers.roof,
    g_textures.roof,
    [0.8, 0.3, 0.2, 1.0],
    modelMatrix,
    viewProjMatrix
  );

  // --- PHẦN NHÀ CHÍNH (Extension Block) ---
  modelMatrix.setTranslate(1.0, 1.0, 1.5);
  modelMatrix.scale(1.5, 1.2, 2.0);
  drawObject(
    g_buffers.cube,
    g_textures.wall,
    [0.9, 0.9, 0.9, 1.0],
    modelMatrix,
    viewProjMatrix
  );

  // MÁI NHÀ CHÍNH
  modelMatrix.setIdentity();
  modelMatrix.setTranslate(1.0, 3.5, 1.5);
  modelMatrix.rotate(90, 0, 1, 0);
  modelMatrix.rotate(-90, 0, 1, 0);
  modelMatrix.scale(1.5, 1.3, 2.0);
  drawObject(
    g_buffers.roof,
    g_textures.roof,
    [0.8, 0.3, 0.2, 1.0],
    modelMatrix,
    viewProjMatrix
  );

  // --- ỐNG KHÓI (Chimney) ---
  modelMatrix.setTranslate(-2.0, 2.9, -1.0);
  modelMatrix.scale(0.3, 1.2, 0.3);
  drawObject(
    g_buffers.cube,
    g_textures.wall,
    [0.6, 0.6, 0.6, 1.0],
    modelMatrix,
    viewProjMatrix
  );

  // --- CỬA CHÍNH (Animation) ---
  if (g_doorOpen && g_doorAngle < 90) g_doorAngle += 2;
  if (!g_doorOpen && g_doorAngle > 0) g_doorAngle -= 2;

  modelMatrix.setIdentity();
  modelMatrix.setTranslate(1.0, 0.5, 3.51);
  modelMatrix.translate(-0.25, 0, 0);
  modelMatrix.rotate(-g_doorAngle, 0, 1, 0);
  modelMatrix.translate(0.25, 0, 0);
  modelMatrix.scale(0.5, 0.8, 0.05);
  drawObject(
    g_buffers.cube,
    null,
    [0.4, 0.2, 0.1, 1.0],
    modelMatrix,
    viewProjMatrix
  );

  // CỬA SỔ
  modelMatrix.setTranslate(-1.5, 0.8, 0.51);
  modelMatrix.scale(0.8, 0.6, 0.05);
  drawObject(
    g_buffers.cube,
    null,
    [0.2, 0.3, 0.5, 1.0],
    modelMatrix,
    viewProjMatrix
  );

  // === VẼ KHÓI (ĐÃ TỐI ƯU HÓA) ===
  gl.depthMask(false); // Tắt ghi depth để khói trong suốt đẹp hơn
  drawSmokeOptimized(viewProjMatrix); // Gọi hàm vẽ tối ưu
  gl.depthMask(true);
}

// --- HÀM VẼ KHÓI TỐI ƯU (Batch Rendering Lite) ---
function drawSmokeOptimized(viewProjMatrix) {
  var obj = g_buffers.cube;

  // Gán Buffer và Attribute MỘT LẦN DUY NHẤT
  initAttributeVariable(program.a_Position, obj.vertexBuffer);
  initAttributeVariable(program.a_TexCoord, obj.texCoordBuffer);
  initAttributeVariable(program.a_Normal, obj.normalBuffer);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, obj.indexBuffer);

  // Tắt texture, dùng màu
  gl.uniform1i(program.u_UseTexture, false);

  var modelMatrix = new Matrix4();
  var mvpMatrix = new Matrix4();
  var normalMatrix = new Matrix4();

  for (var i = 0; i < g_particles.length; i++) {
    var p = g_particles[i];

    // Logic bay lên
    p.y += p.speed;
    p.x += (Math.random() - 0.5) * 0.01;
    p.life -= 0.01;

    if (p.life <= 0) {
      var newP = createParticle();
      p.x = newP.x;
      p.y = newP.y;
      p.z = newP.z;
      p.life = newP.life;
    }

    modelMatrix.setTranslate(p.x, p.y, p.z);
    modelMatrix.rotate(p.y * 50, 1, 1, 1);
    modelMatrix.scale(p.scale, p.scale, p.scale);

    mvpMatrix.set(viewProjMatrix);
    mvpMatrix.multiply(modelMatrix);

    // Chỉ gửi lại Uniform Matrix (Nhẹ hơn nhiều so với gửi lại Buffer)
    gl.uniformMatrix4fv(program.u_MvpMatrix, false, mvpMatrix.elements);
    gl.uniformMatrix4fv(program.u_ModelMatrix, false, modelMatrix.elements);

    normalMatrix.setInverseOf(modelMatrix);
    normalMatrix.transpose();
    gl.uniformMatrix4fv(program.u_NormalMatrix, false, normalMatrix.elements);

    var alpha = p.life * 0.4;
    gl.uniform4f(program.u_Color, 0.8, 0.8, 0.8, alpha);

    // Lệnh vẽ
    gl.drawElements(gl.TRIANGLES, obj.numIndices, gl.UNSIGNED_BYTE, 0);
  }
}

function setupEnvironment() {
  if (g_isNight) {
    gl.clearColor(0.05, 0.05, 0.1, 1.0);
    gl.uniform3f(program.u_LightColor, 0.3, 0.3, 0.4);
    gl.uniform3f(program.u_AmbientLight, 0.15, 0.15, 0.2);
    var lightDir = new Vector3([0.2, 1.0, 0.5]);
    lightDir.normalize();
    gl.uniform3fv(program.u_LightDirection, lightDir.elements);
  } else {
    gl.clearColor(0.6, 0.8, 0.9, 1.0);
    gl.uniform3f(program.u_LightColor, 1.0, 1.0, 1.0);
    gl.uniform3f(program.u_AmbientLight, 0.3, 0.3, 0.3);
    var lightDir = new Vector3([0.5, 3.0, 4.0]);
    lightDir.normalize();
    gl.uniform3fv(program.u_LightDirection, lightDir.elements);
  }

  if (g_fogEnabled) {
    gl.uniform3f(program.u_FogColor, 0.6, 0.8, 0.9);
    gl.uniform2f(program.u_FogDist, 20.0, 80.0);
  } else {
    gl.uniform2f(program.u_FogDist, 10000.0, 10001.0);
  }
}

// --- CÁC HÀM TẠO BUFFER & HỖ TRỢ ---
function initGableRoofBuffer(gl) {
  var v = new Float32Array([
    -1, -1, 1, -1, -1, -1, 0, 1, 1, 0, 1, -1, 1, -1, 1, 1, -1, -1, 0, 1, 1, 0,
    1, -1, -1, -1, 1, 1, -1, 1, 0, 1, 1, -1, -1, -1, 1, -1, -1, 0, 1, -1, -1,
    -1, 1, 1, -1, 1, 1, -1, -1, -1, -1, -1,
  ]);
  var t = new Float32Array([
    0, 0, 1, 0, 0, 1, 1, 1, 0, 0, 1, 0, 0, 1, 1, 1, 0, 0, 1, 0, 0.5, 1, 0, 0, 1,
    0, 0.5, 1, 0, 0, 1, 0, 1, 1, 0, 1,
  ]);
  var nLeft = [-0.7, 0.7, 0];
  var nRight = [0.7, 0.7, 0];
  var n = new Float32Array([
    ...nLeft,
    ...nLeft,
    ...nLeft,
    ...nLeft,
    ...nRight,
    ...nRight,
    ...nRight,
    ...nRight,
    0,
    0,
    1,
    0,
    0,
    1,
    0,
    0,
    1,
    0,
    0,
    -1,
    0,
    0,
    -1,
    0,
    0,
    -1,
    0,
    -1,
    0,
    0,
    -1,
    0,
    0,
    -1,
    0,
    0,
    -1,
    0,
  ]);
  var i = new Uint8Array([
    0, 1, 2, 2, 1, 3, 4, 5, 6, 6, 5, 7, 8, 9, 10, 11, 13, 12, 14, 15, 16, 14,
    16, 17,
  ]);
  return createBuffer(gl, v, t, n, i);
}

function initCubeBuffer(gl) {
  var v = new Float32Array([
    1, 1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1, 1, 1, 1, 1, -1, 1, 1, -1, -1, 1, 1,
    -1, 1, 1, 1, 1, 1, -1, -1, 1, -1, -1, 1, 1, -1, 1, 1, -1, 1, -1, -1, -1, -1,
    -1, -1, 1, -1, -1, -1, 1, -1, -1, 1, -1, 1, -1, -1, 1, 1, -1, -1, -1, -1,
    -1, -1, 1, -1, 1, 1, -1,
  ]);
  var t = new Float32Array([
    1, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 0, 0, 1,
    1, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1,
  ]);
  var n = new Float32Array([
    0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0,
    1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, 0,
    -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1,
  ]);
  var i = new Uint8Array([
    0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 8, 9, 10, 8, 10, 11, 12, 13, 14, 12, 14,
    15, 16, 17, 18, 16, 18, 19, 20, 21, 22, 20, 22, 23,
  ]);
  return createBuffer(gl, v, t, n, i);
}

function initTextures(gl) {
  var load = function (path, key) {
    var image = new Image();
    image.onload = function () {
      var tex = gl.createTexture();
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
      g_textures[key] = tex;
      updateStatus();
    };
    image.src = "resources/" + path;
  };
  load("wall.jpg", "wall");
  load("roof.jpg", "roof");
  load("grass.jpg", "grass");
}

function createBuffer(gl, vertices, texCoords, normals, indices) {
  var o = {};
  o.vertexBuffer = initArrayBufferForLaterUse(gl, vertices, 3, gl.FLOAT);
  o.texCoordBuffer = initArrayBufferForLaterUse(gl, texCoords, 2, gl.FLOAT);
  o.normalBuffer = initArrayBufferForLaterUse(gl, normals, 3, gl.FLOAT);
  o.indexBuffer = initElementArrayBufferForLaterUse(
    gl,
    indices,
    gl.UNSIGNED_BYTE
  );
  o.numIndices = indices.length;
  return o;
}

function drawObject(obj, texture, colorFallback, modelMatrix, viewProjMatrix) {
  if (!obj) return;
  var mvpMatrix = new Matrix4(viewProjMatrix);
  mvpMatrix.multiply(modelMatrix);
  gl.uniformMatrix4fv(program.u_MvpMatrix, false, mvpMatrix.elements);
  gl.uniformMatrix4fv(program.u_ModelMatrix, false, modelMatrix.elements);
  var normalMatrix = new Matrix4();
  normalMatrix.setInverseOf(modelMatrix);
  normalMatrix.transpose();
  gl.uniformMatrix4fv(program.u_NormalMatrix, false, normalMatrix.elements);

  initAttributeVariable(program.a_Position, obj.vertexBuffer);
  initAttributeVariable(program.a_TexCoord, obj.texCoordBuffer);
  initAttributeVariable(program.a_Normal, obj.normalBuffer);

  if (texture) {
    gl.uniform1i(program.u_UseTexture, true);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(program.u_Sampler, 0);
  } else {
    gl.uniform1i(program.u_UseTexture, false);
    gl.uniform4fv(program.u_Color, new Float32Array(colorFallback));
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, obj.indexBuffer);
  gl.drawElements(gl.TRIANGLES, obj.numIndices, gl.UNSIGNED_BYTE, 0);
}

function initArrayBufferForLaterUse(gl, data, num, type) {
  var buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  buffer.num = num;
  buffer.type = type;
  return buffer;
}
function initElementArrayBufferForLaterUse(gl, data, type) {
  var buffer = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data, gl.STATIC_DRAW);
  buffer.type = type;
  return buffer;
}
function initAttributeVariable(a_attribute, buffer) {
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.vertexAttribPointer(a_attribute, buffer.num, buffer.type, false, 0, 0);
  gl.enableVertexAttribArray(a_attribute);
}
function getShaderVariables(program) {
  program.a_Position = gl.getAttribLocation(program, "a_Position");
  program.a_TexCoord = gl.getAttribLocation(program, "a_TexCoord");
  program.a_Normal = gl.getAttribLocation(program, "a_Normal");
  program.u_MvpMatrix = gl.getUniformLocation(program, "u_MvpMatrix");
  program.u_ModelMatrix = gl.getUniformLocation(program, "u_ModelMatrix");
  program.u_NormalMatrix = gl.getUniformLocation(program, "u_NormalMatrix");
  program.u_LightColor = gl.getUniformLocation(program, "u_LightColor");
  program.u_LightDirection = gl.getUniformLocation(program, "u_LightDirection");
  program.u_AmbientLight = gl.getUniformLocation(program, "u_AmbientLight");
  program.u_Sampler = gl.getUniformLocation(program, "u_Sampler");
  program.u_FogColor = gl.getUniformLocation(program, "u_FogColor");
  program.u_FogDist = gl.getUniformLocation(program, "u_FogDist");
  program.u_Eye = gl.getUniformLocation(program, "u_Eye");
  program.u_UseTexture = gl.getUniformLocation(program, "u_UseTexture");
  program.u_Color = gl.getUniformLocation(program, "u_Color");
}
