(() => {
  const game = document.querySelector('#game');
  if (!game) return;

  const layouts = {
    home: {
      backdrops: ['.home-patterns'],
      fixed: []
    },
    story: {
      backdrops: ['.scene-bg'],
      fixed: ['.story-darkness', '.back-button']
    },
    scene: {
      backdrops: ['.island-stack'],
      fixed: ['.back-button']
    },
    knowledge: {
      backdrops: ['.knowledge-scene'],
      fixed: ['.knowledge-shade', '.back-button']
    },
    'formal-game': {
      backdrops: ['.formal-scenery'],
      fixed: ['.formal-back', '.formal-restart', '.formal-lives', '.game-result', '.game-settlement']
    },
    placeholder: {
      backdrops: [],
      fixed: ['.back-button']
    }
  };

  Object.entries(layouts).forEach(([name, layout]) => {
    const screen = game.querySelector(`[data-screen="${name}"]`);
    if (!screen || screen.querySelector(':scope > .screen-canvas')) return;

    const backdropPlane = document.createElement('div');
    backdropPlane.className = 'screen-backdrop-plane';
    backdropPlane.setAttribute('aria-hidden', 'true');
    layout.backdrops.forEach(selector => {
      const node = screen.querySelector(`:scope > ${selector}`);
      if (node) backdropPlane.append(node);
    });

    const fixedNodes = new Set();
    layout.fixed.forEach(selector => {
      const node = screen.querySelector(`:scope > ${selector}`);
      if (node) fixedNodes.add(node);
    });

    const canvas = document.createElement('div');
    canvas.className = 'screen-canvas';
    [...screen.children].forEach(node => {
      if (node !== backdropPlane && !fixedNodes.has(node)) canvas.append(node);
    });

    if (backdropPlane.children.length) screen.prepend(backdropPlane);
    screen.append(canvas);

    const result = screen.querySelector(':scope > .game-result');
    if (result && !result.querySelector(':scope > .result-safe-canvas')) {
      const resultCanvas = document.createElement('div');
      resultCanvas.className = 'result-safe-canvas';
      [...result.children].forEach(node => resultCanvas.append(node));
      result.append(resultCanvas);
    }

    const settlement = screen.querySelector(':scope > .game-settlement');
    if (settlement && !settlement.querySelector(':scope > .settlement-safe-canvas')) {
      const settlementCanvas = document.createElement('div');
      settlementCanvas.className = 'settlement-safe-canvas';
      [...settlement.children].forEach(node => settlementCanvas.append(node));
      settlement.append(settlementCanvas);
    }
  });

  const syncHomeBackdrop = (width, height, safeScale) => {
    const plane = game.querySelector('.home > .screen-backdrop-plane');
    const patterns = [...game.querySelectorAll('.home .pattern')];
    if (!plane || !patterns.length) return;

    const planeRect = plane.getBoundingClientRect();
    const currentScale = planeRect.width / 1194 || safeScale;
    const boxes = patterns.map(node => node.getBoundingClientRect());
    const local = {
      left: Math.min(...boxes.map(box => (box.left - planeRect.left) / currentScale)),
      top: Math.min(...boxes.map(box => (box.top - planeRect.top) / currentScale)),
      right: Math.max(...boxes.map(box => (box.right - planeRect.left) / currentScale)),
      bottom: Math.max(...boxes.map(box => (box.bottom - planeRect.top) / currentScale))
    };
    const ratio = width / height;
    const baseRatio = 1194 / 834;
    const limitRatio = ratio < baseRatio ? 1 : 16 / 9;
    const progress = Math.min(1, Math.abs(ratio - baseRatio) / Math.abs(limitRatio - baseRatio));
    const symmetricWidth = 2 * Math.max(Math.abs(local.left - 597), Math.abs(local.right - 597));
    const symmetricHeight = 2 * Math.max(Math.abs(local.top - 417), Math.abs(local.bottom - 417));
    const fitScale = Math.min((width - 24) / symmetricWidth, (height - 24) / symmetricHeight);
    const expandedScale = Math.max(fitScale, safeScale * .72);
    const planeScale = safeScale + (Math.min(safeScale, expandedScale) - safeScale) * progress;

    plane.style.setProperty('--plane-scale', String(planeScale));
    plane.style.left = `${width / 2}px`;
    plane.style.top = `${height / 2}px`;
    const canvas = game.querySelector('.home > .screen-canvas');
    canvas?.style.setProperty('--home-scale', String(planeScale));
  };

  const syncStage = () => {
    const width = game.clientWidth;
    const height = game.clientHeight;
    const scale = Math.min(width / 1194, height / 834);
    game.style.setProperty('--safe-scale', String(scale));
    game.style.setProperty('--safe-width', `${1194 * scale}px`);
    game.style.setProperty('--safe-height', `${834 * scale}px`);
    game.dataset.aspectMode = width / height > 16 / 9 + 0.001
      ? 'wide-limit'
      : width / height < 1 - 0.001
        ? 'square-limit'
        : 'fluid';
    syncHomeBackdrop(width, height, scale);
  };

  const observer = new ResizeObserver(syncStage);
  observer.observe(game);
  window.addEventListener('resize', syncStage, { passive: true });
  syncStage();
})();
