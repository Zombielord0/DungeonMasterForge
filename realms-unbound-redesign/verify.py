"""Run with Python Playwright; set CHROMIUM_BIN for a custom executable."""
import os, re, struct, zlib
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parent
def png(width, height, rgb):
    def chunk(name, data):
        return struct.pack(">I", len(data)) + name + data + struct.pack(">I", zlib.crc32(name + data))
    raw = (b"\0" + bytes(rgb) * width) * height
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b""))


def check_portraits(page):
    app = page
    editor = app.locator("#portrait-edit")
    upload = editor.get_by_label("Choose image")
    image = app.locator("#portrait-image")
    status = editor.get_by_role("status")
    button = app.locator("#portrait-button")
    size_before = button.bounding_box()
    assert size_before["width"] >= 44 and size_before["height"] >= 44
    button.focus()
    page.keyboard.press("Enter")
    expect(editor).to_be_visible()
    expect(upload).to_be_focused()
    upload.set_input_files({"name": "bad.svg", "mimeType": "image/svg+xml", "buffer": b'<svg xmlns="http://www.w3.org/2000/svg"></svg>'})
    expect(status).to_have_text("Choose a JPG, PNG, or WebP image.")
    upload.set_input_files({"name": "corrupt.png", "mimeType": "image/png", "buffer": b"\x89PNG\r\n\x1a\ninvalid"})
    expect(status).to_have_text("Couldn’t open this image. Try another file.")
    upload.set_input_files({"name": "landscape.png", "mimeType": "image/png", "buffer": png(1600, 800, (95, 18, 18))})
    expect(status).to_have_text(re.compile("Portrait saved|Portrait updated for"))
    editor.get_by_role("button", name="Done").click()
    expect(button).to_be_focused()
    expect(button).to_have_accessible_name("Change portrait for Lyra Thorne")
    page.wait_for_function("document.querySelector('#portrait-image').naturalWidth === 512")
    assert image.evaluate("(e)=> e.naturalHeight === 256 && getComputedStyle(e).objectFit === 'contain'")
    assert button.bounding_box()["width"] == size_before["width"]
    assert button.bounding_box()["height"] == size_before["height"]
    lyra = image.get_attribute("src")
    assert len(lyra) < 1600000
    switcher = app.locator(".hero-controls button[data-open=roster]")
    switcher.click()
    app.get_by_role("button", name="Mira Stonebrow").click()
    expect(image).not_to_be_visible()
    expect(button).to_have_accessible_name("Add portrait for Mira Stonebrow")
    button.click()
    upload.set_input_files({"name": "tall.png", "mimeType": "image/png", "buffer": png(550, 1100, (9, 76, 125))})
    expect(status).to_have_text(re.compile("Portrait saved|Portrait updated for"))
    editor.get_by_role("button", name="Done").click()
    page.wait_for_function("document.querySelector('#portrait-image').naturalHeight === 512")
    assert image.evaluate("(e)=> e.naturalWidth") == 256
    mira = image.get_attribute("src")
    assert mira != lyra
    switcher.click()
    app.get_by_role("button", name="Lyra Thorne").click()
    expect(image).to_have_attribute("src", lyra)
    page.reload()
    expect(image).to_have_attribute("src", lyra)
    switcher.click()
    app.get_by_role("button", name="Mira Stonebrow").click()
    expect(image).to_have_attribute("src", mira)
    button.click()
    editor.get_by_role("button", name="Remove image").click()
    expect(status).to_have_text("Portrait removed.")
    editor.get_by_role("button", name="Done").click()
    expect(image).not_to_be_visible()
    switcher.click()
    app.get_by_role("button", name="Lyra Thorne").click()
    expect(image).to_have_attribute("src", lyra)
    page.reload()
    switcher.click()
    app.get_by_role("button", name="Mira Stonebrow").click()
    expect(image).not_to_be_visible()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_BIN"), args=["--no-sandbox"])
    for w, h in [(320,568),(390,844),(700,820),(768,1024),(1440,900),(2560,1440)]:
        page = browser.new_page(viewport=dict(width=w, height=h))
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(Path(os.environ.get("PREVIEW_HTML",root / "index.html")).resolve().as_uri())
        expect(page.get_by_role("heading",name="Lyra Thorne")).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        attack = page.get_by_role("button",name="Roll Longbow attack")
        assert attack.bounding_box()["y"] < h and attack.bounding_box()["height"] >= 44
        assert page.locator("#conditions").evaluate("(e) => e.open") == (w > 700)
        assert page.locator("#ability-scores").evaluate("(e) => e.open") == (w > 700)
        if w <= 700:
            page.locator("#ability-scores summary").click()
            expect(page.locator("#scores-list")).to_be_visible()
            page.locator("#ability-scores summary").click()

        nav = page.get_by_role("navigation", name="Player tools")
        if w <= 700:
            expect(nav).to_be_visible()
            initial = nav.bounding_box()
            assert abs(initial["y"] + initial["height"] - h) < 1
            for label in ("Characters", "Compendium", "Spells", "More"):
                target = nav.get_by_role("link" if label == "Characters" else "button", name=label, exact=True)
                assert target.bounding_box()["height"] >= 44
                expect(target).to_be_in_viewport()
            page.locator(".footer-note").scroll_into_view_if_needed()
            assert nav.bounding_box() == initial
            footer = page.locator(".footer-note").bounding_box()
            assert footer["y"] + footer["height"] <= initial["y"]
            nav.get_by_role("button", name="Compendium").click()
            expect(page.get_by_role("dialog", name="Compendium")).to_be_visible()
            page.keyboard.press("Escape")
            nav.get_by_role("button", name="Spells").click()
            page.get_by_role("button", name="View character spells").click()
            expect(page.get_by_role("tab", name="Spells")).to_be_focused()
            page.get_by_role("tab", name="Play").click()
            nav.get_by_role("button", name="More").click()
            expect(page.get_by_role("dialog", name="More Player Tools")).to_be_visible()
            page.keyboard.press("Escape")
            page.evaluate("document.activeElement.blur(); window.scrollTo(0,0)")
        else:
            expect(nav).not_to_be_visible()
        if w in (390,1440) and os.environ.get("SCREENSHOTS"):
            page.screenshot(path=str(Path(os.environ["SCREENSHOTS"]) / f"realms-play-{w}.png"))
        initiative = page.get_by_role("button", name="Roll initiative (+4)", exact=True)
        assert initiative.bounding_box()["height"] >= 44
        initiative.focus()
        page.keyboard.press("Enter")
        result = page.locator("#initiative-result")
        expect(result).to_have_text(re.compile(r"Initiative: \d+ \(d20 \d+ \+4\)\."))
        expect(initiative).to_be_focused()
        expect(page.get_by_text("Turn Tools")).to_have_count(0)
        attack.click()
        expect(page.locator("#roll-log")).to_have_text(re.compile(r"Longbow attack: \d+ \(d20 \d+ \+7\)\."))
        if w <= 700:
            page.locator("#conditions summary").click()
        page.get_by_label("Poisoned").check()
        expect(page.locator("#condition-count")).to_have_text("2")
        page.get_by_role("tab", name="Play").focus()
        page.keyboard.press("ArrowRight")
        expect(page.get_by_role("tab",name="Spells")).to_be_focused()
        expect(page.get_by_text("Hunter’s Mark")).to_be_visible()
        page.locator(".hero-controls button[data-open=roster]").click()
        page.get_by_role("button",name="Mira Stonebrow").click()
        expect(page.locator("#hp")).to_have_text("42 / 49")
        expect(result).to_be_empty()
        page.get_by_role("button", name="Roll initiative (+1)", exact=True).click()
        expect(result).to_have_text(re.compile(r"Initiative: \d+ \(d20 \d+ \+1\)\."))
        expect(page.locator("#condition-count")).to_have_text("0")
        expect(page.get_by_role("button",name="Roll Battleaxe attack")).to_be_visible()
        page.locator(".hero-controls button[data-open=roster]").click()
        page.get_by_role("button",name="Lyra Thorne").click()
        expect(page.locator("#condition-count")).to_have_text("2")
        page.get_by_role("button",name="Character options", exact=True).click()
        expect(page.locator("#manage")).to_be_visible()
        page.keyboard.press("Escape")
        expect(page.locator("#manage")).not_to_be_visible()
        if w in (320, 390, 1440):
            check_portraits(page)
            print(f"PASS {w}×{h}: upload, invalid files, proportional scaling, independent portraits, reload and removal")
        assert not errors, errors
        page.close()
        print(f"PASS {w}×{h}: first-screen roll, no overflow, keyboard tabs, rolls, condition isolation, roster and dialogs")
