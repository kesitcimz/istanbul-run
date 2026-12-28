// Low-power path for browsers that deny WebGL. Same Three.js meshes, rig and camera.
// Perspective-correct UVs and a reverse depth buffer keep close runners in front.
export class MeshRenderer {
  constructor(T, canvas) {
    this.T = T;
    this.ctx = canvas.getContext('2d', { alpha: true });
    this.textures = new WeakMap();
    this.vp = new T.Matrix4();
    this.mvp = new T.Matrix4();
    this.normal = new T.Matrix3();
    this.sun = new T.Vector3();
    this.vertex = new Float32Array(0);
    this.frustum = new T.Frustum();
    this.shadowMatrix = new T.Matrix4();
    this.shadowObject = {
      matrixWorld: new T.Matrix4(),
      material: new T.MeshBasicMaterial({
        color: 0x04132b,
        side: T.DoubleSide,
        transparent: true,
        opacity: 0.49
      })
    };
    this.color = new T.Color();
    this.alphaMeshes = [];
  }
  setSize(width, height, quality) {
    const ratio = Math.min(
      1.35,
      (quality === 'high' ? 960 : quality === 'low' ? 490 : 740) / Math.max(width, height)
    );
    const w = (this.width = Math.max(1, Math.round(width * ratio))),
      h = (this.height = Math.max(1, Math.round(height * ratio)));
    this.ctx.canvas.width = w;
    this.ctx.canvas.height = h;
    this.frame = this.ctx.createImageData(w, h);
    this.depth = new Float32Array(w * h);
    this.stencil = new Uint8Array(w * h);
    this.pixels = this.frame.data;
  }
  getPixels(tex) {
    if (!tex?.image?.width) return null;
    let result = this.textures.get(tex);
    if (!result || tex.version !== result.version) {
      const { width, height } = tex.image;
      let src = tex.image;
      if (!src.getContext) {
        src = document.createElement('canvas');
        src.width = width;
        src.height = height;
        src.getContext('2d').drawImage(tex.image, 0, 0);
      }
      result = {
        data: src.getContext('2d').getImageData(0, 0, width, height).data,
        width,
        height,
        version: tex.version
      };
      this.textures.set(tex, result);
    }
    return result;
  }
  render(scene, camera, sun) {
    const w = this.width,
      h = this.height,
      p = this.pixels;
    this.stencil.fill(0);
    this.depth.fill(0);
    this.alphaMeshes.length = 0;
    const sky = this.getPixels(scene.background);
    if (sky) {
      const words = new Uint32Array(p.buffer),
        skyWords = new Uint32Array(sky.data.buffer);
      for (let y = 0; y < h; y++)
        words.fill(skyWords[Math.floor((y * sky.height) / h) * sky.width], y * w, (y + 1) * w);
    } else p.fill(0);
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    this.vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.vp);
    this.sun.copy(sun.position).sub(sun.target.position).normalize();
    this.exposure = 0.78 + Math.min(0.31, sun.intensity * 0.1);
    scene.traverseVisible((obj) => {
      if (!obj.isMesh || obj.userData.gpuOnly || !this.frustum.intersectsObject(obj)) return;
      if (obj.material.transparent) this.alphaMeshes.push(obj);
      else this.mesh(obj);
    });
    if (scene.background) {
      const l = this.sun;
      this.shadowMatrix.set(1, -l.x / l.y, 0, 0, 0, 0, 0, 0.018, 0, -l.z / l.y, 1, 0, 0, 0, 0, 1);
      scene.traverseVisible((obj) => {
        if (!obj.castShadow || !obj.isMesh || obj.matrixWorld.elements[14] < -17) return;
        this.shadowObject.geometry = obj.geometry;
        this.shadowObject.matrixWorld.multiplyMatrices(this.shadowMatrix, obj.matrixWorld);
        this.mesh(this.shadowObject);
      });
    }
    for (const obj of this.alphaMeshes) this.mesh(obj);
    this.ctx.putImageData(this.frame, 0, 0);
  }
  mesh(obj) {
    const g = obj.geometry,
      mat = obj.material;
    const w = this.width,
      h = this.height,
      tex = this.getPixels(mat.map),
      light = this.sun;
    const m = this.mvp.multiplyMatrices(this.vp, obj.matrixWorld).elements;
    const n = this.normal.getNormalMatrix(obj.matrixWorld).elements;
    const pos = g.attributes.position.array,
      uv = g.attributes.uv?.array,
      nor = g.attributes.normal?.array;
    const index = g.index?.array;
    if (this.vertex.length < pos.length * 2) this.vertex = new Float32Array(pos.length * 2);
    const v = this.vertex,
      lit = !!nor && !mat.isMeshBasicMaterial && !mat.emissive?.getHex();
    const col = this.color.copy(mat.color).convertLinearToSRGB();
    const cr = col.r,
      cg = col.g,
      cb = col.b;
    const rx = n[0] * light.x + n[1] * light.y + n[2] * light.z,
      ry = n[3] * light.x + n[4] * light.y + n[5] * light.z,
      rz = n[6] * light.x + n[7] * light.y + n[8] * light.z;
    for (let i = 0, j = 0, k = 0; i < pos.length; i += 3, j += 6, k += 2) {
      const x = pos[i],
        y = pos[i + 1],
        z = pos[i + 2],
        d = m[3] * x + m[7] * y + m[11] * z + m[15];
      const iz = 1 / Math.max(0.09, d);
      v[j] = w * 0.5 * (1 + (m[0] * x + m[4] * y + m[8] * z + m[12]) * iz);
      v[j + 1] = h * 0.5 * (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) * iz);
      v[j + 2] = d < 0.08 ? 0 : iz;
      v[j + 3] = uv ? uv[k] * iz : 0;
      v[j + 4] = uv ? (1 - uv[k + 1]) * iz : 0;
      if (lit) {
        const a = nor[i],
          b = nor[i + 1],
          c = nor[i + 2],
          nx = n[0] * a + n[3] * b + n[6] * c,
          ny = n[1] * a + n[4] * b + n[7] * c,
          nz = n[2] * a + n[5] * b + n[8] * c;
        const mag = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        v[j + 5] =
          this.exposure * (0.67 + (0.11 * ny) / mag + 0.34 * Math.max(0, (rx * a + ry * b + rz * c) / mag));
      } else v[j + 5] = 1;
    }
    const out = this.pixels,
      depth = this.depth,
      opacity = mat.opacity;
    for (let t = 0, len = index ? index.length : pos.length / 3; t < len; t += 3) {
      const a = (index ? index[t] : t) * 6,
        b = (index ? index[t + 1] : t + 1) * 6,
        c = (index ? index[t + 2] : t + 2) * 6;
      const za = v[a + 2],
        zb = v[b + 2],
        zc = v[c + 2];
      if (!za || !zb || !zc) continue;
      const x0 = v[a],
        x1 = v[b],
        x2 = v[c],
        y0 = v[a + 1],
        y1 = v[b + 1],
        y2 = v[c + 1];
      const du = y1 - y2,
        dv = y2 - y0,
        eu = x2 - x1,
        ev = x0 - x2,
        area = du * (x0 - x2) + eu * (y0 - y2);
      if (Math.abs(area) < 0.025 || (mat.side === 0 && area >= 0) || (mat.side === 1 && area <= 0)) continue;
      const l = Math.max(0, Math.ceil(Math.min(x0, x1, x2) - 0.5)),
        r = Math.min(w - 1, Math.floor(Math.max(x0, x1, x2) - 0.5));
      const top = Math.max(0, Math.ceil(Math.min(y0, y1, y2) - 0.5)),
        bot = Math.min(h - 1, Math.floor(Math.max(y0, y1, y2) - 0.5));
      if (l > r || top > bot) continue;
      const dx = du / area,
        dy = dv / area;
      for (let y = top; y <= bot; y++) {
        let u = dx * (l + 0.5 - x2) + (eu * (y + 0.5 - y2)) / area,
          q = dy * (l + 0.5 - x2) + (ev * (y + 0.5 - y2)) / area;
        for (let x = l, at = y * w + x; x <= r; x++, at++, u += dx, q += dy) {
          const e = 1 - u - q;
          if (u < -0.00001 || q < -0.00001 || e < -0.00001) continue;
          const z = za * u + zb * q + zc * e;
          if (z < depth[at]) continue;
          if (obj === this.shadowObject) {
            if (this.stencil[at]) continue;
            this.stencil[at] = 1;
          }
          const shade = v[a + 5] * u + v[b + 5] * q + v[c + 5] * e;
          let red = 255,
            green = 255,
            blue = 255,
            alpha = opacity;
          if (tex) {
            const tx = (v[a + 3] * u + v[b + 3] * q + v[c + 3] * e) / z,
              ty = (v[a + 4] * u + v[b + 4] * q + v[c + 4] * e) / z;
            const col = Math.min(tex.width - 1, Math.max(0, (tx * tex.width) | 0)),
              row = Math.min(tex.height - 1, Math.max(0, (ty * tex.height) | 0));
            const j = (col + row * tex.width) * 4;
            red = tex.data[j];
            green = tex.data[j + 1];
            blue = tex.data[j + 2];
            alpha *= tex.data[j + 3] / 255;
            if (alpha <= mat.alphaTest) continue;
          }
          if (mat.depthWrite) depth[at] = z;
          const k = at * 4,
            bg = 1 - alpha,
            gain = shade * alpha;
          out[k] = red * cr * gain + out[k] * bg;
          out[k + 1] = green * cg * gain + out[k + 1] * bg;
          out[k + 2] = blue * cb * gain + out[k + 2] * bg;
          out[k + 3] = 255 * alpha + out[k + 3] * bg;
        }
      }
    }
  }
}
