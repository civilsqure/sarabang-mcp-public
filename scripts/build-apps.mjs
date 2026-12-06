import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';

const rootDir = process.cwd();
const outDir = join(rootDir, 'src', 'apps', 'generated');
mkdirSync(outDir, { recursive: true });

const BASE_STYLES = `
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 16px;
    background: var(--color-background-primary, #ffffff);
    color: var(--color-text-primary, #111827);
    font-family: var(--font-sans, "Pretendard", -apple-system, BlinkMacSystemFont, sans-serif);
    font-size: 14px;
    line-height: 1.45;
  }
  .empty {
    padding: 32px 16px;
    text-align: center;
    color: var(--color-text-secondary, #6b7280);
  }
  .header {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 12px;
    margin-bottom: 14px;
    flex-wrap: wrap;
  }
  .eyebrow {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.05em;
    color: #059669;
  }
  .title {
    margin: 2px 0 0;
    font-size: 18px;
    font-weight: 800;
  }
  .title span { color: #059669; }
  .hint { font-size: 12px; color: var(--color-text-secondary, #6b7280); }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
    gap: 12px;
  }
  .card {
    border: 1px solid var(--color-border-primary, #e5e7eb);
    border-radius: 12px;
    overflow: hidden;
    background: var(--color-background-secondary, #f9fafb);
    display: flex;
    flex-direction: column;
    transition: border-color 0.15s ease;
  }
  .card.selected { border-color: #10b981; box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.2); }
  .thumb-wrap { position: relative; height: 136px; background: #1f2937; }
  .thumb { width: 100%; height: 100%; object-fit: cover; display: block; }
  .thumb.placeholder {
    display: flex; align-items: center; justify-content: center;
    color: #9ca3af; font-weight: 700; font-size: 13px;
  }
  .pill-row {
    position: absolute; top: 8px; left: 8px; right: 8px;
    display: flex; flex-wrap: wrap; gap: 4px;
  }
  .pill-trial {
    display: inline-block;
    background: #10b981; color: #fff; font-size: 11px; font-weight: 700;
    padding: 3px 8px; border-radius: 999px;
  }
  .pill-clean-room {
    display: inline-block;
    background: #0284c7; color: #fff; font-size: 11px; font-weight: 700;
    padding: 3px 8px; border-radius: 999px;
  }
  .body { padding: 12px; display: flex; flex-direction: column; gap: 6px; flex: 1; }
  .meta { font-size: 11px; color: var(--color-text-secondary, #6b7280); font-weight: 600; }
  .card-title { margin: 0; font-size: 15px; font-weight: 700; }
  .address { font-size: 12px; color: var(--color-text-secondary, #6b7280); }
  .price-box { margin-top: 4px; padding: 8px; border-radius: 8px; background: var(--color-background-primary, #ffffff); border: 1px solid var(--color-border-primary, #e5e7eb); }
  .price-main { font-size: 14px; }
  .price-main strong { color: #059669; }
  .price-sub { font-size: 11px; color: var(--color-text-secondary, #6b7280); margin-top: 2px; }
  .badges { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 2px; }
  .badge {
    font-size: 11px; padding: 2px 7px; border-radius: 6px;
    background: rgba(16, 185, 129, 0.12); color: #047857; font-weight: 600;
  }
  .badge-ledger {
    background: rgba(2, 132, 199, 0.12); color: #0369a1;
  }
  .actions { display: flex; gap: 6px; margin-top: auto; padding-top: 8px; }
  button {
    cursor: pointer; border-radius: 8px; font-size: 12px; font-weight: 700;
    padding: 7px 10px; border: 1px solid transparent; font-family: inherit;
  }
  .btn-primary { background: #10b981; color: #fff; flex: 1; }
  .btn-primary:hover { background: #059669; }
  .btn-secondary {
    background: var(--color-background-primary, #fff);
    color: var(--color-text-primary, #111827);
    border-color: var(--color-border-primary, #d1d5db);
    flex: 1;
  }
  .table-wrap { overflow-x: auto; border: 1px solid var(--color-border-primary, #e5e7eb); border-radius: 12px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { padding: 10px 12px; border-bottom: 1px solid var(--color-border-primary, #e5e7eb); text-align: left; vertical-align: top; }
  thead th { background: var(--color-background-secondary, #f9fafb); }
  .row-label { font-weight: 700; color: var(--color-text-secondary, #4b5563); white-space: nowrap; width: 130px; }
  .col-title { font-weight: 700; font-size: 14px; margin-bottom: 2px; }
  .col-addr { font-size: 11px; font-weight: 400; color: var(--color-text-secondary, #6b7280); margin-bottom: 6px; }
  .btn-link { background: #10b981; color: #fff; font-size: 11px; padding: 4px 8px; }
  .tag-best {
    display: inline-block; margin-left: 4px; padding: 1px 6px; border-radius: 999px;
    background: rgba(16, 185, 129, 0.16); color: #059669; font-size: 11px; font-weight: 700;
  }
  .tag-clean-room {
    display: inline-block; padding: 2px 8px; border-radius: 999px;
    background: rgba(2, 132, 199, 0.14); color: #0369a1; font-size: 11px; font-weight: 700;
  }
  .tag-warn {
    display: inline-block; padding: 2px 8px; border-radius: 999px;
    background: rgba(220, 38, 38, 0.12); color: #b91c1c; font-size: 11px; font-weight: 700;
  }
  .tag-muted {
    display: inline-block; padding: 2px 8px; border-radius: 999px;
    background: rgba(107, 114, 128, 0.14); color: #4b5563; font-size: 11px; font-weight: 600;
  }
  .cell-note {
    margin-top: 3px; font-size: 11px; color: var(--color-text-secondary, #6b7280);
  }
  .disclaimer-banner {
    margin-top: 12px; padding: 10px 12px; border-radius: 10px;
    background: var(--color-background-secondary, #f9fafb);
    border: 1px solid var(--color-border-primary, #e5e7eb);
    font-size: 11px; line-height: 1.5; color: var(--color-text-secondary, #4b5563);
  }
`;

async function bundleApp(entryName, title) {
  const entryPath = join(rootDir, 'src', 'apps', `${entryName}.ts`);
  const result = await build({
    entryPoints: [entryPath],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    minify: true,
    charset: 'utf8',
  });

  const jsCode = result.outputFiles[0].text;
  const html = `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title}</title>
  <style>${BASE_STYLES}</style>
</head>
<body>
  <div id="app"></div>
  <script type="module">${jsCode}</script>
</body>
</html>`;

  const tsExport = `// Auto-generated by scripts/build-apps.mjs - do not edit manually\nexport const html = ${JSON.stringify(html)};\n`;
  writeFileSync(join(outDir, `${entryName}.html.ts`), tsExport, 'utf-8');
  console.log(`[MCP App] Bundled ${entryName}.html.ts (${Buffer.byteLength(html, 'utf8')} bytes)`);
}

await bundleApp('propertyCards', '사라방 매물 탐색');
await bundleApp('propertyCompare', '사라방 매물 비교표');
