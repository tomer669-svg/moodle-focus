#!/usr/bin/env python3
"""Chromium smoke tests against shipped UI files and synthetic, in-memory accounts.

Requires Python Playwright and its Chromium browser. No portal credentials or
network access are used. Screenshots/results are written outside the repository.
"""
import argparse
import csv
import functools
import http.server
import io
import json
import re
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright, expect


ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "moodle-local"
ACCOUNT = "999999999999999"
OTHER = "888888888888888"
DAY_NAMES = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"]


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def synthetic_bootstrap():
    # Load the same isolated data/store used by demo, before popup.js captures DEMO.
    # workspace.html does not load demo.js, so the synthetic override is stable.
    return (ASSETS / "demo.js").read_text() + """
globalThis.MF_DEMO = false;
globalThis.__openedTabs = [];
globalThis.__injected = false;
const smokeSeed = MFDemo47.fixture();
smokeSeed.mfStudy46.profiles[MFDemo47.account].midanet = {
  lessons: [], startDate: '', endDate: '', importedAt: 0, label: ''
};
if (new URL(location.href).searchParams.has('missing-account')) {
  smokeSeed.mfPopupCache4.account = null;
}
globalThis.MFPlatform = Object.freeze({
  storage: MFDemo47.memory(smokeSeed),
  runtime: {getURL: path => new URL(path, location.href).href,
    async sendMessage() { return {ok: true, simulated: true}; }},
  permissions: {async request() { return false; }},
  tabs: {async create(value) { __openedTabs.push(value.url); return {id: 1}; }}
});
"""


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output-dir", type=Path, default=ROOT.parent / "qa-midanet")
    args = parser.parse_args()
    args.output_dir.mkdir(parents=True, exist_ok=True)
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(ASSETS)))
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    base = f"http://127.0.0.1:{server.server_address[1]}/"
    report = {"checks": [], "page_errors": [], "external_requests": [], "screenshots": []}
    active_page = None

    def passed(name):
        report["checks"].append(name)
        print("PASS", name, flush=True)

    def observe(page):
        page.on("pageerror", lambda error: report["page_errors"].append(str(error)))
        page.on("dialog", lambda dialog: dialog.accept())

    def route(request_route):
        url = request_route.request.url
        if url.startswith(base) or url.startswith("data:") or url.startswith("blob:"):
            request_route.continue_()
        else:
            report["external_requests"].append(url)
            request_route.abort()

    def screenshot(page, name):
        target = args.output_dir / name
        page.screenshot(path=str(target), full_page=True)
        report["screenshots"].append(str(target))

    def navigate(page, text):
        page.locator("#nav button").filter(has_text=text).click()

    def imported(page, account=ACCOUNT):
        return page.evaluate("key => MFStudy46.forAccount(state.study46, key).midanet", account)

    def open_import(page):
        navigate(page, "מידע־נט")
        page.get_by_role("button", name="ייבוא מערכת שעות", exact=True).click()
        expect(page.get_by_role("heading", name="ייבוא מערכת שעות ממידע־נט", exact=True)).to_be_visible()

    def file_preview(page, text, name="fictional-timetable.csv"):
        page.get_by_label("בחירת קובץ מערכת שעות", exact=True).set_input_files(
            {"name": name, "mimeType": "text/csv", "buffer": text.encode("utf-8")})
        expect(page.locator(".midanet-preview-row")).to_have_count(2)

    def choose_groups(page, *labels):
        for label in labels:
            page.get_by_label("בחירת סמסטר " + label, exact=True).check()

    def submit_preview(page):
        page.locator(".midanet-import-form button[type=submit]").click()
        expect(page.locator(".midanet-import-form")).to_have_count(0)
        expect(page.locator("#status")).to_contain_text("נשמרו")
        page.wait_for_function("state.tab === 'calendar'")

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True, args=["--no-sandbox"])
            # Genuine demo flow: no synthetic overrides.
            demo_context = browser.new_context(viewport={"width": 1180, "height": 900}, timezone_id="Asia/Jerusalem")
            demo_context.route("**/*", route)
            demo = demo_context.new_page()
            active_page = demo
            observe(demo)
            demo.goto(base + "demo.html")
            expect(demo.locator(".mf-demo-banner")).to_be_visible()
            open_import(demo)
            expect(demo.get_by_label("טבלת מערכת השעות", exact=True)).to_have_attribute("readonly", "")
            expect(demo.get_by_role("button", name="בחירת קובץ Excel / CSV / TSV", exact=True)).to_be_disabled()
            demo.get_by_role("button", name="טען טבלת דוגמה", exact=True).click()
            expect(demo.locator(".midanet-preview-row")).to_have_count(2)
            submit_preview(demo)
            assert imported(demo)["lessons"] and len(imported(demo)["lessons"]) == 2
            expect(demo.locator(".midanet-lesson")).to_have_count(1)
            passed("demo sample preview/save works in isolated memory")
            demo_context.close()

            context = browser.new_context(viewport={"width": 1180, "height": 900}, timezone_id="Asia/Jerusalem")
            context.route("**/*", route)
            context.add_init_script(script=synthetic_bootstrap())
            page = context.new_page()
            active_page = page
            observe(page)
            page.goto(base + "workspace.html?missing-account=1")
            expect(page.get_by_role("heading", name="ייבוא מערכת שעות ממידע־נט", exact=True)).to_be_visible()
            assert page.evaluate("DEMO") is False
            expect(page.get_by_label("טבלת מערכת השעות", exact=True)).to_have_count(0)
            expect(page.locator(".notice")).to_contain_text("לפני הייבוא")
            page.evaluate("""async key => {
              const cache=(await MFPlatform.storage.local.get('mfPopupCache4')).mfPopupCache4;
              await MFPlatform.storage.local.set({mfPopupCache4:{...cache,account:key}});
            }""", ACCOUNT)
            expect(page.get_by_label("טבלת מערכת השעות", exact=True)).to_be_editable()
            passed("syncing an initially missing account automatically enables the import editor")
            dates = page.evaluate("""() => {
              const now=new Date(), earlier=new Date(now), end=new Date(now);
              earlier.setDate(now.getDate()-1);end.setDate(now.getDate()+30);
              return {today:MFStudy46.dayKey(now),earlier:MFStudy46.dayKey(earlier),
                end:MFStudy46.dayKey(end),weekday:now.getDay()};
            }""")
            output = io.StringIO()
            writer = csv.writer(output)
            writer.writerow(["סמסטר", "קוד קורס", "שם הקורס", "שם המרצה", "יום ושעות", "חדר", "אתר"])
            writer.writerow(["א", "001001", "קורס ניסוי פיקטיבי היום", "מרצה לדוגמה", f"יום {DAY_NAMES[dates['weekday']]} 09:00 - 10:30", "א101", "קמפוס לדוגמה"])
            writer.writerow(["שנתי א", "001002", "קורס ניסוי פיקטיבי מחר", "מרצה לדוגמה", f"יום {DAY_NAMES[(dates['weekday'] + 1) % 7]} 14:00 - 15:30", "ב202", "קמפוס לדוגמה"])
            csv_text = output.getvalue()
            personal_count = page.evaluate("MFStudy46.forAccount(state.study46, state.account).lessons.length")

            file_preview(page, csv_text)
            expect(page.locator(".midanet-semesters")).to_be_visible()
            expect(page.locator(".midanet-import-form button[type=submit]")).to_be_disabled()
            expect(page.locator(".midanet-preview-row input:checked")).to_have_count(0)
            choose_groups(page, "א")
            expect(page.locator(".midanet-preview-row")).to_have_count(2)
            expect(page.locator(".midanet-count")).to_contain_text("1 שיעורים נבחרו")
            checkbox = page.get_by_label("ייבוא קורס ניסוי פיקטיבי היום ביום " + DAY_NAMES[dates["weekday"]] + " בשעה 09:00", exact=True)
            checkbox.uncheck()
            expect(page.locator(".midanet-import-form button[type=submit]")).to_be_disabled()
            checkbox.check()
            page.get_by_label("תחילת הטווח", exact=True).fill(dates["today"])
            page.get_by_label("סיום הטווח", exact=True).fill(dates["end"])
            page.get_by_label("שם המערכת (אופציונלי)", exact=True).fill("מערכת בדיקה פיקטיבית")
            screenshot(page, "01-import-preview.png")
            page.get_by_label("סיום הטווח", exact=True).fill(dates["earlier"])
            page.locator(".midanet-import-form button[type=submit]").click()
            expect(page.locator(".midanet-import-form [role=alert]")).to_contain_text("טווח")
            assert len(imported(page)["lessons"]) == 0
            page.get_by_label("סיום הטווח", exact=True).fill(dates["end"])
            submit_preview(page)
            assert len(imported(page)["lessons"]) == 1
            assert imported(page)["lessons"][0]["courseCode"] == "001001"
            expect(page.locator(".midanet-lesson")).to_contain_text("קורס ניסוי פיקטיבי היום")
            passed("CSV upload, explicit semester groups, deselection, invalid date rejection, and selected save")

            navigate(page, "בית")
            expect(page.locator(".midanet-lesson")).to_contain_text("קורס ניסוי פיקטיבי היום")
            navigate(page, "למידה")
            page.get_by_role("button", name="מערכת שעות", exact=True).click()
            page.get_by_label("בחירת תאריך", exact=True).fill(dates["today"])
            page.get_by_label("בחירת תאריך", exact=True).dispatch_event("change")
            expect(page.locator(".midanet-lesson")).to_contain_text("קורס ניסוי פיקטיבי היום")
            navigate(page, "לוח שנה")
            page.get_by_role("button", name="היום", exact=True).click()
            expect(page.locator(".midanet-lesson")).to_contain_text("קורס ניסוי פיקטיבי היום")
            passed("saved import appears on home, daily schedule, and calendar")

            open_import(page)
            file_preview(page, csv_text)
            choose_groups(page, "א", "שנתי א")
            expect(page.locator(".midanet-import-form")).to_contain_text("תחליף את 1 השיעורים")
            expect(page.locator(".midanet-import-form")).to_contain_text("אותו טווח תאריכים")
            submit_preview(page)
            assert len(imported(page)["lessons"]) == 2
            open_import(page)
            file_preview(page, csv_text)
            choose_groups(page, "א", "שנתי א")
            submit_preview(page)
            assert len(imported(page)["lessons"]) == 2
            assert page.evaluate("MFStudy46.forAccount(state.study46, state.account).lessons.length") == personal_count
            passed("reimport replaces the imported batch without duplicates or personal-data loss")

            page.locator("#settings").click()
            page.get_by_label("מצב תצוגה", exact=True).select_option("dark")
            expect(page.locator("html")).to_have_attribute("data-mf-dark", "true")
            navigate(page, "לוח שנה")
            page.get_by_role("button", name="היום", exact=True).click()
            screenshot(page, "02-calendar-dark.png")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            passed("dark-mode calendar renders without document overflow")

            open_import(page)
            file_preview(page, csv_text)
            page.get_by_label("בחירת קובץ מערכת שעות", exact=True).set_input_files(
                {"name": "unsupported.xls", "mimeType": "application/octet-stream", "buffer": b"not a workbook"})
            expect(page.locator(".midanet-preview-row")).to_have_count(0)
            expect(page.locator(".midanet-import-form")).to_have_count(0)
            expect(page.locator(".study-error").first).to_contain_text("XLS")
            file_preview(page, csv_text)
            page.get_by_label("בחירת קובץ מערכת שעות", exact=True).set_input_files(
                {"name": "invalid-encoding.csv", "mimeType": "text/csv", "buffer": b"\xff\xfe\x00"})
            expect(page.locator(".midanet-import-form")).to_have_count(0)
            expect(page.locator(".study-error").first).to_contain_text("UTF-8")
            passed("unsupported/invalid file invalidates an earlier valid preview")

            malicious = csv_text.replace("קורס ניסוי פיקטיבי היום", '<img src=https://example.invalid/injection onerror=globalThis.__injected=true>')
            page.get_by_label("טבלת מערכת השעות", exact=True).fill(malicious)
            page.get_by_role("button", name="הצגת תצוגה מקדימה", exact=True).click()
            expect(page.locator(".midanet-preview-row")).to_have_count(2)
            assert page.evaluate("globalThis.__injected") is False
            assert page.locator('.midanet-preview-host img').count() == 0
            assert report["external_requests"] == []
            passed("HTML-like imported text is inert and importer emits no external request")

            # Changing accounts must discard A's preview and redraw B's import view.
            file_preview(page, csv_text)
            stored_a = imported(page)
            page.evaluate("""async other => {
              const sample=MFStudy46.forAccount(state.study46,state.account).midanet;
              await MFStudy46.importMidanet(other,{...sample,label:'חשבון בדיקה שני'});
              const cache=(await MFPlatform.storage.local.get('mfPopupCache4')).mfPopupCache4;
              await MFPlatform.storage.local.set({mfPopupCache4:{...cache,account:other}});
            }""", OTHER)
            page.wait_for_function("state.account === '888888888888888'")
            stored_b = imported(page, OTHER)
            expect(page.locator(".midanet-import-form")).to_have_count(0)
            expect(page.locator(".midanet-preview-row")).to_have_count(0)
            expect(page.get_by_label("טבלת מערכת השעות", exact=True)).to_have_value("")
            expect(page.locator(".midanet-summary")).to_contain_text("חשבון בדיקה שני")
            assert imported(page) == stored_a
            assert imported(page, OTHER) == stored_b
            passed("account switch discards stale preview and redraws the current account without writes")

            # Reopen an A-bound management view, then switch to B before delete.
            page.evaluate("""async key => {
              const cache=(await MFPlatform.storage.local.get('mfPopupCache4')).mfPopupCache4;
              await MFPlatform.storage.local.set({mfPopupCache4:{...cache,account:key}});
            }""", ACCOUNT)
            page.wait_for_function("state.account === '999999999999999'")
            open_import(page)
            stale_delete = page.get_by_role("button", name="מחיקת מערכת השעות המיובאת", exact=True).element_handle()
            page.evaluate("""async key => {
              const cache=(await MFPlatform.storage.local.get('mfPopupCache4')).mfPopupCache4;
              await MFPlatform.storage.local.set({mfPopupCache4:{...cache,account:key}});
            }""", OTHER)
            page.wait_for_function("state.account === '888888888888888'")
            expect(page.locator(".midanet-summary")).to_contain_text("חשבון בדיקה שני")
            # The UI is rebuilt; exercising the retained, detached handler verifies
            # its account guard rather than accidentally clicking B's new button.
            assert stale_delete is not None
            assert stale_delete.evaluate("button => button.isConnected") is False
            stale_delete.evaluate("button => button.click()")
            expect(page.locator("#status")).to_contain_text("השתנה")
            assert imported(page) == stored_a
            assert imported(page, OTHER) == stored_b
            passed("account switch also blocks a stale management-view delete")

            page.evaluate("""async key => {
              const cache=(await MFPlatform.storage.local.get('mfPopupCache4')).mfPopupCache4;
              await MFPlatform.storage.local.set({mfPopupCache4:{...cache,account:key}});
            }""", ACCOUNT)
            page.wait_for_function("state.account === '999999999999999'")
            open_import(page)
            page.get_by_role("button", name="מחיקת מערכת השעות המיובאת", exact=True).click()
            expect(page.locator("#status")).to_contain_text("נמחקה")
            assert len(imported(page)["lessons"]) == 0
            assert imported(page, OTHER) == stored_b
            assert page.evaluate("MFStudy46.forAccount(state.study46, state.account).lessons.length") == personal_count
            passed("clear removes only current-account import and preserves personal/other-account data")

            page.set_viewport_size({"width": 460, "height": 850})
            file_preview(page, csv_text)
            screenshot(page, "03-import-narrow.png")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            assert page.evaluate("document.querySelector('main').scrollWidth <= document.querySelector('main').clientWidth")
            passed("narrow full-tab importer stays within viewport")

            popup = context.new_page()
            active_page = popup
            observe(popup)
            popup.set_viewport_size({"width": 720, "height": 585})
            popup.goto(base + "popup.html")
            navigate(popup, "מידע־נט")
            expect(popup.get_by_role("heading", name="מידע־נט במרכז הלמידה", exact=True)).to_be_visible()
            assert popup.evaluate("__openedTabs.length") == 0
            popup.get_by_role("button", name="פתיחת מרכז מידע־נט בלשונית מלאה", exact=True).click()
            assert popup.evaluate("__openedTabs.length") == 1
            assert popup.evaluate("__openedTabs[0]").endswith("/workspace.html?midanet=schedule")
            assert popup.evaluate("document.documentElement.scrollWidth <= innerWidth")
            passed("720px popup exposes Mida-net hub and can open its full workspace tab")

            assert report["page_errors"] == [], report["page_errors"]
            assert report["external_requests"] == [], report["external_requests"]
            report["passed"] = True
            report["browser"] = browser.version
            context.close()
            browser.close()
    except Exception as error:
        report["passed"] = False
        report["failure"] = f"{type(error).__name__}: {error}"
        if active_page:
            try:
                screenshot(active_page, "failure.png")
            except Exception:
                pass
        raise
    finally:
        server.shutdown()
        (args.output_dir / "browser-smoke-results.json").write_text(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
