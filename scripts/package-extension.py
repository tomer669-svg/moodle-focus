#!/usr/bin/env python3
"""Build the encrypted preview ZIP from runtime source files, without personal data."""
import hashlib
import json
from pathlib import Path
import zipfile

root = Path(__file__).resolve().parents[1]
source = root / 'moodle-local'
manifest = json.loads((source / 'manifest.json').read_text())
if manifest['version'] != '0.4.10' or manifest.get('version_name') != '4.10':
    raise SystemExit('Update the package version/name before building another version.')
files = sorted(p for p in source.rglob('*') if p.is_file() and
               (p.suffix in {'.js', '.html', '.css', '.json'} or p.name == 'README.txt' or p.parent.name == 'icons' and p.suffix == '.png'))
refs = [manifest['background']['service_worker'], manifest['action']['default_popup']]
for content_script in manifest.get('content_scripts', []):
    refs.extend(content_script.get('js', []))
    refs.extend(content_script.get('css', []))
refs.extend(manifest['icons'].values())
for ref in refs:
    if (source / ref) not in files:
        raise SystemExit(f'Missing packaged manifest reference: {ref}')
output = root / 'dist' / 'Moodle_Focus_4.10_Encrypted_Preview.zip'
output.parent.mkdir(exist_ok=True)
with zipfile.ZipFile(output, 'w', compression=zipfile.ZIP_STORED) as archive:
    for path in files:
        entry = zipfile.ZipInfo(path.relative_to(source).as_posix(), (2026, 12, 3, 0, 0, 0))
        entry.create_system = 3
        entry.compress_type = zipfile.ZIP_STORED
        entry.external_attr = 0o644 << 16
        archive.writestr(entry, path.read_bytes())
with zipfile.ZipFile(output) as archive:
    if archive.testzip() is not None:
        raise SystemExit('ZIP checksum validation failed.')
print(json.dumps({'file': str(output.relative_to(root)), 'version': manifest['version'],
                  'files': len(files), 'bytes': output.stat().st_size,
                  'sha256': hashlib.sha256(output.read_bytes()).hexdigest()}, indent=2))
