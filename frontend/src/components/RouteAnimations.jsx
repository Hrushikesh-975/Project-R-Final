import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

export default function RouteAnimations() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);

    const supportsIO = typeof window !== 'undefined' && 'IntersectionObserver' in window;

    const revealAll = () => {
      document
        .querySelectorAll('.fade-up:not(.visible), .reveal:not(.visible)')
        .forEach((el) => el.classList.add('visible'));
    };

    let observer = null;

    if (supportsIO) {
      observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('visible');
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.08, rootMargin: '0px 0px -30px 0px' }
      );
    } else {
      revealAll();
    }

    const observeAll = () => {
      if (!supportsIO) {
        revealAll();
        return;
      }
      document
        .querySelectorAll('.fade-up:not(.visible), .reveal:not(.visible)')
        .forEach((el) => observer.observe(el));
    };

    observeAll();

    // Lazy-loaded pages mount after this effect, so watch the DOM for new sections.
    const mutation = new MutationObserver(() => observeAll());
    mutation.observe(document.body, { childList: true, subtree: true });

    // Safety net: if IntersectionObserver somehow never fires on a visible page,
    // reveal everything so content can never stay permanently hidden.
    const safety = window.setTimeout(() => {
      if (document.visibilityState === 'visible') revealAll();
    }, 3000);

    return () => {
      if (observer) observer.disconnect();
      mutation.disconnect();
      window.clearTimeout(safety);
    };
  }, [pathname]);

  return null;
}
