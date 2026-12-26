import { useEffect, useState } from 'react';

type Render = (src: string, display: boolean) => string;
let lib: Promise<Render> | null = null;
/** KaTeX and the AsciiMath reader load the first time a formula appears, so other pages never pay for them. */
const load = () =>
  (lib ??= Promise.all([import('katex'), import('asciimath2tex'), import('katex/dist/katex.min.css')]).then(([k, a]) => {
    const parser = new a.default();
    return (src: string, display: boolean) => k.default.renderToString(parser.parse(src), { throwOnError: false, displayMode: display, output: 'htmlAndMathml' });
  }));

/** A formula written in AsciiMath (`x^2 + 1`), drawn as maths. Until the renderer arrives, the plain text shows. */
export default function MathText({ src, display = false }: { src: string; display?: boolean }) {
  const [html, setHtml] = useState<{ src: string; html: string } | null>(null);
  useEffect(() => {
    let live = true;
    load().then((render) => { if (live) setHtml({ src, html: render(src, display) }); }, () => {});
    return () => { live = false; };
  }, [src, display]);
  if (html?.src !== src) return <code className={`lv-math-raw${display ? ' is-display' : ''}`}>{src}</code>;
  // KaTeX builds this markup from the formula text and escapes it; nothing else is inserted
  return <span className={`lv-math${display ? ' is-display' : ''}`} dangerouslySetInnerHTML={{ __html: html.html }} />;
}
