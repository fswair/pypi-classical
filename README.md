# PyPI Classic Project UI

This Manifest V3 Chrome extension restores the PyPI project page layout from
before Warehouse commit
[`b54668765f965c9093f5252610cbb5bc7ecda188`](https://github.com/pypi/warehouse/commit/b54668765f965c9093f5252610cbb5bc7ecda188).

The extension activates only when it detects the new `.project-tabs` DOM. It
leaves version pages that already use the classic layout, along with all other
PyPI pages, unchanged.

## Installation

1. Open `chrome://extensions` in Chrome.
2. Enable **Developer mode** in the top-right corner.
3. Click **Load unpacked**.
4. Select this directory.
5. Reload any open PyPI project page.

## Restored behavior

- Release status and publication date in the blue header
- A separate gray project-summary strip
- Left-side vertical project navigation on desktop
- Verified and unverified project metadata in the left column
- Stacked tabs and a dedicated **Project details** panel on mobile
- Hash-based navigation for the description, history, files, and file details

The extension requests no optional permissions. It only runs a content script
and stylesheet on `https://pypi.org/project/*` pages.

## Verification

If Google Chrome is installed on macOS, run the end-to-end checks with:

```sh
node tests/e2e.mjs
```

The test launches a real Chrome instance. It verifies that the extension leaves
the live classic DOM untouched, then checks desktop and mobile transformations
and tab behavior against a deterministic post-commit fixture.
