"""Run after npm run build. Only approved package content is included."""
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

root = Path(__file__).resolve().parents[1]
release = root / 'release'
dist = root / 'dist'
manifest = json.loads((dist / 'manifest.json').read_text(encoding='utf-8'))
assert manifest['manifest_version'] == 3
assert all((dist / item).is_file() for item in (
    manifest['action']['default_popup'], manifest['side_panel']['default_path'],
    manifest['background']['service_worker'], *manifest['icons'].values(),
    'dashboard.html', 'app.js', 'theme.css', 'popup.js', 'START-HERE.txt', 'PRIVACY.txt'))
assert all('YOUTUBE_API_KEY' not in js.read_text(encoding='utf-8') for js in dist.glob('*.js'))
assert 'data:font/woff2;base64' in (release / 'PitchLens.html').read_text(encoding='utf-8')

def make(name, files, base):
    output = release / name
    with ZipFile(output, 'w', ZIP_DEFLATED, compresslevel=9) as z:
        for f in sorted(files):
            if not f.is_file() or f.is_symlink() or f.name in ('.env', 'debug.log'):
                continue
            z.write(f, f.relative_to(base).as_posix())
    with ZipFile(output) as z:
        assert z.testzip() is None
        assert not any(x.startswith(('/', '..')) or '.env' in Path(x).parts for x in z.namelist())
        for f in z.namelist():
            assert z.read(f) == (base / f).read_bytes()
        print(name, len(z.namelist()), 'files verified,', output.stat().st_size, 'bytes')

make('PitchLens-Chrome-v0.3.zip', dist.rglob('*'), dist)
files = [root / x for x in ['LICENSE', 'CONTRIBUTING.md', 'README.md', 'package-lock.json', 'package.json', '.env.example',
                             '.eslintrc.json', '.gitignore', 'tsconfig.json', 'release/PitchLens.html']]
for folder in ['api', 'src', 'public', 'scripts', 'dist', 'docs', 'tests']:
    files.extend((root / folder).rglob('*'))
make('PitchLens-Source-v0.3.zip', files, root)
