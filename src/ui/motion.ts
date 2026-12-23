// Pauses the drawn figures and the city while nobody can see them: scrolled out of the window or
// behind a pop-up (review 2026-12-22 U21). They ran all the time and kept a phone's CPU busy.
// The CSS is in src/index.css: `.still` and `body:has(#modal.open)`.
const SEL = '.por, #city, .hcity, .tcity';

export function watchMotion(doc = document) {
  if (typeof IntersectionObserver === 'undefined') return;
  const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('still', !e.isIntersecting)), { rootMargin: '80px' });
  const seen = new Set<Element>();
  let due = false;
  const scan = () => {
    due = false;
    seen.forEach((e) => { if (!e.isConnected) { io.unobserve(e); seen.delete(e); } });
    doc.querySelectorAll(SEL).forEach((e) => { if (!seen.has(e)) { seen.add(e); io.observe(e); } });
  };
  scan();
  new MutationObserver(() => { if (!due) { due = true; setTimeout(scan, 200); } }).observe(doc.body, { childList: true, subtree: true });
}
