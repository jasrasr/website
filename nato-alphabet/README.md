<!--
File Name     : nato-alphabet/README.md
Author        : Jason Lamb (with help from ChatGPT)
Description   : Usage, WordPress embed, and validation for the converter.
Revision      : 1.4.4
Created Date  : 2026-12-16
Modified Date : 2026-12-17
Changelog     :
  Rev 1.4.4 - Add tab-only history removal and export only visible entries.
  Rev 1.4.3 - Document the local time zone in JSON exports.
  Rev 1.4.1 - Document and validate combined bold and underline.
  Rev 1.4.0 - Document the first-letter style menu and its default.
  Rev 1.3.0 - Document automatic session history, backend storage, and validation.
  Rev 1.2.0 - Document session storage and the JSON download format.
  Rev 1.1.0 - Document how code word initials are shown and copied.
  Rev 1.0.0 - Document the first release.
-->

# NATO Phonetic Alphabet Converter

Open [the hosted converter](https://jasr.me/github/nato-alphabet/) or run a local PHP preview from the repository root with `php -S 127.0.0.1:8080`, then open `http://127.0.0.1:8080/nato-alphabet/`. The tool converts A–Z as you type and preserves nonletters, with a space between each result. Use **First letters** to display code word initials in bold (the default), underlined, both bold and underlined, or plain. Copy result puts plain text on the clipboard. Conversion happens entirely in the browser. The spellings match the [IT Tools converter](https://github.com/CorentinTh/it-tools/tree/main/src/tools/text-to-nato-alphabet), including “Alpha” and “Juliet.”

## Session history

The converter shows prior conversions automatically. It records nonempty text after a one-second pause or when the input loses focus, and avoids duplicating consecutive identical conversions. **Clear** saves the current conversion before clearing the fields.

The browser saves a random session token for this tab and uses it to load and update its history on the server. A separate tab starts with its own history. Entries from version 1.2 are imported from the current tab when available. **Download JSON** exports the original input, converted output, and timestamp in the browser’s local time zone (ISO 8601 with a UTC offset), including entries that only exist in the browser.

Use **Remove from this tab** beside an entry to hide it from the list and subsequent JSON downloads. The choice survives a refresh in that tab. It does not delete or cancel an upload to the server.

### Backend storage

`history.php` uses the shared PHP JSON store to create `storage/history.json` and its lock file on first write. Deploy the sibling `1-Framework/` directory with the converter. The web server must allow the PHP process to write to `storage/` and enforce its `.htaccess` denial. The storage file is outside source control and should return HTTP 403 if requested directly. The PHP development server does not honor `.htaccess`; use throwaway local data for that preview.

The server keeps up to 100 recent entries per session and removes history 24 hours after the last save on subsequent writes. Conversions above the server's 2,048-byte input limit stay in the tab and can still be downloaded. If storage or the server is unavailable, the page keeps the history it can retain locally and shows the save status.

## Embed in a WordPress post

Add a [Custom HTML block](https://wordpress.org/documentation/article/custom-html/) and paste the iframe below. WordPress accounts that can save iframes in Custom HTML can use this on any post. The clipboard permission lets supported browsers copy from the embedded tool.

```html
<iframe
  src="https://jasr.me/github/nato-alphabet/"
  title="NATO Phonetic Alphabet Converter"
  width="100%"
  height="440"
  style="border:0"
  loading="lazy"
  allow="clipboard-write"></iframe>
```

Preview the post after saving. If WordPress strips the iframe for your account, add a link to the hosted converter instead.

## Validate

1. Enter `Hi 42!` and confirm the result is `Hotel India   4 2 !`, with only H and I bold. Then choose **Underline**, **Bold/Underline**, and **Plain**, and check that the text stays the same while the initials change appearance.
2. Use **Copy result** and paste into a text editor. If clipboard access is blocked, check that the tool selects the result for manual copying.
3. Use **Clear** and confirm both fields reset and focus returns to the input.
4. Enter two conversions and pause after each. Verify both appear automatically, persist after refresh, and are absent from a separate tab. Download the JSON and check its input, output, and timestamps.
5. Preview the iframe at a narrow width and confirm the converter and history controls remain usable.

## Changelog

### 1.4.4 · 2026-12-17

- Remove individual entries from the tab and export only the visible history. Server history is unchanged.

### 1.4.3 · 2026-12-17

- JSON downloads use the browser’s local time zone for `savedAt`. Server history timestamps remain in UTC.

### 1.4.1 · 2026-12-16

- Added a Bold/Underline choice that applies both styles to each initial.

### 1.4.0 · 2026-12-16

- Added Bold, Underline, and Plain choices for code word initials, with Bold selected by default.

### 1.3.0 · 2026-12-16

- Show conversion history automatically, save it to a private server JSON file, and label the footer’s updated date.

### 1.2.0 · 2026-12-16

- Added browser-tab session history and a JSON download for saved conversions.

### 1.1.0 · 2026-12-16

- Highlighted the first letter of each code word in bold and with an underline. Copy result still produces plain text.

### 1.0.0 · 2026-12-16

- Added live conversion, copy and clear controls, and a WordPress embed.
