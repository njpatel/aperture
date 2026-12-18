"""Build an agent-installable archive and an external archive checksum."""
import hashlib
import json
import re
import sys
import zipfile
from pathlib import Path

from prepare import ROOT, TAG


def digest(data):
    return hashlib.sha256(data).hexdigest()


def package(dist, output, release, tag, commit, source):
    if not TAG.fullmatch(tag) or not TAG.fullmatch(release):
        raise ValueError('Invalid version')
    if not all(re.fullmatch('[a-f0-9]{40}', s) for s in [commit, source]):
        raise ValueError('Use full source revisions')
    files = sorted(dist.rglob('*'))
    if any(p.is_symlink() or p.suffix == '.map' or p.name.startswith('.env') for p in files):
        raise ValueError('Unexpected files in distribution')
    for name in ['index.html', 'aperture.svg', 'third-party-licenses.json']:
        if not (dist / name).is_file():
            raise ValueError(f'Missing {name}')
    if '/aperture.svg' not in (dist / 'index.html').read_text():
        raise ValueError('Aperture icon is missing from the app shell')
    metadata = dict(aperture=release, t3=tag, upstreamCommit=commit, apertureCommit=source)
    output.mkdir(parents=True, exist_ok=True)
    archive = output / f'aperture-{release}-t3-{tag[1:]}.zip'
    checksums = []
    with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        def add(name, data):
            info = zipfile.ZipInfo(name)
            info.external_attr = 0o100644 << 16
            z.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED)
            checksums.append(f'{digest(data)}  {name}\n')
        for p in files:
            if p.is_file():
                add('frontend/' + p.relative_to(dist).as_posix(), p.read_bytes())
        for name in ['LICENSE', 'TRADEMARK.md', 'AGENTS.md', 'README.md']:
            add(name, (ROOT / name).read_bytes())
        add('release.json', (json.dumps(metadata, indent=2) + '\n').encode())
        add('SHA256SUMS', ''.join(checksums).encode())
    with zipfile.ZipFile(archive) as z:
        if z.testzip() is not None:
            raise ValueError('Corrupt archive')
    archive.with_suffix('.zip.sha256').write_text(f'{digest(archive.read_bytes())}  {archive.name}\n')
    print(archive)
    return archive


if __name__ == '__main__':
    package(Path(sys.argv[1]), Path(sys.argv[2]), *sys.argv[3:])
