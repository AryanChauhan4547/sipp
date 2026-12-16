import { useCue } from '../motion/useCue';
import { useEffect, useRef } from 'react';
export function Canvas({ html }: { html: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const pot = useCue('pot');
  useEffect(() => {
    function message(e: MessageEvent) {
      if (e.source === frame.current?.contentWindow && e.data === 'pip-tap')
        pot();
    }
    window.addEventListener('message', message);
    return () => window.removeEventListener('message', message);
  }, [pot]);
  return (
    <iframe
      ref={frame}
      title="Pip’s fruit garden"
      sandbox="allow-scripts"
      srcDoc={html}
      style={{ width: '100%', height: '100%', border: 0 }}
    />
  );
}
