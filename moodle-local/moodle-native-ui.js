/* Keep Moodle's own account, notification and message controls above Focus.
 * Never clone, move, click, read or rewrite those controls. Moodle owns their
 * unread state, menus, focus handling and message drawer.
 */
(() => {
  'use strict';

  const NAVBARS = 'nav.navbar,header.navbar,[role="navigation"].navbar';
  const CONTROLS = '#usernavigation,#nav-notification-popover-container,[data-region="popover-region-messages"],[data-region="usermenu"],.usermenu';
  const TOP = '--mf-native-top';

  function attach({document = globalThis.document, window = globalThis.window, panel} = {}) {
    if (!document?.body || !window || !panel?.style) return () => {};
    const previousValue = panel.style.getPropertyValue(TOP);
    const previousPriority = panel.style.getPropertyPriority(TOP);
    const request = window.requestAnimationFrame.bind(window);
    const cancel = window.cancelAnimationFrame.bind(window);
    let disposed = false;
    let frame = null;
    let navbar = null;

    function viewportHeight() {
      const height = window.innerHeight || document.documentElement?.clientHeight;
      return Number.isFinite(height) && height > 0 ? height : Infinity;
    }

    function measuredNavbar() {
      for (const node of document.querySelectorAll(NAVBARS)) {
        if (node === panel || panel.contains(node) || !node.querySelector(CONTROLS)) continue;
        const style = window.getComputedStyle(node);
        // Unrecognised theme headers retain the existing "original Moodle"
        // escape hatch. Pinning or reparenting them could break their layout.
        if (!['fixed', 'sticky'].includes(style.position) || style.display === 'none' ||
            ['hidden', 'collapse'].includes(style.visibility) || !node.getClientRects().length) continue;
        const rect = node.getBoundingClientRect();
        if (![rect.top, rect.bottom, rect.width, rect.height].every(Number.isFinite) ||
            rect.width <= 0 || rect.height <= 0 || rect.bottom <= 0 || rect.top >= viewportHeight()) continue;
        return {node, top: Math.ceil(Math.min(viewportHeight(), Math.max(0, rect.bottom)))};
      }
      return {node: null, top: 0};
    }

    function refresh() {
      frame = null;
      if (disposed) return;
      const next = measuredNavbar();
      if (next.node !== navbar) {
        if (navbar) resizeObserver?.unobserve(navbar);
        navbar = next.node;
        if (navbar) resizeObserver?.observe(navbar);
      }
      const value = next.top + 'px';
      if (panel.style.getPropertyValue(TOP) !== value) panel.style.setProperty(TOP, value);
    }

    function schedule() {
      if (!disposed && frame === null) frame = request(refresh);
    }

    const resizeObserver = typeof window.ResizeObserver === 'function' ? new window.ResizeObserver(schedule) : null;
    const observer = typeof window.MutationObserver === 'function' ? new window.MutationObserver(records => {
      if (records.some(record => record.target !== panel && !panel.contains(record.target) && record.target?.id !== 'mf-toggle')) schedule();
    }) : null;
    observer?.observe(document.body, {subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style', 'hidden']});
    window.addEventListener('resize', schedule, {passive: true});
    window.addEventListener('scroll', schedule, {passive: true});
    window.visualViewport?.addEventListener('resize', schedule, {passive: true});
    window.visualViewport?.addEventListener('scroll', schedule, {passive: true});
    refresh();

    return function detach() {
      if (disposed) return;
      disposed = true;
      if (frame !== null) cancel(frame);
      frame = null;
      observer?.disconnect();
      resizeObserver?.disconnect();
      window.removeEventListener('resize', schedule);
      window.removeEventListener('scroll', schedule);
      window.visualViewport?.removeEventListener('resize', schedule);
      window.visualViewport?.removeEventListener('scroll', schedule);
      if (previousValue) panel.style.setProperty(TOP, previousValue, previousPriority);
      else panel.style.removeProperty(TOP);
      navbar = null;
    };
  }

  globalThis.MFNativeMoodleUI = Object.freeze({attach});
})();
