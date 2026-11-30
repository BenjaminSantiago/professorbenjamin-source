'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  build__TYPERbitmap,
  fit__TYPERscale,
  render__TYPERcoverage,
  TYPER_WAVE_AMPLITUDE,
} from '@/lib/typerEngine.mjs';
import { pick__TYPERquote } from '@/lib/typerQuotes.mjs';

const FRAME_INTERVAL = 90;
const MAX_ANIMATED_SCALE = 6;
const RAMP = [
  { threshold: 0.9, character: '█' },
  { threshold: 0.7, character: '▓' },
  { threshold: 0.45, character: '▒' },
  { threshold: 0.2, character: '░' },
];
const TRAIL = [
  { threshold: 0.72, character: '○' },
  { threshold: 0.48, character: '•' },
  { threshold: 0.24, character: '∙' },
  { threshold: 0.09, character: '·' },
];

function get__SHADE(value) {
  return RAMP.find(({ threshold }) => value >= threshold)?.character ?? ' ';
}

function get__TRAIL(value) {
  return TRAIL.find(({ threshold }) => value >= threshold)?.character ?? ' ';
}

function ToggleButton({ active, children, onClick }) {
  return (
    <button
      type="button"
      className="typer-toggle"
      aria-pressed={active}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function ScaleControl({ axis, value, onChange }) {
  const label = `Starting ${axis} scale`;

  return (
    <label className="typer-control-cell typer-scale-cell">
      <span>{label}</span>
      <span className="typer-range-row">
        <input
          aria-label={label}
          type="range"
          min="0.25"
          max="4"
          step="0.05"
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
        />
        <output>{value.toFixed(2)}</output>
      </span>
    </label>
  );
}

function WaveControl({ label, value, min, max, step, display, onChange }) {
  return (
    <label className="typer-control-cell typer-wave-cell">
      <span>{label}</span>
      <span className="typer-range-row">
        <input aria-label={label} type="range" min={min} max={max} step={step} value={value}
          onChange={event => onChange(Number(event.target.value))} />
        <output>{display}</output>
      </span>
    </label>
  );
}

export default function TyperInterface({ initialQuote }) {
  const [text, setText] = useState(initialQuote.text);
  const [attribution, setAttribution] = useState(initialQuote.attribution);
  const [startX, setStartX] = useState(1.25);
  const [startY, setStartY] = useState(1.25);
  const [speed, setSpeed] = useState(0.3);
  const [animateX, setAnimateX] = useState(true);
  const [animateY, setAnimateY] = useState(true);
  const [wave, setWave] = useState(true);
  const [amplitude, setAmplitude] = useState(TYPER_WAVE_AMPLITUDE);
  const [frequency, setFrequency] = useState(3);
  const [angle, setAngle] = useState(0);
  const [showDebug, setShowDebug] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(true);
  const stageRef = useRef(null);
  const screenRef = useRef(null);
  const measureRef = useRef(null);
  const effectiveXRef = useRef(null);
  const effectiveYRef = useRef(null);
  const sourceRef = useRef(null);
  const outputRef = useRef(null);
  const lineCountRef = useRef(null);
  const cellMetricRef = useRef(null);
  const bitmap = useMemo(() => build__TYPERbitmap(text), [text]);

  useEffect(() => {
    stageRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    const screen = screenRef.current;
    const measurer = measureRef.current;
    if (!stage || !screen || !measurer) return undefined;

    let phase = 0;
    let timer = null;
    let trail = [];
    let previousFull = [];
    let lastWidth = 0;
    let lastHeight = 0;
    let reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleMotionChange = (event) => { reducedMotion = event.matches; };

    function ensure__TRAIL(width, height) {
      if (width === lastWidth && height === lastHeight) return;
      trail = Array.from({ length: height }, () => new Float32Array(width));
      previousFull = Array.from({ length: height }, () => new Uint8Array(width));
      lastWidth = width;
      lastHeight = height;
    }

    function get__AVAILABLEgrid() {
      const characterBounds = measurer.getBoundingClientRect();
      const stageBounds = stage.getBoundingClientRect();
      const characterWidth = Math.max(1, characterBounds.width / 10);
      const characterHeight = Math.max(1, characterBounds.height / 2);
      const gridLocked = Math.abs(characterWidth - 8) < 0.02
        && Math.abs(characterHeight - 16) < 0.02;

      stage.dataset.gridLocked = String(gridLocked);
      if (cellMetricRef.current) {
        cellMetricRef.current.textContent = `${characterWidth.toFixed(2)}×${characterHeight.toFixed(2)}`;
      }

      return {
        columns: Math.max(1, Math.floor(stageBounds.width / characterWidth) - 2),
        rows: Math.max(1, Math.floor(stageBounds.height / characterHeight) - 1),
      };
    }

    function draw__TYPER() {
      const available = get__AVAILABLEgrid();
      const fit = fit__TYPERscale({
        bitmap,
        requestedX: Number.POSITIVE_INFINITY,
        requestedY: Number.POSITIVE_INFINITY,
        availableColumns: available.columns,
        availableRows: available.rows,
        wave,
        amplitude,
        angle,
      });
      const motion = reducedMotion ? 0 : (Math.sin(phase) * 0.5) + 0.5;
      const xCeiling = Math.min(MAX_ANIMATED_SCALE, fit.maxX);
      const yCeiling = Math.min(MAX_ANIMATED_SCALE, fit.maxY);
      const requestedX = animateX
        ? startX + (motion * Math.max(0, xCeiling - startX))
        : startX;
      const requestedY = animateY
        ? startY + (motion * Math.max(0, yCeiling - startY))
        : startY;
      const fitted = fit__TYPERscale({
        bitmap,
        requestedX,
        requestedY,
        availableColumns: available.columns,
        availableRows: available.rows,
        wave,
        amplitude,
        angle,
      });
      const coverage = render__TYPERcoverage(bitmap, fitted.scaleX, fitted.scaleY, {
        wave,
        phase,
        amplitude,
        waves: frequency,
        angle,
      });
      const outputHeight = coverage.length;
      const outputWidth = coverage[0]?.length ?? 0;
      ensure__TRAIL(outputWidth, outputHeight);

      const rows = coverage.map((row, y) => {
        let result = '';
        for (let x = 0; x < row.length; x += 1) {
          trail[y][x] *= 0.8;
          if (previousFull[y][x]) trail[y][x] = 1;
          const shade = get__SHADE(row[x]);
          result += shade === ' ' ? get__TRAIL(trail[y][x]) : shade;
          previousFull[y][x] = row[x] >= 0.9 ? 1 : 0;
        }
        return result;
      });

      screen.textContent = rows.join('\n');
      if (effectiveXRef.current) effectiveXRef.current.textContent = fitted.scaleX.toFixed(2);
      if (effectiveYRef.current) effectiveYRef.current.textContent = fitted.scaleY.toFixed(2);
      if (sourceRef.current) sourceRef.current.textContent = `${bitmap[0]?.length ?? 0}×${bitmap.length}`;
      if (outputRef.current) outputRef.current.textContent = `${outputWidth}×${outputHeight}`;
      if (lineCountRef.current) lineCountRef.current.textContent = String(text.split('\n').length);

      if (!reducedMotion) phase += speed;
    }

    const observer = new ResizeObserver(draw__TYPER);
    observer.observe(stage);
    motionQuery.addEventListener('change', handleMotionChange);
    draw__TYPER();
    timer = window.setInterval(draw__TYPER, FRAME_INTERVAL);

    return () => {
      observer.disconnect();
      motionQuery.removeEventListener('change', handleMotionChange);
      if (timer) window.clearInterval(timer);
    };
  }, [amplitude, angle, animateX, animateY, bitmap, frequency, speed, startX, startY, text, wave]);

  function regenerate__QUOTE() {
    const quote = pick__TYPERquote(Math.random, text);
    setText(quote.text);
    setAttribution(quote.attribution);
    stageRef.current?.focus();
  }

  function edit__TEXT(update) {
    setText(update);
    setAttribution('');
  }

  function handle__STAGEkey(event) {
    if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;

    if (event.key === 'Backspace' || event.key === 'Delete') {
      event.preventDefault();
      edit__TEXT(text.slice(0, -1));
      return;
    }

    if (event.key === 'Escape' || event.key === 'Home') {
      event.preventDefault();
      edit__TEXT('');
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      edit__TEXT(`${text}\n`);
      return;
    }

    if (event.key.length === 1) {
      event.preventDefault();
      edit__TEXT(`${text}${event.key}`);
    }
  }

  function handle__STAGEpaste(event) {
    const pastedText = event.clipboardData.getData('text').replace(/\r/g, '');
    if (!pastedText) return;
    event.preventDefault();
    edit__TEXT(`${text}${pastedText}`);
  }

  function toggle__CONTROLS() {
    setControlsOpen((value) => !value);
    if (controlsOpen) window.requestAnimationFrame(() => stageRef.current?.focus());
  }

  return (
    <main className="typer-page">
      <section className="typer-control-drawer" aria-label="Typer controls">
        <button
          type="button"
          className="typer-drawer-toggle"
          aria-expanded={controlsOpen}
          aria-controls="typer-control-panel"
          onClick={toggle__CONTROLS}
        >
          <span>Controls</span>
          <span aria-hidden="true">{controlsOpen ? '▲' : '▼'}</span>
        </button>

        <div
          id="typer-control-panel"
          className={`typer-control-panel${controlsOpen ? ' is-open' : ''}`}
          inert={!controlsOpen}
        >
          <div className="typer-control-panel-inner">
            <div className="typer-controls">
              <ScaleControl axis="X" value={startX} onChange={setStartX} />
              <ScaleControl axis="Y" value={startY} onChange={setStartY} />
              <label className="typer-control-cell typer-scale-cell">
                <span>Speed</span>
                <span className="typer-range-row">
                  <input
                    aria-label="Animation speed"
                    type="range"
                    min="0.02"
                    max="1.5"
                    step="0.01"
                    value={speed}
                    onChange={(event) => setSpeed(Number(event.target.value))}
                  />
                  <output>{speed.toFixed(2)}</output>
                </span>
              </label>

              <WaveControl label="Wave amplitude" value={amplitude} min={0} max={0.5} step={0.01}
                display={`${Math.round(amplitude * 100)}%`} onChange={setAmplitude} />
              <WaveControl label="Wave frequency" value={frequency} min={0} max={12} step={0.25}
                display={frequency.toFixed(2)} onChange={setFrequency} />
              <WaveControl label="Wave angle" value={angle} min={-180} max={180} step={1}
                display={`${angle}°`} onChange={setAngle} />

              <div className="typer-button-grid">
                <ToggleButton active={animateX} onClick={() => setAnimateX((value) => !value)}>Animate X</ToggleButton>
                <ToggleButton active={animateY} onClick={() => setAnimateY((value) => !value)}>Animate Y</ToggleButton>
                <ToggleButton active={wave} onClick={() => setWave((value) => !value)}>Wave</ToggleButton>
                <ToggleButton active={showDebug} onClick={() => setShowDebug((value) => !value)}>
                  {showDebug ? 'Hide Debug' : 'Show Debug'}
                </ToggleButton>
                <button type="button" className="typer-quote-button" onClick={regenerate__QUOTE}>New Quote</button>
              </div>

              <div className="typer-debug-grid" hidden={!showDebug} aria-label="Typer debug information">
                <span><b>Effective X</b><output ref={effectiveXRef}>0.00</output></span>
                <span><b>Effective Y</b><output ref={effectiveYRef}>0.00</output></span>
                <span><b>Source Grid</b><output ref={sourceRef}>0×0</output></span>
                <span><b>Output Grid</b><output ref={outputRef}>0×0</output></span>
                <span><b>Lines</b><output ref={lineCountRef}>0</output></span>
                <span><b>Grid Cell</b><output ref={cellMetricRef}>8.00×16.00</output></span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        ref={stageRef}
        className="typer-stage"
        aria-label="Animated text output. Type to edit. Enter adds a line. Escape or Home clears the text."
        tabIndex="0"
        onKeyDown={handle__STAGEkey}
        onPaste={handle__STAGEpaste}
      >
        <pre ref={screenRef} className="typer-screen" aria-hidden="true" />
      </section>

      {attribution && (
        <footer className="typer-attribution">
          <span>Attribution</span>
          <cite>{attribution}</cite>
        </footer>
      )}
      <pre ref={measureRef} className="typer-measure" aria-hidden="true">MMMMMMMMMM{`\n`}MMMMMMMMMM</pre>
    </main>
  );
}
