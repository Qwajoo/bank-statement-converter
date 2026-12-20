import glob
import json
import sqlite3
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:8788"
ROOT = Path(__file__).resolve().parents[1]
PDF = str(ROOT / "implementation-evidence/inputs/competitor.pdf")
CORRUPT = str(ROOT / "implementation-evidence/inputs/corrupt-test.pdf")
DB = next(
    path for path in glob.glob(str(ROOT / ".cache/p0p2-persist/v3/d1/miniflare-D1DatabaseObject/*.sqlite"))
    if not path.endswith("metadata.sqlite")
)


def stored_events():
    with sqlite3.connect(DB) as connection:
        connection.row_factory = sqlite3.Row
        rows = connection.execute("SELECT name, path, props FROM shipsite_events ORDER BY rowid").fetchall()
    return [{"name": row["name"], "path": row["path"], "props": json.loads(row["props"])} for row in rows]


def collect(page):
    requests = []

    def on_request(request):
        if request.url.endswith("/api/_site/events") and request.method == "POST":
            try:
                body = request.post_data_json
            except Exception:
                body = None
            requests.append(body)

    page.on("request", on_request)
    return requests


def names(events, name):
    return [event for event in events if event["name"] == name]


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(headless=True)
    out = {}

    # Fresh frozen pages each record exactly one page_view with the real path.
    for path in ["/", "/pricing/"]:
        before = len(stored_events())
        context = browser.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True)
        context.route("**/api/auth/session", lambda route: route.fulfill(json={"user": None, "csrf_token": ""}))
        page = context.new_page()
        requests = collect(page)
        assert page.goto(BASE + path).status == 200
        page.wait_for_timeout(1700)
        rows = stored_events()[before:]
        views = names(rows, "page_view")
        assert len(views) == 1, (path, rows, requests)
        assert views[0]["path"] == path and views[0]["props"].get("probe") == 1, (path, views)
        out["pageView" + path] = views
        context.close()

    # Home tool: one task_complete, first/additional export once per format, no kit duplicates.
    before = len(stored_events())
    context = browser.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True)
    context.route("**/api/auth/session", lambda route: route.fulfill(json={"user": None, "csrf_token": ""}))
    page = context.new_page()
    requests = collect(page)
    page.goto(BASE + "/")
    page.wait_for_load_state("domcontentloaded")
    page.wait_for_timeout(1700)
    page.locator("input[type=file]").set_input_files(PDF)
    page.get_by_role("button", name="Convert statement", exact=True).click()
    page.wait_for_function("document.querySelector('#tool').dataset.state==='review'")
    confirm = page.locator(".export-bar button").first
    confirm.click()
    page.wait_for_function("document.querySelector('#tool').dataset.state==='complete'")
    confirm.click()
    page.wait_for_timeout(200)
    for attempt in range(2):
        with page.expect_download() as download:
            page.get_by_role("button", name="Download CSV", exact=True).click()
        download.value.save_as(str(ROOT / "implementation-evidence/p0p2-check.csv"))
        page.wait_for_timeout(1500 if attempt == 0 else 1600)
    page.get_by_role("button", name="Opens & calculates", exact=True).click()
    page.wait_for_timeout(200)
    for attempt in range(2):
        with page.expect_download() as download:
            page.get_by_role("button", name="Download XLSX", exact=True).click()
        download.value.save_as(str(ROOT / "implementation-evidence/p0p2-check.xlsx"))
        page.wait_for_timeout(1500 if attempt == 0 else 1700)
    rows = stored_events()[before:]
    task_complete = names(rows, "task_complete")
    assert len(task_complete) == 1, (task_complete, requests)
    assert task_complete[0]["path"] == "/", task_complete
    exports = names(rows, "export")
    assert len(exports) == 2, (exports, requests)
    assert exports[0]["props"] == {
        "lane": "free", "format": "csv", "artifact_type": "transactions",
        "input_source": "own_file", "export_kind": "first",
    }, exports
    assert exports[1]["props"] == {
        "lane": "free", "format": "xlsx", "artifact_type": "transactions",
        "input_source": "own_file", "export_kind": "additional",
    }, exports
    assert len(names(rows, "usability_confirmed")) == 1, rows
    assert len(names(rows, "task_start")) == 1, rows
    assert len(names(rows, "page_view")) == 1 and names(rows, "page_view")[0]["path"] == "/", rows
    out["statementTool"] = {
        "pageViews": names(rows, "page_view"),
        "taskComplete": task_complete,
        "exports": exports,
        "usability": names(rows, "usability_confirmed"),
    }
    context.close()

    # Empty/unreadable input records zero task_complete.
    before = len(stored_events())
    context = browser.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True)
    context.route("**/api/auth/session", lambda route: route.fulfill(json={"user": None, "csrf_token": ""}))
    page = context.new_page()
    requests = collect(page)
    page.goto(BASE + "/")
    page.wait_for_load_state("domcontentloaded")
    page.locator("input[type=file]").set_input_files(CORRUPT)
    page.get_by_role("button", name="Convert statement", exact=True).click()
    page.wait_for_function("document.querySelector('#tool').dataset.state==='error'")
    page.wait_for_timeout(1500)
    rows = stored_events()[before:]
    assert len(names(rows, "task_complete")) == 0, rows
    out["emptyOrUnreadableTaskComplete"] = len(names(rows, "task_complete"))
    context.close()

    # Pricing navigation + offer CTA separation; no cta_click pricing, no fake page_view.
    before = len(stored_events())
    context = browser.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True)
    context.route("**/api/auth/session", lambda route: route.fulfill(json={"user": None, "csrf_token": ""}))
    context.route("**/api/auth/google/start**", lambda route: route.fulfill(status=200, content_type="text/html", body="<html><body>signin-stub</body></html>"))
    page = context.new_page()
    requests = collect(page)
    page.goto(BASE + "/")
    page.wait_for_load_state("domcontentloaded")
    page.wait_for_timeout(1600)
    page.locator("footer a[href='/pricing/']").first.click()
    page.wait_for_load_state("domcontentloaded")
    page.wait_for_timeout(1700)
    page.locator("#cta-plus").click()
    page.wait_for_timeout(500)
    rows = stored_events()[before:]
    navigate = names(rows, "pricing_navigate")
    assert len(navigate) == 1, (rows, requests)
    assert navigate[0]["path"] == "/" and navigate[0]["props"] == {"source": "home", "destination": "/pricing/"}, navigate
    opens = names(rows, "offer_modal_open")
    assert len(opens) == 1, (rows, requests)
    assert opens[0]["props"] == {"moment": "pricing", "offer_id": "plus_monthly_v3", "source": "pricing"}, opens
    assert opens[0]["path"] == "/pricing/", opens
    assert not [e for e in names(rows, "cta_click") if e["props"].get("moment") == "pricing"], rows
    pricing_views = [e for e in names(rows, "page_view") if e["path"] == "/pricing/"]
    assert len(pricing_views) == 1, rows
    out["pricingFlow"] = {
        "pricingNavigate": navigate,
        "offerModalOpen": opens,
        "pageViews": names(rows, "page_view"),
    }
    context.close()

    # Entry sources from the tool: batch choice and quota panel.
    for scenario in ["batch", "quota"]:
        before = len(stored_events())
        context = browser.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True)
        context.route("**/api/auth/session", lambda route: route.fulfill(json={"user": None, "csrf_token": ""}))
        if scenario == "quota":
            context.add_init_script("localStorage.setItem('bsc:free-usage', JSON.stringify({day:new Date().toISOString().slice(0,10),pages:5,jobs:[]}))")
        page = context.new_page()
        requests = collect(page)
        page.goto(BASE + "/")
        page.wait_for_load_state("domcontentloaded")
        page.wait_for_timeout(1600)
        if scenario == "batch":
            page.locator("input[type=file]").set_input_files([PDF, PDF])
            page.wait_for_timeout(200)
        else:
            page.locator("input[type=file]").set_input_files(PDF)
            page.get_by_role("button", name="Convert statement", exact=True).click()
            page.wait_for_function("document.querySelector('#tool').dataset.state==='quota'")
        link = page.locator(f"a[data-pricing-source='{scenario}']").first
        assert link.count() == 1, (scenario, page.locator("#tool").inner_text())
        link.click()
        page.wait_for_load_state("domcontentloaded")
        page.wait_for_timeout(1700)
        rows = stored_events()[before:]
        navigate = names(rows, "pricing_navigate")
        assert len(navigate) == 1, (scenario, rows, requests)
        assert navigate[0]["path"] == "/" and navigate[0]["props"] == {"source": scenario, "destination": "/pricing/"}, (scenario, navigate)
        assert len([e for e in names(rows, "page_view") if e["path"] == "/pricing/"]) == 1, (scenario, rows)
        out["source_" + scenario] = navigate
        context.close()

    # Failed checkout creates no checkout_started event.
    before = len(stored_events())
    context = browser.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True)
    context.route("**/api/auth/session", lambda route: route.fulfill(json={"user": {"id": "test-account", "email": "local@example.invalid"}, "csrf_token": "fixture"}))
    context.route("**/api/pancake/checkout", lambda route: route.fulfill(status=503, json={"error": "configuration_unavailable"}))
    page = context.new_page()
    requests = collect(page)
    page.goto(BASE + "/pricing/")
    page.wait_for_load_state("domcontentloaded")
    page.wait_for_timeout(1700)
    page.locator("#cta-plus").click()
    page.wait_for_timeout(700)
    rows = stored_events()[before:]
    assert len(names(rows, "offer_modal_open")) == 1, (rows, requests)
    assert len(names(rows, "checkout_started")) == 0, (rows, requests)
    assert "Checkout unavailable" in page.locator(".checkout-status").inner_text()
    out["failedCheckoutStarted"] = len(names(rows, "checkout_started"))
    context.close()

    browser.close()
    (ROOT / "implementation-evidence/p0-p2-browser-results.json").write_text(json.dumps(out, indent=2), encoding="utf8")
    print(json.dumps(out, indent=2))
