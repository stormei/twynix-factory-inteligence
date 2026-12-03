/** Browser history and draft protection for this prototype. No application router changes. */
export function createNavigation({ current, dirty, confirm, changed }) {
  let hash = current(),
    index = 0,
    restoring = false;
  history.replaceState({ studyIndex: index }, '', hash);
  function accept(next, nextIndex) {
    hash = next;
    index = nextIndex;
    changed(next);
  }
  function go(next, { replace = false } = {}) {
    if (next === hash) return;
    const move = () => {
      if (replace) history.replaceState({ studyIndex: index }, '', next);
      else history.pushState({ studyIndex: ++index }, '', next);
      accept(next, index);
    };
    if (dirty()) confirm(move);
    else move();
  }
  window.addEventListener('popstate', (event) => {
    if (restoring) {
      restoring = false;
      return;
    }
    const next = location.hash || '#/monitor',
      target = event.state?.studyIndex;
    if (typeof target !== 'number') {
      go(next, { replace: true });
      return;
    }
    const delta = target - index;
    if (dirty() && delta) {
      restoring = true;
      history.go(-delta);
      confirm(() => {
        history.go(delta);
      });
    } else accept(next, target);
  });
  window.addEventListener('beforeunload', (event) => {
    if (dirty()) {
      event.preventDefault();
      event.returnValue = '';
    }
  });
  return {
    go,
    replace(next) {
      go(next, { replace: true });
    },
    refresh() {
      changed(hash);
    },
  };
}
