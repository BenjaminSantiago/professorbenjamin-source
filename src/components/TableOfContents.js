'use client';

import { useEffect, useRef, useState } from 'react';
import BackToTopButton from '@/components/BackToTopButton';

function getDocumentTop(element) {
  let top = 0;
  let currentElement = element;

  while (currentElement) {
    top += currentElement.offsetTop || 0;
    currentElement = currentElement.offsetParent;
  }

  return top;
}

function getStickyBoundary() {
  return document.querySelector('.content-page-breadcrumb-sticky')
    ?.getBoundingClientRect().bottom || 80;
}

export default function TableOfContents({ title }) {
  const [headings, setHeadings] = useState([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const active_index_ref = useRef(-2);
  const heading_tops_ref = useRef([]);

  useEffect(() => {
    const heading_nodes = Array.from(document.querySelectorAll('#content h2'));

    heading_nodes.forEach((heading, i) => {
      if (!heading.id) {
        heading.id = `section-${i}`;
      }
    });

    const publish__ACTIVEheading = (index) => {
      if (active_index_ref.current === index) return;

      active_index_ref.current = index;
      setActiveIndex(index);
    };

    let scroll_frame = null;
    let measure_frame = null;
    let heading_resize_observer = null;

    const highlightTOC = () => {
      scroll_frame = null;
      const document_boundary = window.scrollY + getStickyBoundary() + 8;
      let active_index = -1;

      heading_nodes.forEach((heading, index) => {
        if (heading_tops_ref.current[index] <= document_boundary) {
          active_index = index;
        }
      });

      publish__ACTIVEheading(active_index);
    };

    const measure__HEADINGtops = () => {
      measure_frame = null;
      heading_tops_ref.current = heading_nodes.map(getDocumentTop);
      highlightTOC();
    };

    const request__HIGHLIGHT = () => {
      if (scroll_frame === null) {
        scroll_frame = window.requestAnimationFrame(highlightTOC);
      }
    };

    const request__MEASURE = () => {
      if (measure_frame === null) {
        measure_frame = window.requestAnimationFrame(measure__HEADINGtops);
      }
    };

    window.addEventListener('scroll', request__HIGHLIGHT, { passive: true });
    window.addEventListener('resize', request__MEASURE);
    const markdown = document.querySelector('#content .markdown');
    if (markdown) {
      heading_resize_observer = new ResizeObserver(request__MEASURE);
      heading_resize_observer.observe(markdown);
    }
    const frame = window.requestAnimationFrame(() => {
      setHeadings(heading_nodes.map(heading => ({
        id   : heading.id,
        text : heading.textContent,
        level: Number(heading.tagName.slice(1)),
      })));
      measure__HEADINGtops();
    });

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', request__HIGHLIGHT);
      window.removeEventListener('resize', request__MEASURE);
      heading_resize_observer?.disconnect();
      if (scroll_frame !== null) window.cancelAnimationFrame(scroll_frame);
      if (measure_frame !== null) window.cancelAnimationFrame(measure_frame);
    };
  }, []);

  return (
    <div className="content-toc-sticky">
      <nav className="content-toc-nav" aria-label="On this page">
        <h2 className="content-toc-heading">{title}</h2>
        <ul className="content-toc-list">
          {headings.map((h, i) => (
            <li key={h.id}>
              <a
                href={`#${h.id}`}
                className={`content-toc-link content-toc-link-level-${h.level} ${i === activeIndex ? 'toc-link-active' : 'toc-link-idle'}`}
                onClick={(e) =>
                {
                e.preventDefault();

                const el = document.getElementById(h.id);
                if (!el) return;

                const top = Math.max(0, (heading_tops_ref.current[i] ?? getDocumentTop(el)) - getStickyBoundary() - 8);

                const reduce_motion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                window.scrollTo({ top, behavior: reduce_motion ? 'auto' : 'smooth' });
                active_index_ref.current = i;
                setActiveIndex(i);
                }}
              >
                {h.text}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <BackToTopButton />
    </div>
  );
}
