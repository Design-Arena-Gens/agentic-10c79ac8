import dynamic from 'next/dynamic';

const VideoEditor = dynamic(() => import('../components/VideoEditor'), { ssr: false });

export default function Page() {
  return (
    <main className="container mx-auto p-6 space-y-6 max-w-6xl">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold">Video Text Overlay</h1>
        <p className="text-neutral-400 text-sm">Shtoni tekst n? video dhe eksportoni rezultatin.</p>
      </header>
      <VideoEditor />
      <footer className="pt-10 text-xs text-neutral-500">? {new Date().getFullYear()} Agentic</footer>
    </main>
  );
}
