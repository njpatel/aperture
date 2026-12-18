import hashlib
import json
import tempfile
import unittest
import zipfile
from pathlib import Path

from package_release import package
from plan import latest, plan

BASE = dict(tag='v0.1.16', commit='a' * 40, aperture='0.1.0')
NIGHTLY = 'v0.1.17-nightly.20261218.6431'


def release(tag, draft=False):
    return dict(tag_name=tag, draft=draft, prerelease='nightly' in tag)


def jobs(*tags, published=(), base=BASE):
    return plan(base, [release(tag) for tag in tags], published, lambda _: 'b' * 40)


class Releases(unittest.TestCase):
    def test_release_filter(self):
        items = [release(tag) for tag in ('update-feed', 'v0.1.17-preview.20261218.6432',
                                          'v0.1.9', 'v0.1.16', NIGHTLY,
                                          'v0.1.17-nightly.20261218.900')]
        items.append(release('v0.1.20', draft=True))
        self.assertEqual(latest(items, False), 'v0.1.16')
        self.assertEqual(latest(items, True), NIGHTLY)

    def test_first_release_and_repeat(self):
        targets = jobs('v0.1.16', NIGHTLY)
        self.assertEqual([t['kind'] for t in targets], ['stable', 'nightly'])
        self.assertEqual(targets[0]['sha'], BASE['commit'])
        self.assertEqual(targets[1]['release'], 'v0.1.0-nightly.20261218.6431')
        self.assertFalse(jobs('v0.1.16', NIGHTLY, published={t['release'] for t in targets}))

    def test_stable_upgrade_requires_merged_pin(self):
        result = jobs('v0.1.17', NIGHTLY, published={'v0.1.0'})
        self.assertEqual(len(result), 1)
        self.assertEqual(result[0]['kind'], 'upgrade')
        self.assertEqual(result[0]['release'], 'v0.1.1')
        pinned = dict(BASE, aperture='0.1.1', stable=dict(tag='v0.1.17', commit='b' * 40))
        self.assertEqual(jobs('v0.1.17', base=pinned)[0],
                         dict(kind='stable', release='v0.1.1', tag='v0.1.17', sha='b' * 40))

    def test_packaging(self):
        with tempfile.TemporaryDirectory() as tmp:
            d = Path(tmp) / 'dist'
            d.mkdir()
            for name in ('index.html', 'aperture.svg', 'third-party-licenses.json'):
                (d / name).write_text('/aperture.svg')
            def build():
                return package(d, d.parent, 'v0.1.0', BASE['tag'], BASE['commit'], 'c' * 40)
            path = build()
            data = path.read_bytes()
            self.assertEqual(data, build().read_bytes())
            self.assertEqual(path.with_suffix('.zip.sha256').read_text().split()[0],
                             hashlib.sha256(data).hexdigest())
            with zipfile.ZipFile(path) as z:
                self.assertEqual(json.loads(z.read('release.json'))['t3'], BASE['tag'])
                files = {}
                for line in z.read('SHA256SUMS').decode().splitlines():
                    sha, name = line.split('  ', 1)
                    files[name] = sha
                    self.assertEqual(hashlib.sha256(z.read(name)).hexdigest(), sha)
                self.assertEqual(set(z.namelist()), set(files) | {'SHA256SUMS'})
            (d / 'secret.map').touch()
            with self.assertRaises(ValueError):
                build()
            (d / 'secret.map').unlink()
            (d / 'link').symlink_to('index.html')
            with self.assertRaises(ValueError):
                build()
