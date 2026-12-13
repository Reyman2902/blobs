/* Упрощённый markdown для пузырей чата на телефоне. */
window.BlobsMarkdown = {
  renderHtml(source) {
    const text = String(source || '');
    if (!text.trim()) return '';
    const codes = [];
    const places = [];
    const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    let html = esc(text);
    html = html.replace(/`([^`]+)`/g, (_, code) => {
      codes.push(code);
      return '%%C' + (codes.length - 1) + '%%';
    });
    html = html.replace(/\$\$([^$]+)\$\$/g, (_, math) => '<span class="math" data-math="' + esc(math.trim()) + '" data-display="1"></span>');
    html = html.replace(/\$([^$\n]+?)\$/g, (_, math) => '<span class="math" data-math="' + esc(math.trim()) + '" data-display="0"></span>');
    html = html.replace(/\[\[([^\]]+)\]\]\(blobs:([a-z0-9_-]+)\)/gi, (_, label, id) => {
      places.push({ label, id: id.toLowerCase() });
      return '%%P' + (places.length - 1) + '%%';
    });
    html = html.replace(/\[([^\]]+)\]\(blobs:([a-z0-9_-]+)\)/gi, (_, label, id) => {
      places.push({ label, id: id.toLowerCase() });
      return '%%P' + (places.length - 1) + '%%';
    });
    html = html.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    html = html.replace(/^(?:[-*]|\d+\.)\s+(.+)$/gm, line => '<li>' + line.replace(/^(?:[-*]|\d+\.)\s+/, '') + '</li>');
    html = html.replace(/(<li>[\s\S]*?<\/li>)/g, blk => '<ul class="md-ul">' + blk + '</ul>');
    html = html.replace(/```([\s\S]*?)```/g, (_, code) => '<pre class="md-pre"><code>' + esc(code.trim()) + '</code></pre>');
    html = html.replace(/%%C(\d+)%%/g, (_, i) => '<code class="md-ic">' + esc(codes[+i] || '') + '</code>');
    html = html.replace(/%%P(\d+)%%/g, (_, i) => {
      const p = places[+i];
      if (!p) return '';
      return '<button type="button" class="place-chip" data-place="' + p.id + '"><span>' + esc(p.label) + '</span></button>';
    });
    html = html.replace(/\n/g, '<br>');
    return html;
  },
  mount(root) {
    if (!root) return;
    root.querySelectorAll('[data-math]').forEach(node => {
      if (!window.katex) return;
      const display = node.getAttribute('data-display') === '1';
      try {
        window.katex.render(node.getAttribute('data-math') || '', node, { throwOnError: false, displayMode: display });
      } catch (_) {}
    });
  }
};