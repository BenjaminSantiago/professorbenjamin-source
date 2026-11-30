import { connection } from 'next/server';
import TyperInterface from '@/components/TyperInterface';
import { pick__TYPERquote } from '@/lib/typerQuotes.mjs';

export const metadata = {
  title: 'Typer | professorbenjamin.biz',
  description: 'An animated, theme-aware bitmap typography tool.',
};

export default async function TyperPage() {
  await connection();
  const initialQuote = pick__TYPERquote();

  return <TyperInterface initialQuote={initialQuote} />;
}
