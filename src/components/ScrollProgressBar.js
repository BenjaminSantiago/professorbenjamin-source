'use client';

import { useEffect, useRef } from 'react';

export default function ScrollProgressBar() {
  const barRef = useRef(null);
  const progressTarget = useRef(0);
  const progressCurrent = useRef(0);

  useEffect(() => {
    function updateTarget() {
      const scrollTop = window.scrollY;
      const docHeight = document.body.scrollHeight - window.innerHeight;
      progressTarget.current = docHeight > 0
        ? Math.min(100, (scrollTop / docHeight) * 100)
        : 100;
    }

    function animate() {
      const diff = progressTarget.current - progressCurrent.current;
      const distance = Math.abs(diff);
      const catchup = Math.min(0.62, 0.04 + (Math.pow(distance / 100, 1.8) * 1.8));
      let step = diff * catchup;
      if (Math.abs(step) > Math.abs(diff)) step = diff;
      progressCurrent.current += step;
      if (barRef.current) {
        barRef.current.style.width = `${progressCurrent.current}%`;
      }
      requestAnimationFrame(animate);
    }

    window.addEventListener('scroll', updateTarget);
    window.addEventListener('resize', updateTarget);
    updateTarget();
    animate();

    return () => {
      window.removeEventListener('scroll', updateTarget);
      window.removeEventListener('resize', updateTarget);
    };
  }, []);

  return (
    <div
      ref={barRef}
      className="scroll-progress-bar fixed top-0 left-0 h-1 z-50"
    />
  );
}
