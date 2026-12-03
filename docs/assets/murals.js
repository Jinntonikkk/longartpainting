(() => {
  const walk = document.querySelector('.mural-walk');
  const stage = document.querySelector('.mural-stage');
  const canvas = document.querySelector('#bridge-scene');
  const ctx = canvas.getContext('2d');
  const controls = document.querySelector('.mural-controls');
  const previous = document.querySelector('#previous-pier');
  const next = document.querySelector('#next-pier');
  const caption = document.querySelector('#open-current-work');
  const captionTitle = document.querySelector('#current-title');
  const captionNumber = document.querySelector('#current-number');
  const instructions = document.querySelector('#walk-instructions-text');
  const dialog = document.querySelector('#mural-detail');
  const detailTitle = document.querySelector('#detail-title');
  const detailImage = document.querySelector('#detail-image');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const coarsePointer = window.matchMedia('(pointer: coarse)');
  const artwork = Array.from(document.querySelectorAll('[data-work]'), (link) => {
    const image = link.querySelector('img');
    return {
      link,
      source: link.getAttribute('href'),
      key: link.dataset.work,
      title: link.querySelector('span').textContent,
      alt: image.alt,
      texture: null,
    };
  });

  const clamp = (value, low, high) => Math.max(low, Math.min(value, high));
  const lerp = (a, b, t) => a + (b - a) * t;
  const bendRadius = 69;
  const pierSpacing = 10.4;
  const firstPier = 9.5;
  const lastTravel = (artwork.length - 1) * pierSpacing;
  const nearPlane = 0.72;
  const artworkAspectRatio = parseFloat(getComputedStyle(document.body).getPropertyValue('--mural-art-ratio')) || 3 / 4;
  const stemFloor = .04;
  const stemTop = 4.8;
  const pierWidth = (stemTop - stemFloor) * artworkAspectRatio;
  const sourceInsets = {
    glasses: [0.145, 0, 0.115, 0.147],
    uniform: [0, 0, 0, 0.085],
    teal: [0.065, 0, 0.165, 0.08],
  };
  const colors = {
    graphite: '#53483c',
    umber: '#705440',
    ochre: '#99815b',
    grey: '#6a655e',
  };
  let width = 0;
  let height = 0;
  let scale = 1;
  let travelPixels = 0;
  let pendingFrame = 0;
  let activeIndex = -1;
  let stillIndex = 0;
  let focusReturn = null;
  let detailRequest = 0;
  let touchMode = false;
  let paintedFaces = [];

  function edgeAverage(textureCtx, x, y, w, h) {
    const pixels = textureCtx.getImageData(x, y, w, h).data;
    const totals = [0, 0, 0];
    const size = pixels.length / 4;
    for (let i = 0; i < pixels.length; i += 4) {
      totals[0] += pixels[i];
      totals[1] += pixels[i + 1];
      totals[2] += pixels[i + 2];
    }
    return `rgb(${totals.map((channel) => Math.round(channel / size)).join(',')})`;
  }

  function extendPaint(texture, tc, x, y, w, h, vertical, before) {
    const along = vertical ? w : h;
    const cross = vertical ? h : w;
    const alongStart = vertical ? x : y;
    const crossStart = vertical ? y : x;
    const crossExtent = vertical ? texture.height : texture.width;
    const edge = before ? crossStart : crossStart + cross;
    const pad = before ? edge : crossExtent - edge;
    if (pad <= 0) return;

    const band = Math.max(2, Math.round(cross * .03));
    const bandStart = before ? edge : edge - band;
    const sample = (start, length) => vertical
      ? edgeAverage(tc, alongStart + start, bandStart, length, band)
      : edgeAverage(tc, bandStart, alongStart + start, band, length);
    const wash = vertical
      ? tc.createLinearGradient(x, 0, x + w, 0)
      : tc.createLinearGradient(0, y, 0, y + h);
    const radius = Math.max(3, Math.round(along * .15));
    for (let i = 0; i <= 8; i += 1) {
      const fraction = i / 8;
      const center = Math.round((along - 1) * fraction);
      const low = Math.max(0, center - radius);
      const high = Math.min(along, center + radius + 1);
      wash.addColorStop(fraction, sample(low, high - low));
    }
    const distantColor = sample(0, along);
    const paddingStart = before ? 0 : edge;
    const fullAlong = vertical ? texture.width : texture.height;
    const fill = (offset, thickness) => {
      if (vertical) tc.fillRect(0, offset, fullAlong, thickness);
      else tc.fillRect(offset, 0, thickness, fullAlong);
    };
    tc.fillStyle = wash;
    fill(paddingStart, pad);

    const far = before ? 0 : crossExtent;
    const fade = vertical ? tc.createLinearGradient(0, edge, 0, far) : tc.createLinearGradient(edge, 0, far, 0);
    fade.addColorStop(0, 'transparent');
    fade.addColorStop(1, distantColor);
    tc.globalAlpha = .56;
    tc.fillStyle = fade;
    fill(paddingStart, pad);

    // The shallow feather integrates the border with the source paint without dragging pixels into the fill.
    const feather = Math.min(Math.round(cross * .04), Math.max(3, Math.ceil(pad * .23)));
    tc.fillStyle = wash;
    for (let i = 0; i < feather; i += 1) {
      tc.globalAlpha = (1 - i / feather) ** 2 * .91;
      fill(before ? edge + i : edge - i - 1, 1);
    }
    tc.globalAlpha = 1;
  }

  function prepareTexture(image, key) {
    const [left, top, right, bottom] = sourceInsets[key] || [0, 0, 0, 0];
    const sx = Math.round(image.naturalWidth * left);
    const sy = Math.round(image.naturalHeight * top);
    const sw = Math.round(image.naturalWidth * (1 - left - right));
    const sh = Math.round(image.naturalHeight * (1 - top - bottom));
    const texture = document.createElement('canvas');
    texture.height = 680;
    texture.width = Math.round(texture.height * artworkAspectRatio);
    const tc = texture.getContext('2d', {willReadFrequently: true});
    const fit = Math.min(texture.width / sw, texture.height / sh);
    const w = Math.round(sw * fit);
    const h = Math.round(sh * fit);
    const x = Math.floor((texture.width - w) / 2);
    const y = Math.floor((texture.height - h) / 2);
    tc.drawImage(image, sx, sy, sw, sh, x, y, w, h);

    const vertical = w === texture.width;
    extendPaint(texture, tc, x, y, w, h, vertical, true);
    extendPaint(texture, tc, x, y, w, h, vertical, false);
    return texture;
  }

  function world(distance, lateral, elevation) {
    const angle = distance / bendRadius;
    return {
      x: bendRadius * (1 - Math.cos(angle)) + lateral * Math.cos(angle),
      y: elevation,
      z: bendRadius * Math.sin(angle) - lateral * Math.sin(angle),
    };
  }

  function cameraAt(distance) {
    const angle = distance / bendRadius + (touchMode ? .21 : .14);
    return {
      point: world(distance, touchMode ? -2.04 : -3.3, 1.9),
      sine: Math.sin(angle),
      cosine: Math.cos(angle),
      focal: touchMode ? Math.min(width * 1.36, height * 1.03) : Math.min(width * 1.05, height * 1.24),
      center: width * (touchMode ? .47 : .48),
      horizon: height * (touchMode ? .69 : .67),
      distance,
    };
  }

  function cameraPoint(point, camera) {
    const dx = point.x - camera.point.x;
    const dz = point.z - camera.point.z;
    return {
      x: dx * camera.cosine - dz * camera.sine,
      y: point.y - camera.point.y,
      z: dx * camera.sine + dz * camera.cosine,
    };
  }

  function screen(point, camera) {
    return {
      x: camera.center + camera.focal * point.x / point.z,
      y: camera.horizon - camera.focal * point.y / point.z,
    };
  }

  function crossing(from, to) {
    const t = (nearPlane - from.z) / (to.z - from.z);
    return {x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t), z: nearPlane};
  }

  function projectPolygon(points, camera) {
    const visible = [];
    const local = points.map((point) => cameraPoint(point, camera));
    local.forEach((to, i) => {
      const from = local[(i + local.length - 1) % local.length];
      if ((from.z >= nearPlane) !== (to.z >= nearPlane)) visible.push(crossing(from, to));
      if (to.z >= nearPlane) visible.push(to);
    });
    return visible.map((point) => screen(point, camera));
  }

  function trace(points) {
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (const point of points.slice(1)) ctx.lineTo(point.x, point.y);
    ctx.closePath();
  }

  function fillWorld(points, camera, color) {
    const projected = projectPolygon(points, camera);
    if (projected.length < 3) return;
    trace(projected);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function strokeWorld(points, camera, color, size, pressure = 1, seed = 0) {
    ctx.lineWidth = size;
    ctx.globalAlpha = pressure;
    ctx.strokeStyle = color;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    let last = null;
    for (let i = 0; i < points.length - 1; i += 1) {
      let from = cameraPoint(points[i], camera);
      let to = cameraPoint(points[i + 1], camera);
      if (from.z < nearPlane && to.z < nearPlane) {
        last = null;
        continue;
      }
      if (from.z < nearPlane) from = crossing(from, to);
      if (to.z < nearPlane) to = crossing(to, from);
      const a = screen(from, camera);
      const b = screen(to, camera);
      if (!last || Math.abs(a.x - last.x) > .01 || Math.abs(a.y - last.y) > .01) ctx.moveTo(a.x, a.y);
      const distance = Math.hypot(b.x - a.x, b.y - a.y);
      if (distance > 13) {
        const shake = Math.sin(i * 11.7 + seed) * Math.min(size * 1.12, distance / 35);
        ctx.quadraticCurveTo((a.x + b.x) / 2 + shake, (a.y + b.y) / 2 - shake, b.x, b.y);
      } else {
        ctx.lineTo(b.x, b.y);
      }
      last = b;
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function paintMarks() {
    const marks = [
      [.038, .66, 27, 9, -.40, '#ae8c72', .20],
      [.055, .674, 11, 4, -.25, '#a36b55', .25],
      [.061, .696, 3, 2, .10, '#775445', .24],
      [.078, .709, 2, 2, -.45, '#ad8769', .23],
      [.111, .721, 4, 2, -.37, '#bd9a79', .22],
      [.92, .79, 31, 13, -.52, '#9f775d', .10],
      [.944, .81, 15, 7, -.72, '#b99a7c', .19],
      [.927, .82, 5, 2, -.08, '#8e6f5a', .29],
      [.961, .82, 2, 2, .30, '#715e50', .24],
      [.913, .773, 3, 2, -.28, '#ac816c', .28],
      [.255, .925, 5, 2, -.18, '#8e8170', .24],
      [.271, .946, 16, 5, -.16, '#aeb0a2', .19],
      [.285, .938, 2, 1, .40, '#867363', .22],
      [.303, .932, 3, 2, .20, '#927f69', .18],
      [.072, .104, 17, 5, -.32, '#a4a095', .12],
      [.089, .115, 3, 2, -.02, '#ad826d', .18],
      [.889, .128, 23, 5, -.22, '#ad8e70', .12],
      [.914, .149, 4, 3, -.17, '#b89d82', .20],
      [.139, .871, 42, 12, -.31, '#a18a60', .12],
      [.172, .892, 33, 9, -.27, '#8d6f5e', .13],
      [.879, .887, 37, 14, -.44, '#a9836c', .09],
      [.041, .484, 4, 3, -.16, '#748477', .25],
      [.044, .492, 1.7, 1.4, -.49, '#596f64', .36],
      [.126, .847, 14, 5, -.31, '#b57b78', .19],
      [.141, .838, 3, 2, -.39, '#906258', .28],
      [.932, .745, 11, 4, -.52, '#8b9b94', .20],
    ];
    marks.forEach(([x, y, rx, ry, angle, color, alpha], i) => {
      ctx.save();
      ctx.translate(x * width, y * height);
      ctx.rotate(angle);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-rx, -ry * .15);
      ctx.bezierCurveTo(-rx * .65, -ry * 1.28, rx * .10, -ry * .48, rx * .70, -ry * .41);
      ctx.quadraticCurveTo(rx * 1.06, -ry * .09, rx, ry * .23);
      ctx.bezierCurveTo(rx * .55, ry * .76, -rx * .37, ry * .55, -rx * .84, ry * .31);
      ctx.closePath();
      ctx.fill();
      if (rx > 8) {
        ctx.globalAlpha = alpha * .63;
        ctx.strokeStyle = color;
        ctx.lineWidth = .6;
        for (let j = 0; j < 6; j += 1) {
          const t = Math.sin((j + 1) * 6.71 + i * .31);
          ctx.beginPath();
          ctx.moveTo(-rx * (.8 - j / 17), (j - 2.5) * ry / 4 + t);
          ctx.lineTo(rx * (.60 + t * .31), (j - 2.2) * ry / 4);
          ctx.stroke();
        }
      }
      ctx.restore();
    });
  }

  function railLine(lateral, elevation, start, finish, sway = 0) {
    const points = [];
    for (let distance = start; distance <= finish; distance += 1.32) {
      const shift = Math.sin(distance * 3.13 + sway) * sway * .017;
      points.push(world(distance, lateral + shift, elevation + shift * .4));
    }
    return points;
  }

  function drawDeck(camera) {
    const start = camera.distance - 3;
    const end = Math.max(camera.distance + 22, firstPier + lastTravel + 15);
    const lowLeft = railLine(-4.25, 6.46, start, end, .45);
    const lowRight = railLine(4.25, 6.46, start, end, .23);
    const highLeft = railLine(-4.25, 6.97, start, end, .35);
    const highRight = railLine(4.25, 6.97, start, end, .29);
    fillWorld([...lowLeft, ...lowRight.slice().reverse()], camera, '#a5907120');
    fillWorld([...lowLeft, ...highLeft.slice().reverse()], camera, '#77675315');
    strokeWorld(railLine(-4.19, 6.48, start + .19, Math.min(start + 25, end), 1.12), camera, colors.umber, 4.1, .14, 3.4);
    strokeWorld(railLine(-3.89, 6.44, start + 1.52, Math.min(start + 12, end), 2.15), camera, colors.ochre, 7.0, .10, 8.3);
    strokeWorld(railLine(4.13, 6.48, start + 2.93, Math.min(start + 23, end), 1.03), camera, colors.grey, 3.6, .15, 1.5);
    strokeWorld(lowLeft, camera, colors.graphite, 2.55, .58, 6);
    strokeWorld(highLeft, camera, colors.umber, 1.72, .49, 2);
    strokeWorld(lowRight, camera, colors.ochre, 1.55, .62, 1);
    strokeWorld(highRight, camera, colors.graphite, 1.32, .41, 2);

    [-3.85, -2.25, -.47, 1.18, 3.75].forEach((lateral, i) => {
      const line = railLine(lateral, 6.45 - i * .008, start + i * .34, end - i * 1.27, i * .31 + .3);
      strokeWorld(line, camera, i % 2 ? colors.ochre : colors.grey, i === 0 ? 1.36 : .82, .34, i * 2);
    });

    for (let i = 1; i < 34; i += 1) {
      const s = firstPier + (Math.floor((start - firstPier) / 3.23) + i) * 3.23;
      if (s > end - 1) break;
      strokeWorld([world(s, -4.15, 6.45), world(s + .12, -.72, 6.42), world(s, 4.11, 6.45)], camera,
        i % 3 ? colors.grey : colors.umber, .94, .28, i);
      if (i % 2 === 0) strokeWorld([world(s + .09, -4.03, 6.45), world(s + .18, -.85, 6.45)], camera, colors.ochre, .55, .30, i);
    }

    const ground = railLine(-4.1, .01, start + 7, end - 5, 1.3);
    strokeWorld(ground, camera, colors.ochre, .85, .18, 6);
    strokeWorld(railLine(-5.14, 0, start + 11, end - 12, 1.1), camera, colors.grey, .75, .15, 1);
  }

  function drawTexture(texture, topLeft, topRight, bottomLeft, bottomRight, camera) {
    const quad = [topLeft, topRight, bottomRight, bottomLeft].map((point) => cameraPoint(point, camera));
    if (quad.some((point) => point.z < nearPlane)) return;
    const projected = quad.map((point) => screen(point, camera));
    const xRange = projected.map((point) => point.x);
    const yRange = projected.map((point) => point.y);
    if (Math.max(...xRange) < 0 || Math.min(...xRange) > width || Math.max(...yRange) < 0 || Math.min(...yRange) > height) return;
    ctx.save();
    trace(projected);
    ctx.clip();
    if (!texture) {
      ctx.fillStyle = '#cfbca466';
      ctx.fill();
    } else {
      const bands = clamp(Math.ceil((Math.max(...xRange) - Math.min(...xRange)) / 33), 2, 17);
      const mix = (a, b, t) => ({x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t)});
      for (let i = 0; i < bands; i += 1) {
        const left = i / bands;
        const right = (i + 1) / bands;
        const center = (i + .5) / bands;
        const tl = screen(mix(quad[0], quad[1], left), camera);
        const tr = screen(mix(quad[0], quad[1], right), camera);
        const tc = screen(mix(quad[0], quad[1], center), camera);
        const bc = screen(mix(quad[3], quad[2], center), camera);
        const slice = texture.width / bands;
        ctx.save();
        ctx.transform((tr.x - tl.x) / slice, (tr.y - tl.y) / slice,
          (bc.x - tc.x) / texture.height, (bc.y - tc.y) / texture.height, tl.x, tl.y);
        const edge = i === bands - 1 ? 0 : 1.3;
        ctx.drawImage(texture, left * texture.width, 0, slice + edge, texture.height,
          0, -.6, slice + edge, texture.height + 1.3);
        ctx.restore();
      }
    }
    ctx.restore();
    return projected;
  }

  function drawPier(index, camera) {
    const position = firstPier + index * pierSpacing;
    if (position < camera.distance + .25) return;
    const p = (lateral, elevation, offset = 0) => world(position + offset, lateral, elevation);
    const half = pierWidth / 2;
    const left = -half;
    const right = half;
    const topLeft = p(left, stemTop);
    const topRight = p(right, stemTop);
    const bottomLeft = p(left, stemFloor);
    const bottomRight = p(right, stemFloor);
    const rearLeft = p(left, stemTop, .72);
    const rearFloor = p(left, stemFloor, .72);
    const near = position - camera.distance;
    const line = clamp(1.8 - near * .023, .65, 1.65);

    const footing = [p(-2.26, .025, -.51), p(2.25, .025, -.44), p(2.23, .025, .91), p(-2.19, .025, .84)];
    fillWorld(footing, camera, '#927b5526');
    strokeWorld([...footing, footing[0]], camera, colors.ochre, line * .56, .45, 2);
    fillWorld([topLeft, rearLeft, rearFloor, bottomLeft], camera, '#9b866641');
    strokeWorld([rearFloor, rearLeft, topLeft], camera, colors.umber, line * .76, .60, index);

    for (let i = 0; i < 7; i += 1) {
      const y = .6 + i * .58;
      strokeWorld([p(left - .008, y, .14), p(left - .009, y + .26, .67)], camera, colors.ochre, line * .55, .32, i);
    }

    const projected = drawTexture(artwork[index].texture, topLeft, topRight, bottomLeft, bottomRight, camera);
    if (projected) paintedFaces.push({points: projected, index});
    strokeWorld([bottomLeft, topLeft, topRight, bottomRight, bottomLeft], camera, colors.umber, line, .65, 3);
    strokeWorld([p(left + .04, .09), p(left - .012, 1.54), p(left + .03, 3.02), p(left - .024, 4.81)], camera,
      colors.graphite, line * .67, .45, 6);
    strokeWorld([p(right + .04, .02), p(right - .01, 2.41), p(right + .019, 4.70)], camera,
      colors.ochre, line * .54, .48, 1);

    const cornice = [topLeft, p(-3.78, 5.89), p(-3.86, 6.42), p(3.98, 6.43), p(3.86, 5.98), topRight];
    const rearCornice = [p(-3.86, 6.42), p(-3.86, 6.42, .61), p(3.98, 6.43, .61), p(3.98, 6.43)];
    fillWorld(rearCornice, camera, '#9479582c');
    fillWorld(cornice, camera, '#f2eee3cc');
    fillWorld([p(-3.78, 5.89), p(-2.13, 5.30), p(2.39, 5.34), p(3.86, 5.98), p(3.75, 5.77), topRight, topLeft], camera, '#987b5230');
    strokeWorld([p(-3.70, 5.89), p(-2.72, 5.52), p(left - .54, 5.18), p(left - .05, 4.91)], camera,
      colors.umber, line * 4.6, .13, index + 2.2);
    strokeWorld([p(right + .03, 4.88), p(right + .48, 5.09), p(2.50, 5.35), p(3.40, 5.77)], camera,
      colors.ochre, line * 3.3, .16, index + 1.9);
    strokeWorld([...cornice, cornice[0]], camera, colors.graphite, line * 1.23, .70, index + 1);
    strokeWorld([p(-3.84, 6.33), p(-1.69, 6.35), p(.83, 6.29), p(3.92, 6.33)], camera, colors.umber, line * .69, .57, index);
    strokeWorld([p(-3.88, 6.48), p(-3.55, 6.49), p(-.39, 6.51), p(3.99, 6.49)], camera, colors.ochre, line * .57, .50, index + 5);
    strokeWorld([p(-3.75, 5.82), p(left - .39, 5.01), p(left, 4.76)], camera, colors.ochre, line * .62, .68, index);
    strokeWorld([p(right + .03, 4.78), p(right + 1.02, 5.27), p(3.77, 5.92)], camera, colors.umber, line * .68, .61, index);

    for (let i = 0; i < 19; i += 1) {
      const lateral = -3.6 + i * .386;
      const y = 6.17 + Math.sin(i * 6.71 + index) * .07;
      const base = Math.max(5.93, 5.57 + (Math.abs(lateral) - 2.26) * .24);
      strokeWorld([p(lateral, y), p(lateral + .10, base)], camera, i % 3 ? colors.grey : colors.ochre,
        line * (i % 4 ? .48 : .75), .25 + (i % 4) * .028, i);
    }
  }

  function progress() {
    if (motion.matches) return stillIndex;
    const stickyTop = parseFloat(getComputedStyle(stage).top) || 0;
    return clamp((stickyTop - walk.getBoundingClientRect().top) / travelPixels, 0, 1) * (artwork.length - 1);
  }

  function setCaption(index) {
    if (index === activeIndex) return;
    activeIndex = index;
    const work = artwork[index];
    captionTitle.textContent = work.title;
    captionNumber.textContent = `${index + 1} / ${artwork.length}`;
    caption.href = work.source;
    caption.setAttribute('aria-label', `View artwork at full size: ${work.title}`);
    previous.disabled = index === 0;
    next.disabled = index === artwork.length - 1;
  }

  function render() {
    pendingFrame = 0;
    if (!width || !height) return;
    const position = progress();
    if (!motion.matches && position > .15) walk.classList.remove('show-scroll-cue');
    const camera = cameraAt(position * pierSpacing);
    setCaption(clamp(Math.floor(position + .44), 0, artwork.length - 1));
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, width, height);
    paintMarks();
    drawDeck(camera);
    paintedFaces = [];
    for (let i = artwork.length - 1; i >= 0; i -= 1) drawPier(i, camera);
  }

  function scheduleFrame() {
    if (!pendingFrame) pendingFrame = window.requestAnimationFrame(render);
  }

  function updateInstructions() {
    instructions.textContent = motion.matches
      ? 'Use the arrows to view each work.'
      : coarsePointer.matches
        ? 'Swipe up to walk beneath the bridge.'
        : 'Scroll down to walk beneath the bridge.';
  }

  function resize() {
    const bounds = stage.getBoundingClientRect();
    width = Math.round(bounds.width);
    height = Math.round(bounds.height);
    touchMode = width <= 780;
    scale = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * scale;
    canvas.height = height * scale;
    travelPixels = Math.max(230, height * (touchMode ? .55 : .49)) * (artwork.length - 1);
    walk.style.setProperty('--track-length', motion.matches ? '0px' : `${travelPixels}px`);
    scheduleFrame();
  }

  function goToPier(index) {
    const nextIndex = clamp(index, 0, artwork.length - 1);
    if (motion.matches) {
      stillIndex = nextIndex;
      scheduleFrame();
      return;
    }
    const stickyTop = parseFloat(getComputedStyle(stage).top) || 0;
    const top = window.scrollY + walk.getBoundingClientRect().top - stickyTop;
    window.scrollTo({top: top + nextIndex * travelPixels / (artwork.length - 1), behavior: 'smooth'});
  }

  function openDetail(work, trigger) {
    if (typeof dialog.showModal !== 'function') return false;
    const request = ++detailRequest;
    const canDecode = typeof detailImage.decode === 'function';
    focusReturn = trigger;
    detailTitle.textContent = work.title;
    detailImage.alt = work.alt;
    detailImage.classList.remove('is-revealing');
    detailImage.classList.toggle('is-loading', canDecode);
    detailImage.src = work.source;
    dialog.showModal();
    if (canDecode) {
      const showImage = (canReveal) => {
        if (request !== detailRequest || !dialog.open) return;
        detailImage.classList.toggle('is-revealing', canReveal);
        detailImage.classList.remove('is-loading');
      };
      detailImage.decode().then(() => showImage(true), () => showImage(false));
    }
    return true;
  }

  function containsPoint(polygon, point) {
    let previousPoint = polygon[polygon.length - 1];
    let inside = false;
    for (const current of polygon) {
      if ((current.y > point.y) !== (previousPoint.y > point.y) &&
          point.x < (previousPoint.x - current.x) * (point.y - current.y) / (previousPoint.y - current.y) + current.x) {
        inside = !inside;
      }
      previousPoint = current;
    }
    return inside;
  }

  artwork.forEach((work) => {
    work.link.addEventListener('click', (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (openDetail(work, work.link)) event.preventDefault();
    });
  });
  document.querySelector('#close-detail').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => focusReturn?.focus({preventScroll: true}));

  if (!ctx || artwork.length < 2) return;

  artwork.forEach((work) => {
    const source = new Image();
    source.decoding = 'async';
    source.addEventListener('load', () => {
      work.texture = prepareTexture(source, work.key);
      scheduleFrame();
    }, {once: true});
    source.src = work.source;
  });

  previous.addEventListener('click', () => goToPier(activeIndex - 1));
  next.addEventListener('click', () => goToPier(activeIndex + 1));
  caption.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (openDetail(artwork[activeIndex], caption)) event.preventDefault();
  });
  stage.addEventListener('keydown', (event) => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      goToPier(activeIndex + (event.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  canvas.addEventListener('click', (event) => {
    const bounds = canvas.getBoundingClientRect();
    const point = {x: event.clientX - bounds.left, y: event.clientY - bounds.top};
    const face = paintedFaces.slice().reverse().find(({points}) => containsPoint(points, point));
    if (face) openDetail(artwork[face.index], stage);
  });

  motion.addEventListener('change', () => {
    stillIndex = Math.max(activeIndex, 0);
    updateInstructions();
    resize();
  });
  coarsePointer.addEventListener('change', updateInstructions);
  window.addEventListener('resize', resize);
  window.addEventListener('scroll', scheduleFrame, {passive: true});
  controls.hidden = false;
  walk.classList.add('is-ready', 'show-scroll-cue');
  updateInstructions();
  resize();
})();
