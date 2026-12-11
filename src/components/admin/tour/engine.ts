'use client';
import type { Alignment, Side } from 'driver.js';

/**
 * One step of an admin guided tour.
 * `target` is a data-tour id; without it the popover shows centered on the page.
 * `body` is trusted HTML we write ourselves (Driver.js renders it as HTML).
 * `reveal` is the data-tour id of the control that makes `target` appear — the
 * "new" button that opens a modal, or a tab button that switches the view.
 */
export interface TourStep {
  target?: string;
  title: string;
  body: string;
  side?: Side;
  align?: Alignment;
  reveal?: string;
}

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const faDigits = (s: string) => s.replace(/\d/g, (d) => FA_DIGITS[Number(d)]);
const MODAL = '[data-admin-modal]';

function isVisible(el: Element) {
  if (el.getClientRects().length === 0) return false;
  const s = getComputedStyle(el);
  return s.visibility !== 'hidden' && s.opacity !== '0';
}
function findTarget(id: string): Element | null {
  for (const n of document.querySelectorAll(`[data-tour="${CSS.escape(id)}"]`)) if (isVisible(n)) return n;
  return null;
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function waitFor<T>(fn: () => T | null, timeout = 4000): Promise<T | null> {
  const end = performance.now() + timeout;
  for (;;) {
    const v = fn();
    if (v || performance.now() > end) return v;
    await sleep(50);
  }
}

let active: import('driver.js').Driver | null = null;

export async function runTour(steps: TourStep[]) {
  if (active?.isActive()) return;
  const { driver } = await import('driver.js');

  // Only steps whose target is reachable now — or will be after its reveal control is
  // clicked — take part in this tour. Everything else is skipped automatically.
  const plan = steps.filter((s) => !s.target || findTarget(s.target) || (s.reveal && findTarget(s.reveal)));
  if (!plan.length) return;

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const settle = reduce ? 80 : 320;
  const opened: Element[] = [];

  const closeModal = async (m: Element) => {
    if (!m.isConnected) return;
    const btn =
      m.querySelector<HTMLButtonElement>('button[aria-label="بستن"]') ??
      [...m.querySelectorAll<HTMLButtonElement>('button[type="button"]')].find((b) => b.textContent?.trim() === 'انصراف');
    btn?.click();
    await waitFor(() => (!(m as HTMLDialogElement).open ? true : null), 1200);
  };

  // Driver.js 1.14 mounts its overlay + popover inside a native <dialog> while a
  // step targets something in that dialog. Closing the dialog while Driver is
  // mid-highlight/moveTo destroys that layer and showPopover() throws on the
  // disconnected node. So modal-close transitions restart the tour instead of
  // moving to the next step: destroy (our own close handlers are suppressed
  // while restarting), close the modal, then drive() at the new index.
  let restarting = false;
  let drv: import('driver.js').Driver | null = null;
  const mount = () => {
    const d = driver({
      steps: plan.map((s) => ({
        element: s.target ? () => findTarget(s.target!) as Element : undefined, // lazy: modal/tab elements are built later
        popover: { title: s.title, description: s.body, side: s.side, align: s.align ?? 'start' },
      })),
      animate: !reduce,
      smoothScroll: !reduce,
      scrollIntoView: { block: 'center' },
      overlayColor: '#1f1c1a',
      overlayOpacity: 0.62,
      stagePadding: 6,
      stageRadius: 14,
      popoverOffset: 14,
      popoverClass: 'admin-tour',
      allowClose: true,
      overlayClickBehavior: 'none',
      disableActiveInteraction: true,
      allowKeyboardControl: false,
      focus: 'popover',
      showProgress: true,
      showButtons: ['next', 'previous', 'close'],
      progressText: '{{current}} از {{total}}',
      nextBtnText: 'بعدی',
      prevBtnText: 'قبلی',
      doneBtnText: 'پایان راهنما',
      closeBtnLabel: 'بستن راهنما',
      onNextClick: () => void go(1),
      onPrevClick: () => void go(-1),
      onDoneClick: () => {
        if (drv) drv.destroy();
      },
      onPopoverRender: (p) => {
        p.wrapper.setAttribute('dir', 'rtl');
        p.progress.textContent = faDigits(p.progress.textContent ?? '');
        p.closeButton.innerHTML =
          '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
      },
      onDestroyed: () => {
        if (restarting) return;
        removeEventListener('keydown', onKey, true);
        active = null;
        void (async () => {
          while (opened.length) await closeModal(opened.pop()!);
        })();
      },
    });
    drv = d;
    active = d;
    return d;
  };

  const prepare = async (i: number) => {
    const step = plan[i];
    if (!step.target || findTarget(step.target) || !step.reveal) return;
    const trigger = findTarget(step.reveal);
    if (!trigger) return;
    const before = new Set(document.querySelectorAll(MODAL));
    (trigger as HTMLElement).click();
    const el = await waitFor(() => findTarget(step.target!));
    const modal =
      el?.closest(MODAL) ??
      [...document.querySelectorAll(MODAL)].find((m) => (m as HTMLDialogElement).open && !before.has(m));
    if (modal && (modal as HTMLDialogElement).open && !opened.includes(modal)) opened.push(modal);
    if (el) await sleep(settle); // let the modal/tab animation finish
  };

  let busy = false;
  const go = async (d: number) => {
    if (busy || restarting) return;
    const cur = drv?.getActiveIndex();
    if (cur === undefined) return;
    const next = cur + d;
    if (next < 0) return;
    if (next >= plan.length) {
      drv?.destroy();
      return;
    }
    busy = true;
    try {
      const step = plan[next];
      const top = opened[opened.length - 1];
      const targetEl = step.target ? findTarget(step.target) : null;
      const staysInModal = !!top?.isConnected && !!targetEl && top.contains(targetEl);
      if (top && !staysInModal) {
        // Leaving the modal: closing it under a live Driver instance crashes
        // its in-dialog popover layer, so restart the tour at the new step.
        restarting = true;
        opened.pop();
        drv?.destroy();
        await closeModal(top);
        await prepare(next);
        const d2 = mount();
        restarting = false;
        d2.drive(next);
        return;
      }
      await prepare(next);
      drv?.moveTo(next);
    } finally {
      busy = false;
    }
  };

  // RTL keyboard: ← goes forward, → goes back. Driver.js defaults to the opposite.
  const onKey = (e: KeyboardEvent) => {
    if (!active?.isActive()) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      if ((e.target as HTMLElement | null)?.closest('input,textarea,select,[contenteditable="true"]')) return;
      e.preventDefault();
      void go(e.key === 'ArrowLeft' ? 1 : -1);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      drv?.destroy();
    }
  };

  addEventListener('keydown', onKey, true);
  await prepare(0);
  mount().drive(0);
}
