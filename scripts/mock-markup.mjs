import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import katex from 'katex';

function dataBlock(id) {
  return new RegExp('(<script [^>]*id="' + id + '"[^>]*>)([\\s\\S]*?)(</script>)');
}
function parse(page, id) {
  const found = page.match(dataBlock(id));
  assert.ok(found, 'Missing data ' + id);
  return JSON.parse(found[2]);
}
function embed(page, id, obj) {
  const json = JSON.stringify(obj).replaceAll('<', '\\u003c');
  return page.replace(dataBlock(id), (_, open, old, close) => open + json + close);
}
function replaceOnce(page, before, after) {
  assert.ok(page.includes(before), 'Expected template fragment ' + before);
  return page.replace(before, () => after);
}
const esc = text => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function inline(text) {
  const parts = text.split('$');
  assert.equal(parts.length % 2, 1, text);
  return parts.map((part, i) => {
    if (!(i % 2)) return esc(part).replaceAll('\n','<br>');
    // Native MathML keeps the same typography offline, without a remote script.
    const math = katex.renderToString(part, { output:'mathml', throwOnError:true, trust:false })
      .replace('<span class="katex">','').replace(/<\/span>$/,'')
      .replace(/<annotation\b[^>]*>[\s\S]*?<\/annotation>/g,'');
    return '<span class="oct-math" data-tex="' + esc(part) + '">' + math + '</span>';
  }).join('');
}
const prose = text => text.split(/\n\n+/).map(p => '<p>' + inline(p) + '</p>').join('');
function table(rows) {
  if (!rows) return '';
  const row = (r, tag) => '<tr>' + r.map(c => `<${tag}>${inline(c)}</${tag}>`).join('') + '</tr>';
  return '<div class="oct-scroll"><table class="oct-table"><thead>' + row(rows[0], 'th') +
    '</thead><tbody>' + rows.slice(1).map(r => row(r, 'td')).join('') + '</tbody></table></div>';
}
const style = `<style>
.oct-math{display:inline-block;vertical-align:middle;max-width:100%;overflow-x:auto;overflow-y:hidden;padding:0.14em 0.04em;line-height:1.25}
.oct-math math{font-size:1.09em;color:inherit}
.oct-scroll,.oct-figure{display:block;max-width:100%;margin:1em auto;overflow:auto}
.oct-figure svg{display:block;background:white;margin:0 auto;max-width:670px;width:100%;height:auto;max-height:none}
.oct-figure.oct-graphs svg{width:100%;min-width:590px;max-width:1000px}
.oct-table{border-collapse:collapse;margin:0 auto;font-size:0.95em;text-align:center}
.oct-table td,.oct-table th{padding:0.38em 0.7em;border:1px solid #8e9da7;text-align:center}
.oct-table th{font-size:0.93em}
.oct-intro{font-size:1rem;line-height:1.5;max-width:68ch;margin:0.75em auto}
</style>`;
function output(path, page) {
  mkdirSync(dirname(path), {recursive:true});
  writeFileSync(path, replaceOnce(page, '</head>', style + '</head>'));
}


export { parse, embed, replaceOnce, esc, inline, prose, table, output };
