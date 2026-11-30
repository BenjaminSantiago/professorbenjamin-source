const GLYPH_HEIGHT = 8;
export const TYPER_GAP_COLUMNS = 2;
export const TYPER_GAP_ROWS = 2;
export const TYPER_WAVE_AMPLITUDE = 0.08;
// The terminal grid is 8px wide by 16px tall; measure wave directions in physical space.
const CELL_ASPECT = 0.5;

function waveDirection(angle) {
  const radians = (Number.isFinite(angle) ? angle : 0) * Math.PI / 180;
  const clean = value => Math.abs(value) < 1e-10 ? 0 : value;
  return { cosine: clean(Math.cos(radians)), sine: clean(Math.sin(radians)) };
}

function waveAmplitude(amplitude) {
  return Number.isFinite(amplitude) ? Math.max(0, Math.min(1, amplitude)) : TYPER_WAVE_AMPLITUDE;
}

const GLYPHS = {
  ' ': ['    ', '    ', '    ', '    ', '    ', '    ', '    ', '    '],
  '0': [' ###### ', '#     ##', '#    # #', '#   #  #', '#  #   #', '# #    #', '##     #', ' ###### '],
  '1': ['    #   ', '  ###   ', '    #   ', '    #   ', '    #   ', '    #   ', '    #   ', '########'],
  '2': [' ###### ', '#      #', '       #', '     ## ', '   ##   ', ' ##     ', '#       ', '########'],
  '3': ['########', '       #', '      # ', '   ###  ', '      # ', '#      #', '#      #', ' ###### '],
  '4': ['#    #  ', '#    #  ', '#    #  ', '########', '     #  ', '     #  ', '     #  ', '     #  '],
  '5': ['########', '#       ', '#       ', '####### ', '       #', '#      #', '#      #', ' ###### '],
  '6': [' ###### ', '#       ', '#       ', '####### ', '#      #', '#      #', '#      #', ' ###### '],
  '7': ['########', '       #', '      # ', '     #  ', '    #   ', '   #    ', '  #     ', '  #     '],
  '8': ['  ####  ', ' #    # ', ' #    # ', '  ####  ', ' #    # ', '#      #', ' #    # ', '  ####  '],
  '9': [' ###### ', '#      #', '#      #', '#      #', ' #######', '       #', '#      #', ' ###### '],
  A: ['######  ', '#    ## ', '#     ##', '#      #', '########', '#      #', '#      #', '#      #'],
  B: ['####### ', '#      #', '#      #', '####### ', '#      #', '#      #', '#      #', '####### '],
  C: [' ###### ', '##     #', '##     #', '##      ', '##      ', '##     #', '##     #', ' ###### '],
  D: ['######  ', '#    ## ', '#     ##', '#      #', '#      #', '#      #', '#      #', '####### '],
  E: ['########', '##      ', '##      ', '##      ', '####### ', '##      ', '##      ', '########'],
  F: ['########', '##      ', '##      ', '##      ', '####### ', '##      ', '##      ', '##      '],
  G: [' ###### ', '##     #', '##      ', '##      ', '##   ###', '##     #', '##     #', ' ###### '],
  H: ['##     #', '##     #', '##     #', '##     #', '########', '##     #', '##     #', '##     #'],
  I: ['########', '   ##   ', '   ##   ', '   ##   ', '   ##   ', '   ##   ', '   ##   ', '########'],
  J: ['     ## ', '     ## ', '     ## ', '     ## ', '#    ## ', '#    ## ', '#    ## ', ' ####   '],
  K: ['##     #', '##    # ', '##   #  ', '#####   ', '##   ## ', '##     #', '##     #', '##     #'],
  L: ['##      ', '##      ', '##      ', '##      ', '##      ', '##      ', '##      ', '########'],
  M: ['## ## # ', '### ## #', '##  #  #', '##  #  #', '##  #  #', '##  #  #', '##  #  #', '##  #  #'],
  N: ['###    #', '###    #', '## #   #', '## #   #', '##  #  #', '##   # #', '##   # #', '##    ##'],
  O: ['  ##### ', '##     #', '##     #', '##     #', '##     #', '##     #', '##     #', '  ##### '],
  P: ['####### ', '##     #', '##     #', '####### ', '##      ', '##      ', '##      ', '##      '],
  Q: ['  ##### ', '##     #', '##     #', '##     #', '##     #', '##  #  #', '##   # #', '  ##### '],
  R: ['####### ', '##     #', '##     #', '####### ', '##    ##', '##     #', '##     #', '##     #'],
  S: [' ###### ', '##     #', '##      ', '####### ', '      ##', '#      #', '#     ##', '####### '],
  T: ['########', '   ##   ', '   ##   ', '   ##   ', '   ##   ', '   ##   ', '   ##   ', '   ##   '],
  U: ['##     #', '##     #', '##     #', '##     #', '##     #', '##     #', '##     #', '  ##### '],
  V: ['##     #', '##     #', '##     #', '##     #', '##     #', '##    # ', ' #   #  ', '  ###   '],
  W: ['##     #', '##  #  #', '##  #  #', '##  #  #', '##  #  #', '##  #  #', '##  #  #', ' ### ## '],
  X: ['##     #', '##    # ', '  #  #  ', '   ##   ', '  #  #  ', '##    # ', '##     #', '##     #'],
  Y: ['##     #', '##     #', '##     #', '##     #', '  #  ## ', '   ##   ', '   ##   ', '   ##   '],
  Z: ['########', '       #', '      # ', '   ###  ', ' ##     ', '#       ', '#       ', '########'],
  '!': ['   ##   ', '   ##   ', '   ##   ', '   ##   ', '   ##   ', '        ', '   ##   ', '   ##   '],
  '&': [' ####   ', '#    #  ', '#    #  ', ' ####  #', '#   # # ', '#    #  ', '#     # ', ' ##### #'],
  '(': ['   ##   ', '  #     ', ' #      ', ' #      ', ' #      ', ' #      ', '  #     ', '   ##   '],
  ')': ['   ##   ', '     #  ', '      # ', '      # ', '      # ', '      # ', '     #  ', '   ##   '],
  '+': ['   ##   ', '   ##   ', '   ##   ', '########', '########', '   ##   ', '   ##   ', '   ##   '],
  '=': ['        ', '########', '########', '        ', '        ', '########', '########', '        '],
  '.': ['        ', '        ', '        ', '        ', '        ', '        ', '   ##   ', '   ##   '],
  ',': ['        ', '        ', '        ', '        ', '   ##   ', '   ##   ', '    #   ', '   #    '],
  "'": ['   ##   ', '   ##   ', '    #   ', '   #    ', '        ', '        ', '        ', '        '],
  '"': [' ##  ## ', ' ##  ## ', ' #   #  ', '        ', '        ', '        ', '        ', '        '],
  '?': [' ###### ', '#      #', '      ##', '    ### ', '   ##   ', '        ', '   ##   ', '   ##   '],
  ':': ['        ', '   ##   ', '   ##   ', '        ', '        ', '   ##   ', '   ##   ', '        '],
  '-': ['        ', '        ', '        ', ' ###### ', ' ###### ', '        ', '        ', '        '],
  '/': ['       #', '      # ', '     #  ', '    #   ', '   #    ', '  #     ', ' #      ', '#       '],
};

export function build__TYPERbitmap(text) {
  const lines = String(text ?? '').toUpperCase().replace(/\r/g, '').split('\n');
  const fallback = GLYPHS[' '];
  const glyphLines = lines.map((line) => [...line].map((character) => GLYPHS[character] ?? fallback));
  const widths = glyphLines.map((glyphs) => glyphs.reduce((sum, glyph) => sum + glyph[0].length, 0)
    + Math.max(0, glyphs.length - 1) * TYPER_GAP_COLUMNS);
  const width = Math.max(1, ...widths);
  const height = Math.max(1, lines.length * GLYPH_HEIGHT + Math.max(0, lines.length - 1) * TYPER_GAP_ROWS);
  const bitmap = Array.from({ length: height }, () => new Uint8Array(width));

  glyphLines.forEach((glyphs, lineIndex) => {
    let xOffset = 0;
    const yOffset = lineIndex * (GLYPH_HEIGHT + TYPER_GAP_ROWS);
    glyphs.forEach((glyph, glyphIndex) => {
      for (let y = 0; y < GLYPH_HEIGHT; y += 1) {
        for (let x = 0; x < glyph[y].length; x += 1) {
          if (glyph[y][x] !== ' ') bitmap[yOffset + y][xOffset + x] = 1;
        }
      }
      xOffset += glyph[0].length + (glyphIndex < glyphs.length - 1 ? TYPER_GAP_COLUMNS : 0);
    });
  });

  return bitmap;
}

export function get__TYPERdimensions(bitmap, scaleX, scaleY, wave = false, amplitude = TYPER_WAVE_AMPLITUDE, angle = 0) {
  const sourceHeight = Math.max(1, bitmap.length);
  const sourceWidth = Math.max(1, bitmap[0]?.length ?? 1);
  const baseHeight = Math.max(1, Math.round(sourceHeight * scaleY));
  const baseWidth = Math.max(1, Math.round(sourceWidth * scaleX));
  const wavePadding = wave ? Math.ceil(baseHeight * waveAmplitude(amplitude)) : 0;
  const { cosine, sine } = waveDirection(angle);
  const wavePaddingX = Math.ceil(Math.abs(sine) * wavePadding / CELL_ASPECT);
  const wavePaddingY = Math.ceil(Math.abs(cosine) * wavePadding);

  return {
    width: baseWidth + wavePaddingX * 2,
    height: baseHeight + wavePaddingY * 2,
    baseWidth,
    baseHeight,
    wavePadding,
    wavePaddingX,
    wavePaddingY,
  };
}

export function fit__TYPERscale({
  bitmap,
  requestedX,
  requestedY,
  availableColumns,
  availableRows,
  wave,
  amplitude = TYPER_WAVE_AMPLITUDE,
  angle = 0,
}) {
  const sourceHeight = Math.max(1, bitmap.length);
  const sourceWidth = Math.max(1, bitmap[0]?.length ?? 1);
  const columns = Math.max(1, Math.floor(availableColumns));
  const rows = Math.max(1, Math.floor(availableRows));
  const maxX = columns / sourceWidth;
  const { cosine } = waveDirection(angle);
  const waveFactor = wave ? 1 + (waveAmplitude(amplitude) * Math.abs(cosine) * 2) : 1;
  let maxY = rows / (sourceHeight * waveFactor);
  // Reserve whole cells for the vertical part of the wave before fitting its width.
  if(get__TYPERdimensions(bitmap, maxX, maxY, wave, amplitude, angle).height > rows) {
    let lower = 0;
    let upper = maxY;
    for(let pass = 0; pass < 24; pass += 1) {
      const middle = (lower + upper) / 2;
      if(get__TYPERdimensions(bitmap, maxX, middle, wave, amplitude, angle).height <= rows) lower = middle;
      else upper = middle;
    }
    maxY = lower;
  }

  function fitWave(x, y) {
    const dimensions = get__TYPERdimensions(bitmap, x, y, wave, amplitude, angle);
    if(dimensions.width <= columns && dimensions.height <= rows) return { scaleX: x, scaleY: y };
    let lower = 0;
    let upper = 1;
    for(let pass = 0; pass < 24; pass += 1) {
      const middle = (lower + upper) / 2;
      const size = get__TYPERdimensions(bitmap, x * middle, y * middle, wave, amplitude, angle);
      if(size.width <= columns && size.height <= rows) lower = middle;
      else upper = middle;
    }
    return { scaleX: x * lower, scaleY: y * lower };
  }

  const maximum = fitWave(maxX, maxY);
  const fitted = fitWave(Math.min(requestedX, maxX), Math.min(requestedY, maxY));

  return {
    ...fitted,
    maxX: maximum.scaleX,
    maxY: maximum.scaleY,
  };
}

export function render__TYPERcoverage(bitmap, scaleX, scaleY, {
  wave = false,
  phase = 0,
  waves = 3,
  amplitude = TYPER_WAVE_AMPLITUDE,
  angle = 0,
  samples = 2,
} = {}) {
  const sourceHeight = bitmap.length;
  const sourceWidth = bitmap[0]?.length ?? 1;
  const dimensions = get__TYPERdimensions(bitmap, scaleX, scaleY, wave, amplitude, angle);
  const { cosine, sine } = waveDirection(angle);
  const axisWidth = (dimensions.baseWidth - 1) * CELL_ASPECT;
  const axisHeight = dimensions.baseHeight - 1;
  const axisSpan = Math.abs(cosine) * axisWidth + Math.abs(sine) * axisHeight;
  const axisStart = Math.min(0, cosine * axisWidth) + Math.min(0, sine * axisHeight);
  const coverage = Array.from({ length: dimensions.height }, () => new Float32Array(dimensions.width));
  const sampleCount = Math.max(1, samples);

  for (let outputY = 0; outputY < dimensions.height; outputY += 1) {
    for (let outputX = 0; outputX < dimensions.width; outputX += 1) {
      let hits = 0;

      for (let sampleY = 0; sampleY < sampleCount; sampleY += 1) {
        for (let sampleX = 0; sampleX < sampleCount; sampleX += 1) {
          const x = outputX + (sampleX + 0.5) / sampleCount - dimensions.wavePaddingX;
          const y = outputY + (sampleY + 0.5) / sampleCount - dimensions.wavePaddingY;
          const axisPosition = axisSpan > 0
            ? (cosine * x * CELL_ASPECT + sine * y - axisStart) / axisSpan
            : 0;
          const offset = wave ? dimensions.wavePadding * Math.sin(Math.PI * 2 * waves * axisPosition + phase) : 0;
          // Displace perpendicular to the wave axis, keeping the source letters upright.
          const bitmapX = Math.floor((x + sine * offset / CELL_ASPECT) / scaleX);
          const bitmapY = Math.floor((y - cosine * offset) / scaleY);
          if (bitmapX >= 0 && bitmapX < sourceWidth && bitmapY >= 0 && bitmapY < sourceHeight && bitmap[bitmapY][bitmapX]) hits += 1;
        }
      }

      coverage[outputY][outputX] = hits / (sampleCount * sampleCount);
    }
  }

  return coverage;
}
