export const TYPER_QUOTES = Object.freeze([
  Object.freeze({
    text: 'Abuse of\nPower Comes\nas No Surprise',
    attribution: 'Jenny Holzer',
  }),
  Object.freeze({
    text: 'What is a man\nbut a miserable\nlittle pile\nof secrets.',
    attribution: 'Count Dracula, Castlevania: Symphony of the Night',
  }),
  Object.freeze({
    text: 'Nothing is True\neverything is\npermitted',
    attribution: "Assassin's Creed",
  }),
  Object.freeze({
    text: 'Trust thy Error\nas a hidden intent',
    attribution: 'Oblique Strategies',
  }),
]);

export function pick__TYPERquote(random = Math.random, previousText = '') {
  const alternatives = TYPER_QUOTES.filter(({ text }) => text !== previousText);
  const pool = alternatives.length > 0 ? alternatives : TYPER_QUOTES;
  const index = Math.min(pool.length - 1, Math.floor(random() * pool.length));

  return pool[Math.max(0, index)];
}
