"""Browser acceptance check using only a local copy and fictitious callbacks."""
import time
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
            enable = page.get_by_role("button", name="Enable accessibility")
            enable.click(force=True, timeout=10000)
            page.get_by_text(expected, exact=False).first.wait_for(state="attached", timeout=25000)
            if suffix and page.url != base:
                raise RuntimeError("Callback was retained in the browser URL")
            assert page.evaluate("typeof window.cmProTakeStartupAuthUrl") == "undefined"
            print("PASS " + ("fictitious authentication callback" if suffix else "normal login"), flush=True)
