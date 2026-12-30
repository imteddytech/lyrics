import { notFound } from 'next/navigation';
import { readShareMeta, shareFile } from '@/lib/shares.js';
import '../../globals.css';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }) {
  const { id } = await params;
  const meta = readShareMeta(id);
  const song = meta?.title ? `${meta.title}${meta.artist ? ' — ' + meta.artist : ''}` : 'A lyric video';
  const title = `${song} | LyriCode`;
  const description = 'Lyrics typed as code, in sync with the singing. Make yours free on LyriCode.';
  return {
    title,
    description,
    openGraph: {
      type: 'video.other',
      siteName: 'LyriCode',
      title,
      description,
      url: `https://lyricode.wolvarex.com/v/${id}`,
      images: [{ url: '/og.png', width: 1200, height: 630, alt: title }],
      videos: [{ url: `https://lyricode.wolvarex.com/api/share/${id}`, type: 'video/mp4', width: 720, height: 1280 }],
    },
    twitter: { card: 'summary_large_image', title, description, images: ['/og.png'] },
  };
}

export default async function SharePage({ params }) {
  const { id } = await params;
  const meta = readShareMeta(id);
  if (!meta || !shareFile(id)) notFound();
  const song = meta.title ? `${meta.title}${meta.artist ? ' — ' + meta.artist : ''}` : 'Lyric video';
  return (
    <main>
      <header>
        <div className="wordmark">lyri<span>code</span></div>
        <div className="by">by wolvarex</div>
      </header>
      <section className="hero">
        <h1>{song}</h1>
        <p>Lyrics, typed as code — in sync with the singing.</p>
      </section>
      <section className="card">
        <video src={`/api/share/${id}`} controls playsInline style={{ marginTop: 0 }} />
        <a href={`/api/share/${id}`} download="lyricode.mp4">
          <button className="download">Download MP4</button>
        </a>
        <a href="/">
          <button className="generate">Make yours — free</button>
        </a>
      </section>
      <footer>lyricode · links live for 14 days</footer>
    </main>
  );
}
