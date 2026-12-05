const vertexSource = `
  attribute vec2 a_corner;
  varying vec2 v_uv;

  void main() {
    v_uv = a_corner * .5 + .5;
    gl_Position = vec4(a_corner, 0.0, 1.0);
  }
`;

const fragmentSource = `
  precision highp float;

  varying vec2 v_uv;
  uniform vec2 u_resolution;
  uniform vec3 u_primary;
  uniform vec3 u_secondary;
  uniform vec2 u_orientation;
  uniform float u_form;
  uniform vec2 u_optics;

  mat2 rotation(float angle) {
    float c = cos(angle), s = sin(angle);
    return mat2(c, -s, s, c);
  }

  float ribbon(vec3 p) {
    float azimuth = atan(p.y, p.x);
    float radius = 1.16 + .15 * sin(3.0 * azimuth + .4);
    vec2 profile = vec2(length(p.xy) - radius, p.z - .28 * sin(2.0 * azimuth + .3));
    profile = rotation(1.5 * azimuth + .5) * profile;
    vec2 rounded = abs(profile) - vec2(.215, .045);
    return (length(max(rounded, 0.0)) + min(max(rounded.x, rounded.y), 0.0) - .102) * .81;
  }

  float knot(vec3 p) {
    float azimuth = atan(p.y, p.x);
    vec2 profile = vec2(length(p.xy) - 1.07, p.z);
    vec2 centers = .37 * vec2(cos(1.5 * azimuth), sin(1.5 * azimuth));
    float strand = min(length(profile - centers), length(profile + centers));
    return (strand - .236) * .79;
  }

  float strata(vec3 p) {
    float slice = clamp(floor(p.y / .37 + .5), -3.0, 3.0);
    vec2 outline = p.xz - slice * vec2(.10, -.05);
    float azimuth = atan(outline.y, outline.x);
    float radius = 1.03 - .125 * slice + .13 * sin(3.0 * azimuth + .2 * slice);
    vec2 edge = vec2(length(outline * vec2(1.0, 1.16)) - radius, abs(p.y - slice * .37) - .066);
    return (length(max(edge, 0.0)) + min(max(edge.x, edge.y), 0.0) - .055) * .82;
  }

  float sculpture(vec3 p) {
    p.xz = rotation(u_orientation.x) * p.xz;
    p.yz = rotation(u_orientation.y) * p.yz;
    if (u_form < .5) return ribbon(p);
    if (u_form < 1.5) return knot(p);
    return strata(p);
  }

  float intersectSculpture(vec3 origin, vec3 ray, float limit, int quality) {
    float b = dot(origin, ray);
    float c = dot(origin, origin) - 3.5;
    float discriminant = b * b - c;
    if (discriminant < 0.0) return -1.0;
    float radius = sqrt(discriminant);
    float distance = max(0.0, -b - radius);
    float end = min(limit, -b + radius);
    for (int step = 0; step < 77; step++) {
      if (step >= quality || distance > end) break;
      float surface = sculpture(origin + ray * distance);
      if (surface < .00175) return distance;
      distance += surface;
    }
    return -1.0;
  }

  vec3 normalAt(vec3 p) {
    vec2 shift = vec2(.002, 0.0);
    return normalize(vec3(
      sculpture(p + shift.xyy) - sculpture(p - shift.xyy),
      sculpture(p + shift.yxy) - sculpture(p - shift.yxy),
      sculpture(p + shift.yyx) - sculpture(p - shift.yyx)
    ));
  }

  float softbox(vec3 ray, vec3 facing, vec2 size) {
    vec3 horizontal = normalize(cross(facing, vec3(0.0, 1.0, 0.0)));
    vec3 vertical = cross(horizontal, facing);
    vec2 edges = abs(vec2(dot(ray, horizontal), dot(ray, vertical)));
    vec2 panel = 1.0 - smoothstep(size * .6, size, edges);
    return panel.x * panel.y * smoothstep(.15, .52, dot(ray, facing));
  }

  vec3 studio(vec3 ray) {
    vec3 color = vec3(.031, .026, .055);
    float overhead = smoothstep(-.3, .84, ray.y);
    color += u_primary * (.15 + .22 * overhead);
    color += u_primary * 2.1 * softbox(ray, normalize(vec3(-.67, .52, .44)), vec2(.17, .59));
    color += mix(u_secondary, vec3(1.0), .56) * 3.4 * softbox(ray, normalize(vec3(.61, .3, .72)), vec2(.12, .40));
    color += mix(u_primary, vec3(1.0), .72) * 4.6 * softbox(ray, normalize(vec3(-.32, .64, -.68)), vec2(.37, .23));
    color += u_secondary * 2.4 * softbox(ray, normalize(vec3(.77, .16, -.74)), vec2(.21, .49));
    color += (u_primary + u_secondary) * .39 * exp(-abs(ray.y + .16) * 9.0);
    return color;
  }

  vec3 glass(vec3 p, vec3 ray, vec3 normal) {
    float bend = u_optics.x;
    float spectrum = u_optics.y;
    float ior = mix(1.015, 1.72, bend);
    vec3 insideRay = refract(ray, normal, 1.0 / ior);
    float travel = .03;
    for (int step = 0; step < 24; step++) {
      float surface = sculpture(p + insideRay * travel);
      if (surface > .003) break;
      travel += max(.012, -surface);
    }
    vec3 exitNormal = normalAt(p + insideRay * travel);
    vec3 transmitted = refract(insideRay, -exitNormal, ior);
    if (dot(transmitted, transmitted) < .01) transmitted = reflect(insideRay, exitNormal);

    vec3 shift = (exitNormal - normal) * spectrum * (.025 + bend * .11);
    vec3 dispersed = vec3(
      studio(normalize(transmitted + shift)).r,
      studio(transmitted).g,
      studio(normalize(transmitted - shift)).b
    );
    vec3 reflection = studio(reflect(ray, normal));
    float grazing = pow(1.0 - max(dot(-ray, normal), 0.0), 3.2);
    float absorption = exp(-travel * (.26 + bend * .42));
    vec3 body = dispersed * absorption * mix(vec3(1.0), .75 + u_primary * .45, bend * .65);
    return mix(body, reflection, .17 + .74 * grazing) + u_secondary * grazing * .24;
  }

  vec3 darkroom(vec2 uv) {
    vec2 sweep = rotation(.27) * (uv + vec2(.13, -.13));
    float wash = exp(-dot(sweep * vec2(1.25, 2.9), sweep * vec2(1.25, 2.9)));
    float flare = exp(-length((uv - vec2(.38, -.17)) * vec2(1.7, 3.4)) * 1.4);
    return vec3(.012, .010, .022) + u_primary * wash * .27 + u_secondary * flare * .23;
  }

  void main() {
    vec2 uv = (v_uv - .5) * vec2(u_resolution.x / u_resolution.y, 1.0);
    vec3 origin = vec3(0.0, .43, 6.50);
    vec3 forward = normalize(vec3(0.0, -.63, -6.50));
    vec3 right = vec3(1.0, 0.0, 0.0);
    vec3 up = cross(right, forward);
    vec3 ray = normalize(forward * 1.67 + uv.x * right + uv.y * up);
    vec3 color = darkroom(uv);
    float floorDistance = ray.y < -.015 ? (-1.57 - origin.y) / ray.y : 100.0;

    if (floorDistance < 18.0) {
      vec3 floorPoint = origin + floorDistance * ray;
      vec3 reflected = reflect(ray, vec3(0.0, 1.0, 0.0));
      vec2 position = floorPoint.xz;
      float falloff = exp(-dot(position * vec2(.73, .54), position * vec2(.73, .54)));
      float ripple = .5 + .5 * sin(length(position * vec2(1.1, 1.8)) * 12.0 + u_orientation.x * 2.8);
      float caustic = pow(ripple, 8.0) * falloff * (.07 + u_optics.x * .21);
      color += mix(u_primary, u_secondary, ripple * u_optics.y) * (falloff * .085 + caustic);
      float reflectedDistance = intersectSculpture(floorPoint, reflected, 12.0, 32);
      if (reflectedDistance > 0.0) {
        vec3 reflectedPoint = floorPoint + reflected * reflectedDistance;
        vec3 reflectedColor = studio(reflect(reflected, normalAt(reflectedPoint)));
        color += reflectedColor * (.16 * exp(-reflectedDistance * .25));
      }
    }

    float distance = intersectSculpture(origin, ray, floorDistance, 77);
    if (distance > 0.0) {
      vec3 p = origin + ray * distance;
      vec3 n = normalAt(p);
      color = glass(p, ray, n);
    }

    float vignette = 1.0 - clamp(dot(uv * vec2(.66, .92), uv * vec2(.66, .92)), 0.0, .57);
    color *= vignette;
    color = 1.0 - exp(-color * 1.13);
    color = pow(max(color, 0.0), vec3(.83));
    float grain = fract(sin(dot(gl_FragCoord.xy, vec2(123.4, 473.2))) * 43758.5453);
    gl_FragColor = vec4(clamp(color + (grain - .5) * .014, 0.0, 1.0), 1.0);
  }
`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(message || 'Unable to compile the studio shader.');
  }
  return shader;
}

export function createGlassRenderer(canvas) {
  const gl = canvas.getContext('webgl', {alpha: false, antialias: false, depth: false, powerPreference: 'low-power'});
  if (!gl) return null;

  const precision = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
  if (!precision?.precision) return null;
  const program = gl.createProgram();
  let vertex;
  let fragment;
  try {
    vertex = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
    fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  } catch (error) {
    gl.deleteProgram(program);
    console.warn('The studio is using its 2D renderer.', error);
    return null;
  } finally {
    if (vertex) gl.deleteShader(vertex);
    if (fragment) gl.deleteShader(fragment);
  }
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'a_corner');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  const resolution = gl.getUniformLocation(program, 'u_resolution');
  const primary = gl.getUniformLocation(program, 'u_primary');
  const secondary = gl.getUniformLocation(program, 'u_secondary');
  const orientation = gl.getUniformLocation(program, 'u_orientation');
  const form = gl.getUniformLocation(program, 'u_form');
  const optics = gl.getUniformLocation(program, 'u_optics');

  return {
    canvas,
    draw(width, height, scene) {
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
      gl.uniform2f(resolution, width, height);
      gl.uniform3fv(primary, scene.palette.primary);
      gl.uniform3fv(secondary, scene.palette.secondary);
      gl.uniform2f(orientation, scene.yaw, scene.pitch);
      gl.uniform1f(form, scene.form);
      gl.uniform2f(optics, scene.bend, scene.spectrum);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  };
}

export function createFlatRenderer(canvas) {
  const context = canvas.getContext('2d');
  if (!context) return null;

  return {
    canvas,
    draw(width, height, scene) {
      canvas.width = width;
      canvas.height = height;
      const scale = height / 6;
      const glow = context.createRadialGradient(width * .47, height * .37, 0, width * .51, height * .52, height * .76);
      glow.addColorStop(0, scene.palette.colors[1] + '84');
      glow.addColorStop(.64, scene.palette.colors[0] + '20');
      glow.addColorStop(1, '#100c1b');
      context.fillStyle = '#100c1b';
      context.fillRect(0, 0, width, height);
      context.fillStyle = glow;
      context.fillRect(0, 0, width, height);

      context.translate(width / 2, height * .46);
      context.rotate(scene.yaw / 3);
      context.scale(scale, scale * (1 - Math.abs(scene.pitch) * .33));
      const finish = context.createLinearGradient(-1.7, -1.8, 1.6, 1.8);
      finish.addColorStop(0, scene.palette.colors[0]);
      finish.addColorStop(.25, '#fbf1ff');
      finish.addColorStop(.36 + scene.bend * .105, '#2b2341');
      finish.addColorStop(.59, scene.palette.colors[1]);
      finish.addColorStop(.78, '#f5e8ff');
      finish.addColorStop(1, scene.palette.colors[0]);
      context.lineJoin = 'round';
      context.lineCap = 'round';
      context.shadowColor = scene.palette.colors[0] + '7a';
      context.shadowBlur = height * (.018 + scene.bend * .032);
      context.strokeStyle = finish;

      for (let layer = 0; layer < 7; layer++) {
        context.beginPath();
        const slice = layer - 3;
        for (let step = 0; step <= 220; step++) {
          const angle = step * Math.PI / 110;
          const fold = Math.cos(3 * angle);
          let x = Math.cos(angle) * (1.35 + .12 * fold + slice * .045);
          let y = Math.sin(angle) * (1.42 + .12 * fold + slice * .033) + .06 * slice * Math.sin(2 * angle);
          if (scene.form === 1) {
            x = Math.sin(2 * angle) * (1 + slice * .045);
            y = Math.cos(3 * angle) * (.95 + slice * .028) + Math.cos(angle) * .37;
          } else if (scene.form === 2) {
            x = Math.cos(angle) * (1.26 + .12 * fold - slice * .12) + slice * .13;
            y = Math.sin(angle) * (.43 + .03 * fold) - slice * .31;
          }
          if (step === 0) context.moveTo(x, y);
          else context.lineTo(x, y);
        }
        context.closePath();
        context.lineWidth = .19 + scene.bend * .08;
        context.strokeStyle = '#17122b9e';
        context.stroke();
        context.lineWidth = .06 + (layer / 7) * .09;
        context.strokeStyle = finish;
        context.stroke();
        if (scene.spectrum > 0) {
          context.globalAlpha = scene.spectrum * .4;
          context.lineWidth = .025;
          context.translate(.029, -.023);
          context.strokeStyle = scene.palette.colors[1];
          context.stroke();
          context.translate(-.029, .023);
          context.globalAlpha = 1;
        }
      }
    }
  };
}
