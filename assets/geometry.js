(() => {
  'use strict';

  const ink = '#772d42';
  const umber = '#946a52';
  const fill = 'rgba(143, 60, 76, 0.075)';
  const tau = 2 * Math.PI;

  // All mathematical coordinates use one common scale on both axes.
  function viewport(width, height, halfWidth, halfHeight) {
    const scale = Math.min((width - 26) / (2 * halfWidth), (height - 16) / (2 * halfHeight));
    return (x, y) => [width / 2 + x * scale, height / 2 - y * scale];
  }

  function stroke(ctx, points, color, weight = 1, dash = []) {
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.setLineDash(dash);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function curve(ctx, project, parameterize, color, weight, background, dash = []) {
    ctx.beginPath();
    for (let i = 0; i <= 192; i++) {
      const [x, y] = project(...parameterize(tau * i / 192));
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    if (background) {
      ctx.fillStyle = background;
      ctx.fill();
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.setLineDash(dash);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function dot(ctx, [x, y], color, size) {
    ctx.beginPath();
    ctx.arc(x, y, size, 0, tau);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function grid(ctx, width, height) {
    ctx.fillStyle = '#cbbdb0';
    for (let x = (width / 2) % 15; x < width; x += 15) {
      for (let y = (height / 2) % 15; y < height; y += 15) {
        ctx.fillRect(x - 0.5, y - 0.5, 1, 1);
      }
    }
  }

  function steiner(ctx, width, height, t) {
    const p = viewport(width, height, 1.73, 0.87);
    const a = 1.38;
    const b = 0.58;
    const slope = 0.40;
    const ellipse = (angle, progress) => {
      const x = a * Math.cos(angle);
      return [x, b * Math.sin(angle) + slope * x * (1 - progress)];
    };
    curve(ctx, p, theta => ellipse(theta, t), ink, 2, fill);
    const midpoints = [];
    for (let i = -5; i <= 5; i++) {
      const x = a * i / 6;
      const halfChord = b * Math.sqrt(1 - (x / a) ** 2);
      const mid = (1 - t) * slope * x;
      stroke(ctx, [p(x, mid - halfChord), p(x, mid + halfChord)], umber, 1);
      midpoints.push(p(x, mid));
    }
    stroke(ctx, [p(-1.67, 0), p(1.67, 0)], '#796c60', 1.15, [5, 4]);
    for (const point of midpoints) dot(ctx, point, ink, 2.35);
    return 't = ' + t.toFixed(2);
  }

  function schwarz(ctx, width, height, t) {
    const p = viewport(width, height, 1.6, 1.10);
    const radius = 1;
    const a = 0.37;
    const b = 0.21;
    const normalization = Math.sqrt(1 + (a * a + b * b) / 2);
    function boundary(angle) {
      const initial = radius * (1 + a * Math.cos(2 * angle) + b * Math.sin(3 * angle)) / normalization;
      // Interpolating squared radii preserves ½∫r² dθ, the area of a star domain.
      const r = Math.sqrt((1 - t) * initial * initial + t * radius * radius);
      return [r * Math.cos(angle), r * Math.sin(angle)];
    }
    const [cx, cy] = p(0, 0);
    const pixelRadius = p(radius, 0)[0] - cx;
    ctx.beginPath();
    ctx.arc(cx, cy, pixelRadius, 0, tau);
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = umber;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.setLineDash([]);

    if (t < 1) {
      curve(ctx, p, boundary, ink, 2, fill);
    } else {
      // Draw the final circle natively, precisely on top of its reference.
      ctx.beginPath();
      ctx.arc(cx, cy, pixelRadius, 0, tau);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    stroke(ctx, [[cx - 4, cy], [cx + 4, cy]], ink, 1.25);
    stroke(ctx, [[cx, cy - 4], [cx, cy + 4]], ink, 1.25);
    mathLabel(ctx, 'O', cx + 7, cy + 13);
    return 't = ' + t.toFixed(2);
  }

  function mathLabel(ctx, label, x, y) {
    ctx.fillStyle = '#603342';
    ctx.font = 'italic 13px Georgia, serif';
    ctx.fillText(label, x, y);
  }

  const triangle = [[-0.96, -0.62], [0.98, -0.21], [0.06, 0.68]];
  const square = [[-0.42, -0.42], [0.42, -0.42], [0.42, 0.42], [-0.42, 0.42]];
  const squareInk = '#975c1c';

  function minkowski(ctx, width, height, t) {
    const p = viewport(width, height, 1.55, 1.22);
    let hull = triangle.map(([x, y], origin) => ({x, y, origin}));
    if (t > 0) {
      // For convex polygons the sum is the convex hull of their pairwise
      // vertex sums. Retain the triangle vertex to identify each edge's source.
      const sums = triangle.flatMap(([x, y], origin) =>
        square.map(([qx, qy]) => ({x: x + t * qx, y: y + t * qy, origin}))
      );
      sums.sort((a, b) => a.x - b.x || a.y - b.y);

      function halfHull(points) {
        const chain = [];
        for (const c of points) {
          while (chain.length >= 2) {
            const [a, b] = chain.slice(-2);
            const turn = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
            if (turn > 0) break;
            chain.pop();
          }
          chain.push(c);
        }
        chain.pop(); // The other chain starts at this endpoint.
        return chain;
      }
      hull = halfHull(sums).concat(halfHull(sums.slice().reverse()));
    }
    const screen = hull.map(({x, y}) => p(x, y));
    ctx.beginPath();
    screen.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();

    const [vx, vy] = triangle[1];
    if (t > 0) {
      const original = triangle.map(([x, y]) => p(x, y));
      stroke(ctx, [...original, original[0]], '#705748', 1.1, [5, 4]);
      const translated = square.map(([qx, qy]) => p(vx + t * qx, vy + t * qy));
      stroke(ctx, [...translated, translated[0]], squareInk, 1.25, [1, 3]);
    }
    hull.forEach((vertex, i) => {
      const j = (i + 1) % hull.length;
      const color = vertex.origin === hull[j].origin ? squareInk : ink;
      stroke(ctx, [screen[i], screen[j]], color, 2.6);
    });
    const [x, y] = p(vx, vy);
    dot(ctx, [x, y], ink, 2.4);
    mathLabel(ctx, 'x', x - 13, y - 6);
    mathLabel(ctx, 'K', ...p(-0.15, -0.15));
    return 't = ' + t.toFixed(2);
  }

  const figures = { steiner, schwarz, minkowski };

  function initialize() {
    for (const figure of document.querySelectorAll('.experiment[data-figure]')) {
      const draw = figures[figure.dataset.figure];
      const canvas = figure.querySelector('canvas');
      const range = figure.querySelector('input[type="range"]');
      const output = figure.querySelector('output');
      if (!draw || !canvas || !range || !output) continue;
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;

      const render = () => {
        const {width, height} = canvas.getBoundingClientRect();
        if (width < 28 || height < 20) return;
        const ratio = window.devicePixelRatio || 1;
        const pixelWidth = Math.round(width * ratio);
        const pixelHeight = Math.round(height * ratio);
        if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
        if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
        ctx.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
        ctx.clearRect(0, 0, width, height);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        grid(ctx, width, height);
        const t = (range.valueAsNumber - Number(range.min)) / (Number(range.max) - Number(range.min));
        const value = draw(ctx, width, height, t);
        if (output.value !== value) output.value = value;
      };
      range.addEventListener('input', render);
      if ('ResizeObserver' in window) new ResizeObserver(render).observe(canvas);
      window.addEventListener('resize', render, {passive: true});
      render();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, {once: true});
  else initialize();
})();
