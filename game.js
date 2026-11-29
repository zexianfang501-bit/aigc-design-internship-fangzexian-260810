(() => {
  const screens = new Map([...document.querySelectorAll('[data-screen]')].map(el => [el.dataset.screen, el]));
  const storyLines = [
    '暴风雨切断了雾海群岛的灯塔电路',
    '一艘夜航船正驶向暗礁',
    '你是一名见习点灯师',
    '需要在浓雾封锁航线前恢复灯塔供电'
  ];
  const history = ['home'];
  let transitionTimer = 0;
  const storyTimers = [];
  const sceneTimers = [];
  const knowledgeTimers = [];
  const tutorialTimers = [];

  const clearTimers = timers => {
    timers.forEach(clearTimeout);
    timers.length = 0;
  };

  function stopScreen(name) {
    if (name === 'story') clearTimers(storyTimers);
    if (name === 'scene') clearTimers(sceneTimers);
    if (name === 'knowledge') {
      clearTimers(knowledgeTimers);
      clearTimers(tutorialTimers);
    }
  }

  function prepareStory() {
    clearTimers(storyTimers);
    const story = screens.get('story');
    const copy = story.querySelector('[data-story-text]');
    story.classList.remove('ready');
    story.querySelectorAll('.lightning').forEach(el => el.classList.remove('flash'));
    copy.replaceChildren();

    storyLines.forEach(lineText => {
      const line = document.createElement('span');
      line.className = 'story-line';
      [...lineText].forEach(character => {
        const span = document.createElement('span');
        span.className = 'char';
        span.textContent = character;
        line.append(span);
      });
      copy.append(line);
    });
  }

  function activateStory() {
    clearTimers(storyTimers);
    const story = screens.get('story');
    const spans = [...story.querySelectorAll('.story-copy .char')];
    const firstLineCount = storyLines[0].length;
    const popDuration = 60;
    const interval = (2500 - popDuration) / Math.max(spans.length - 1, 1);

    spans.forEach((span, index) => {
      storyTimers.push(setTimeout(() => {
        story.querySelector('.story-copy .char.typing')?.classList.remove('typing');
        span.classList.add('pop', 'typing');
      }, index * interval));
    });

    const firstLineCompleteAt = (firstLineCount - 1) * interval + popDuration + 20;
    storyTimers.push(setTimeout(() => {
      story.querySelectorAll('.lightning').forEach(el => {
        void el.offsetWidth;
        el.classList.add('flash');
      });
    }, firstLineCompleteAt));

    storyTimers.push(setTimeout(() => {
      story.querySelector('.story-copy .char.typing')?.classList.remove('typing');
      story.classList.add('ready');
    }, 2500));
  }

  function prepareScene() {
    clearTimers(sceneTimers);
    const scene = screens.get('scene');
    scene.classList.remove('animating', 'blackout', 'ready');
    scene.classList.add('resetting');
    scene.querySelectorAll('.scene-lightning').forEach(el => el.classList.remove('flash'));
    void scene.offsetWidth;
  }

  function activateScene() {
    clearTimers(sceneTimers);
    const scene = screens.get('scene');
    scene.classList.remove('resetting');
    void scene.offsetWidth;
    scene.classList.add('animating');

    sceneTimers.push(setTimeout(() => {
      scene.querySelectorAll('.scene-lightning').forEach(el => {
        void el.offsetWidth;
        el.classList.add('flash');
      });
    }, 1450));
    sceneTimers.push(setTimeout(() => scene.classList.add('blackout'), 1900));
    sceneTimers.push(setTimeout(() => scene.classList.add('ready'), 2120));
  }

  function prepareKnowledge({ tutorial = false } = {}) {
    clearTimers(knowledgeTimers);
    clearTimers(tutorialTimers);
    const knowledge = screens.get('knowledge');
    knowledge.classList.remove('animating', 'ready', 'tutorial-mode', 'tutorial-ready');
    if (tutorial) knowledge.classList.add('tutorial-mode');
    knowledge.classList.add('resetting');
    knowledge.querySelectorAll('.knowledge-row').forEach(row => row.classList.remove('reveal'));
    knowledge.querySelectorAll('.material-card').forEach(card => card.classList.remove('selected'));
    void knowledge.offsetWidth;
  }

  function startTutorialLoops(delay = 0) {
    clearTimers(tutorialTimers);
    const knowledge = screens.get('knowledge');
    const cards = [...knowledge.querySelectorAll('.material-card')];
    let materialIndex = 0;

    const selectNextMaterial = () => {
      if (!knowledge.classList.contains('tutorial-mode')) return;
      cards.forEach((card, index) => card.classList.toggle('selected', index === materialIndex));
      materialIndex = (materialIndex + 1) % cards.length;
      tutorialTimers.push(setTimeout(selectNextMaterial, 480));
    };

    tutorialTimers.push(setTimeout(selectNextMaterial, delay));
    tutorialTimers.push(setTimeout(() => knowledge.classList.add('tutorial-ready'), delay + 2400));
  }

  function activateKnowledge({ tutorial = false } = {}) {
    clearTimers(knowledgeTimers);
    const knowledge = screens.get('knowledge');
    const rows = [...knowledge.querySelectorAll('.knowledge-row')];
    knowledge.classList.remove('resetting');
    void knowledge.offsetWidth;
    knowledge.classList.add('animating');
    if (tutorial) {
      rows.forEach(row => row.classList.add('reveal'));
      startTutorialLoops(300);
      return;
    }
    rows.forEach((row, index) => {
      knowledgeTimers.push(setTimeout(() => row.classList.add('reveal'), 720 + index * 420));
    });
    knowledgeTimers.push(setTimeout(() => knowledge.classList.add('ready'), 2600));
  }

  function enterTutorial({ push = true } = {}) {
    const knowledge = screens.get('knowledge');
    if (knowledge.classList.contains('tutorial-mode')) return;
    clearTimers(knowledgeTimers);
    knowledge.classList.remove('ready', 'tutorial-ready');
    knowledge.classList.add('tutorial-mode');
    if (push) history.push('tutorial');
    startTutorialLoops(300);
  }

  function exitTutorial() {
    const knowledge = screens.get('knowledge');
    clearTimers(tutorialTimers);
    knowledge.classList.remove('tutorial-mode', 'tutorial-ready');
    knowledge.querySelectorAll('.material-card').forEach(card => card.classList.remove('selected'));
    knowledgeTimers.push(setTimeout(() => knowledge.classList.add('ready'), 580));
  }

  function prepareScreen(name, options = {}) {
    if (name === 'story') prepareStory();
    if (name === 'scene') prepareScene();
    if (name === 'knowledge') prepareKnowledge({ tutorial: options.resumeTutorial });
  }

  function activateScreen(name, options = {}) {
    if (name === 'story') activateStory();
    if (name === 'scene') activateScene();
    if (name === 'knowledge') activateKnowledge({ tutorial: options.resumeTutorial });
  }

  function showScreen(name, { zoom = false, push = true, resumeTutorial = false } = {}) {
    const current = document.querySelector('.screen.is-active');
    const next = screens.get(name);
    if (!current || !next || current === next) return;

    if (current.dataset.screen === 'story' && name === 'scene') {
      clearTimeout(transitionTimer);
      stopScreen('story');
      prepareScene();
      next.classList.remove('leaving', 'zoom-leaving', 'entering', 'is-active');
      next.classList.add('continuity-under');
      current.classList.add('unmasking');
      void current.offsetWidth;

      transitionTimer = setTimeout(() => {
        current.classList.remove('is-active', 'unmasking');
        next.classList.remove('continuity-under');
        next.classList.add('is-active');
        if (push) history.push(name);
        activateScene();
      }, 720);
      return;
    }

    if (current.dataset.screen === 'scene' && name === 'knowledge') {
      clearTimeout(transitionTimer);
      stopScreen('scene');
      prepareKnowledge();
      current.classList.remove('is-active');
      current.classList.add('continuity-under');
      next.classList.remove('leaving', 'zoom-leaving', 'entering');
      next.classList.add('is-active');
      if (push) history.push(name);
      activateKnowledge();
      return;
    }

    if (current.dataset.screen === 'knowledge' && name === 'scene' && next.classList.contains('continuity-under')) {
      clearTimeout(transitionTimer);
      stopScreen('knowledge');
      current.classList.remove('is-active', 'leaving', 'zoom-leaving', 'entering');
      next.classList.remove('continuity-under');
      next.classList.add('is-active');
      return;
    }

    clearTimeout(transitionTimer);
    stopScreen(current.dataset.screen);
    prepareScreen(name, { resumeTutorial });

    current.classList.remove('is-active', 'entering');
    current.classList.add('leaving');
    if (zoom) current.classList.add('zoom-leaving');

    next.classList.remove('leaving', 'zoom-leaving', 'is-active');
    next.classList.add('entering');
    void next.offsetWidth;

    transitionTimer = setTimeout(() => {
      current.classList.remove('leaving', 'zoom-leaving');
      next.classList.remove('entering');
      next.classList.add('is-active');
      if (push) history.push(name);
      activateScreen(name, { resumeTutorial });
    }, zoom ? 590 : 620);
  }

  function goBack() {
    if (history.length <= 1) return;
    const current = document.querySelector('.screen.is-active');
    if (current?.dataset.screen === 'knowledge' && current.classList.contains('tutorial-mode')) {
      if (history[history.length - 1] === 'tutorial') history.pop();
      exitTutorial();
      return;
    }
    history.pop();
    const target = history[history.length - 1];
    if (target === 'tutorial') {
      showScreen('knowledge', { push: false, resumeTutorial: true });
      return;
    }
    showScreen(target, { push: false });
  }

  function resetGameToHome() {
    clearTimeout(transitionTimer);
    clearTimers(storyTimers);
    clearTimers(sceneTimers);
    clearTimers(knowledgeTimers);
    clearTimers(tutorialTimers);
    document.querySelectorAll('.screen').forEach(screen => screen.classList.remove('is-active', 'entering', 'leaving', 'zoom-leaving', 'continuity-under', 'unmasking'));
    const home = screens.get('home');
    home.classList.add('is-active');
    history.splice(0, history.length, 'home');
    prepareStory();
    prepareScene();
    prepareKnowledge();
  }

  prepareStory();
  prepareScene();
  prepareKnowledge();

  document.addEventListener('click', event => {
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (!action) return;
    if (action === 'play') showScreen('story', { zoom: true });
    if (action === 'to-scene') showScreen('scene');
    if (action === 'to-knowledge') showScreen('knowledge');
    if (action === 'knowledge-next') {
      const knowledge = screens.get('knowledge');
      if (!knowledge.classList.contains('tutorial-mode')) enterTutorial();
      else if (knowledge.classList.contains('tutorial-ready')) window.startFormalGame?.();
    }
    if (action === 'back') goBack();
  });

  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' || event.key === 'Backspace') goBack();
  });
  window.resetGameToHome = resetGameToHome;
})();
