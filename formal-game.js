(() => {
  const screen = document.querySelector('[data-screen="formal-game"]');
  const tutorial = document.querySelector('[data-screen="knowledge"]');
  if (!screen || !tutorial) return;

  const circuit = screen.querySelector('.formal-circuit');
  const wireSvg = screen.querySelector('.formal-wires');
  const wireDefs = wireSvg.querySelector('defs');
  const savedWires = wireSvg.querySelector('.saved-wires');
  const dragWire = wireSvg.querySelector('.drag-wire');
  const result = screen.querySelector('.game-result');
  const timeCopy = screen.querySelector('[data-game-time]');
  const taskCopy = screen.querySelector('[data-game-task]');
  const progressCopy = screen.querySelector('[data-game-progress]');
  const successCopy = screen.querySelector('[data-success-copy]');
  const failureCopy = screen.querySelector('[data-failure-copy]');
  const timeoutCopy = screen.querySelector('[data-timeout-copy]');
  const settlement = screen.querySelector('.game-settlement');
  const settlementTime = settlement.querySelector('[data-settlement-time]');
  const speechCopy = screen.querySelector('.formal-speech span');
  const materialButtons = [...screen.querySelectorAll('[data-material]')];
  const hearts = [...screen.querySelectorAll('.formal-heart')];
  const timers = [];
  const connections = [];
  const conductingMaterials = new Set(['copper', 'iron', 'graphite']);
  let round = 1;
  let lives = 3;
  let selectedMaterial = null;
  let timerFrame = 0;
  let materialHintTimer = 0;
  let attemptStartedAt = 0;
  let transitionTimer = 0;
  let resultTimer = 0;
  let dragState = null;
  let wireSerial = 0;
  let playing = false;
  let resolving = false;
  let gameStartedAt = 0;
  const violationReasons = new Set();

  const svgNode = name => document.createElementNS('http://www.w3.org/2000/svg', name);
  const canonicalEdge = (a, b) => [a, b].sort().join('|');
  const clearTimers = () => {
    timers.forEach(clearTimeout);
    timers.length = 0;
    clearTimeout(resultTimer);
    clearTimeout(transitionTimer);
    clearTimeout(materialHintTimer);
    materialHintTimer = 0;
    screen.classList.remove('material-hinting');
    cancelAnimationFrame(timerFrame);
  };

  function stopMaterialHint() {
    clearTimeout(materialHintTimer);
    materialHintTimer = 0;
    screen.classList.remove('material-hinting');
  }

  function scheduleMaterialHint() {
    stopMaterialHint();
    materialHintTimer = setTimeout(() => {
      materialHintTimer = 0;
      if (playing && !resolving && !selectedMaterial) screen.classList.add('material-hinting');
    }, 1000);
  }

  function terminalById(id) {
    return circuit.querySelector(`[data-terminal="${id}"]`);
  }

  function terminalPoint(terminal) {
    const boardRect = circuit.getBoundingClientRect();
    const rect = terminal.getBoundingClientRect();
    return {
      x: ((rect.left + rect.width / 2 - boardRect.left) / boardRect.width) * 763,
      y: ((rect.top + rect.height / 2 - boardRect.top) / boardRect.height) * 416,
      side: terminal.classList.contains('top') ? 'top' : 'bottom',
      polarity: terminal.dataset.polarity,
      component: terminal.dataset.component
    };
  }

  function pointerPoint(event) {
    const rect = circuit.getBoundingClientRect();
    return {
      x: Math.max(-40, Math.min(803, ((event.clientX - rect.left) / rect.width) * 763)),
      y: Math.max(-40, Math.min(456, ((event.clientY - rect.top) / rect.height) * 416))
    };
  }

  function roundedOrthogonalPath(points, radius = 15) {
    const usable = points.filter((point, index) => index === 0 || point.x !== points[index - 1].x || point.y !== points[index - 1].y);
    if (usable.length < 2) return '';
    let path = `M ${usable[0].x} ${usable[0].y}`;
    for (let index = 1; index < usable.length - 1; index += 1) {
      const previous = usable[index - 1];
      const corner = usable[index];
      const next = usable[index + 1];
      const incomingLength = Math.hypot(corner.x - previous.x, corner.y - previous.y);
      const outgoingLength = Math.hypot(next.x - corner.x, next.y - corner.y);
      const cornerRadius = Math.min(radius, incomingLength / 2, outgoingLength / 2);
      const before = {
        x: corner.x - ((corner.x - previous.x) / incomingLength) * cornerRadius,
        y: corner.y - ((corner.y - previous.y) / incomingLength) * cornerRadius
      };
      const after = {
        x: corner.x + ((next.x - corner.x) / outgoingLength) * cornerRadius,
        y: corner.y + ((next.y - corner.y) / outgoingLength) * cornerRadius
      };
      path += ` L ${before.x} ${before.y} Q ${corner.x} ${corner.y} ${after.x} ${after.y}`;
    }
    const last = usable[usable.length - 1];
    return `${path} L ${last.x} ${last.y}`;
  }

  function orthogonalPath(start, end, target = null) {
    if (!target) {
      const stub = start.y + (start.side === 'top' ? -38 : 38);
      return roundedOrthogonalPath([start, { x: start.x, y: stub }, { x: end.x, y: stub }, end]);
    }
    if (start.side === target.side) {
      const adjacentPair = Math.abs(start.x - target.x) <= 180;
      const clearance = adjacentPair ? 30 : 68;
      const routeY = start.side === 'top'
        ? Math.min(start.y, target.y) - clearance
        : Math.max(start.y, target.y) + clearance;
      return roundedOrthogonalPath([start, { x: start.x, y: routeY }, { x: end.x, y: routeY }, end]);
    }
    const routeX = Math.max(start.x, end.x) + 74;
    const startY = start.y + (start.side === 'top' ? -58 : 58);
    const endY = end.y + (target.side === 'top' ? -58 : 58);
    return roundedOrthogonalPath([
      start,
      { x: start.x, y: startY },
      { x: routeX, y: startY },
      { x: routeX, y: endY },
      { x: end.x, y: endY },
      end
    ]);
  }

  function addGradient(id, start, end, sourcePolarity, targetPolarity = null) {
    const gradient = svgNode('linearGradient');
    gradient.id = id;
    gradient.setAttribute('gradientUnits', 'userSpaceOnUse');
    gradient.setAttribute('x1', start.x);
    gradient.setAttribute('y1', start.y);
    gradient.setAttribute('x2', end.x);
    gradient.setAttribute('y2', end.y);
    const first = svgNode('stop');
    const second = svgNode('stop');
    const firstBright = sourcePolarity === 'positive';
    first.setAttribute('offset', '0');
    first.setAttribute('stop-color', firstBright ? '#1DE8FF' : '#3F82D7');
    second.setAttribute('offset', '1');
    second.setAttribute('stop-color', targetPolarity === 'positive' ? '#1DE8FF' : '#3F82D7');
    gradient.append(first, second);
    wireDefs.append(gradient);
    return gradient;
  }

  function resetActiveGradient(start, end, polarity) {
    wireDefs.querySelector('#active-wire-gradient')?.remove();
    addGradient('active-wire-gradient', start, end, polarity, polarity === 'positive' ? 'negative' : 'positive');
  }

  function updateTerminalStates() {
    circuit.querySelectorAll('.game-terminal').forEach(terminal => {
      terminal.classList.toggle('connected', connections.some(connection => connection.a === terminal.dataset.terminal || connection.b === terminal.dataset.terminal));
      terminal.classList.remove('dragging');
    });
    if (dragState) dragState.source.classList.add('dragging');
  }

  function removeConnection(connection) {
    const index = connections.indexOf(connection);
    if (index >= 0) connections.splice(index, 1);
    connection.path.remove();
    wireDefs.querySelector(`#${connection.gradientId}`)?.remove();
    updateTerminalStates();
  }

  function clearConnections() {
    connections.splice(0).forEach(connection => {
      connection.path.remove();
      wireDefs.querySelector(`#${connection.gradientId}`)?.remove();
    });
    dragWire.setAttribute('d', '');
    dragState = null;
    updateTerminalStates();
  }

  function renderHearts() {
    hearts.forEach((heart, index) => heart.classList.toggle('lost', index >= lives));
    screen.querySelector('.formal-lives').setAttribute('aria-label', `剩余${lives}次机会`);
  }

  function selectMaterial(material) {
    if (!playing || resolving) return;
    stopMaterialHint();
    selectedMaterial = material;
    materialButtons.forEach(button => button.classList.toggle('selected', button.dataset.material === material));
    screen.classList.remove('awaiting-material');
    speechCopy.innerHTML = '暴风雨<strong>切断</strong>了电路<br />灯塔无法亮起';
    evaluateCircuit();
  }

  function setResult(kind, copy) {
    result.className = `game-result visible ${kind}`;
    if (kind === 'success') successCopy.textContent = copy;
    if (kind === 'failure') failureCopy.textContent = copy;
    if (kind === 'timeout') timeoutCopy.textContent = copy;
  }

  function hideResult() {
    result.className = 'game-result';
  }

  function resetSettlement() {
    settlement.className = 'game-settlement';
    settlement.setAttribute('aria-hidden', 'true');
    settlement.querySelectorAll('.settlement-review li').forEach(row => row.classList.remove('violated'));
    screen.classList.remove('settlement-mode');
  }

  function formatElapsed(milliseconds) {
    const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
    return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  }

  function enterSettlement(kind) {
    stopMaterialHint();
    stopClock();
    hideResult();
    playing = false;
    resolving = true;
    screen.classList.add('settlement-mode');
    settlement.className = `game-settlement active ${kind}`;
    settlement.setAttribute('aria-hidden', 'false');
    settlementTime.textContent = formatElapsed(performance.now() - gameStartedAt);
    settlement.querySelectorAll('.settlement-review li').forEach(row => {
      row.classList.toggle('violated', kind === 'failure' && violationReasons.has(row.dataset.rule));
    });
    timers.push(setTimeout(() => settlement.classList.add('ready'), 2600));
  }

  function stopClock() {
    cancelAnimationFrame(timerFrame);
    timerFrame = 0;
  }

  function tick(now) {
    if (!playing || resolving) return;
    const elapsed = now - attemptStartedAt;
    const remaining = Math.max(0, 30 - elapsed / 1000);
    timeCopy.textContent = `00:${String(Math.ceil(remaining)).padStart(2, '0')}`;
    screen.style.setProperty('--game-progress', Math.min(1, elapsed / 30000).toFixed(4));
    if (elapsed >= 30000) {
      failAttempt('timeout');
      return;
    }
    timerFrame = requestAnimationFrame(tick);
  }

  function beginAttempt() {
    stopClock();
    stopMaterialHint();
    resolving = false;
    playing = true;
    selectedMaterial = null;
    materialButtons.forEach(button => button.classList.remove('selected'));
    clearConnections();
    hideResult();
    resetSettlement();
    screen.classList.remove('energized');
    screen.classList.add('awaiting-material');
    screen.style.setProperty('--game-progress', '0');
    timeCopy.textContent = '00:30';
    speechCopy.textContent = '请选择合适的导电材料';
    attemptStartedAt = performance.now();
    scheduleMaterialHint();
    timerFrame = requestAnimationFrame(tick);
  }

  function prepareRound(nextRound, start = true) {
    round = nextRound;
    lives = 3;
    circuit.dataset.round = String(round);
    taskCopy.textContent = round === 1 ? '0/2' : '1/2';
    progressCopy.style.width = round === 1 ? '14px' : '78px';
    renderHearts();
    if (start) beginAttempt();
  }

  const failureReasons = {
    timeout: '你已超出操作时限，夜航船撞上了暗礁',
    short: '电池正负极被导线直接相连会造成短路。',
    material: '铜线、铁线、石墨可以导电；塑料、橡胶、木头通常不导电',
    wiring: '连接方式错误，电路没有形成正确的闭合通路。'
  };

  function failAttempt(reason) {
    if (!playing || resolving) return;
    resolving = true;
    stopMaterialHint();
    stopClock();
    violationReasons.add(reason === 'timeout' ? 'wiring' : reason);
    lives = Math.max(0, lives - 1);
    renderHearts();
    const resultKind = reason === 'timeout' ? 'timeout' : 'failure';
    setResult(resultKind, failureReasons[reason]);
    resultTimer = setTimeout(() => {
      if (lives > 0) beginAttempt();
      else enterSettlement('failure');
    }, 2000);
  }

  function winRound() {
    if (!playing || resolving) return;
    resolving = true;
    stopMaterialHint();
    stopClock();
    screen.classList.add('energized');
    resultTimer = setTimeout(() => {
      if (round === 1) {
        setResult('success', '成功连接电路！即将进入第二回合');
        resultTimer = setTimeout(() => prepareRound(2), 3000);
      } else {
        taskCopy.textContent = '2/2';
        progressCopy.style.width = '142px';
        enterSettlement('success');
      }
    }, 1500);
  }

  function connectionDetails(connection) {
    const a = terminalById(connection.a);
    const b = terminalById(connection.b);
    return {
      oppositePolarity: a.dataset.polarity !== b.dataset.polarity,
      componentPair: canonicalEdge(a.dataset.component, b.dataset.component)
    };
  }

  function isValidTopology() {
    const requiredPairs = round === 1
      ? [canonicalEdge('battery1', 'bulb'), canonicalEdge('battery1', 'bulb')]
      : [
          canonicalEdge('battery1', 'battery2'),
          canonicalEdge('battery1', 'bulb'),
          canonicalEdge('battery2', 'bulb')
        ];
    const details = connections.map(connectionDetails);
    if (!details.every(detail => detail.oppositePolarity)) return false;
    const actualPairs = details.map(detail => detail.componentPair).sort();
    return actualPairs.every((pair, index) => pair === requiredPairs.sort()[index]);
  }

  function evaluateCircuit() {
    if (resolving) return;
    const expectedCount = round === 1 ? 2 : 3;
    if (connections.length < expectedCount) return;
    if (!isValidTopology()) {
      failAttempt('wiring');
      return;
    }
    if (!conductingMaterials.has(selectedMaterial)) {
      failAttempt('material');
      return;
    }
    winRound();
  }

  function saveWire(source, target) {
    const sourcePoint = terminalPoint(source);
    const targetPoint = terminalPoint(target);
    const gradientId = `game-wire-gradient-${++wireSerial}`;
    addGradient(gradientId, sourcePoint, targetPoint, source.dataset.polarity, target.dataset.polarity);
    const path = svgNode('path');
    path.setAttribute('d', orthogonalPath(sourcePoint, targetPoint, targetPoint));
    path.setAttribute('stroke', `url(#${gradientId})`);
    savedWires.append(path);
    connections.push({ a: source.dataset.terminal, b: target.dataset.terminal, path, gradientId });
    updateTerminalStates();
    evaluateCircuit();
  }

  function isDirectBatteryShort(source, target) {
    return source.dataset.component.startsWith('battery') &&
      source.dataset.component === target.dataset.component &&
      source.dataset.polarity !== target.dataset.polarity;
  }

  function beginWireDrag(event) {
    if (!playing || resolving || !selectedMaterial || event.button !== 0) return;
    const pressed = event.currentTarget;
    let source = pressed;
    const existing = connections.find(connection => connection.a === pressed.dataset.terminal || connection.b === pressed.dataset.terminal);
    if (existing) {
      const anchorId = existing.a === pressed.dataset.terminal ? existing.b : existing.a;
      removeConnection(existing);
      source = terminalById(anchorId);
    }
    dragState = { source, capture: pressed, pointerId: event.pointerId };
    pressed.setPointerCapture?.(event.pointerId);
    updateTerminalStates();
    const start = terminalPoint(source);
    const end = pointerPoint(event);
    resetActiveGradient(start, end, source.dataset.polarity);
    dragWire.setAttribute('d', orthogonalPath(start, end));
    event.preventDefault();
  }

  function moveWire(event) {
    if (!dragState || event.pointerId !== dragState.pointerId) return;
    const start = terminalPoint(dragState.source);
    const end = pointerPoint(event);
    resetActiveGradient(start, end, dragState.source.dataset.polarity);
    dragWire.setAttribute('d', orthogonalPath(start, end));
  }

  function endWire(event) {
    if (!dragState || event.pointerId !== dragState.pointerId) return;
    const { source, capture } = dragState;
    capture.releasePointerCapture?.(event.pointerId);
    dragState = null;
    dragWire.setAttribute('d', '');
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest?.('.game-terminal');
    updateTerminalStates();
    if (!target || !circuit.contains(target) || target === source) return;
    const occupied = connections.some(connection => connection.a === target.dataset.terminal || connection.b === target.dataset.terminal);
    if (occupied) return;
    if (isDirectBatteryShort(source, target)) {
      failAttempt('short');
      return;
    }
    saveWire(source, target);
  }

  function startFormalGame() {
    clearTimers();
    resetSettlement();
    violationReasons.clear();
    gameStartedAt = performance.now();
    prepareRound(1, false);
    screen.classList.remove('is-active');
    screen.classList.add('game-entering');
    tutorial.classList.add('formal-departing');
    void screen.offsetWidth;
    transitionTimer = setTimeout(() => {
      tutorial.classList.remove('is-active', 'formal-departing');
      screen.classList.remove('game-entering');
      screen.classList.add('is-active');
      beginAttempt();
    }, 1950);
  }

  function returnToTutorial() {
    clearTimers();
    playing = false;
    resolving = false;
    clearConnections();
    hideResult();
    resetSettlement();
    screen.classList.remove('is-active', 'game-entering', 'energized', 'awaiting-material');
    tutorial.classList.remove('formal-departing');
    tutorial.classList.add('is-active');
  }

  materialButtons.forEach(button => button.addEventListener('click', () => selectMaterial(button.dataset.material)));
  circuit.querySelectorAll('.game-terminal').forEach(terminal => terminal.addEventListener('pointerdown', beginWireDrag));
  window.addEventListener('pointermove', moveWire);
  window.addEventListener('pointerup', endWire);
  screen.addEventListener('click', event => {
    const action = event.target.closest('[data-game-action]')?.dataset.gameAction;
    if (action === 'restart' && playing && !resolving) beginAttempt();
    if (action === 'back') returnToTutorial();
    const settlementAction = event.target.closest('[data-settlement-action]')?.dataset.settlementAction;
    if (settlementAction === 'replay') {
      clearTimers();
      violationReasons.clear();
      gameStartedAt = performance.now();
      resetSettlement();
      prepareRound(1);
    }
    if (settlementAction === 'home') {
      clearTimers();
      playing = false;
      resolving = false;
      clearConnections();
      hideResult();
      resetSettlement();
      screen.classList.remove('is-active', 'game-entering', 'energized', 'awaiting-material');
      tutorial.classList.remove('is-active', 'formal-departing');
      window.resetGameToHome?.();
    }
  });
  document.addEventListener('keydown', event => {
    if (!screen.classList.contains('is-active') && !screen.classList.contains('game-entering')) return;
    if (event.key !== 'Escape' && event.key !== 'Backspace') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    returnToTutorial();
  }, true);

  window.startFormalGame = startFormalGame;
  window.__formalGameDebug = {
    start: startFormalGame,
    fail: failAttempt,
    win: winRound,
    round: value => prepareRound(value),
    settlement: kind => enterSettlement(kind),
    snapshot: () => ({ round, lives, selectedMaterial, connections: connections.map(({ a, b }) => [a, b]), playing, resolving, violations: [...violationReasons] })
  };
})();
