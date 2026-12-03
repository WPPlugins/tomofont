=== TOMOFONT ===
Contributors: tomo0911
Tags: typography, fonts, block-editor, rich-text, google-fonts
Requires at least: 6.5
Requires PHP: 7.4
Tested up to: 7.1
Stable tag: 1.2.28
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Style selected words or entire text blocks with 184 font presets, live previews, and WordPress Font Library support. No CSS needed.

== Description ==

Make every word look the way you want, directly in the WordPress block editor.

TOMOFONT FREE brings **font family, size (8-200px), and weight controls** to selected text and supported text blocks. See how a font looks before applying it, without writing custom CSS.

= Key features =

* **Style a word, a phrase, or a whole block.** Highlight text to change only that selection. Or open TOMOFONT with no text highlighted to format a paragraph, heading, list item, or button block. After changing the whole block, you can still give individual words their own styles.
* **Explore 184 font presets.** Browse 129 Latin and 55 Japanese-facing font presets, plus common system font names. TOMOFONT does not bundle font binaries.
* **See changes live.** Search and scroll through a compact font list displaying each family name in its own typeface, while previewing changes on the text you selected. Choose a font without closing the list, then use Up/Down to browse more fonts live. Enter accepts a preview, Esc cancels a pending preview, and the list only closes when you close it. Up/Down still switches families after you close the list while the font field has focus.
* **Use the WordPress Font Library.** Fonts added through Appearance > Fonts, when available, appear after reloading the editor. A star filter lets you focus on fonts added to WordPress.
* **Adjust size and weight.** Enter font sizes from 8 to 200px. For fonts with verified weight metadata, choose only their supported weights; fonts without reliable metadata keep the standard weight choices. The compact weight selector supports continued Up/Down changes after selecting a weight while focused.
* **Restore or remove TOMOFONT formatting.** Restore the original font family of selected text while retaining its size and weight, or clear TOMOFONT inline formatting. For whole-block changes, restore the previous typography and TOMOFONT per-word settings captured when the panel opened, subject to the restore conditions.
* **Preserve other inline styles.** Font changes are designed to keep unrelated formatting such as bold, italic, and links. Continued typing can inherit existing TOMOFONT styling where supported.
* **Move the panel when needed.** Drag the TOMOFONT panel by its heading to keep the text you are editing in view.
* **Use FREE on its own.** No TOMOFONT account, license key, or optional PRO add-on is required.

= How to use TOMOFONT =

1. Open a post or page in the WordPress block editor.
2. Highlight a word or phrase, or select a supported block without highlighting characters.
3. Click the TOMOFONT A control in the block toolbar.
4. Choose a font family, size, or weight. Browse the compact font list and preview changes on your text before confirming.

For selected text, TOMOFONT saves its inline typography in standard rich-text HTML. Whole-block typography is saved as block attributes and applied when the content renders, so newly added text can inherit the block's settings. TOMOFONT FREE supports the WordPress block editor; it does not support the Classic Editor.

= Font availability =

A preset name is not a bundled or guaranteed-installed font file. Google Fonts presets may load font stylesheets and files from Google's services unless that family is available through the site's WordPress Font Library. System fonts depend on each visitor's device. Browsers can substitute a fallback font when a family is unavailable or does not contain the required characters.

= External services and privacy =

TOMOFONT FREE does not include its own analytics, user accounts, or telemetry. It does not intentionally transmit the editor's text to a TOMOFONT server.

When the editor previews or applies a Google Fonts preset, the browser may request a stylesheet from https://fonts.googleapis.com/ and font files from https://fonts.gstatic.com/. Visitors to public pages using those fonts may make similar requests. These services are provided by Google, which may receive IP addresses and normal connection and request metadata. TOMOFONT does not intentionally include editor text in the request URLs. Site owners should review applicable privacy obligations and Google's terms when using remotely hosted fonts.

* Google Fonts: https://fonts.google.com/about
* Google Privacy Policy: https://policies.google.com/privacy
* Google Terms: https://policies.google.com/terms

Fonts installed through the WordPress Font Library may instead be served from the site's hosting, depending on their configured font file URLs. TOMOFONT may request those configured URLs to display the fonts.

== Installation ==

1. In WordPress, go to Plugins > Add New and search for TOMOFONT.
2. Install and activate TOMOFONT FREE.
3. Open a post or page in the block editor.
4. Select text, or choose a supported text block without highlighting any characters, and click the TOMOFONT A toolbar control.
5. Choose your font family, size, and weight. For additional fonts, use Appearance > Fonts where available, then reload the editor.

== Frequently Asked Questions ==

= Can I change one word without changing the whole block? =

Yes. Highlight the word or phrase before opening TOMOFONT. With no highlighted text, TOMOFONT can format a supported paragraph, heading, list item, or button block instead.

= Are 184 font files included in the plugin? =

No. The 184 presets are font family choices, not bundled font files. Google Fonts presets may load remotely, WordPress Font Library fonts follow their configured URLs, and system fonts depend on the visitor's device.

= How do I preview a font without keeping the change? =

Expand the font list, click any font, and continue comparing with Up/Down without reopening the list: choosing a font does not automatically collapse it. Close the list with its toggle when you are ready. Up/Down continues to switch fonts after closing as long as the font field has keyboard focus. Enter commits a preview; Esc cancels an uncommitted preview.

= Can I restore the original formatting? =

For selected text, you can restore its original font family without resetting its current size or weight, or clear its TOMOFONT inline formatting. In whole-block mode, the restore action can recover the block typography and earlier per-word TOMOFONT settings captured when the panel opened, provided the text has not been edited. WordPress Undo remains available for changes after that.

= What happens to words already styled with TOMOFONT when I change a whole block? =

Applying new whole-block typography brings existing TOMOFONT-styled text under the block's new settings. You can then select individual words and style them separately again.

= How do I use fonts added to WordPress? =

Add fonts under Appearance > Fonts if the Font Library is available on your site, then reload the editor. TOMOFONT marks fonts added to WordPress with an outlined star, and the star filter can show only those fonts.

= Why might a font look different on another device? =

System fonts vary between devices. Remote font files may fail to load, and some families do not include every character. In those cases, the browser uses a fallback font.

= Does TOMOFONT support the Classic Editor? =

No. TOMOFONT FREE is built for the WordPress block editor.

= Does the free version need PRO or a license key? =

No. TOMOFONT FREE works independently, without an account or license key. PRO is an optional, separately distributed add-on.

== Changelog ==

= 1.2.28 =
* Beta 8: Audit cleanup: remove unused preview locale data and redundant list wrappers; reduce offscreen font preloading after the font list was compacted. Preserve format application, editor preview, keyboard controls, and panel positioning.
* Beta 7: Remove repeated preview text beneath font names to fit more families into the scrollable picker. Keep live editor previews, keyboard navigation, weight selection, and draggable panel.
* Beta 4: Added a lightweight, metadata-based weight selector for verified Google Fonts and WordPress Font Library families. Unknown fonts keep all standard choices; switching families preserves the current weight when available and otherwise selects the nearest known supported weight.
* Beta 3: The selected font is the only blue-highlighted row; hovered/focused choices use a neutral gray highlight.

* Open the draggable TOMOFONT panel directly below its toolbar A button in both selection and whole-block modes.
* Keep the family list open when a font is selected. The user can manually close the list, then continue switching font families with Up/Down without reopening it.


= 1.2.27 =
* Initial public release of TOMOFONT FREE for the WordPress block editor.
* Font family, size, and weight changes for selected text and supported whole blocks.
* Live font previews with Up/Down, Enter, and Esc.
* 184 font presets and WordPress Font Library integration.
* Block-level typography that supports subsequent per-word formatting.
* Direct size entry, draggable panel, and restoration controls.
* Improved font loading for reused SWELL blog parts.
* Japanese and English editor interface support.
