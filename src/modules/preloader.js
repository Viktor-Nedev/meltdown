import { gsap } from 'gsap';

// A thermometer fills 0° → 100° while fonts, words and art load, then the panel melts away
// (it drips downward instead of lifting like a curtain).
export function runPreloader(ready, { minDuration = 1.5, reduced } = {}) {
  const el = document.querySelector('.preloader');
  if (!el) return ready;
  const count = el.querySelector('[data-count]');
  const mercury = el.querySelector('.preloader__mercury');
  document.body.classList.add('is-loading');

  if (reduced) {
    return ready.then(() => { el.remove(); document.body.classList.remove('is-loading'); });
  }

  const state = { p: 0 };
  const paint = () => {
    count.textContent = Math.round(state.p);
    mercury.style.transform = `scaleY(${state.p / 100})`;
  };
  const counter = gsap.to(state, { p: 88, duration: minDuration, ease: 'power1.inOut', onUpdate: paint });

  return Promise.all([ready, counter.then()]).then(() => new Promise((resolve) => {
    gsap.timeline({ onComplete: () => { el.remove(); resolve(); } })
      .to(state, { p: 100, duration: 0.35, ease: 'power2.out', onUpdate: paint })
      .to(el.children, { y: 30, opacity: 0, stagger: 0.05, duration: 0.35, ease: 'power2.in' })
      .to(el, { clipPath: 'polygon(0 0, 100% 0, 100% 62%, 85% 88%, 70% 55%, 55% 96%, 40% 64%, 25% 90%, 10% 58%, 0 74%)', duration: 0.45, ease: 'power2.in' }, '-=.05')
      .to(el, { clipPath: 'polygon(0 0, 100% 0, 100% 0%, 85% 0%, 70% 0%, 55% 0%, 40% 0%, 25% 0%, 10% 0%, 0 0%)', duration: 0.6, ease: 'power3.in' })
      .add(() => document.body.classList.remove('is-loading'), '-=.55');
  }));
}
