export function Canvas({ html }: { html: string }) {
  return (
    <iframe
      title="Pip’s fruit garden"
      sandbox="allow-scripts"
      srcDoc={html}
      style={{ width: '100%', height: '100%', border: 0 }}
    />
  );
}
