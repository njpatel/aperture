"""Apply Aperture to an isolated checkout of a published T3 tag."""
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = json.loads((ROOT / 'upstream.json').read_text())
TAG = re.compile(r'v\d+\.\d+\.\d+(?:-nightly\.\d{8}\.\d+)?')
UPSTREAM = 'https://github.com/pingdotgg/t3code.git'


def prepare(directory, tag, commit):
    if not TAG.fullmatch(tag) or not re.fullmatch('[a-f0-9]{40}', commit):
        raise ValueError('Expected a release tag and a full commit SHA')
    directory = directory.resolve()
    if directory == ROOT or ROOT in directory.parents and ROOT / '.build' not in directory.parents:
        raise ValueError('Use a separate directory under .build')
    directory.mkdir(parents=True, exist_ok=True)

    def git(*args):
        return subprocess.check_output(['git', *args], cwd=directory, text=True).strip()

    if not any(directory.iterdir()):
        git('init', '-q')
    if not (directory / '.git').is_dir() or git('status', '--porcelain'):
        raise RuntimeError('Use an empty directory or a clean dedicated T3 checkout')
    for ref, sha in [(BASE['tag'], BASE['commit']), (tag, commit)]:
        if ref not in git('tag', '--list', ref).splitlines():
            git('fetch', '--no-tags', '--depth=1', UPSTREAM, f'refs/tags/{ref}:refs/tags/{ref}')
        if git('rev-parse', f'refs/tags/{ref}^{{commit}}') != sha:
            raise ValueError(f'Unexpected commit for {ref}')
    git('switch', '--detach', commit)
    web = directory / 'apps/web'
    for item in (ROOT / 'overlay').rglob('*'):
        if not item.is_file():
            continue
        destination = directory / item.relative_to(ROOT / 'overlay')
        if destination.exists() or destination.is_symlink():
            raise FileExistsError(destination)
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(item, destination)
    for name, updates in json.loads((ROOT / 'translations.json').read_text()).items():
        path = web / 'src/i18n/translations' / name
        original = path.read_text()
        current = json.loads(original)
        additions = {key: value for key, value in updates.items() if key not in current}
        if additions:
            extra = json.dumps(additions, ensure_ascii=False, indent=2)
            merged = original.rstrip()[:-1].rstrip() + (',' if current else '') + extra[1:] + '\n'
            if json.loads(merged) != current | additions:
                raise ValueError(f'Failed to merge translations for {name}')
            path.write_text(merged)
    for pattern in ['apple-touch-icon.png', 'favicon*.png', 'favicon.ico', 'icon-*x*.png']:
        for icon in (web / 'public').glob(pattern):
            icon.unlink()
    git('apply', '--3way', str(ROOT / 'integration.patch'))
    print(f'Prepared {tag} at {commit}')


if __name__ == '__main__':
    target = BASE.get('stable', BASE)
    prepare(Path(sys.argv[1]), *sys.argv[2:] or [target['tag'], target['commit']])
