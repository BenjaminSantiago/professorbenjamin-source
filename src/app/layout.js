import './globals.css'
import Script from 'next/script';
import PreferencesProvider from '../components/PreferencesProvider';
import StyleSwitcher from '@/components/StyleSwitcher';
import SiteNotice from '@/components/SiteNotice';
import { get__SERVERsession } from '@/lib/authServer';
import { get__SITEnotice } from '@/lib/getSiteNotice';
import { prisma } from '@/lib/prisma';
export const metadata = {
  title: "professorbenjamin.biz",
  description: "Pedagogical Explorations of Benjamin Santiago",
};

export default async function RootLayout({ children }) {
  const [notice, session] = await Promise.all([
    get__SITEnotice(),
    get__SERVERsession(),
  ]);
  const session_display = session ? { role: session.role } : null;

  if(session?.role === 'student') {
    try {
      const student = await prisma.student.findUnique({
        where: { id: session.student_id },
        select: { PNum: true },
      });
      session_display.pnum = student?.PNum || null;
    } catch {
      // A missing display name must not prevent the public site from loading.
      session_display.pnum = null;
    }
  }

  return (
    <html lang="en" className="theme-dark font-terminal" suppressHydrationWarning>
      <head>
        <link
          rel="preload"
          href="/fonts/Web437_IBM_VGA_8x16.woff"
          as="font"
          type="font/woff"
          crossOrigin="anonymous"
        />
      </head>
      <body>
        <Script src="/preference-bootstrap.js" strategy="beforeInteractive" />
        <PreferencesProvider />
        <StyleSwitcher sessionDisplay={session_display} />
        <SiteNotice html={notice?.html} signedIn={!!session} />
        {children}
      </body>
    </html>
  );
}
