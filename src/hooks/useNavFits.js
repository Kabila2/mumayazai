import { useLayoutEffect, useState } from 'react';

/**
 * Whether the platform nav's three groups (brand, links, tools) fit on one row.
 *
 * A width breakpoint cannot answer this on its own: the learner picks the font
 * (OpenDyslexic is much wider than Readex Pro) and the text size (up to 150%),
 * so the same 1440px screen can fit the row or not. This measures the groups'
 * natural widths — which do not depend on whether the nav is currently
 * stacked, so it never flips back and forth — and reports when they overflow.
 *
 * @param {React.RefObject<HTMLElement>} navRef the <nav>
 * @param {*} dep re-measure when this changes (e.g. whether the nav is shown)
 * @returns {boolean} true while everything fits on one row
 */
export default function useNavFits(navRef, dep) {
  const [fits, setFits] = useState(true);

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav || typeof ResizeObserver === 'undefined') return undefined;

    const measure = () => {
      const brand = nav.querySelector('.nav-brand');
      const links = nav.querySelector('.nav-links');
      const tools = nav.querySelector('.nav-user-tools');
      if (!brand || !links || !tools) return;

      const style = getComputedStyle(nav);
      const linkStyle = getComputedStyle(links);
      const gap = parseFloat(style.columnGap) || 0;
      const linkGap = parseFloat(linkStyle.columnGap) || 0;
      const padding = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);

      // Sum the children rather than the containers: when stacked, the brand
      // and the link row stretch to fill their row, which is not what they need.
      const contentWidth = (el, innerGap) => {
        const kids = Array.from(el.children);
        const elStyle = getComputedStyle(el);
        return kids.reduce((sum, kid) => sum + kid.getBoundingClientRect().width, 0)
          + innerGap * Math.max(0, kids.length - 1)
          + (parseFloat(elStyle.paddingLeft) || 0) + (parseFloat(elStyle.paddingRight) || 0);
      };
      const brandGap = parseFloat(getComputedStyle(brand).columnGap) || 0;

      const needed = contentWidth(brand, brandGap) + contentWidth(links, linkGap)
        + tools.getBoundingClientRect().width + gap * 2 + padding;

      // A few pixels of slack so sub-pixel rounding cannot cause a wobble.
      setFits(needed <= nav.clientWidth - 4);
    };

    const observer = new ResizeObserver(measure);
    observer.observe(nav);
    nav.querySelectorAll('.nav-brand, .nav-user-tools, .nav-links > *').forEach((el) => observer.observe(el));
    measure();
    return () => observer.disconnect();
  }, [navRef, dep]);

  return fits;
}
