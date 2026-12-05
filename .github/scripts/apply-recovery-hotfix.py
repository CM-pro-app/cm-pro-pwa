"""Audited, scoped bridge for a released artifact whose source SHA is unavailable."""
from hashlib import sha256
from pathlib import Path
import sys

ROOT = Path(sys.argv[1])
pinned = {
    'index.html': '70ccfd274ef5f56228eba62e99a93fae6aec491a07ebae28a9895dc55f872acd',
    'main.dart.js': '7387e6205bb225b2bcd1c31d91ae924d79eac5e4eff4a0e5292634e98c632c3b',
    'cm_pro_sw.js': '6d834552cbf71600e85a8475140d3bb0e56d1eb265fba4dfe200bf56493c1fe2',
}
for name, expected in pinned.items():
    if sha256((ROOT / name).read_bytes()).hexdigest() != expected:
        raise SystemExit('Recovery bridge is pinned to one release; refresh or remove it before replacing that release.')

def update(name, original, replacement):
    target = ROOT / name
    raw = target.read_bytes()
    if raw.count(original) != 1:
        raise SystemExit('Unexpected release layout: ' + name)
    target.write_bytes(raw.replace(original, replacement, 1))

shim = (Path(__file__).parent / 'recovery-bootstrap.js').read_bytes()
(ROOT / 'cm_pro_recovery_bootstrap.js').write_bytes(shim)
update('index.html', b'<script src="flutter_bootstrap.js" async></script>',
       b'<script src="cm_pro_recovery_bootstrap.js"></script>\n  <script src="flutter_bootstrap.js" async></script>')
update('main.dart.js', b'q=A.bMe(A.hx(r.location.href,0,null))',
       b'q=A.bMe(A.hx((typeof r.cmProTakeStartupAuthUrl==="function"?r.cmProTakeStartupAuthUrl():null)||r.location.href,0,null))')
fingerprint = sha256(shim + (ROOT / 'main.dart.js').read_bytes()).hexdigest()[:20]
update('cm_pro_sw.js', b'cm-pro-shell-4cff6e9d0492db891e2f',
       ('cm-pro-shell-' + fingerprint).encode())
update('cm_pro_sw.js', b'"cm_pro_update.js",', b'"cm_pro_recovery_bootstrap.js", "cm_pro_update.js",')
print('Applied one release-pinned recovery bridge; business bundle otherwise unchanged.')
