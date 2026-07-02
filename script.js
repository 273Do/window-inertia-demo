const isDesktopEnvironment = () => {
  const coarse =
    window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
  const touchPoints = navigator.maxTouchPoints > 0;
  const uaMobile = navigator.userAgentData
    ? navigator.userAgentData.mobile
    : /Mobi|Android/i.test(navigator.userAgent);
  const mobileSignals = [coarse, touchPoints, !!uaMobile].filter(
    Boolean,
  ).length;
  return mobileSignals < 2;
};

(() => {
  const renderer = createRenderer();

  if (!isDesktopEnvironment()) {
    renderer.showUnsupported();
    return;
  }

  renderer.showTracking();

  let threshold = renderer.getInitialThreshold();
  renderer.setThresholdLabel(threshold);
  renderer.onThresholdChange((value) => {
    threshold = value;
    renderer.setThresholdLabel(value);
  });

  const tracker = createMotionTracker();

  const tick = () => {
    if (!document.hidden) {
      const state = tracker.update(performance.now(), threshold);
      if (state) renderer.render(state, threshold);
    }
    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
})();
