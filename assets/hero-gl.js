/* ==========================================================================
   Soberano — Hero WebGL2 (#version 300 es) + CSS 3D Stage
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

  function themeProfile(name) {
    // [waveEmphasis, radialRadar, scanline]
    switch (name) {
      case 'sonar':
      case 'chronos':
        return [0.22, 1.0, 0.0];
      case 'eclipse':
      case 'portal':
      case 'baphomet':
        return [0.35, 0.72, 0.0];
      case 'retro':
        return [0.18, 0.0, 1.0];
      case 'cyberpunk':
      case 'rog':
      case 'blueprint':
      case 'swiss':
      case 'origami':
        return [0.15, 0.0, 0.25];
      case 'biolum':
      case 'aurora':
      case 'velvet':
      case 'sakura':
      case 'everforest':
      case 'frost':
      case 'archipelago':
        return [1.0, 0.0, 0.0];
      default:
        return [0.42, 0.0, 0.0];
    }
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

  // ------------------------------------------------ WebGL2 (#version 300 es) Hero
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

    var VS = '#version 300 es\n' +
      'precision highp float;\n' +
      'out vec2 vUv;\n' +
      'void main() {\n' +
      '  vec2 p = vec2((gl_VertexID == 1) ? 3.0 : -1.0, (gl_VertexID == 2) ? 3.0 : -1.0);\n' +
      '  vUv = 0.5 * p + 0.5;\n' +
      '  gl_Position = vec4(p, 0.0, 1.0);\n' +
      '}\n';

    var FS = '#version 300 es\n' +
      'precision highp float;\n' +
      'in vec2 vUv;\n' +
      'out vec4 fragColor;\n' +
      'uniform vec2 uRes;\n' +
      'uniform float uTime;\n' +
      'uniform vec2 uMouse;\n' +
      'uniform vec3 uAccent;\n' +
      'uniform vec3 uGlow;\n' +
      'uniform vec3 uProfile;\n' + // x=wave, y=radial, z=scanline
      '\n' +
      'float terrain(vec2 xz, float t, float waveAmp) {\n' +
      '  float w1 = sin(xz.x * 0.40 + t * 0.42) * cos(xz.y * 0.34 - t * 0.28);\n' +
      '  float w2 = sin((xz.x * 0.24 - xz.y * 0.26) + t * 0.22) * 0.58;\n' +
      '  float w3 = cos(length(xz - vec2(1.4, -3.6)) * 0.44 - t * 0.56) * 0.40;\n' +
      '  return (w1 * 0.62 + w2 * 0.52 + w3 * 0.42) * mix(0.32, 0.56, waveAmp);\n' +
      '}\n' +
      '\n' +
      'void main() {\n' +
      '  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / max(uRes.y, 1.0);\n' +
      '\n' +
      '  vec3 ro = vec3(uMouse.x * 0.65, 1.95 + uMouse.y * 0.24, 4.2);\n' +
      '  vec3 ta = vec3(uMouse.x * 0.14, 0.32, -4.5);\n' +
      '  vec3 cw = normalize(ta - ro);\n' +
      '  vec3 cu = normalize(cross(cw, vec3(0.0, 1.0, 0.0)));\n' +
      '  vec3 cv = cross(cu, cw);\n' +
      '  vec3 rd = normalize(p.x * cu + p.y * cv + 1.45 * cw);\n' +
      '\n' +
      '  // Faixa atmosferica suave no horizonte\n' +
      '  float horizon = exp(-abs(rd.y + 0.015) * 16.0);\n' +
      '  vec3 skyCol = mix(uAccent, uGlow, clamp(vUv.x * 0.85, 0.0, 1.0));\n' +
      '  float skyA = horizon * 0.28;\n' +
      '  vec3 premul = skyCol * skyA;\n' +
      '  float outA = skyA;\n' +
      '\n' +
      '  if (rd.y < -0.012) {\n' +
      '    float waveAmp = uProfile.x;\n' +
      '    float t = clamp(-ro.y / rd.y, 0.0, 46.0);\n' +
      '    vec3 pos = ro + rd * t;\n' +
      '    float h = terrain(pos.xz, uTime, waveAmp);\n' +
      '    t = clamp((h - ro.y) / rd.y, 0.0, 46.0);\n' +
      '    pos = ro + rd * t;\n' +
      '    h = terrain(pos.xz, uTime, waveAmp);\n' +
      '    t = clamp((h - ro.y) / rd.y, 0.0, 46.0);\n' +
      '    pos = ro + rd * t;\n' +
      '    h = terrain(pos.xz, uTime, waveAmp);\n' +
      '\n' +
      '    float horizonMask = smoothstep(-0.012, -0.10, rd.y);\n' +
      '    float distFade = exp(-t * 0.056) * horizonMask;\n' +
      '\n' +
      '    // Grade 3D com anti-aliasing por derivadas de tela (fwidth)\n' +
      '    vec2 gz = pos.xz * 0.82;\n' +
      '    vec2 fMin = abs(fract(gz - 0.5) - 0.5) / max(fwidth(gz), vec2(0.0008));\n' +
      '    float minor = 1.0 - min(min(fMin.x, fMin.y), 1.0);\n' +
      '\n' +
      '    vec2 gm = gz * 0.25;\n' +
      '    vec2 fMaj = abs(fract(gm - 0.5) - 0.5) / max(fwidth(gm), vec2(0.0008));\n' +
      '    float major = 1.0 - min(min(fMaj.x, fMaj.y), 1.0);\n' +
      '\n' +
      '    // Nos de intersecao CAD na malha principal\n' +
      '    vec2 nCell = abs(fract(gm + 0.5) - 0.5);\n' +
      '    float node = smoothstep(0.052, 0.010, length(nCell)) * smoothstep(2.5, 5.8, t) * smoothstep(28.0, 5.0, t);\n' +
      '\n' +
      '    // Isolinhas topograficas de elevacao\n' +
      '    float hc = h * 5.8;\n' +
      '    float contour = 1.0 - min(abs(fract(hc - 0.5) - 0.5) / max(fwidth(hc), 0.004), 1.0);\n' +
      '    float contourW = mix(0.18, 0.52, waveAmp);\n' +
      '\n' +
      '    // Aneis radiais + varredura angular em temas tipo sonar/chronos/eclipse\n' +
      '    float radialAmt = 0.0;\n' +
      '    if (uProfile.y > 0.01) {\n' +
      '      vec2 rp = pos.xz - vec2(1.4, -3.6);\n' +
      '      float rad = length(rp);\n' +
      '      float rCoord = rad * 0.58;\n' +
      '      float rings = 1.0 - min(abs(fract(rCoord - 0.5) - 0.5) / max(fwidth(rCoord), 0.003), 1.0);\n' +
      '      float ang = atan(rp.y, rp.x);\n' +
      '      float sweep = pow(max(0.0, cos(ang - uTime * 0.7) * 0.5 + 0.5), 16.0) * smoothstep(16.0, 0.6, rad);\n' +
      '      radialAmt = (rings * 0.48 + sweep * 0.42) * uProfile.y;\n' +
      '    }\n' +
      '\n' +
      '    // Foco luminoso sutil seguindo o ponteiro no plano 3D\n' +
      '    vec2 ptrXZ = vec2(uMouse.x * 5.0, -2.8 - uMouse.y * 3.2);\n' +
      '    float ptrSpot = exp(-dot(pos.xz - ptrXZ, pos.xz - ptrXZ) * 0.075);\n' +
      '\n' +
      '    float crest = max(0.0, h) * 0.22;\n' +
      '    float surfA = (minor * 0.22 + major * 0.50 + node * 0.48 + contour * contourW + radialAmt + crest);\n' +
      '    surfA = clamp(surfA * (1.0 + ptrSpot * 0.55) * distFade, 0.0, 0.86);\n' +
      '\n' +
      '    vec3 surfCol = mix(uAccent, uGlow, clamp(0.24 + h * 1.15 + ptrSpot * 0.35, 0.0, 1.0));\n' +
      '    vec3 brightCol = mix(surfCol, vec3(1.0), clamp(major * 0.20 + node * 0.45, 0.0, 0.60));\n' +
      '\n' +
      '    float spotA = ptrSpot * 0.14 * distFade;\n' +
      '    premul += brightCol * surfA + uAccent * spotA;\n' +
      '    outA = clamp(outA + surfA + spotA, 0.0, 0.88);\n' +
      '  }\n' +
      '\n' +
      '  // Scanlines sutis nos temas retro / cyber\n' +
      '  if (uProfile.z > 0.01) {\n' +
      '    float scan = 0.5 + 0.5 * sin(gl_FragCoord.y * 1.5707963);\n' +
      '    float modS = 1.0 - uProfile.z * 0.24 * scan;\n' +
      '    premul *= modS;\n' +
      '    outA *= modS;\n' +
      '  }\n' +
      '\n' +
      '  // Preserva contraste do texto a esquerda e dissolve bordas verticalmente\n' +
      '  float readGuard = mix(0.54, 1.0, smoothstep(0.10, 0.66, vUv.x));\n' +
      '  float edgeV = smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.85, vUv.y);\n' +
      '  float edgeH = smoothstep(0.0, 0.05, vUv.x) * smoothstep(1.0, 0.95, vUv.x);\n' +
      '  float mask = readGuard * edgeV * edgeH;\n' +
      '\n' +
      '  float finalA = clamp(outA * mask, 0.0, 0.85);\n' +
      '  fragColor = vec4(min(premul * mask, vec3(finalA)), finalA);\n' +
      '}\n';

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

    var prog = null;
    var locs = null;

    function buildProgram() {
      var vs = compile(gl.VERTEX_SHADER, VS);
      var fs = compile(gl.FRAGMENT_SHADER, FS);
      if (!vs || !fs) {
        if (vs) gl.deleteShader(vs);
        if (fs) gl.deleteShader(fs);
        return false;
      }
      var p = gl.createProgram();
      gl.attachShader(p, vs);
      gl.attachShader(p, fs);
      gl.linkProgram(p);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        gl.deleteProgram(p);
        return false;
      }
      prog = p;
      locs = {
        res: gl.getUniformLocation(p, 'uRes'),
        time: gl.getUniformLocation(p, 'uTime'),
        mouse: gl.getUniformLocation(p, 'uMouse'),
        accent: gl.getUniformLocation(p, 'uAccent'),
        glow: gl.getUniformLocation(p, 'uGlow'),
        profile: gl.getUniformLocation(p, 'uProfile')
      };
      gl.useProgram(prog);
      gl.clearColor(0, 0, 0, 0);
      return true;
    }

    if (!buildProgram()) return;

    var curAccent = [224 / 255, 164 / 255, 88 / 255];
    var tgtAccent = curAccent.slice();
    var curGlow = curAccent.slice();
    var tgtGlow = curGlow.slice();
    var curProf = [0.42, 0.0, 0.0];
    var tgtProf = curProf.slice();

    var curMouse = [0.12, -0.05];
    var tgtMouse = [0.12, -0.05];

    var width = 0, height = 0;
    var visible = true;
    var lost = false;
    var raf = 0;
    var simTime = 0;
    var lastTs = 0;

    function syncTheme(snap) {
      var cs = getComputedStyle(document.documentElement);
      var name = document.documentElement.getAttribute('data-theme') || 'default';
      tgtAccent = parseRgb(cs.getPropertyValue('--accent-rgb'), tgtAccent);
      tgtGlow = parseRgb(cs.getPropertyValue('--glow-2-rgb'), tgtAccent);
      tgtProf = themeProfile(name);
      if (snap) {
        curAccent = tgtAccent.slice();
        curGlow = tgtGlow.slice();
        curProf = tgtProf.slice();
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
      if (!prog || lost || !width || !height) return;
      simTime = (simTime + dt) % 6283.1853;

      var k = Math.min(1, dt * 6.5 || 1);
      for (var i = 0; i < 3; i++) {
        curAccent[i] += (tgtAccent[i] - curAccent[i]) * k;
        curGlow[i] += (tgtGlow[i] - curGlow[i]) * k;
        curProf[i] += (tgtProf[i] - curProf[i]) * k;
      }
      var mk = Math.min(1, dt * 4.5 || 1);
      curMouse[0] += (tgtMouse[0] - curMouse[0]) * mk;
      curMouse[1] += (tgtMouse[1] - curMouse[1]) * mk;

      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(prog);
      gl.uniform2f(locs.res, width, height);
      gl.uniform1f(locs.time, simTime);
      gl.uniform2f(locs.mouse, curMouse[0], curMouse[1]);
      gl.uniform3f(locs.accent, curAccent[0], curAccent[1], curAccent[2]);
      gl.uniform3f(locs.glow, curGlow[0], curGlow[1], curGlow[2]);
      gl.uniform3f(locs.profile, curProf[0], curProf[1], curProf[2]);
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
      if (buildProgram()) {
        width = 0;
        resize();
        syncTheme(true);
        start();
      }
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
