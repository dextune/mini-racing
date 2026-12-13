"""Package the modular sources and a network-independent HTML build."""
import base64
import gzip
import json
from pathlib import Path
import re
import subprocess
import zipfile

ROOT = Path(__file__).resolve().parents[1]
OUT_ZIP = ROOT / "dist/mini_racing_engine.zip"
OUT_HTML = ROOT / "export/rc_drift_diorama.html"


def read(path):
    return (ROOT / path).read_text(encoding="utf-8")


def embedded_assets():
    # Resolve exactly the same registry as the browser, including all scenery.
    source = """
      global.window = {};
      require('./js/core/vehicleCatalog.js');
      require('./js/core/config.js');
      const { MODEL_PATHS, VEHICLE_SCHEMAS } = window.MRC.Config;
      console.log(JSON.stringify([MODEL_PATHS, VEHICLE_SCHEMAS.map(v => v.key)]));
    """
    paths, keys = json.loads(subprocess.check_output(["node", "-e", source], cwd=ROOT))
    packed = {}
    for path in sorted(set(paths.values())):
        raw = (ROOT / path).read_bytes()
        if not raw.startswith(b"glTF"):
            raise ValueError(f"Expected a binary glTF file at {path}")
        compressed = gzip.compress(raw, compresslevel=9, mtime=0)
        packed[path] = base64.b64encode(compressed).decode("ascii")
    thumbs = {}
    for key in keys:
        raw = (ROOT / 'assets' / 'thumbnails' / (key + '.webp')).read_bytes()
        if raw[:4] != b'RIFF' or raw[8:12] != b'WEBP':
            raise ValueError(f"Invalid WebP thumbnail for {key}")
        thumbs[key] = "data:image/webp;base64," + base64.b64encode(raw).decode("ascii")
    return packed, thumbs


def embedded_style(path):
    def embed_font(match):
        font = (ROOT / 'vendor' / 'fonts' / match[1]).read_bytes()
        return 'url(data:font/woff2;base64,' + base64.b64encode(font).decode('ascii') + ')'

    css = re.sub(r'url\(\.\./vendor/fonts/([A-Za-z0-9-]+\.woff2)\)', embed_font, read(path))
    return '<style>\n' + css + '\n</style>'


def compile_page():
    html = read("index.html")
    html = re.sub(r'<link rel="stylesheet" href="(css/[^"]+)" />',
                  lambda match: embedded_style(match[1]), html)
    assets, thumbs = embedded_assets()
    loader = """
    window.MRC = window.MRC || {};
    MRC.thumbnails = """ + json.dumps(thumbs, indent=2) + """;
    (function (packed) {
      MRC.readEmbeddedModel = async function (url) {
        const raw = atob(packed[url]);
        const bytes = new Uint8Array(raw.length);
        for (let i = 0; i < bytes.length; i++) bytes[i] = raw.charCodeAt(i);
        const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
        return new Response(stream).arrayBuffer();
      };
    })(""" + json.dumps(assets, indent=2) + ");"
    scripts = re.findall(r'<script defer src="([^"]+)"></script>', html)
    licenses = [ROOT / 'vendor/LICENSE-three.txt', *sorted((ROOT / 'vendor/fonts').glob('LICENSE-*.txt'))]
    chunks = ["/*\n" + read(path) + "*/" for path in licenses] + [loader]
    for path in scripts:
        subprocess.run(["node", "--check", ROOT / path], check=True)
        chunks.append("// "+path+"\n"+read(path))
    code = "\n\n".join(chunks)
    subprocess.run(["node", "--check", "-"], input=code, text=True, check=True)
    if "</script" in code.lower():
        raise ValueError("Unsafe closing tag in embedded JavaScript")
    html = re.sub(r'  <script defer src="[^"]+"></script>\n?', "", html)
    OUT_HTML.parent.mkdir(exist_ok=True)
    OUT_HTML.write_text(html.replace("</body>", "<script>\n"+code+"\n</script>\n</body>"), encoding="utf-8")
    print(f"Standalone HTML with {len(scripts)} scripts, {len(assets)} GLBs and {len(thumbs)} thumbnails, {OUT_HTML.stat().st_size:,} bytes")


def package_sources():
    OUT_ZIP.parent.mkdir(exist_ok=True)
    with zipfile.ZipFile(OUT_ZIP, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for item in sorted(ROOT.iterdir()):
            if item.name not in {"assets", "css", "js", "vendor", "docs", "scripts", "index.html", "README.md"}:
                continue
            for file in sorted(item.rglob("*")) if item.is_dir() else [item]:
                if file.is_file() and "__pycache__" not in file.parts and file.suffix not in {".mp4", ".pyc"}:
                    zf.write(file, "mini_racing_engine/"+file.relative_to(ROOT).as_posix())
    print(f"Modular ZIP with {len(zf.namelist())} files, {OUT_ZIP.stat().st_size:,} bytes")


if __name__ == "__main__":
    compile_page()
    package_sources()
