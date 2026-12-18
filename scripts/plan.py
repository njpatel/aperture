"""Select published T3 releases and pin the exact Git commits to build."""
import json
import re
import subprocess
import sys
from prepare import BASE, TAG, UPSTREAM


def version(tag):
    return tuple(map(int, re.findall(r'\d+', tag)))


def latest(releases, nightly):
    tags = [r['tag_name'] for r in releases
            if not r['draft'] and TAG.fullmatch(r['tag_name'])
            and r['prerelease'] == nightly and ('-nightly.' in r['tag_name']) == nightly]
    return max(tags, key=version, default=None)


def resolve(tag):
    if not TAG.fullmatch(tag):
        raise ValueError(tag)
    ref = 'refs/tags/' + tag
    lines = subprocess.check_output(
        ['git', 'ls-remote', '--tags', UPSTREAM, ref, ref + '^{}'], text=True)
    refs = {line.split()[1]: line.split()[0] for line in lines.splitlines()}
    sha = refs.get(ref + '^{}') or refs[ref]
    if not re.fullmatch('[0-9a-f]{40}', sha):
        raise ValueError(tag)
    return sha


def plan(base, releases, published, lookup=resolve):
    stable, nightly = latest(releases, False), latest(releases, True)
    pinned = base.get('stable', base)
    current = 'v' + base['aperture']
    if not re.fullmatch(r'v\d+\.\d+\.\d+', current):
        raise ValueError('Expected a stable Aperture version')
    jobs = []
    if current not in published:
        jobs.append(dict(kind='stable', tag=pinned['tag'], sha=pinned['commit'], release=current))
    if stable and version(stable) > version(pinned['tag']):
        major, minor, patch = version(current)
        jobs.append(dict(kind='upgrade', tag=stable, sha=lookup(stable),
                         release=f'v{major}.{minor}.{patch + 1}'))
    if nightly and version(nightly)[:3] > version(stable or pinned['tag']):
        name = current + '-' + nightly.split('-', 1)[1]
        if name not in published:
            jobs.append(dict(kind='nightly', tag=nightly, sha=lookup(nightly), release=name))
    return jobs


if __name__ == '__main__':
    history = json.load(sys.stdin)
    stable = subprocess.check_output(['gh', 'api', 'repos/pingdotgg/t3code/releases/latest'])
    candidates = json.loads(subprocess.check_output(
        ['gh', 'api', 'repos/pingdotgg/t3code/releases?per_page=100']))
    candidates.append(json.loads(stable))
    jobs = plan(BASE, candidates, {r['tag_name'] for r in history if not r['draft']})
    print('matrix=' + json.dumps({'include': jobs}, separators=(',', ':')))
    print('pending=' + ('true' if jobs else 'false'))
