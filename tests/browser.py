import os
import re
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base = sys.argv[1] if len(sys.argv)>1 else "http://127.0.0.1:8320/"
with sync_playwright() as p:
    args = {"executable_path": os.environ["LAB_BROWSER"]} if os.environ.get("LAB_BROWSER") else {}
    browser = p.chromium.launch(**args)
    for width, height in [(1440,900),(390,844),(320,780)]:
        page = browser.new_page(viewport={"width":width,"height":height}, accept_downloads=True)
        problems = []
        page.on("pageerror", lambda exc: problems.append(str(exc)))
        page.goto(base, wait_until="load")
        expect(page.locator("#timeline button")).to_have_count(7)
        expect(page.get_by_role("heading", name="Find a time that fits.")).to_be_visible()
        page.get_by_role("button", name="Try a daylight-saving example").focus()
        page.keyboard.press("Enter")
        expect(page.locator("#local-times")).to_contain_text("01:30 GMT-5 to 03:30 GMT-4")
        expect(page.locator("#local-times")).to_contain_text("12:00 GMT+5:30 to 13:00")
        expect(page.locator("#slot")).to_have_value("1805005800000")
        with page.expect_download() as task:
            page.get_by_role("link",name="Download .ics").click()
        ics = Path(task.value.path()).read_bytes()
        assert b"DTSTART:20270314T063000Z\r\nDTEND:20270314T073000Z" in ics
        page.get_by_role("button", name="Copy times").click()
        expect(page.locator("#copy-status")).to_have_text(re.compile("Local meeting times copied.|Copy the selected text."))
        page.get_by_role("button",name="Next week").click()
        expect(page.locator("#date")).to_have_value("2027-03-19")
        page.get_by_role("button",name="Previous week").click()
        expect(page.locator("#date")).to_have_value("2027-03-12")
        page.get_by_role("button",name="Add a city").click()
        expect(page.get_by_role("combobox",name="City 3",exact=True)).to_be_focused()
        page.get_by_role("combobox",name="City 3",exact=True).select_option("Asia/Kolkata")
        expect(page.locator("#settings-error")).to_contain_text("different time zone")
        page.get_by_role("button",name="Remove city 3").click()
        expect(page.locator("#settings-error")).to_be_hidden()
        page.locator("#duration").select_option("120")
        expect(page.locator("#summary")).to_contain_text("120-minute")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"),f"Overflow at {width}"
        assert not problems,problems
        if os.environ.get("LAB_SHOTS"):
            page.get_by_role("button",name="Try a daylight-saving example").click()
            expect(page.locator("#local-times")).to_contain_text("01:30 GMT-5 to 03:30 GMT-4")
            page.screenshot(path=os.path.join(os.environ["LAB_SHOTS"], f"overlap-{width}.png"),full_page=True)
        page.close()
        print(f"PASS: live scheduling, DST, download, clipboard, controls at {width}px")
    browser.close()
