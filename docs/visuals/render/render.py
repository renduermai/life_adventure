
"""Build and verify the documentation plates without importing the application."""
import argparse
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("plate", nargs="?", help="One figure slug, or omit to export all")
    parser.add_argument("--channel", help="Browser channel, e.g. msedge; defaults to Playwright Chromium")
    parser.add_argument("--output", type=Path, help="Destination for PNG files")
    options = parser.parse_args()

    root = Path(__file__).resolve().parents[1]
    output = options.output or root / "exports" / "png"
    output.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as cache, sync_playwright() as playwright:
        command = ["node", str(root / "render" / "build.mjs"), cache]
        if options.plate:
            command.append(options.plate)
        subprocess.run(command, check=True)
        browser = playwright.chromium.launch(channel=options.channel)
        for source in sorted(Path(cache).glob("*.html")):
            page = browser.new_page(viewport={"width": 1004, "height": 900}, device_scale_factor=2)
            page.goto(source.as_uri())
            page.evaluate("document.fonts.ready")
            plate = page.locator("main.plate")
            if source.name.startswith("07-"):
                assert page.locator(".activeDay").count() == 13
                assert page.locator(".emptyDay").count() == 1
            box = plate.bounding_box()
            if not box or box["width"] < 950 or box["height"] < 250:
                raise RuntimeError(f"Invalid render area: {source.name}")
            plate.screenshot(path=output / f"{source.stem}.png")
            page.set_viewport_size({"width": 390, "height": 844})
            overflow = page.evaluate("""() => {
                const plate = document.querySelector('main');
                const edge = plate.getBoundingClientRect();
                return Array.from(plate.querySelectorAll('section, figure, figcaption, .tile, .metric, .phone, .watchFace'))
                    .map(el => [el, el.getBoundingClientRect()])
                    .filter(([, r]) => r.left < edge.left || r.right > edge.right + 1)
                    .map(([el]) => el.className || el.tagName);
            }""")
            if overflow:
                raise RuntimeError(f"Mobile overflow in {source.name}: {overflow}")
            print(f'{source.stem}: {round(box["width"]*2)} × {round(box["height"]*2)}; 390px passed')
            page.close()
        browser.close()


if __name__ == "__main__":
    main()
