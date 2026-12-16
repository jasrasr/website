<!--
File Name     : nato-alphabet/README.md
Author        : Jason Lamb (with help from ChatGPT)
Description   : Usage, WordPress embed, and validation for the converter.
Revision      : 1.1.0
Created Date  : 2026-12-16
Modified Date : 2026-12-16
Changelog     :
  Rev 1.1.0 - Document how code word initials are shown and copied.
  Rev 1.0.0 - Document the first release.
-->

# NATO Phonetic Alphabet Converter

Open [the hosted converter](https://jasr.me/github/nato-alphabet/) or open `index.html` locally for a preview. The tool converts A–Z as you type and preserves nonletters, with a space between each result. Each code word starts with a bold, underlined letter. Copy result puts plain text on the clipboard. Conversion happens entirely in the browser. The spellings match the [IT Tools converter](https://github.com/CorentinTh/it-tools/tree/main/src/tools/text-to-nato-alphabet), including “Alpha” and “Juliet.”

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

1. Enter `Hi 42!` and confirm the result is `Hotel India   4 2 !`, with only H and I bold and underlined.
2. Use **Copy result** and paste into a text editor. If clipboard access is blocked, check that the tool selects the result for manual copying.
3. Use **Clear** and confirm both fields reset and focus returns to the input.
4. Preview the iframe at a narrow width and confirm both fields and buttons remain usable.

## Changelog

### 1.1.0 · 2026-12-16

- Highlighted the first letter of each code word in bold and with an underline. Copy result still produces plain text.

### 1.0.0 · 2026-12-16

- Added live conversion, copy and clear controls, and a WordPress embed.
