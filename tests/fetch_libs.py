#!/usr/bin/env python3
"""Download Ubuntu .deb packages (with dependencies) into a local folder without root, for Playwright Chromium."""
import gzip, io, os, re, subprocess, sys, urllib.request, concurrent.futures

BASE = 'http://archive.ubuntu.com/ubuntu/'
OUT = '/tmp/pwlibs'
DEBS = '/tmp/pwdebs'
INDEX = '/tmp/pw/index'
ROOTS = ['libx11-6', 'libxcomposite1', 'libxdamage1', 'libxext6', 'libxfixes3', 'libxrandr2', 'libasound2t64',
         'libatk1.0-0t64', 'libatk-bridge2.0-0t64', 'libatspi2.0-0t64', 'libcairo2', 'libcups2t64', 'libdbus-1-3',
         'libdrm2', 'libgbm1', 'libglib2.0-0t64', 'libnspr4', 'libnss3', 'libpango-1.0-0', 'libxcb1', 'libxkbcommon0',
         'libgl1', 'libegl1', 'libfontconfig1', 'libfreetype6', 'fonts-dejavu-core']

os.makedirs(INDEX, exist_ok=True)
os.makedirs(DEBS, exist_ok=True)
os.makedirs(OUT, exist_ok=True)

def fetch(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 1000:
        return
    req = urllib.request.Request(url, headers={'User-Agent': 'curl/8'})
    with urllib.request.urlopen(req, timeout=120) as r, open(path, 'wb') as f:
        f.write(r.read())

def load_index(comp):
    p = os.path.join(INDEX, comp + '.gz')
    fetch(BASE + 'dists/noble/%s/binary-amd64/Packages.gz' % comp, p)
    text = gzip.open(p, 'rt', encoding='utf-8', errors='replace').read()
    pkgs = {}
    for stanza in text.split('\n\n'):
        if not stanza.strip():
            continue
        d = {}
        key = None
        for line in stanza.split('\n'):
            if line[:1] in (' ', '\t') and key:
                d[key] += '\n' + line.strip()
            elif ':' in line:
                key, val = line.split(':', 1)
                d[key] = val.strip()
        if 'Package' in d and d.get('Architecture') == 'amd64' and 'Filename' in d:
            d['_deps'] = parse_deps(d.get('Depends', ''))
            d['_provides'] = [x.strip().split(' ')[0] for x in d.get('Provides', '').split(',') if x.strip()]
            pkgs.setdefault(d['Package'], []).append(d)
    return pkgs

def parse_deps(s):
    out = []
    for part in s.split(','):
        part = part.strip()
        if not part:
            continue
        alts = []
        for alt in part.split('|'):
            name = alt.strip().split(' ')[0].split(':')[0]
            if name:
                alts.append(name)
        if alts:
            out.append(alts)
    return out

installed = set()
status = '/var/lib/dpkg/status'
if os.path.exists(status):
    for stanza in open(status, encoding='utf-8', errors='replace').read().split('\n\n'):
        m = re.search(r'^Package: (.+)$', stanza, re.M)
        st = re.search(r'^Status: (.+)$', stanza, re.M)
        if m and st and 'install ok installed' in st.group(1):
            installed.add(m.group(1).strip())

print('installed packages in dpkg db:', len(installed))
pkgs = {}
pkgs.update(load_index('main'))
pkgs.update(load_index('universe'))
print('index packages:', len(pkgs))

# choose the highest version candidate (base release usually has one)
def pick(name):
    cands = pkgs.get(name)
    if not cands:
        return None
    cands = sorted(cands, key=lambda d: d.get('Version', ''))
    return cands[-1]

provides = {}
for name, lst in pkgs.items():
    for d in lst:
        for p in d['_provides']:
            provides.setdefault(p, []).append(name)

selected = {}
queue = list(ROOTS)
missing = []
while queue:
    name = queue.pop(0)
    if name in selected or name in installed:
        continue
    d = pick(name)
    if d is None:
        if name in provides and provides[name]:
            alt = pick(provides[name][0])
            if alt:
                d = alt
                name = alt['Package']
        if d is None:
            missing.append(name)
            continue
    if name in selected:
        continue
    selected[name] = d
    for alts in d['_deps']:
        # pick first alternative available (or already installed)
        chosen = None
        for a in alts:
            if a in installed or a in selected or pick(a) is not None or (a in provides):
                chosen = a
                break
        if chosen and chosen not in installed and chosen not in selected:
            queue.append(chosen)

print('selected:', len(selected), 'missing:', missing)
for n in sorted(selected):
    print('  ', n, selected[n].get('Version'))

def dl(item):
    name, d = item
    path = os.path.join(DEBS, name + '.deb')
    try:
        fetch(BASE + d['Filename'], path)
        return name, True
    except Exception as e:
        return name, str(e)

with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
    for name, res in ex.map(dl, sorted(selected.items())):
        if res is not True:
            print('DOWNLOAD FAIL', name, res)

# extract
ok = 0
for name in sorted(selected):
    deb = os.path.join(DEBS, name + '.deb')
    if not os.path.exists(deb):
        continue
    r = subprocess.run(['dpkg-deb', '-x', deb, OUT], capture_output=True, text=True)
    if r.returncode == 0:
        ok += 1
    else:
        print('EXTRACT FAIL', name, r.stderr[:200])
print('extracted', ok, 'debs into', OUT)
