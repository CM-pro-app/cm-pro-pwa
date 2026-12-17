"""Browser acceptance check using only a local copy and fictitious callbacks."""
import time
import subprocess
import unicodedata
from urllib.parse import urlsplit
from urllib.request import urlopen
from playwright.sync_api import sync_playwright

base = "http://127.0.0.1:8765/cm-pro-pwa/"
for _ in range(40):
    try:
        with urlopen(base, timeout=1) as response:
            if response.status == 200:
                break
    except OSError:
        time.sleep(0.25)
else:
    raise RuntimeError("Local fixture did not start")

with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome', args=['--enable-unsafe-swiftshader'])
    cases = (
        ("#type=recovery&access_token=INERT_TEST&refresh_token=INERT_TEST", "Créer votre mot de passe"),
        ("#type=invite&access_token=INERT_TEST&refresh_token=INERT_TEST", "Créer votre mot de passe"),
        ("#error=access_denied&error_code=otp_expired", "Ce lien est invalide ou expiré."),
        ("?type=recovery&token_hash=INERT_TEST", "Créer votre mot de passe"),
        ("", "Se connecter"),
    )
    for suffix, expected in cases:
        with browser.new_context(service_workers="block") as context:
            def intercept(route):
                request = route.request
                url = urlsplit(request.url)
                if request.method == 'GET' and (
                    request.url.startswith(base) or url.scheme in ('blob', 'data')
                    or (url.scheme == 'https' and url.hostname in ('www.gstatic.com', 'fonts.gstatic.com'))
                ):
                    route.continue_()
                else:
                    print('Blocked non-fixture request:', url.hostname or url.scheme, flush=True)
                    route.abort()
            context.route("**/*", intercept)
            page = context.new_page()
            page.on("pageerror", lambda error: print("Browser error:", str(error).splitlines()[0][:230], flush=True))
            page.on("requestfailed", lambda req: print("Failed asset:", urlsplit(req.url).path.split("/")[-1][:80], req.failure, flush=True))
            page.on("console", lambda msg: print("Browser console:", msg.text[:230], flush=True) if msg.type == 'error' else None)
            page.goto(base + suffix, wait_until="domcontentloaded")
            page.locator("#cm-pro-startup").wait_for(state="detached", timeout=25000)
            def normalized(value):
                return ' '.join(unicodedata.normalize('NFKD', value)
                                .encode('ascii', 'ignore').decode().lower().split())
            for attempt in range(24):
                read = subprocess.run(
                    ['tesseract', 'stdin', 'stdout', '--psm', '11'],
                    input=page.screenshot(), capture_output=True, check=True,
                ).stdout.decode()
                if normalized(expected) in normalized(read):
                    break
                if expected == 'Créer votre mot de passe':
                    # The dark AppBar is missed by sparse full-page OCR.
                    # Retain the same visible title assertion on its own line.
                    title = subprocess.run(
                        ['tesseract', 'stdin', 'stdout', '--psm', '7'],
                        input=page.screenshot(clip={'x': 0, 'y': 0, 'width': 600, 'height': 56}),
                        capture_output=True, check=True,
                    ).stdout.decode()
                    if normalized(expected) in normalized(title):
                        break
                page.wait_for_timeout(450)
            else:
                raise RuntimeError('Wrong visible screen for fixture; expected: ' + expected
                                   + '; observed: ' + normalized(read)[:350])
            if suffix and page.url != base:
                raise RuntimeError("Callback was retained in the browser URL")
            assert page.evaluate("typeof window.cmProTakeStartupAuthUrl") == "undefined"
            print("PASS " + ("fictitious authentication callback" if suffix else "normal login"), flush=True)
