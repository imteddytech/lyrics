const SITE = 'https://lyricode.wolvarex.com';
const TITLE = 'LyriCode — lyrics, typed as code';
const DESCRIPTION =
  'Turn any song into a vertical lyric video — every word typed as JavaScript, in sync with the singing. 30-second clip or full song, free to try.';

export const metadata = {
  metadataBase: new URL(SITE),
  title: TITLE,
  description: DESCRIPTION,
  applicationName: 'LyriCode',
  keywords: ['lyric video', 'lyrics', 'code lyrics', 'music video generator', 'wolvarex'],
  authors: [{ name: 'Wolvarex', url: 'https://wolvarex.com' }],
  creator: 'Wolvarex',
  alternates: { canonical: '/' },
  icons: {
    icon: [{ url: '/icon.png', type: 'image/png', sizes: '512x512' }],
    apple: [{ url: '/icon.png', type: 'image/png', sizes: '512x512' }],
  },
  openGraph: {
    type: 'website',
    siteName: 'LyriCode',
    title: TITLE,
    description: DESCRIPTION,
    url: SITE,
    locale: 'en_US',
    images: [
      {
        url: '/og.png',
        width: 1200,
        height: 630,
        alt: 'LyriCode — Lyrics, typed as code. Any song to vertical lyric video, every word in sync with the singing.',
        type: 'image/png',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
    images: ['/og.png'],
  },
  robots: { index: true, follow: true },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#000000',
};

export default function RootLayout({ children }) {
  return <html lang="en"><body>{children}</body></html>;
}
