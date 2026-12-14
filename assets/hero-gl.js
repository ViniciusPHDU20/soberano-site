/* ==========================================================================
   Soberano — Hero WebGL2 (#version 300 es) Multi-Scene Engine + CSS 3D Stage
   24 cenas procedurais (Desktop + 23 temas), compiladas sob demanda com cache.
   Zero dependencias externas · pausado fora da viewport e em aba oculta.
   ========================================================================== */
(function () {
  'use strict';

  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function parseRgb(str, fallback) {
    if (!str) return fallback;
    var parts = str.split(',');
    if (parts.length < 3) return fallback;
    var r = parseFloat(parts[0]);
    var g = parseFloat(parts[1]);
    var b = parseFloat(parts[2]);
    if (!isFinite(r) || !isFinite(g) || !isFinite(b)) return fallback;
    return [r / 255, g / 255, b / 255];
  }

  // ---------------------------------------------------------------- CSS 3D Stage
  function initStageTilt() {
    if (reduced) return;
    var shot = document.querySelector('.hero-shot');
    if (!shot) return;

    var curX = 0, curY = 0, curMx = 50, curMy = 50, curGlare = 0;
    var tgtX = 0, tgtY = 0, tgtMx = 50, tgtMy = 50, tgtGlare = 0;
    var raf = 0;

    function tick() {
      raf = 0;
      curX += (tgtX - curX) * 0.14;
      curY += (tgtY - curY) * 0.14;
      curMx += (tgtMx - curMx) * 0.18;
      curMy += (tgtMy - curMy) * 0.18;
      curGlare += (tgtGlare - curGlare) * 0.14;

      var sx = (-curY * 2.4).toFixed(2);
      var sy = (curX * 2.4).toFixed(2);

      shot.style.setProperty('--rx', curX.toFixed(3) + 'deg');
      shot.style.setProperty('--ry', curY.toFixed(3) + 'deg');
      shot.style.setProperty('--mx', curMx.toFixed(2) + '%');
      shot.style.setProperty('--my', curMy.toFixed(2) + '%');
      shot.style.setProperty('--glare', curGlare.toFixed(3));
      shot.style.setProperty('--sx', sx + 'px');
      shot.style.setProperty('--sy', sy + 'px');

      var still =
        Math.abs(tgtX - curX) < 0.01 &&
        Math.abs(tgtY - curY) < 0.01 &&
        Math.abs(tgtGlare - curGlare) < 0.005;

      if (!still) {
        raf = requestAnimationFrame(tick);
      } else if (tgtGlare === 0) {
        shot.style.setProperty('--rx', '0deg');
        shot.style.setProperty('--ry', '0deg');
        shot.style.setProperty('--glare', '0');
        shot.style.setProperty('--sx', '0px');
        shot.style.setProperty('--sy', '0px');
      }
    }

    function kick() {
      if (!raf) raf = requestAnimationFrame(tick);
    }

    shot.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      var rect = shot.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      var ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      nx = Math.max(-1, Math.min(1, nx));
      ny = Math.max(-1, Math.min(1, ny));

      tgtX = -ny * 3.8;
      tgtY = nx * 4.8;
      tgtMx = (nx * 0.5 + 0.5) * 100;
      tgtMy = (ny * 0.5 + 0.5) * 100;
      tgtGlare = 1;
      kick();
    }, { passive: true });

    function resetTilt() {
      tgtX = 0;
      tgtY = 0;
      tgtGlare = 0;
      kick();
    }

    shot.addEventListener('pointerleave', resetTilt, { passive: true });
    shot.addEventListener('click', resetTilt, { passive: true });
  }

  // ------------------------------------------------ GLSL ES 300 Shared Library
  var VS = '#version 300 es\n' +
    'precision highp float;\n' +
    'out vec2 vUv;\n' +
    'void main() {\n' +
    '  vec2 p = vec2((gl_VertexID == 1) ? 3.0 : -1.0, (gl_VertexID == 2) ? 3.0 : -1.0);\n' +
    '  vUv = 0.5 * p + 0.5;\n' +
    '  gl_Position = vec4(p, 0.0, 1.0);\n' +
    '}\n';

  var GLSL_HEAD = '#version 300 es\n' +
    'precision highp float;\n' +
    'in vec2 vUv;\n' +
    'out vec4 fragColor;\n' +
    'uniform vec2 uRes;\n' +
    'uniform float uTime;\n' +
    'uniform vec2 uMouse;\n' +
    'uniform vec3 uAccent;\n' +
    'uniform vec3 uGlow;\n' +
    'uniform float uFade;\n' +
    'const float PI = 3.14159265;\n' +
    'const float TAU = 6.2831853;\n' +
    'mat2 rot2(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }\n' +
    'float hash21(vec2 p) {\n' +
    '  p = fract(p * vec2(123.34, 456.21));\n' +
    '  p += dot(p, p + 45.32);\n' +
    '  return fract(p.x * p.y);\n' +
    '}\n' +
    'float noise2(vec2 p) {\n' +
    '  vec2 i = floor(p), f = fract(p);\n' +
    '  f = f * f * (3.0 - 2.0 * f);\n' +
    '  return mix(\n' +
    '    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),\n' +
    '    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),\n' +
    '    f.y\n' +
    '  );\n' +
    '}\n' +
    'float fbm(vec2 p) {\n' +
    '  float v = 0.0, a = 0.5;\n' +
    '  for (int i = 0; i < 3; i++) {\n' +
    '    v += a * noise2(p);\n' +
    '    p = p * 2.03 + vec2(17.1, 31.7);\n' +
    '    a *= 0.5;\n' +
    '  }\n' +
    '  return v;\n' +
    '}\n' +
    'vec3 camRay(vec2 p, vec3 ro, vec3 ta, float fl) {\n' +
    '  vec3 cw = normalize(ta - ro);\n' +
    '  vec3 cu = normalize(cross(cw, vec3(0.0, 1.0, 0.0)));\n' +
    '  vec3 cv = cross(cu, cw);\n' +
    '  return normalize(p.x * cu + p.y * cv + fl * cw);\n' +
    '}\n' +
    'float aaGrid(vec2 q) {\n' +
    '  vec2 g = abs(fract(q - 0.5) - 0.5) / max(fwidth(q), vec2(0.0008));\n' +
    '  return 1.0 - min(min(g.x, g.y), 1.0);\n' +
    '}\n' +
    'float aaLine(float x) {\n' +
    '  return 1.0 - min(abs(fract(x - 0.5) - 0.5) / max(fwidth(x), 0.0012), 1.0);\n' +
    '}\n' +
    'float sdSeg(vec2 p, vec2 a, vec2 b) {\n' +
    '  vec2 pa = p - a, ba = b - a;\n' +
    '  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);\n' +
    '  return length(pa - ba * h);\n' +
    '}\n' +
    'vec2 proj3(vec3 v, float camZ, float fl) {\n' +
    '  return v.xy * (fl / max(camZ - v.z, 0.4));\n' +
    '}\n';

  var GLSL_TAIL = '\nvoid main() {\n' +
    '  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / max(uRes.y, 1.0);\n' +
    '  vec4 s = renderScene(p, vUv);\n' +
    '  float readGuard = mix(0.54, 1.0, smoothstep(0.06, 0.64, vUv.x));\n' +
    '  float edgeV = smoothstep(0.0, 0.11, vUv.y) * smoothstep(1.0, 0.86, vUv.y);\n' +
    '  float edgeH = smoothstep(0.0, 0.04, vUv.x) * smoothstep(1.0, 0.96, vUv.x);\n' +
    '  float mask = readGuard * edgeV * edgeH * uFade;\n' +
    '  float a = clamp(s.a * mask, 0.0, 0.86);\n' +
    '  fragColor = vec4(min(s.rgb * mask, vec3(a)), a);\n' +
    '}\n';

  // ------------------------------------------ 24 Bespoke Per-Theme 3D Scenes
  var SCENES = {
    // 00 · Desktop Padrao — Terreno CAD 3D arquitetonico com nos de precisao
    default: [
      'float hField(vec2 xz) {',
      '  float w1 = sin(xz.x * 0.40 + uTime * 0.42) * cos(xz.y * 0.34 - uTime * 0.28);',
      '  float w2 = sin((xz.x * 0.24 - xz.y * 0.26) + uTime * 0.22) * 0.58;',
      '  return (w1 * 0.62 + w2 * 0.52) * 0.36;',
      '}',
      'vec4 renderScene(vec2 p, vec2 uv) {',
      '  vec3 ro = vec3(uMouse.x * 0.65, 1.95 + uMouse.y * 0.24, 4.2);',
      '  vec3 rd = camRay(p, ro, vec3(uMouse.x * 0.14, 0.32, -4.5), 1.45);',
      '  float hor = exp(-abs(rd.y + 0.015) * 16.0);',
      '  vec3 premul = mix(uAccent, uGlow, uv.x) * (hor * 0.26);',
      '  float outA = hor * 0.26;',
      '  if (rd.y < -0.012) {',
      '    float t = clamp(-ro.y / rd.y, 0.0, 46.0);',
      '    vec3 pos = ro + rd * t; float h = hField(pos.xz);',
      '    t = clamp((h - ro.y) / rd.y, 0.0, 46.0); pos = ro + rd * t; h = hField(pos.xz);',
      '    t = clamp((h - ro.y) / rd.y, 0.0, 46.0); pos = ro + rd * t; h = hField(pos.xz);',
      '    float fade = exp(-t * 0.056) * smoothstep(-0.012, -0.10, rd.y);',
      '    vec2 gz = pos.xz * 0.82; vec2 gm = gz * 0.25;',
      '    float minor = aaGrid(gz); float major = aaGrid(gm);',
      '    float node = smoothstep(0.052, 0.010, length(abs(fract(gm + 0.5) - 0.5))) * smoothstep(2.5, 5.8, t) * smoothstep(28.0, 5.0, t);',
      '    float cont = aaLine(h * 5.8);',
      '    vec2 ptr = vec2(uMouse.x * 5.0, -2.8 - uMouse.y * 3.2);',
      '    float spot = exp(-dot(pos.xz - ptr, pos.xz - ptr) * 0.075);',
      '    float a = clamp((minor * 0.22 + major * 0.50 + node * 0.48 + cont * 0.22 + max(0.0, h) * 0.20) * (1.0 + spot * 0.55) * fade, 0.0, 0.84);',
      '    vec3 col = mix(mix(uAccent, uGlow, clamp(0.24 + h * 1.15, 0.0, 1.0)), vec3(1.0), clamp(major * 0.2 + node * 0.4, 0.0, 0.55));',
      '    premul += col * a + uAccent * (spot * 0.14 * fade);',
      '    outA = clamp(outA + a + spot * 0.12 * fade, 0.0, 0.86);',
      '  }',
      '  return vec4(premul, outA);',
      '}'
    ].join('\n'),

    // 01 · Nordic Slate — Cordilheira glacial angular em 4 camadas 3D + neve paralaxe
    nordic: [
      'float peak(float x) {',
      '  float p1 = 1.0 - abs(fract(x * 0.34) * 2.0 - 1.0);',
      '  float p2 = 1.0 - abs(fract(x * 0.78 + 0.31) * 2.0 - 1.0);',
      '  float p3 = 1.0 - abs(fract(x * 1.65 + 0.17) * 2.0 - 1.0);',
      '  return p1 * 0.62 + p2 * 0.28 + p3 * 0.14;',
      '}',
      'vec4 renderScene(vec2 p, vec2 uv) {',
      '  vec3 premul = vec3(0.0); float outA = 0.0;',
      '  for (int i = 0; i < 4; i++) {',
      '    float fi = float(i);',
      '    float depth = 1.0 + fi * 0.55;',
      '    float x = p.x * (1.35 + fi * 0.55) + uMouse.x * (0.28 / depth) + fi * 1.73 + uTime * (0.015 / depth);',
      '    float ridge = peak(x);',
      '    float slope = peak(x + 0.02) - ridge;',
      '    float base = -0.36 + fi * 0.105 + uMouse.y * (0.08 / depth);',
      '    float h = base + ridge * (0.30 - fi * 0.03);',
      '    float edge = smoothstep(0.010, 0.0, abs(p.y - h));',
      '    float fill = smoothstep(h + 0.006, h - 0.18, p.y) * exp(-(h - p.y) * 5.0);',
      '    float facet = step(0.0, slope);',
      '    vec3 rCol = mix(uGlow, uAccent, 0.30 + 0.52 * facet) * (1.05 - fi * 0.14);',
      '    float a = (edge * 0.48 + fill * (0.16 + 0.10 * facet)) * (1.0 - fi * 0.14);',
      '    premul += mix(rCol, vec3(0.95, 0.98, 1.0), edge * 0.55) * a;',
      '    outA = clamp(outA + a, 0.0, 0.84);',
      '  }',
      '  // Flocos de neve em 3 camadas de profundidade',
      '  for (int j = 0; j < 3; j++) {',
      '    float fj = float(j);',
      '    float sc = 7.0 + fj * 5.0;',
      '    vec2 sp = p * sc + vec2(uTime * (0.22 + fj * 0.08) + uMouse.x * (0.5 + fj * 0.3), uTime * (0.55 + fj * 0.25));',
      '    vec2 id = floor(sp); vec2 f = fract(sp) - 0.5;',
      '    float rnd = hash21(id + fj * 19.3);',
      '    if (rnd > 0.72) {',
      '      vec2 off = (vec2(hash21(id + 3.1), hash21(id + 7.7)) - 0.5) * 0.65;',
      '      float d = length(f - off);',
      '      float flk = smoothstep(0.09, 0.01, d) * (0.55 - fj * 0.12);',
      '      premul += mix(uAccent, vec3(1.0), 0.7) * flk;',
      '      outA = clamp(outA + flk, 0.0, 0.86);',
      '    }',
      '  }',
      '  return vec4(premul, outA);',
      '}'
    ].join('\n'),

    // 02 · Cyberpunk Glow — Corredor neon 3D (chao + teto) + chuva holografica
    cyberpunk: [
      'vec4 renderScene(vec2 p, vec2 uv) {',
      '  vec3 ro = vec3(uMouse.x * 0.7, uMouse.y * 0.35, 0.0);',
      '  vec3 rd = camRay(p, ro, vec3(uMouse.x * 0.18, uMouse.y * 0.1, -4.0), 1.35);',
      '  vec3 premul = vec3(0.0); float outA = 0.0;',
      '  // Planos paralelos 3D (chao e teto neon)',
      '  float ay = abs(rd.y);',
      '  if (ay > 0.015) {',
      '    float t = clamp((1.55 - sign(rd.y) * ro.y) / ay, 0.0, 42.0);',
      '    vec2 xz = ro.xz + rd.xz * t;',
      '    xz.y -= uTime * 2.2;',
      '    float fade = exp(-t * 0.075) * smoothstep(0.015, 0.12, ay);',
      '    float g1 = aaGrid(xz * 0.9);',
      '    float g2 = aaGrid(xz * 0.225);',
      '    float pulse = 0.65 + 0.35 * sin(xz.y * 0.45 + uTime * 2.4);',
      '    vec3 c = rd.y < 0.0 ? mix(uAccent, uGlow, smoothstep(-3.0, 5.0, xz.x)) : mix(uGlow, uAccent, 0.35);',
      '    float a = clamp((g1 * 0.24 + g2 * 0.56 * pulse) * fade, 0.0, 0.82);',
      '    premul += mix(c, vec3(1.0), g2 * 0.25) * a;',
      '    outA = clamp(outA + a, 0.0, 0.84);',
      '  }',
      '  // Fenda neon central + chuva digital vertical',
      '  float slit = exp(-abs(rd.y) * 26.0);',
      '  vec3 hCol = mix(uAccent, uGlow, smoothstep(0.2, 0.85, uv.x));',
      '  premul += hCol * (slit * 0.38); outA = clamp(outA + slit * 0.34, 0.0, 0.86);',
      '  float colId = floor((p.x + uMouse.x * 0.12) * 34.0);',
      '  float xLocal = fract((p.x + uMouse.x * 0.12) * 34.0) - 0.5;',
      '  float spd = 0.7 + hash21(vec2(colId, 2.0)) * 1.4;',
      '  float dropY = fract(p.y * 1.8 + uTime * spd + hash21(vec2(colId, 9.0)));',
      '  float streak = smoothstep(0.11, 0.0, abs(xLocal)) * smoothstep(0.42, 0.0, dropY) * step(0.58, hash21(vec2(colId, 5.0)));',
      '  premul += mix(uAccent, uGlow, hash21(vec2(colId, 1.0))) * (streak * 0.26);',
      '  outA = clamp(outA + streak * 0.22, 0.0, 0.86);',
      '  float scan = 1.0 - 0.16 * (0.5 + 0.5 * sin(gl_FragCoord.y * 1.5708));',
      '  return vec4(premul * scan, outA * scan);',
      '}'
    ].join('\n'),

    // 03 · Catppuccin Velvet — Fitas 3D de veludo dobrado com brilho acetinado
    velvet: [
      'vec4 renderScene(vec2 p, vec2 uv) {',
      '  vec3 premul = vec3(0.0); float outA = 0.0;',
      '  for (int i = 0; i < 6; i++) {',
      '    float fi = float(i);',
      '    float z = 0.7 + fi * 0.32;',
      '    float x = p.x * (1.25 + fi * 0.16) + uMouse.x * (0.24 / z);',
      '    float yWave = -0.30 + fi * 0.115 + uMouse.y * (0.14 / z)',
      '      + 0.13 * sin(x * 2.1 + uTime * (0.42 + fi * 0.06) + fi * 1.1)',
      '      + 0.06 * cos(x * 3.7 - uTime * 0.34 + fi * 1.9);',
      '    float d = p.y - yWave;',
      '    float rim = exp(-abs(d) * (36.0 - fi * 2.5));',
      '    float silk = smoothstep(0.16, 0.0, abs(d)) * (0.16 + 0.12 * cos(x * 2.1 + fi));',
      '    float sheen = pow(max(0.0, 1.0 - abs(d) * 7.5), 3.0) * (0.4 + 0.6 * sin(x * 1.6 - uTime * 0.5 + fi));',
      '    vec3 c = mix(uAccent, uGlow, clamp(fi / 5.0 + 0.2 * sin(x + uTime * 0.3), 0.0, 1.0));',
      '    float a = clamp((rim * 0.42 + silk * 0.55 + sheen * 0.18) * (1.0 - fi * 0.08), 0.0, 0.78);',
      '    premul += mix(c, vec3(1.0, 0.96, 1.0), rim * 0.38) * a;',
      '    outA = clamp(outA + a * 0.72, 0.0, 0.84);',
      '  }',
      '  return vec4(premul, outA);',
      '}'
    ].join('\n'),

    // 04 · Japanese Minimalist — Jardim Zen Karesansui 3D (areia rastelada + selo solar)
    zen: [
      'vec4 renderScene(vec2 p, vec2 uv) {',
      '  vec3 ro = vec3(uMouse.x * 0.45, 2.05 + uMouse.y * 0.18, 4.0);',
      '  vec3 rd = camRay(p, ro, vec3(0.0, 0.25, -4.0), 1.45);',
      '  vec3 premul = vec3(0.0); float outA = 0.0;',
      '  // Disco solar vermelhao/Hanko suave acima do horizonte',
      '  vec2 sunP = p - vec2(0.02 + uMouse.x * 0.05, 0.24 + uMouse.y * 0.04);',
      '  float sd = length(sunP);',
      '  float sunDisk = smoothstep(0.165, 0.155, sd) * 0.28;',
      '  float sunRing = exp(-abs(sd - 0.19) * 55.0) * 0.34;',
      '  float sunHalo = exp(-sd * 4.5) * 0.22;',
      '  premul += uAccent * (sunDisk + sunRing + sunHalo);',
      '  outA = clamp(outA + sunDisk + sunRing + sunHalo, 0.0, 0.82);',
      '  // Solo 3D de areia zen com sulcos rastelados ao redor de 2 pedras',
      '  if (rd.y < -0.014) {',
      '    float t = clamp(-ro.y / rd.y, 0.0, 42.0);',
      '    vec2 xz = ro.xz + rd.xz * t;',
      '    float fade = exp(-t * 0.068) * smoothstep(-0.014, -0.10, rd.y);',
      '    float r1 = length(xz - vec2(-1.8, -2.4));',
      '    float r2 = length(xz - vec2(2.3, -4.6));',
      '    float stoneInfl = exp(-r1 * 0.72) * 1.45 + exp(-r2 * 0.65) * 1.35;',
      '    float pattern = xz.y * 2.4 + 0.45 * sin(xz.x * 0.45 + uTime * 0.22) + stoneInfl * 3.8;',
      '    float groove = aaLine(pattern);',
      '    float ring1 = aaLine(r1 * 3.0 - uTime * 0.18) * exp(-r1 * 0.42);',
      '    float ring2 = aaLine(r2 * 3.0 - uTime * 0.15) * exp(-r2 * 0.38);',
      '    float sMask = smoothstep(0.52, 0.72, r1) * smoothstep(0.45, 0.65, r2);',
      '    float a = clamp((groove * 0.34 * sMask + (ring1 + ring2) * 0.48) * fade, 0.0, 0.78);',
      '    vec3 sandCol = mix(uGlow, uAccent, clamp((ring1 + ring2) * 0.7, 0.0, 1.0));',
      '    premul += sandCol * a;',
      '    outA = clamp(outA + a, 0.0, 0.84);',
      '  }',
      '  return vec4(premul, outA);',
      '}'
    ].join('\n'),

    // 05 · Everforest Mist — Nevoa organica de floresta + vagalumes em paralaxe 3D
    everforest: [
      'vec4 renderScene(vec2 p, vec2 uv) {',
      '  vec3 premul = vec3(0.0); float outA = 0.0;',
      '  // 3 camadas de nevoa de floresta em profundidade',
      '  for (int i = 0; i < 3; i++) {',
      '    float fi = float(i);',
      '    vec2 q = vec2(p.x * (1.8 + fi * 0.7) + uTime * (0.045 + fi * 0.015) + uMouse.x * (0.25 / (1.0 + fi * 0.5)), p.y * 2.1 + fi * 1.7);',
      '    float m = fbm(q);',
      '    float band = smoothstep(0.32, 0.85, m) * smoothstep(0.42, -0.45, p.y - fi * 0.12);',
      '    vec3 c = mix(uGlow, uAccent, 0.35 + fi * 0.25);',
      '    float a = band * (0.18 - fi * 0.03);',
      '    premul += c * a;',
      '    outA = clamp(outA + a, 0.0, 0.76);',
      '  }',
      '  // Linhas suaves de relevo organico no vale',
      '  float v = fbm(p * 2.4 + vec2(uTime * 0.05, -uTime * 0.03) + uMouse * 0.2);',
      '  float topo = aaLine(v * 8.0) * smoothstep(0.25, -0.45, p.y) * 0.22;',
      '  premul += uGlow * topo; outA = clamp(outA + topo, 0.0, 0.80);',
      '  // Vagalumes 3D flutuando para cima com brilho suave',
      '  for (int k = 0; k < 2; k++) {',
      '    float fk = float(k);',
      '    float sc = 5.0 + fk * 3.5;',
      '    vec2 fp = p * sc + vec2(sin(uTime * 0.3 + fk) * 0.5 + uMouse.x * (0.4 + fk * 0.3), -uTime * (0.24 + fk * 0.12));',
      '    vec2 id = floor(fp); vec2 f = fract(fp) - 0.5;',
      '    float r = hash21(id + fk * 37.0);',
      '    if (r > 0.64) {',
      '      vec2 off = (vec2(hash21(id + 4.2), hash21(id + 9.8)) - 0.5) * 0.62;',
      '      off.x += 0.12 * sin(uTime * 1.4 + r * TAU);',
      '      float d = length(f - off);',
      '      float blink = 0.45 + 0.55 * sin(uTime * (1.8 + r * 2.0) + r * 12.0);',
      '      float glow = (exp(-d * 10.0) * 0.48 + smoothstep(0.08, 0.01, d) * 0.65) * blink * (0.85 - fk * 0.25);',
      '      premul += mix(uAccent, vec3(1.0, 0.98, 0.8), 0.42) * glow;',
      '      outA = clamp(outA + glow * 0.85, 0.0, 0.86);',
      '    }',
      '  }',
      '  return vec4(premul, outA);',
      '}'
    ].join('\n'),

    // 06 · Crimson Eclipse — Corona solar carmesim + anel de acrecao inclinado em 3D
    eclipse: [
      'vec4 renderScene(vec2 p, vec2 uv) {',
      '  vec2 c = vec2(0.04 + uMouse.x * 0.06, 0.04 + uMouse.y * 0.04);',
      '  vec2 q = p - c;',
      '  float r = length(q);',
      '  float ang = atan(q.y, q.x);',
      '  // Anel de acrecao inclinado em 3D (atras e na frente da esfera)',
      '  vec2 rq = rot2(-0.32 + uMouse.x * 0.14) * q;',
      '  float ringY = rq.y / (0.28 + 0.08 * abs(uMouse.y));',
      '  float ringR = length(vec2(rq.x, ringY));',
      '  float diskRing = exp(-abs(ringR - 0.34) * 28.0) * (0.65 + 0.35 * sin(atan(ringY, rq.x) * 3.0 - uTime * 1.6));',
      '  float outerRing = exp(-abs(ringR - 0.42) * 34.0) * 0.32;',
      '  float inFront = step(0.0, -rq.y);',
      '  float behindMask = mix(smoothstep(0.185, 0.215, r), 1.0, inFront);',
      '  // Corona solar turbulenta',
      '  float flare = fbm(vec2(ang * 2.2 + uTime * 0.15, r * 5.0 - uTime * 0.55));',
      '  float corona = exp(-abs(r - 0.195) * 18.0) * (0.72 + 0.55 * flare) + exp(-max(0.0, r - 0.19) * 4.8) * (0.22 + 0.22 * flare);',
      '  float occ = smoothstep(0.175, 0.195, r);',
      '  vec3 premul = mix(uAccent, uGlow, clamp(flare * 0.9, 0.0, 1.0)) * (corona * occ);',
      '  vec3 ringCol = mix(uGlow, uAccent, 0.55);',
      '  float rA = (diskRing + outerRing) * behindMask * 0.72;',
      '  premul += mix(ringCol, vec3(1.0, 0.92, 0.85), diskRing * 0.38) * rA;',
      '  float outA = clamp(corona * occ * 0.85 + rA, 0.0, 0.86);',
      '  return vec4(premul, outA);',
      '}'
    ].join('\n'),

    // 07 · Aurora Soundstage — Cortinas volumetricas 3D de aurora + barras de espectro
    aurora: [
      'vec4 renderScene(vec2 p, vec2 uv) {',
      '  vec3 premul = vec3(0.0); float outA = 0.0;',
      '  // Cortinas 3D ondulantes de aurora boreal',
      '  for (int i = 0; i < 4; i++) {',
      '    float fi = float(i);',
      '    float x = p.x * (1.6 + fi * 0.35) + uMouse.x * (0.35 / (1.0 + fi * 0.4));',
      '    float fold = sin(x * 2.4 + uTime * (0.45 + fi * 0.12) + fi * 1.4) * 0.14',
      '               + cos(x * 4.3 - uTime * 0.32 + fi) * 0.05;',
      '    float yBase = -0.06 + fi * 0.07 + fold + uMouse.y * 0.06;',
      '    float h = p.y - yBase;',
      '    float curtain = smoothstep(-0.04, 0.04, h) * exp(-max(0.0, h) * (3.6 - fi * 0.35));',
      '    float rays = 0.55 + 0.45 * sin(x * 16.0 + uTime * 1.1 + fi * 2.5) * cos(x * 7.0 - uTime * 0.6);',
      '    vec3 c = mix(uAccent, uGlow, clamp(h * 1.9 + fi * 0.18, 0.0, 1.0));',
      '    float a = curtain * rays * (0.28 - fi * 0.03);',
      '    premul += c * a; outA = clamp(outA + a, 0.0, 0.84);',
      '  }',
      '  // Espectro de audio sutil no chao do palco',
      '  if (p.y < -0.14) {',
      '    float barId = floor((p.x + 1.0) * 28.0);',
      '    float barF = fract((p.x + 1.0) * 28.0);',
      '    float amp = 0.04 + 0.14 * pow(0.5 + 0.5 * sin(barId * 0.55 + uTime * 2.4) * cos(barId * 0.23 - uTime * 1.3), 2.0);',
      '    float bar = smoothstep(0.12, 0.22, barF) * smoothstep(0.88, 0.78, barF) * smoothstep(-0.46 + amp, -0.46 + amp - 0.015, p.y);',
      '    vec3 bCol = mix(uAccent, uGlow, clamp((p.y + 0.46) * 5.0, 0.0, 1.0));',
      '    premul += bCol * (bar * 0.28); outA = clamp(outA + bar * 0.26, 0.0, 0.86);',
      '  }',
      '  return vec4(premul, outA);',
      '}'
    ].join('\n'),

    // 08 · Tokyo Sakura — Petalas 3D rodopiando em profundidade + neblina lunar
    sakura: [
      'vec4 renderScene(vec2 p, vec2 uv) {',
      '  // Luar rosado suave',
      '  vec2 mp = p - vec2(0.08 + uMouse.x * 0.06, 0.22 + uMouse.y * 0.04);',
      '  float moon = smoothstep(0.18, 0.165, length(mp)) * 0.20 + exp(-length(mp) * 3.8) * 0.22;',
      '  vec3 premul = mix(uAccent, vec3(1.0, 0.94, 0.98), 0.35) * moon;',
      '  float outA = moon;',
      '  // 3 camadas 3D de petalas girando e caindo com o vento',
      '  for (int l = 0; l < 3; l++) {',
      '    float fl = float(l);',
      '    float sc = 4.2 + fl * 2.8;',
      '    vec2 q = p * sc + vec2(-uTime * (0.42 + fl * 0.16) + uMouse.x * (0.65 - fl * 0.15), uTime * (0.34 + fl * 0.14) + uMouse.y * 0.25);',
      '    vec2 id = floor(q); vec2 f = fract(q) - 0.5;',
      '    float rnd = hash21(id + fl * 23.1);',
      '    if (rnd > 0.52) {',
      '      vec2 off = (vec2(hash21(id + 2.1), hash21(id + 6.7)) - 0.5) * 0.58;',
      '      off.x += 0.09 * sin(uTime * 1.3 + rnd * TAU);',
      '      vec2 d = rot2(uTime * (0.8 + rnd * 1.4) + rnd * TAU) * (f - off);',
      '      // Compressao 3D de rotacao da petala no eixo proprio',
      '      float tumble = 0.35 + 0.65 * abs(cos(uTime * (1.2 + rnd) + rnd * 9.0));',
      '      vec2 pd = vec2(d.x / max(tumble, 0.22), d.y * 1.55);',
      '      float notch = smoothstep(0.0, 0.08, pd.y) * 0.03 * abs(pd.x);',
      '      float pet = smoothstep(0.115, 0.08, length(pd) - notch);',
      '      vec3 c = mix(uAccent, uGlow, hash21(id + 11.4));',
      '      float a = pet * (0.58 - fl * 0.13);',
      '      premul += mix(c, vec3(1.0, 0.95, 0.98), 0.30 * tumble) * a;',
      '      outA = clamp(outA + a, 0.0, 0.85);',
      '    }',
      '  }',
      '  return vec4(premul, outA);',
      '}'
    ].join('\n'),

    // 09 · Glassmorphism Frost — Malha hexagonal glacial 3D + causticas refrativas
    frost: [
      'float hexEdge(vec2 p) {',
      '  vec2 r = vec2(1.0, 1.73205); vec2 h = r * 0.5;',
      '  vec2 a = mod(p, r) - h; vec2 b = mod(p - h, r) - h;',
      '  vec2 g = dot(a, a) < dot(b, b) ? a : b;',
      '  float d = max(abs(g.x), dot(abs(g), normalize(r)));',
      '  return 0.5 - d;',
      '}',
      'vec4 renderScene(vec2 p, vec2 uv) {',
      '  vec3 ro = vec3(uMouse.x * 0.6, 2.0 + uMouse.y * 0.2, 4.0);',
      '  vec3 rd = camRay(p, ro, vec3(0.0, 0.15, -4.0), 1.45);',
      '  vec3 premul = vec3(0.0); float outA = 0.0;',
      '  if (rd.y < -0.014) {',
      '    float t = clamp(-ro.y / rd.y, 0.0, 40.0);',
      '    vec2 xz = ro.xz + rd.xz * t;',
      '    float fade = exp(-t * 0.068) * smoothstep(-0.014, -0.10, rd.y);',
      '    float he = hexEdge(xz * 0.72 + vec2(0.0, -uTime * 0.12));',
      '    float crystal = 1.0 - smoothstep(0.0, max(fwidth(he) * 1.4, 0.012), he);',
      '    float caust = pow(max(0.0, sin(xz.x * 1.3 + uTime * 0.5) * cos(xz.y * 1.1 - uTime * 0.4) * 0.5 + 0.5), 4.0);',
      '    vec2 ptr = vec2(uMouse.x * 4.5, -2.5 - uMouse.y * 2.5);',
      '    float glint = exp(-dot(xz - ptr, xz - ptr) * 0.14);',
      '    float a = clamp((crystal * 0.48 + caust * 0.22 + glint * 0.30) * fade, 0.0, 0.82);',
      '    vec3 col = mix(uAccent, uGlow, clamp(caust + glint * 0.5, 0.0, 1.0));',
      '    premul += mix(col, vec3(1.0), crystal * 0.35 + glint * 0.35) * a;',
      '    outA = clamp(outA + a, 0.0, 0.84);',
      '  }',
      '  // Prisma refrativo glacial sutil no plano frontal',
      '  float refractBand = exp(-abs(p.x * 0.65 - p.y + 0.15 * sin(uTime * 0.35) - uMouse.x * 0.2) * 8.0) * 0.18;',
      '  premul += mix(uAccent, vec3(1.0), 0.4) * refractBand;',
      '  outA = clamp(outA + refractBand, 0.0, 0.85);',
      '  return vec4(premul, outA);',
      '}'
    ].join('\n'),

    // 10 · ROG Cyber-HUD — Escada de pitch de caca 3D + canion tatico wireframe
    rog: [
      'vec4 renderScene(vec2 p, vec2 uv) {',
      '  vec3 ro = vec3(uMouse.x * 0.6, 1.85 + uMouse.y * 0.22, 4.0);',
      '  vec3 rd = camRay(p, ro, vec3(uMouse.x * 0.15, 0.22, -4.5), 1.4);',
      '  vec3 premul = vec3(0.0); float outA = 0.0;',
      '  if (rd.y < -0.012) {',
      '    float t = clamp(-ro.y / rd.y, 0.0, 44.0);',
      '    vec2 xz = ro.xz + rd.xz * t;',
      '    float canyon = pow(abs(xz.x) * 0.24, 1.55) * 1.45;',
      '    t = clamp((canyon - ro.y) / rd.y, 0.0, 44.0);',
      '    xz = ro.xz + rd.xz * t;',
      '    xz.y -= uTime * 2.8;',
      '    float fade = exp(-t * 0.062) * smoothstep(-0.012, -0.09, rd.y);',
      '    float g = aaGrid(xz * 0.85) * 0.30 + aaGrid(xz * 0.2125) * 0.55;',
      '    float a = clamp(g * fade, 0.0, 0.82);',
      '    premul += mix(uAccent, uGlow, clamp(abs(xz.x) * 0.14, 0.0, 1.0)) * a;',
      '    outA = clamp(outA + a, 0.0, 0.84);',
      '  }',
      '  // HUD de cockpit: escada de pitch inclinada pelo mouse + reticulo',
      '  vec2 hp = rot2(-uMouse.x * 0.18) * (p - vec2(0.02, 0.08 + uMouse.y * 0.06));',
      '  float hud = 0.0;',
      '  for (int i = -2; i <= 2; i++) {',
      '    float y = float(i) * 0.11;',
      '    float w = (i == 0) ? 0.24 : 0.14;',
      '    float dL = sdSeg(hp, vec2(-w, y), vec2(-0.055, y));',
      '    float dR = sdSeg(hp, vec2(0.055, y), vec2(w, y));',
      '    hud = max(hud, smoothstep(0.005, 0.0015, min(dL, dR)) * (i == 0 ? 0.72 : 0.38));',
      '  }',
      '  float chev = smoothstep(0.0055, 0.0015, min(sdSeg(hp, vec2(-0.04, -0.02), vec2(0.0, 0.015)), sdSeg(hp, vec2(0.0, 0.015), vec2(0.04, -0.02))));',
      '  float hA = clamp(max(hud, chev * 0.75) * 0.65, 0.0, 0.72);',
      '  premul += mix(uAccent, vec3(1.0), 0.25) * hA;',
      '  outA = clamp(outA + hA, 0.0, 0.86);',
      '  return vec4(premul, outA);',
      '}'
    ].join('\n'),

    // 11 · Swiss Editorial — Grade tipografica isometrica + planos modulares Bauhaus
    swiss: [
      'vec4 renderScene(vec2 p, vec2 uv) {',
      '  vec2 gp = rot2(-0.22 + uMouse.x * 0.04) * (p - vec2(uMouse.x * 0.04, uMouse.y * 0.03));',
      '  float g1 = aaGrid(gp * 6.0) * 0.18;',
      '  float g2 = aaGrid(gp * 1.5) * 0.34;',
      '  vec3 premul = uGlow * (g1 + g2);',
      '  float outA = g1 + g2;',
      '  // Planos modulares deslocando com rigor geometrico',
      '  float slide = 0.06 * sin(uTime * 0.55);',
      '  vec2 b1 = abs(gp - vec2(0.18 + slide, 0.14)) - vec2(0.22, 0.032);',
      '  float bar1 = smoothstep(0.004, 0.0, max(b1.x, b1.y));',
      '  vec2 b2 = abs(gp - vec2(-0.08 - slide * 0.7, -0.18)) - vec2(0.035, 0.19);',
      '  float bar2 = smoothstep(0.004, 0.0, max(b2.x, b2.y));',
      '  float circ = smoothstep(0.005, 0.0015, abs(length(gp - vec2(0.04, 0.02)) - 0.28));',
      '  // Marcas de registro editorial',
      '  vec2 cp = fract(gp * 1.5 + 0.5) - 0.5;',
      '  float crossH = min(sdSeg(cp, vec2(-0.045, 0.0), vec2(0.045, 0.0)), sdSeg(cp, vec2(0.0, -0.045), vec2(0.0, 0.045)));',
      '  float mark = smoothstep(0.008, 0.002, crossH) * 0.42;',
      '  premul += uAccent * (bar1 * 0.44 + bar2 * 0.34 + circ * 0.42) + uGlow * mark;',
      '  outA = clamp(outA + bar1 * 0.44 + bar2 * 0.34 + circ * 0.42 + mark, 0.0, 0.84);',
      '  return vec4(premul, outA);',
      '}'
    ].join('\n'),

    // 12 · Retro Terminal — Tunel vetorial 3D de fosforo CRT + osciloscopio + scanlines
    retro: [
      'vec4 renderScene(vec2 p, vec2 uv) {',
      '  // Leve curvatura CRT',
      '  vec2 q = p * (1.0 + 0.12 * dot(p, p));',
      '  vec2 c = q - vec2(uMouse.x * 0.12, uMouse.y * 0.08);',
      '  float ax = max(abs(c.x), abs(c.y * 1.35));',
      '  float inv = 0.52 / max(ax, 0.03);',
      '  float depth = inv - uTime * 1.15;',
      '  float rings = aaLine(depth * 1.5);',
      '  float rays = aaLine((atan(c.y * 1.35, c.x) / TAU) * 16.0);',
      '  float fade = smoothstep(0.04, 0.24, ax) * exp(-max(0.0, inv - 1.2) * 0.24);',
      '  // Traco de osciloscopio fosforo no horizonte',
      '  float wave = 0.055 * sin(q.x * 11.0 + uTime * 3.2) * cos(q.x * 3.0 - uTime * 1.4);',
      '  float osc = exp(-abs(q.y - wave) * 58.0) * 0.55;',
      '  float scan = 0.76 + 0.24 * sin(gl_FragCoord.y * 1.5708);',
      '  float a = clamp(((rings * 0.52 + rays * 0.28) * fade + osc) * scan, 0.0, 0.85);',
      '  vec3 col = mix(uAccent, uGlow, clamp(osc * 0.65, 0.0, 1.0));',
      '  return vec4(col * a, a);',
      '}'
    ].join('\n'),

    // 13 · Archipelago Float — Batimetria oceanica 3D + ilhas topograficas brilhantes
    archipelago: [
      'float islandH(vec2 xz) {',
      '  float i1 = exp(-dot(xz - vec2(-2.2, -3.2), xz - vec2(-2.2, -3.2)) * 0.22);',
      '  float i2 = exp(-dot(xz - vec2(2.4, -5.0), xz - vec2(2.4, -5.0)) * 0.16);',
      '  float i3 = exp(-dot(xz - vec2(0.4, -2.0), xz - vec2(0.4, -2.0)) * 0.34);',
      '  float rip = 0.08 * sin(xz.x * 1.4 + uTime * 0.9) * cos(xz.y * 1.2 - uTime * 0.7);',
      '  return (i1 + i2 + i3 * 0.85) * 0.85 + rip;',
      '}',
      'vec4 renderScene(vec2 p, vec2 uv) {',
      '  vec3 ro = vec3(uMouse.x * 0.65, 2.2 + uMouse.y * 0.22, 4.2);',
      '  vec3 rd = camRay(p, ro, vec3(0.0, 0.15, -4.2), 1.45);',
      '  vec3 premul = vec3(0.0); float outA = 0.0;',
      '  if (rd.y < -0.014) {',
      '    float t = clamp(-ro.y / rd.y, 0.0, 44.0);',
      '    vec3 pos = ro + rd * t; float h = islandH(pos.xz);',
      '    t = clamp((h - ro.y) / rd.y, 0.0, 44.0); pos = ro + rd * t; h = islandH(pos.xz);',
      '    float fade = exp(-t * 0.062) * smoothstep(-0.014, -0.10, rd.y);',
      '    float bathy = aaLine(h * 11.0 - uTime * 0.18);',
      '    float sea = aaGrid(pos.xz * 0.45) * 0.14;',
      '    float crest = smoothstep(0.32, 0.82, h) * 0.35;',
      '    vec3 col = mix(uAccent, uGlow, smoothstep(0.28, 0.75, h));',
      '    float a = clamp((bathy * 0.56 + sea + crest) * fade, 0.0, 0.84);',
      '    premul += mix(col, vec3(1.0), bathy * crest * 0.45) * a;',
      '    outA = clamp(outA + a, 0.0, 0.84);',
      '  }',
      '  return vec4(premul, outA);',
      '}'
    ].join('\n'),

    // 14 · macOS Dock — Ondas de vidro liquido iridescente em profundidade
    macos: [
      'vec4 renderScene(vec2 p, vec2 uv) {',
      '  vec3 premul = vec3(0.0); float outA = 0.0;',
      '  for (int i = 0; i < 5; i++) {',
      '    float fi = float(i);',
      '    vec2 q = p + vec2(uMouse.x * (0.06 + fi * 0.02), uMouse.y * (0.04 + fi * 0.015));',
      '    float wave = -0.24 + fi * 0.11 + 0.15 * sin(q.x * (1.7 + fi * 0.25) + uTime * (0.35 + fi * 0.05) + fi * 1.2)',
      '               + 0.07 * sin(q.x * 3.1 - uTime * 0.26 + fi * 2.1);',
      '    float d = q.y - wave;',
      '    float fresnel = exp(-abs(d) * 32.0);',
      '    float body = smoothstep(0.02, -0.22, d) * exp(-max(0.0, -d) * 4.5);',
      '    vec3 c = mix(uAccent, uGlow, clamp(0.15 + fi * 0.2 + q.x * 0.35, 0.0, 1.0));',
      '    float a = (fresnel * 0.44 + body * 0.20) * (1.0 - fi * 0.10);',
      '    premul += mix(c, vec3(1.0), fresnel * 0.45) * a;',
      '    outA = clamp(outA + a * 0.78, 0.0, 0.84);',
      '  }',
      '  return vec4(premul, outA);',
      '}'
    ].join('\n'),

    // 15 · Stealth Dark — Fuselagem low-poly facetada F-117 com brilho especular metalico
    stealth: [
      'vec4 renderScene(vec2 p, vec2 uv) {',
      '  vec3 ro = vec3(uMouse.x * 0.55, 2.0 + uMouse.y * 0.2, 4.2);',
      '  vec3 rd = camRay(p, ro, vec3(0.0, 0.2, -4.2), 1.45);',
      '  vec3 premul = vec3(0.0); float outA = 0.0;',
      '  if (rd.y < -0.014) {',
      '    float t = clamp(-ro.y / rd.y, 0.0, 42.0);',
      '    vec2 xz = ro.xz + rd.xz * t;',
      '    float fade = exp(-t * 0.068) * smoothstep(-0.014, -0.10, rd.y);',
      '    // Malha triangular facetada low-poly',
      '    vec2 q = xz * 0.65 + vec2(0.0, -uTime * 0.18);',
      '    vec2 fl = floor(q); vec2 fr = fract(q);',
      '    float triSide = step(fr.x + fr.y, 1.0);',
      '    vec2 triId = fl + vec2(triSide * 0.37, (1.0 - triSide) * 0.61);',
      '    float dDiag = abs(fr.x + fr.y - 1.0) / max(fwidth(fr.x + fr.y), 0.002);',
      '    float edge = max(aaGrid(q), 1.0 - min(dDiag, 1.0));',
      '    vec2 lightXZ = vec2(uMouse.x * 4.5, -2.5 - uMouse.y * 2.5);',
      '    float spec = pow(max(0.0, hash21(triId)), 2.5) * exp(-dot(xz - lightXZ, xz - lightXZ) * 0.08);',
      '    float facetShade = hash21(triId + 7.1) * 0.16;',
      '    float a = clamp((edge * 0.36 + spec * 0.55 + facetShade) * fade, 0.0, 0.80);',
      '    vec3 col = mix(uGlow, uAccent, clamp(edge * 0.7 + spec, 0.0, 1.0));',
      '    premul += col * a;',
      '    outA = clamp(outA + a, 0.0, 0.82);',
      '  }',
      '  return vec4(premul, outA);',
      '}'
    ].join('\n'),

    // 16 · Blueprint Cyanotype — Prancha CAD milimetrada + prisma 3D wireframe rotativo
    blueprint: [
      'float edge3D(vec2 p, vec3 a, vec3 b, mat2 ry, mat2 rx) {',
      '  a.xz = ry * a.xz; a.yz = rx * a.yz;',
      '  b.xz = ry * b.xz; b.yz = rx * b.yz;',
      '  vec2 pa = proj3(a, 3.6, 1.25); vec2 pb = proj3(b, 3.6, 1.25);',
      '  return sdSeg(p, pa, pb);',
      '}',
      'vec4 renderScene(vec2 p, vec2 uv) {',
      '  // Papel milimetrado cianotipo de fundo',
      '  vec2 bg = p * 5.0 + uMouse * 0.08;',
      '  float gMin = aaGrid(bg * 2.0) * 0.14;',
      '  float gMaj = aaGrid(bg * 0.5) * 0.28;',
      '  vec3 premul = uAccent * (gMin + gMaj); float outA = gMin + gMaj;',
      '  // Cubo + octaedro CAD 3D rotacionando em projecao perspectiva real',
      '  vec2 cp = p - vec2(0.09, 0.04);',
      '  mat2 ry = rot2(uTime * 0.42 + uMouse.x * 0.9);',
      '  mat2 rx = rot2(0.45 + sin(uTime * 0.28) * 0.22 - uMouse.y * 0.6);',
      '  float s = 0.50;',
      '  vec3 v0 = vec3(-s,-s,-s), v1 = vec3(s,-s,-s), v2 = vec3(s,s,-s), v3 = vec3(-s,s,-s);',
      '  vec3 v4 = vec3(-s,-s, s), v5 = vec3(s,-s, s), v6 = vec3(s,s, s), v7 = vec3(-s,s, s);',
      '  float d = 9.0;',
      '  d = min(d, edge3D(cp, v0, v1, ry, rx)); d = min(d, edge3D(cp, v1, v2, ry, rx));',
      '  d = min(d, edge3D(cp, v2, v3, ry, rx)); d = min(d, edge3D(cp, v3, v0, ry, rx));',
      '  d = min(d, edge3D(cp, v4, v5, ry, rx)); d = min(d, edge3D(cp, v5, v6, ry, rx));',
      '  d = min(d, edge3D(cp, v6, v7, ry, rx)); d = min(d, edge3D(cp, v7, v4, ry, rx));',
      '  d = min(d, edge3D(cp, v0, v4, ry, rx)); d = min(d, edge3D(cp, v1, v5, ry, rx));',
      '  d = min(d, edge3D(cp, v2, v6, ry, rx)); d = min(d, edge3D(cp, v3, v7, ry, rx));',
      '  // Eixos internos e circulo de cota',
      '  float dIn = min(edge3D(cp, vec3(-s*1.25,0.0,0.0), vec3(s*1.25,0.0,0.0), ry, rx),',
      '                  edge3D(cp, vec3(0.0,-s*1.25,0.0), vec3(0.0,s*1.25,0.0), ry, rx));',
      '  float wire = smoothstep(0.005, 0.0014, d) * 0.58 + exp(-d * 52.0) * 0.20;',
      '  float axis = smoothstep(0.004, 0.0012, dIn) * 0.36;',
      '  float dial = smoothstep(0.004, 0.0012, abs(length(cp) - 0.32)) * 0.30;',
      '  vec3 wCol = mix(uAccent, vec3(1.0), 0.32);',
      '  premul += wCol * wire + uGlow * (axis + dial);',
      '  outA = clamp(outA + wire + axis + dial, 0.0, 0.85);',
      '  return vec4(premul, outA);',
      '}'
    ].join('\n'),

    // 17 · Portal C-137 — Vortice interdimensional espiral 3D verde-acido & ciano
    portal: [
      'vec4 renderScene(vec2 p, vec2 uv) {',
      '  vec2 c = p - vec2(0.04 + uMouse.x * 0.07, 0.02 + uMouse.y * 0.05);',
      '  float r = length(c);',
      '  float ang = atan(c.y, c.x);',
      '  float invR = 0.65 / max(r, 0.045);',
      '  float twist = ang * 3.0 + invR * 2.1 - uTime * 2.2;',
      '  float swirl = sin(twist) * 0.5 + 0.5;',
      '  float bubbles = fbm(vec2(ang * 2.4 + uTime * 0.45, invR * 1.4 - uTime * 1.1));',
      '  float rings = aaLine(invR * 1.6 - uTime * 0.95) * 0.34;',
      '  float portalRim = exp(-abs(r - 0.36 - 0.03 * sin(ang * 5.0 + uTime * 2.0)) * 18.0);',
      '  float fade = smoothstep(0.035, 0.14, r) * exp(-r * 1.45);',
      '  float energy = (pow(swirl, 2.2) * 0.48 + bubbles * 0.42 + rings) * fade + portalRim * 0.48;',
      '  vec3 col = mix(uGlow, uAccent, clamp(swirl * 0.7 + bubbles * 0.45, 0.0, 1.0));',
      '  col = mix(col, vec3(0.95, 1.0, 0.85), portalRim * 0.45);',
      '  float a = clamp(energy * 0.85, 0.0, 0.85);',
      '  return vec4(col * a, a);',
      '}'
    ].join('\n'),

    // 18 · Baphomet Sigil — Selo geometrico hermetico inclinado em 3D + brasas ascendentes
    baphomet: [
      'vec4 renderScene(vec2 p, vec2 uv) {',
      '  vec3 premul = vec3(0.0); float outA = 0.0;',
      '  // Plano inclinado 3D do selo dourado hermetico',
      '  vec3 ro = vec3(uMouse.x * 0.45, 1.85 + uMouse.y * 0.2, 3.6);',
      '  vec3 rd = camRay(p, ro, vec3(0.0, 0.05, -2.5), 1.45);',
      '  if (rd.y < -0.02) {',
      '    float t = clamp(-ro.y / rd.y, 0.0, 36.0);',
      '    vec2 q = rot2(uTime * 0.14) * (ro.xz + rd.xz * t - vec2(0.15, -2.2));',
      '    float fade = exp(-t * 0.068) * smoothstep(-0.02, -0.10, rd.y);',
      '    float r = length(q); float ang = atan(q.y, q.x);',
      '    float ring1 = exp(-abs(r - 1.9) * 14.0);',
      '    float ring2 = exp(-abs(r - 1.68) * 18.0);',
      '    float ring3 = exp(-abs(r - 0.92) * 14.0) * 0.65;',
      '    // Pentagrama invertido sagrado em 5 cordas',
      '    float dStar = 9.0;',
      '    for (int i = 0; i < 5; i++) {',
      '      float a0 = float(i) * TAU / 5.0 - PI * 0.5;',
      '      float a1 = float(i + 2) * TAU / 5.0 - PI * 0.5;',
      '      dStar = min(dStar, sdSeg(q, vec2(cos(a0), sin(a0)) * 1.68, vec2(cos(a1), sin(a1)) * 1.68));',
      '    }',
      '    float star = exp(-dStar * 20.0);',
      '    float runes = smoothstep(0.25, 0.9, sin(ang * 24.0)) * smoothstep(0.11, 0.0, abs(r - 1.79)) * 0.55;',
      '    float sigil = clamp((ring1 + ring2 + ring3 + star * 0.85 + runes) * fade, 0.0, 0.84);',
      '    premul += mix(uAccent, uGlow, clamp(r * 0.25, 0.0, 0.5)) * sigil;',
      '    outA = clamp(outA + sigil, 0.0, 0.84);',
      '  }',
      '  // Brasas carmesim subindo em paralaxe',
      '  vec2 ep = p * 7.0 + vec2(sin(uTime * 0.4) * 0.35 + uMouse.x * 0.4, -uTime * 0.72);',
      '  vec2 id = floor(ep); vec2 f = fract(ep) - 0.5;',
      '  float rnd = hash21(id + 13.7);',
      '  if (rnd > 0.74) {',
      '    vec2 off = (vec2(hash21(id + 1.9), hash21(id + 5.3)) - 0.5) * 0.62;',
      '    float emb = smoothstep(0.10, 0.01, length(f - off)) * (0.45 + 0.55 * sin(uTime * 3.0 + rnd * TAU));',
      '    premul += mix(uGlow, uAccent, 0.45) * (emb * 0.65);',
      '    outA = clamp(outA + emb * 0.55, 0.0, 0.86);',
      '  }',
      '  return vec4(premul, outA);',
      '}'
    ].join('\n'),

    // 19 · Chronos Astrolabe — Esfera armilar 3D com 3 meridianos rotativos + estrelas
    chronos: [
      'float ring3D(vec2 p, float rad, float tiltX, float tiltY, float spin, out float ticks) {',
      '  float best = 9.0; ticks = 0.0;',
      '  mat2 rx = rot2(tiltX); mat2 ry = rot2(tiltY);',
      '  vec2 prev = vec2(0.0);',
      '  for (int i = 0; i <= 36; i++) {',
      '    float a = float(i) * TAU / 36.0 + spin;',
      '    vec3 v = vec3(cos(a) * rad, sin(a) * rad, 0.0);',
      '    v.yz = rx * v.yz; v.xz = ry * v.xz;',
      '    vec2 cur = proj3(v, 3.4, 1.25);',
      '    if (i > 0) best = min(best, sdSeg(p, prev, cur));',
      '    if ((i % 3) == 0) ticks = max(ticks, smoothstep(0.014, 0.004, length(p - cur)));',
      '    prev = cur;',
      '  }',
      '  return best;',
      '}',
      'vec4 renderScene(vec2 p, vec2 uv) {',
      '  vec2 cp = p - vec2(0.04, 0.02);',
      '  float t1, t2, t3;',
      '  float r1 = ring3D(cp, 0.92, 0.95 + uMouse.y * 0.4, uTime * 0.22 + uMouse.x * 0.5, uTime * 0.16, t1);',
      '  float r2 = ring3D(cp, 0.74, -0.65 + uMouse.y * 0.3, -uTime * 0.28 + uMouse.x * 0.4, -uTime * 0.24, t2);',
      '  float r3 = ring3D(cp, 0.54, 1.25 - uMouse.x * 0.3, 0.45 + uTime * 0.18, uTime * 0.35, t3);',
      '  float l1 = smoothstep(0.0055, 0.0014, r1) * 0.68 + exp(-r1 * 48.0) * 0.22;',
      '  float l2 = smoothstep(0.005, 0.0014, r2) * 0.56 + exp(-r2 * 52.0) * 0.18;',
      '  float l3 = smoothstep(0.0045, 0.0014, r3) * 0.52;',
      '  float ticks = (t1 * 0.55 + t2 * 0.45 + t3 * 0.35);',
      '  // Campo estelar suave ao fundo',
      '  vec2 sp = p * 18.0 + uMouse * 0.25;',
      '  vec2 sid = floor(sp); float sr = hash21(sid);',
      '  float star = step(0.955, sr) * smoothstep(0.14, 0.02, length(fract(sp) - 0.5)) * (0.4 + 0.6 * sin(uTime * 2.0 + sr * TAU));',
      '  vec3 premul = uAccent * (l1 + l3 + ticks * 0.7) + uGlow * (l2 + star * 0.75);',
      '  float outA = clamp(l1 + l2 + l3 + ticks * 0.55 + star * 0.45, 0.0, 0.85);',
      '  return vec4(premul, outA);',
      '}'
    ].join('\n'),

    // 20 · Radar Sonar — Escopo PPI abissal inclinado em 3D + varredura + alvos eco
    sonar: [
      'vec4 renderScene(vec2 p, vec2 uv) {',
      '  vec3 ro = vec3(uMouse.x * 0.55, 2.1 + uMouse.y * 0.2, 4.1);',
      '  vec3 rd = camRay(p, ro, vec3(0.0, 0.22, -4.0), 1.45);',
      '  vec3 premul = vec3(0.0); float outA = 0.0;',
      '  if (rd.y < -0.014) {',
      '    float t = clamp(-ro.y / rd.y, 0.0, 44.0);',
      '    vec2 xz = ro.xz + rd.xz * t;',
      '    float fade = exp(-t * 0.058) * smoothstep(-0.014, -0.10, rd.y);',
      '    vec2 rp = xz - vec2(1.2, -3.4);',
      '    float rad = length(rp); float ang = atan(rp.y, rp.x);',
      '    float grid = aaGrid(xz * 0.48) * 0.16;',
      '    float rings = aaLine(rad * 0.62) * 0.50;',
      '    float spokes = aaLine((ang / TAU) * 12.0) * 0.22 * smoothstep(0.4, 2.0, rad);',
      '    float beamAng = mod(ang - uTime * 0.95 + TAU * 10.0, TAU);',
      '    float sweep = exp(-beamAng * 3.8) * smoothstep(15.0, 0.5, rad);',
      '    float beamLine = exp(-beamAng * 42.0) * smoothstep(15.0, 0.3, rad);',
      '    // 3 ecos sonar pulsando quando o feixe passa',
      '    float b1 = exp(-dot(rp - vec2(2.4, 1.5), rp - vec2(2.4, 1.5)) * 6.0);',
      '    float b2 = exp(-dot(rp - vec2(-3.1, -0.9), rp - vec2(-3.1, -0.9)) * 5.0);',
      '    float b3 = exp(-dot(rp - vec2(0.8, -3.2), rp - vec2(0.8, -3.2)) * 5.5);',
      '    float blips = (b1 + b2 + b3) * (0.28 + 0.72 * sweep);',
      '    float a = clamp((grid + rings + spokes + sweep * 0.36 + beamLine * 0.65 + blips * 0.85) * fade, 0.0, 0.85);',
      '    vec3 col = mix(uGlow, uAccent, clamp(rings + sweep + beamLine, 0.0, 1.0));',
      '    premul += mix(col, vec3(0.9, 1.0, 0.98), clamp(beamLine * 0.4 + blips * 0.6, 0.0, 0.7)) * a;',
      '    outA = clamp(outA + a, 0.0, 0.85);',
      '  }',
      '  return vec4(premul, outA);',
      '}'
    ].join('\n'),

    // 21 · Origami Paper — Dobras triangulares 3D iluminadas + arcos aureos phi
    origami: [
      'vec4 renderScene(vec2 p, vec2 uv) {',
      '  vec2 q = rot2(-0.18 + uMouse.x * 0.06) * (p * 3.2) + vec2(uTime * 0.06, -uTime * 0.04);',
      '  vec2 fl = floor(q); vec2 fr = fract(q);',
      '  float diag = step(fr.x, fr.y);',
      '  vec2 cellId = fl + vec2(diag * 0.5, (1.0 - diag) * 0.5);',
      '  // Normal simulada por faceta dobrada',
      '  float ang = hash21(cellId) * TAU + sin(uTime * 0.45 + hash21(cellId + 3.0) * 6.0) * 0.45;',
      '  vec2 n2 = vec2(cos(ang), sin(ang));',
      '  vec2 lDir = normalize(vec2(0.6 + uMouse.x, 0.5 + uMouse.y));',
      '  float shade = 0.5 + 0.5 * dot(n2, lDir);',
      '  float dDiag = abs(fr.x - fr.y) / max(fwidth(fr.x - fr.y), 0.002);',
      '  float crease = max(aaGrid(q), 1.0 - min(dDiag, 1.0));',
      '  // Espiral/arcos aureos sutis',
      '  float phiR = length(p - vec2(0.15, -0.02));',
      '  float phiArc = exp(-abs(phiR - 0.34) * 34.0) * 0.34 + exp(-abs(phiR - 0.55) * 38.0) * 0.24;',
      '  vec3 col = mix(uAccent, uGlow, shade);',
      '  float a = clamp(shade * 0.20 + crease * 0.36 + phiArc, 0.0, 0.80);',
      '  vec3 premul = col * (shade * 0.20 + crease * 0.36) + mix(uGlow, vec3(1.0), 0.25) * phiArc;',
      '  return vec4(premul, a);',
      '}'
    ].join('\n'),

    // 22 · Synthwave Tape — Horizonte Outrun 3D + sol fatiado retro + aros de carretel
    tape: [
      'vec4 renderScene(vec2 p, vec2 uv) {',
      '  vec3 ro = vec3(uMouse.x * 0.65, 1.85 + uMouse.y * 0.2, 4.0);',
      '  vec3 rd = camRay(p, ro, vec3(0.0, 0.12, -4.5), 1.4);',
      '  vec3 premul = vec3(0.0); float outA = 0.0;',
      '  // Sol retro fatiado acima do horizonte',
      '  vec2 sp = p - vec2(0.04 + uMouse.x * 0.06, 0.18 + uMouse.y * 0.04);',
      '  float sr = length(sp);',
      '  if (sp.y > -0.14) {',
      '    float stripe = step(-0.02, sp.y) + step(0.32, fract(sp.y * 26.0 - uTime * 0.35)) * step(sp.y, -0.02);',
      '    float sun = smoothstep(0.245, 0.232, sr) * min(stripe, 1.0) * 0.56;',
      '    float halo = exp(-sr * 3.8) * 0.26;',
      '    vec3 sCol = mix(uGlow, uAccent, clamp((sp.y + 0.16) * 2.8, 0.0, 1.0));',
      '    premul += sCol * (sun + halo);',
      '    outA = clamp(outA + sun + halo, 0.0, 0.82);',
      '  }',
      '  // Rodovia synthwave 3D correndo para o sol',
      '  if (rd.y < -0.012) {',
      '    float t = clamp(-ro.y / rd.y, 0.0, 46.0);',
      '    vec2 xz = ro.xz + rd.xz * t;',
      '    xz.y -= uTime * 2.4;',
      '    float fade = exp(-t * 0.056) * smoothstep(-0.012, -0.09, rd.y);',
      '    float g = aaGrid(xz * 0.72);',
      '    float hi = aaGrid(xz * 0.18);',
      '    vec3 gCol = mix(uGlow, uAccent, clamp(exp(-abs(xz.x) * 0.28), 0.0, 1.0));',
      '    float a = clamp((g * 0.34 + hi * 0.46) * fade, 0.0, 0.84);',
      '    premul += mix(gCol, vec3(1.0, 0.92, 0.8), hi * 0.22) * a;',
      '    outA = clamp(outA + a, 0.0, 0.85);',
      '  }',
      '  return vec4(premul, outA);',
      '}'
    ].join('\n'),

    // 23 · Biolum Reef — Causticas abissais 3D + filamentos bioluminescentes pulsantes
    biolum: [
      'vec4 renderScene(vec2 p, vec2 uv) {',
      '  vec3 premul = vec3(0.0); float outA = 0.0;',
      '  // Filamentos abissais bioluminescentes ondulando em 3D',
      '  for (int i = 0; i < 6; i++) {',
      '    float fi = float(i);',
      '    float xBase = -0.55 + fi * 0.24 + uMouse.x * (0.06 + fi * 0.015);',
      '    float sway = 0.09 * sin(p.y * 4.5 - uTime * (0.85 + fi * 0.12) + fi * 1.6)',
      '               + 0.04 * cos(p.y * 8.0 + uTime * 0.55 + fi);',
      '    float d = abs(p.x - xBase - sway);',
      '    float pulse = 0.55 + 0.45 * sin(p.y * 5.0 - uTime * 2.1 + fi * 1.3);',
      '    float core = exp(-d * 64.0) * 0.65;',
      '    float halo = exp(-d * 14.0) * 0.24 * pulse;',
      '    // Nos bioluminescentes ao longo do filamento',
      '    float nodeY = fract(p.y * 2.2 - uTime * (0.28 + fi * 0.04) + fi * 0.37) - 0.5;',
      '    float bioNode = exp(-length(vec2(d * 6.0, nodeY)) * 9.0) * 0.55 * pulse;',
      '    vec3 c = mix(uAccent, uGlow, clamp(0.2 + 0.7 * (0.5 + 0.5 * sin(fi * 1.4 + p.y * 2.0)), 0.0, 1.0));',
      '    float a = clamp((core + halo + bioNode) * (0.78 - abs(fi - 2.5) * 0.08), 0.0, 0.80);',
      '    premul += mix(c, vec3(0.92, 0.98, 1.0), (core + bioNode) * 0.4) * a;',
      '    outA = clamp(outA + a * 0.72, 0.0, 0.85);',
      '  }',
      '  // Malha de causticas submarinas suaves no fundo',
      '  float c1 = fbm(p * 3.4 + vec2(uTime * 0.14, -uTime * 0.10) + uMouse * 0.18);',
      '  float caust = pow(clamp(1.0 - abs(c1 - 0.5) * 4.2, 0.0, 1.0), 3.0) * 0.28;',
      '  premul += mix(uAccent, uGlow, c1) * caust;',
      '  outA = clamp(outA + caust, 0.0, 0.86);',
      '  return vec4(premul, outA);',
      '}'
    ].join('\n')
  };

  // ------------------------------------------------ WebGL2 Multi-Scene Engine
  function initHeroGL() {
    var hero = document.querySelector('.hero');
    var canvas = document.getElementById('hero-gl');
    if (!hero || !canvas) return;

    var gl = null;
    try {
      gl = canvas.getContext('webgl2', {
        alpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        premultipliedAlpha: true,
        powerPreference: 'low-power',
        preserveDrawingBuffer: false
      });
    } catch (e) {
      gl = null;
    }
    if (!gl) return;

    var vsObj = null;
    var programs = Object.create(null);

    function compile(type, src) {
      var sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    }

    function ensureVS() {
      if (!vsObj) vsObj = compile(gl.VERTEX_SHADER, VS);
      return vsObj;
    }

    function getProgram(key) {
      var sceneKey = Object.prototype.hasOwnProperty.call(SCENES, key) ? key : 'default';
      if (programs[sceneKey]) return programs[sceneKey];
      var vs = ensureVS();
      if (!vs) return null;
      var fs = compile(gl.FRAGMENT_SHADER, GLSL_HEAD + SCENES[sceneKey] + GLSL_TAIL);
      if (!fs) return sceneKey !== 'default' ? getProgram('default') : null;
      var p = gl.createProgram();
      gl.attachShader(p, vs);
      gl.attachShader(p, fs);
      gl.linkProgram(p);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        gl.deleteProgram(p);
        return sceneKey !== 'default' ? getProgram('default') : null;
      }
      var entry = {
        key: sceneKey,
        prog: p,
        locs: {
          res: gl.getUniformLocation(p, 'uRes'),
          time: gl.getUniformLocation(p, 'uTime'),
          mouse: gl.getUniformLocation(p, 'uMouse'),
          accent: gl.getUniformLocation(p, 'uAccent'),
          glow: gl.getUniformLocation(p, 'uGlow'),
          fade: gl.getUniformLocation(p, 'uFade')
        }
      };
      programs[sceneKey] = entry;
      return entry;
    }

    var active = getProgram(document.documentElement.getAttribute('data-theme') || 'default');
    if (!active) return;

    gl.clearColor(0, 0, 0, 0);

    var curAccent = [224 / 255, 164 / 255, 88 / 255];
    var tgtAccent = curAccent.slice();
    var curGlow = curAccent.slice();
    var tgtGlow = curGlow.slice();

    var curMouse = [0.12, -0.05];
    var tgtMouse = [0.12, -0.05];

    var width = 0, height = 0;
    var visible = true;
    var lost = false;
    var raf = 0;
    var simTime = 1.6;
    var lastTs = 0;
    var sceneFade = 1.0;

    function syncTheme(snap) {
      var cs = getComputedStyle(document.documentElement);
      var name = document.documentElement.getAttribute('data-theme') || 'default';
      tgtAccent = parseRgb(cs.getPropertyValue('--accent-rgb'), tgtAccent);
      tgtGlow = parseRgb(cs.getPropertyValue('--glow-2-rgb'), tgtAccent);

      var next = getProgram(name);
      if (next && (!active || next.key !== active.key)) {
        active = next;
        sceneFade = snap || reduced ? 1.0 : 0.08;
      }
      if (snap || reduced) {
        curAccent = tgtAccent.slice();
        curGlow = tgtGlow.slice();
        sceneFade = 1.0;
      }
      if (reduced && visible && !lost) drawFrame(0);
    }

    function resize() {
      var rect = hero.getBoundingClientRect();
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      var w = Math.max(1, Math.round(rect.width * dpr));
      var h = Math.max(1, Math.round(rect.height * dpr));
      if (w === width && h === height) return;
      width = w;
      height = h;
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
      if (reduced && visible && !lost) drawFrame(0);
    }

    function drawFrame(dt) {
      if (!active || lost || !width || !height) return;
      simTime = (simTime + dt) % 6283.1853;

      var k = Math.min(1, dt * 7.0 || 1);
      for (var i = 0; i < 3; i++) {
        curAccent[i] += (tgtAccent[i] - curAccent[i]) * k;
        curGlow[i] += (tgtGlow[i] - curGlow[i]) * k;
      }
      if (sceneFade < 1.0) {
        sceneFade = Math.min(1.0, sceneFade + (dt ? dt * 3.8 : 1.0));
      }
      var mk = Math.min(1, dt * 4.5 || 1);
      curMouse[0] += (tgtMouse[0] - curMouse[0]) * mk;
      curMouse[1] += (tgtMouse[1] - curMouse[1]) * mk;

      var locs = active.locs;
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(active.prog);
      gl.uniform2f(locs.res, width, height);
      gl.uniform1f(locs.time, simTime);
      gl.uniform2f(locs.mouse, curMouse[0], curMouse[1]);
      gl.uniform3f(locs.accent, curAccent[0], curAccent[1], curAccent[2]);
      gl.uniform3f(locs.glow, curGlow[0], curGlow[1], curGlow[2]);
      gl.uniform1f(locs.fade, sceneFade);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function loop(ts) {
      raf = 0;
      if (!visible || document.hidden || lost || reduced) return;
      var dt = lastTs ? Math.min(0.05, Math.max(0, (ts - lastTs) * 0.001)) : 0.016;
      lastTs = ts;
      drawFrame(dt);
      raf = requestAnimationFrame(loop);
    }

    function start() {
      if (reduced || lost || !visible || document.hidden || raf) return;
      lastTs = 0;
      raf = requestAnimationFrame(loop);
    }

    function stop() {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    }

    if (!reduced) {
      hero.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'touch') return;
        var rect = hero.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        tgtMouse[0] = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        tgtMouse[1] = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      }, { passive: true });
      hero.addEventListener('pointerleave', function () {
        tgtMouse[0] = 0.12;
        tgtMouse[1] = -0.05;
      }, { passive: true });
    }

    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        visible = entries[0] ? entries[0].isIntersecting : true;
        if (visible) start();
        else stop();
      }, { threshold: 0.01 });
      io.observe(hero);
    }

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop();
      else start();
    });

    if ('ResizeObserver' in window) {
      var ro = new ResizeObserver(resize);
      ro.observe(hero);
    } else {
      window.addEventListener('resize', resize, { passive: true });
    }

    window.addEventListener('soberano:theme', function () {
      syncTheme(false);
    });

    canvas.addEventListener('webglcontextlost', function (e) {
      e.preventDefault();
      lost = true;
      stop();
    });
    canvas.addEventListener('webglcontextrestored', function () {
      lost = false;
      vsObj = null;
      programs = Object.create(null);
      active = null;
      gl.clearColor(0, 0, 0, 0);
      width = 0;
      syncTheme(true);
      resize();
      start();
    });

    document.documentElement.classList.add('has-hero-gl');
    syncTheme(true);
    resize();
    drawFrame(0);
    start();
  }

  initStageTilt();
  initHeroGL();
})();
