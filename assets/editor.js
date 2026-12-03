/* global wp */
(function () {
  'use strict';
  if (!window.wp || !wp.richText || !wp.blockEditor || !wp.components || !wp.element) return;

  var h = wp.element.createElement;
  var useState = wp.element.useState;
  var useRef = wp.element.useRef;
  var useEffect = wp.element.useEffect;
  var registerFormatType = wp.richText.registerFormatType;
  var applyFormat = wp.richText.applyFormat;
  var removeFormat = wp.richText.removeFormat;
  var getActiveFormat = wp.richText.getActiveFormat;
  var BlockControls = wp.blockEditor.BlockControls;
  var ToolbarGroup = wp.components.ToolbarGroup;
  var ToolbarButton = wp.components.ToolbarButton;
  var Popover = wp.components.Popover;
  var SelectControl = wp.components.SelectControl;
  var TextControl = wp.components.TextControl;
  var Button = wp.components.Button;

  // Keep Gutenberg's original Popover placement. Dragging only changes the
  // independent CSS `translate` property, so Gutenberg's transform/anchoring,
  // font operations, and selection handling are left untouched. Each opened
  // panel owns fresh refs, which resets its position on close/reopen.
  function DraggableTomofontHeading(props) {
    var drag = useRef(null);
    var offset = useRef({ x: 0, y: 0 });
    var headingRef = useRef(null);
    var popoverRef = useRef(null);
    function findPopover(handle) {
      return handle && handle.closest && handle.closest('.tomofont-popover');
    }
    function applyOffset(popover, x, y) {
      if (!popover) return;
      if (offset.current.x === x && offset.current.y === y &&
          popoverRef.current === popover) return;
      offset.current = { x: x, y: y };
      popoverRef.current = popover;
      // `translate` is independent of the transform Gutenberg uses to place
      // the anchored panel and does not trigger document reflow.
      popover.style.translate = x + 'px ' + y + 'px';
    }
    function clampPosition(active, nextX, nextY) {
      // Geometry is captured ONCE at pointerdown: no forced layout per move.
      var rect = active.startRect;
      var pad = 8;
      var minX = active.originalX + pad - rect.left;
      var maxX = active.originalX + active.viewportWidth - pad - rect.right;
      var minY = active.originalY + pad - rect.top;
      var maxY = active.originalY + active.viewportHeight - pad - rect.bottom;
      // A panel larger than the viewport can still scroll internally.
      if (maxX < minX) maxX = minX;
      if (maxY < minY) maxY = minY;
      return {
        x: Math.min(maxX, Math.max(minX, nextX)),
        y: Math.min(maxY, Math.max(minY, nextY))
      };
    }
    function onPointerDown(event) {
      if (drag.current || event.button !== 0 || event.isPrimary === false) return;
      var target = event.target;
      // Close button and controls keep their normal click and focus behavior.
      if (target && target.closest &&
          target.closest('button, a, input, select, textarea, [role="button"]')) return;
      var handle = event.currentTarget;
      var popover = findPopover(handle);
      if (!popover) return;
      var view = popover.ownerDocument && popover.ownerDocument.defaultView;
      if (!view) return;
      drag.current = {
        pointerId: event.pointerId,
        startX: event.clientX, startY: event.clientY,
        originalX: offset.current.x, originalY: offset.current.y,
        viewportWidth: view.innerWidth, viewportHeight: view.innerHeight,
        startRect: popover.getBoundingClientRect(), popover: popover
      };
      popoverRef.current = popover;
      // Preserve the selected text as the drag starts. Pointer capture also
      // keeps the drag continuous when the pointer leaves the title bar.
      event.preventDefault();
      event.stopPropagation();
      if (handle.setPointerCapture) {
        try { handle.setPointerCapture(event.pointerId); } catch (e) { /* No capture support. */ }
      }
    }
    function updateDrag(event) {
      var active = drag.current;
      if (!active || active.pointerId !== event.pointerId ||
          typeof event.clientX !== 'number' || typeof event.clientY !== 'number') return;
      var next = clampPosition(active,
        active.originalX + event.clientX - active.startX,
        active.originalY + event.clientY - active.startY);
      applyOffset(active.popover, next.x, next.y);
    }
    function onPointerMove(event) {
      if (!drag.current || drag.current.pointerId !== event.pointerId) return;
      updateDrag(event);
      event.preventDefault();
    }
    function onPointerEnd(event) {
      var active = drag.current;
      if (!active || active.pointerId !== event.pointerId) return;
      // PointerUp may be the last delivered coordinate; do not drop it.
      if (event.type !== 'pointercancel' && event.type !== 'lostpointercapture') updateDrag(event);
      drag.current = null;
      var handle = event.currentTarget;
      if (handle.releasePointerCapture && handle.hasPointerCapture &&
          handle.hasPointerCapture(event.pointerId)) {
        try { handle.releasePointerCapture(event.pointerId); } catch (e) { /* Already released. */ }
      }
    }
    function keepMovedPanelVisible() {
      // Only adjust panels the user has actually moved. An untouched panel
      // continues to be positioned exclusively by Gutenberg, as before.
      if (drag.current || (!offset.current.x && !offset.current.y)) return;
      var popover = findPopover(headingRef.current);
      if (!popover || !popover.isConnected) return;
      var view = popover.ownerDocument && popover.ownerDocument.defaultView;
      if (!view) return;
      if (popover !== popoverRef.current) {
        popoverRef.current = popover;
        popover.style.translate = offset.current.x + 'px ' + offset.current.y + 'px';
      }
      var rect = popover.getBoundingClientRect();
      var pad = 8;
      var x = offset.current.x, y = offset.current.y;
      if (rect.width > view.innerWidth - 2 * pad) x += pad - rect.left;
      else if (rect.left < pad) x += pad - rect.left;
      else if (rect.right > view.innerWidth - pad) x -= rect.right - (view.innerWidth - pad);
      if (rect.height > view.innerHeight - 2 * pad) y += pad - rect.top;
      else if (rect.top < pad) y += pad - rect.top;
      else if (rect.bottom > view.innerHeight - pad) y -= rect.bottom - (view.innerHeight - pad);
      if (x !== offset.current.x || y !== offset.current.y) applyOffset(popover, x, y);
    }
    useEffect(function () {
      var handle = headingRef.current;
      var popover = findPopover(handle);
      var view = popover && popover.ownerDocument && popover.ownerDocument.defaultView;
      if (!popover || !view) return;
      var pending = null;
      var observer = null;
      function keepVisible() {
        pending = null;
        keepMovedPanelVisible();
      }
      function schedule() {
        if (pending !== null) return;
        if (view.requestAnimationFrame) pending = view.requestAnimationFrame(keepVisible);
        else keepVisible();
      }
      // Panel size changes when the font list opens or closes. Observe only
      // this small popover, not the entire editor/document.
      if (view.ResizeObserver) {
        observer = new view.ResizeObserver(schedule);
        observer.observe(popover);
        var content = popover.querySelector && popover.querySelector('.components-popover__content');
        if (content && content !== popover) observer.observe(content);
      }
      view.addEventListener('resize', schedule);
      return function () {
        if (observer) observer.disconnect();
        view.removeEventListener('resize', schedule);
        if (pending !== null && view.cancelAnimationFrame) view.cancelAnimationFrame(pending);
        drag.current = null;
      };
    }, []);
    // WordPress can re-render a panel while it is open; preserve the offset
    // without turning pointer movement into React state updates.
    useEffect(function () {
      if (offset.current.x || offset.current.y) {
        var el = findPopover(headingRef.current);
        if (el && el !== popoverRef.current) {
          popoverRef.current = el;
          el.style.translate = offset.current.x + 'px ' + offset.current.y + 'px';
        }
      }
    });
    return h('div', {
      ref: headingRef,
      className: 'tomofont-heading tomofont-drag-handle',
      onPointerDown: onPointerDown,
      onPointerMove: onPointerMove,
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
      onLostPointerCapture: onPointerEnd
    }, 'TOMOFONT', h(Button, {
      icon: 'no-alt', label: labels.close || 'Close',
      onClick: props.onClose, size: 'small'
    }));
  }

  // Anchor an opened TOMOFONT panel immediately below the A button the
  // user actually clicked, rather than beside the text block. A frozen virtual
  // element prevents toolbar reflows during font previews from moving the panel.
  // Gutenberg supports this virtual-element form of Popover.anchor.
  function toolbarPopoverAnchor(event) {
    var button = event && event.currentTarget;
    if (button && button.closest && !button.classList.contains('tomofont-toggle-button')) {
      button = button.closest('.tomofont-toggle-button') || button;
    }
    if (!button || !button.ownerDocument || !button.getBoundingClientRect) return null;
    var rect = button.getBoundingClientRect();
    if (!rect || !Number.isFinite(rect.left) || !Number.isFinite(rect.top) ||
        !Number.isFinite(rect.right) || !Number.isFinite(rect.bottom) ||
        !(rect.width > 0) || !(rect.height > 0)) return null;
    var stable = {
      top: rect.top, left: rect.left, right: rect.right, bottom: rect.bottom,
      x: rect.left, y: rect.top, width: rect.width, height: rect.height
    };
    return { ownerDocument: button.ownerDocument,
      getBoundingClientRect: function () { return stable; } };
  }

  // Use one official BlockControls slot for BOTH text and whole-block modes.
  // The 'other' group sits at the same end of the block toolbar, independent
  // of how each block arranges Bold/Italic/alignment controls in 'inline'.
  function TomofontToolbarControl(props) {
    return h(BlockControls, { group: 'other' },
      h(ToolbarGroup, { className: 'tomofont-toolbar-group' },
        h(ToolbarButton, {
          icon: 'editor-textcolor', label: props.label || 'TOMOFONT',
          className: 'tomofont-toggle-button',
          onClick: function (event) { props.onClick(event); }, isPressed: !!props.isPressed
        })
      )
    );
  }

  // Gutenberg's TextControl is controlled by its parent. Applying each
  // keystroke directly used to reject an intermediate '3' while entering '32':
  // the size validator only accepts 8–200px. Keep a local editing draft so
  // keyboard input works without losing the existing numeric stepper.
  function FontSizeControl(props) {
    var draftState = useState(String(props.value == null ? '' : props.value));
    var draft = draftState[0], setDraft = draftState[1];
    var currentSize = String(props.value == null ? '' : props.value);
    useEffect(function () {
      // Synchronize when a preset, reset, or another control changes the size.
      // An unchanged parent value must never overwrite a partial typed number.
      setDraft(currentSize);
    }, [currentSize]);
    function validSize(value) {
      return /^\d+$/.test(value) && Number(value) >= 8 && Number(value) <= 200;
    }
    function changed(value) {
      var next = String(value == null ? '' : value);
      setDraft(next);
      // Apply complete valid values immediately (including the spinner and
      // ArrowUp/ArrowDown). A partial value stays editable until completed.
      if (next === '' || validSize(next)) props.onChange(next);
    }
    function finished() {
      // Empty input already cleared the size in changed(). Discard only an
      // incomplete or out-of-range draft, never saving an invalid size.
      if (draft !== '' && !validSize(draft)) setDraft(currentSize);
    }
    return h(TextControl, {
      label: props.label, type: 'number', min: 8, max: 200, step: 1,
      value: draft, onChange: changed, onBlur: finished,
      onKeyDown: function (event) {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        event.stopPropagation();
        // Valid numbers and clearing the field are already handled in onChange.
        finished();
      }
    });
  }

  var data = window.TOMOFONT_DATA || {};
  var fontNames = Array.isArray(data.google) ? data.google : [];
  var installedFonts = Array.isArray(data.installed) ? data.installed : [];
  var japaneseNames = Array.isArray(data.japanese) ? data.japanese : [];
  var japaneseLabels = data.japaneseLabels && typeof data.japaneseLabels === 'object' ? data.japaneseLabels : {};
  var labels = data.labels || {};
  var systemFontLabels = data.systemFontLabels || {};
  var showJapaneseNames = !!data.showJapaneseNames;
  var addedFontNote = labels.addedFontNote || '☆ indicates a font added to WordPress.';
  var libraryNote = labels.libraryNote || 'Fonts added to WordPress appear after reloading the editor.';
  var google = fontNames;
  var cssNames = {};
  var seen = {};
  var builtInEnglish = [];
  var builtInJapanese = [];
  var addedFonts = [];
  // English font names first, followed by Japanese names. A font registered
  // in the WP library gets the added-font star even when it is also a preset.
  installedFonts.forEach(function (f) {
    if (!f || typeof f.name !== 'string' || typeof f.css !== 'string' || seen[f.name]) return;
    seen[f.name] = true;
    cssNames[f.name] = f.css;
    addedFonts.push({ label: '☆ ' + f.name, value: f.name });
  });
  google.forEach(function (name) {
    if (japaneseNames.indexOf(name) !== -1 || seen[name]) return;
    seen[name] = true;
    builtInEnglish.push({ label: name, value: name });
  });
  var categoryOrder = ['ゴシック', '丸ゴシック', '明朝', '教科書・手書き', '筆文字・行書風', '手書き・ポップ', 'デザイン'];
  var japaneseSorted = google.filter(function (name) { return japaneseNames.indexOf(name) !== -1; });
  japaneseSorted.sort(function (a, b) {
    var aa = japaneseLabels[a] || {}, bb = japaneseLabels[b] || {};
    var ai = categoryOrder.indexOf(aa.category), bi = categoryOrder.indexOf(bb.category);
    return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi) || (aa.label || a).localeCompare(bb.label || b, 'ja');
  });
  japaneseSorted.forEach(function (name) {
    if (seen[name]) return;
    seen[name] = true;
    var item = japaneseLabels[name] || {};
    builtInJapanese.push({ label: (showJapaneseNames && item.label) || name, value: name });
  });
  // System font references; fonts are not redistributed or bundled.
  var systemFonts = [
    { label: systemFontLabels['Meiryo'] || 'Meiryo (device-dependent)', value: 'Meiryo' },
    { label: systemFontLabels['Yu Gothic'] || 'Yu Gothic (device-dependent)', value: 'Yu Gothic' },
    { label: systemFontLabels['Yu Mincho'] || 'Yu Mincho (device-dependent)', value: 'Yu Mincho' },
    { label: systemFontLabels['Hiragino Kaku Gothic ProN'] || 'Hiragino Kaku Gothic (device-dependent)', value: 'Hiragino Kaku Gothic ProN' },
    { label: systemFontLabels['Hiragino Mincho ProN'] || 'Hiragino Mincho (device-dependent)', value: 'Hiragino Mincho ProN' },
    { label: systemFontLabels['Yu Kyokasho'] || 'Yu Kyokasho (device-dependent)', value: 'Yu Kyokasho' },
    { label: systemFontLabels['HG行書体'] || 'HG Gyosho (device-dependent)', value: 'HG行書体' },
    { label: 'Arial', value: 'Arial' },
    { label: 'Georgia', value: 'Georgia' },
    { label: 'Times New Roman', value: 'Times New Roman' },
    { label: 'serif', value: 'serif' },
    { label: 'sans-serif', value: 'sans-serif' },
    { label: 'monospace', value: 'monospace' }
  ].filter(function (item) {
    if (seen[item.value]) return false;
    seen[item.value] = true;
    return true;
  });
  function allFontOptions() {
    // Keep the font picker focused on choosing a font. Closing the list
    // without choosing leaves the current formatting unchanged.
    return [].concat(builtInEnglish, builtInJapanese, systemFonts, addedFonts);
  }
  function addedOnlyOptions() {
    return addedFonts.slice();
  }
  var allOptions = allFontOptions();
  var addedOptions = addedOnlyOptions();
  // Weight availability is *not* inferred from visual appearance: browsers can
  // synthesize bold or substitute a nearby face. Restrict the dropdown only
  // for Google Fonts families with inspected official METADATA.pb records.
  // The table is local: changing fonts causes no metadata HTTP requests.
  // Google Fonts published metadata: github.com/google/fonts/{ofl,apache}/<family>/METADATA.pb
  var knownGoogleWeightMap = Object.create(null);
  function addKnownGoogleWeights(families, weights) {
    families.forEach(function (family) {
      knownGoogleWeightMap[family] = weights.map(String);
    });
  }
  addKnownGoogleWeights([
    'Alfa Slab One', 'Anton', 'Bebas Neue', 'Pacifico', 'Monoton',
    'Press Start 2P', 'Abril Fatface', 'Great Vibes', 'Righteous',
    'Bungee', 'Bungee Shade', 'Bungee Inline', 'Bungee Outline',
    'Black Ops One', 'Titan One', 'Lilita One', 'Rubik Mono One',
    'Gravitas One', 'Lobster', 'Staatliches',
    'Dela Gothic One', 'RocknRoll One', 'Train One'
  ], [400]);
  addKnownGoogleWeights(['Roboto', 'Noto Sans JP'], [100, 200, 300, 400, 500, 600, 700, 800, 900]);
  addKnownGoogleWeights(['Noto Serif JP'], [200, 300, 400, 500, 600, 700, 800, 900]);
  addKnownGoogleWeights(['Josefin Sans'], [100, 200, 300, 400, 500, 600, 700]);
  addKnownGoogleWeights(['Cabin'], [400, 500, 600, 700]);
  addKnownGoogleWeights(['Zen Maru Gothic', 'Zen Kaku Gothic New'], [300, 400, 500, 700, 900]);
  addKnownGoogleWeights(['Zen Old Mincho'], [400, 500, 600, 700, 900]);
  addKnownGoogleWeights(['Shippori Mincho'], [400, 500, 600, 700, 800]);
  addKnownGoogleWeights(['Kiwi Maru'], [300, 400, 500]);
  addKnownGoogleWeights(['Klee One'], [400, 600]);
  addKnownGoogleWeights(['IBM Plex Sans JP'], [100, 200, 300, 400, 500, 600, 700]);

  var allWeightValues = [100, 200, 300, 400, 500, 600, 700, 800, 900].map(String);
  var weightOptionsDefault = [{ label: showJapaneseNames ? 'そのまま' : 'Keep current', value: '' }]
    .concat(allWeightValues.map(function (value) { return { label: value, value: value }; }));
  // Locally registered WordPress fonts may use their own weight range even
  // when a preset has the same name; installed faces take precedence.
  var installedWeightMap = Object.create(null);
  function validWeights(values) {
    if (!Array.isArray(values) || !values.length) return null;
    var valuesSet = Object.create(null);
    values.forEach(function (value) {
      var str = String(value);
      if (allWeightValues.indexOf(str) !== -1) valuesSet[str] = true;
    });
    var result = allWeightValues.filter(function (value) { return !!valuesSet[value]; });
    return result.length ? result : null;
  }
  installedFonts.forEach(function (font) {
    if (font && typeof font.name === 'string') {
      var weights = validWeights(font.weights);
      if (weights) installedWeightMap[font.name] = weights;
    }
  });
  function weightsFor(family) {
    if (Object.prototype.hasOwnProperty.call(installedWeightMap, family)) return installedWeightMap[family];
    if (Object.prototype.hasOwnProperty.call(knownGoogleWeightMap, family)) return knownGoogleWeightMap[family];
    return null;  // Unknown system/Google font: never pretend it is unsupported.
  }
  function nearestAvailableWeight(family, currentWeight) {
    var weights = weightsFor(family);
    if (!weights || !currentWeight || weights.indexOf(String(currentWeight)) !== -1) return currentWeight;
    var desired = Number(currentWeight);
    if (!Number.isFinite(desired)) return currentWeight;
    return weights.reduce(function (best, candidate) {
      var delta = Math.abs(Number(candidate) - desired);
      var bestDelta = Math.abs(Number(best) - desired);
      // On a tie, prefer the closer-to-normal face, then the smaller weight.
      return (delta < bestDelta || (delta === bestDelta &&
        (Math.abs(Number(candidate) - 400) < Math.abs(Number(best) - 400) ||
        (Math.abs(Number(candidate) - 400) === Math.abs(Number(best) - 400) && Number(candidate) < Number(best)))))
        ? candidate : best;
    }, weights[0]);
  }
  function weightOptionsFor(family, selectedWeight) {
    var weights = weightsFor(family);
    if (!weights) return weightOptionsDefault;
    var options = [weightOptionsDefault[0]].concat(weights.map(function (value) {
      return { label: value, value: value };
    }));
    // Preserve a previously saved nonmatching value in the editor until the
    // user deliberately changes it; do not silently alter existing content.
    var current = String(selectedWeight || '');
    if (current && allWeightValues.indexOf(current) !== -1 && weights.indexOf(current) === -1) {
      options.push({ label: current + (showJapaneseNames ? '（既存の設定）' : ' (saved value)'), value: current });
    }
    return options;
  }
  function weightAvailabilityHint(family) {
    var known = weightsFor(family);
    if (!known || known.length !== 1) return null;
    return showJapaneseNames ? 'このフォントの対応ウェイトは' + known[0] + 'のみです。' :
      'This font supports weight ' + known[0] + ' only.';
  }
  var googleFontSet = Object.create(null);
  google.forEach(function (family) { googleFontSet[family] = true; });

  function injectFont(doc, url, id) {
    if (!doc || !doc.head || doc.getElementById(id)) return;
    var link = doc.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href = url;
    doc.head.appendChild(link);
  }
  function loadEditorFont(family, weight) {
    if (!googleFontSet[family] || cssNames[family]) return;
    // Default URL always works. The weight-specific URL is requested only
    // when a non-default weight is used; unsupported weights are isolated.
    var familyKey = family.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    var base = 'https://fonts.googleapis.com/css2?family=' + encodeURIComponent(family).replace(/%20/g, '+');
    var requests = [{ id: 'tomofont-font-' + familyKey, url: base + '&display=swap' }];
    if (weight && /^(100|200|300|400|500|600|700|800|900)$/.test(String(weight)) && String(weight) !== '400' &&
        !(weightsFor(family) && weightsFor(family).indexOf(String(weight)) === -1)) {
      requests.push({
        id: 'tomofont-font-' + familyKey + '-' + weight,
        url: base + ':wght@' + weight + '&display=swap'
      });
    }
    var frames = document.querySelectorAll ? document.querySelectorAll('iframe') : [];
    requests.forEach(function (request) {
      injectFont(document, request.url, request.id);
      frames.forEach(function (frame) {
        try {
          var canvas = frame.contentDocument;
          if (!canvas || !canvas.head) return;
          var frameId = (frame.name || '') + ' ' + (frame.id || '') + ' ' +
            (typeof frame.className === 'string' ? frame.className : '');
          var isEditorCanvas = /editor-canvas|editor__content|block-editor|edit-post/i.test(frameId) ||
            !!canvas.querySelector('.editor-styles-wrapper, .block-editor-block-list__layout, [data-type][contenteditable="true"]');
          if (isEditorCanvas) injectFont(canvas, request.url, request.id);
        } catch (e) { /* Ignore inaccessible cross-origin frames. */ }
      });
    });
  }

  // Fonts already saved in an article must be available as soon as the editor
  // reopens, not only after the user opens the TOMOFONT popover. The frontend
  // has a separate font loader; the block-editor canvas may be in an iframe.
  function autoloadSavedEditorFonts() {
    var usedFamilies = {};
    var watchedFrames = typeof WeakSet !== 'undefined' ? new WeakSet() : null;
    var lastContent = null;

    function registerUsedFamily(family, weight) {
      if (typeof family !== 'string' || !googleFontSet[family] || cssNames[family]) return;
      var safeWeight = /^(100|200|300|400|500|600|700|800|900)$/.test(String(weight)) ? String(weight) : '400';
      usedFamilies[family + '|' + safeWeight] = { family: family, weight: safeWeight };
      loadEditorFont(family, safeWeight);
    }

    function scanExistingSpans(doc) {
      if (!doc || !doc.querySelectorAll) return;
      doc.querySelectorAll('span[data-tomofont]').forEach(function (node) {
        registerUsedFamily(node.getAttribute('data-tomofont'), node.style && node.style.fontWeight);
      });
    }

    function syncSavedContent() {
      if (!wp.data || !wp.data.select) return;
      try {
        var store = wp.data.select('core/editor');
        if (!store || typeof store.getEditedPostContent !== 'function') return;
        var content = store.getEditedPostContent();
        if (typeof content !== 'string' || content === lastContent) return;
        lastContent = content;
        // Most posts contain no TOMOFONT formatting. Skip the expensive block
        // traversal and HTML scan until a TOMOFONT marker is actually present.
        if (content.indexOf('data-tomofont') === -1 && content.indexOf('tomofontBlock') === -1) return;
        // Saved block defaults are serialized in Gutenberg comment attributes.
        try {
          var blockStore = wp.data.select('core/block-editor');
          var visit = function (blocks) {
            (blocks || []).forEach(function (block) {
              var setting = block.attributes && block.attributes.tomofontBlock;
              if (setting && setting.family) registerUsedFamily(setting.family, setting.weight || '400');
              if (block.innerBlocks) visit(block.innerBlocks);
            });
          };
          if (blockStore && blockStore.getBlocks) visit(blockStore.getBlocks());
        } catch (error) { /* A different editor context might not expose blocks. */ }
        var re = /<span\b[^>]*>/gi;
        var match;
        while ((match = re.exec(content)) !== null) {
          var attr = /\bdata-tomofont\s*=\s*(["'])([^"']+)\1/i.exec(match[0]);
          if (!attr) continue;
          var weight = /\bfont-weight\s*:\s*([1-9]00)\b/i.exec(match[0]);
          registerUsedFamily(attr[2], weight ? weight[1] : '400');
        }
      } catch (e) { /* Editor store may not be ready yet. */ }
    }

    function refreshCanvasFonts() {
      // The iframe may be recreated when the post editor re-mounts.
      Object.keys(usedFamilies).forEach(function (key) { var used = usedFamilies[key]; loadEditorFont(used.family, used.weight); });
      if (!document.querySelectorAll) return;
      document.querySelectorAll('iframe').forEach(function (frame) {
        if (!watchedFrames || !watchedFrames.has(frame)) {
          if (watchedFrames) watchedFrames.add(frame);
          frame.addEventListener('load', refreshCanvasFonts);
        }
        try {
          var canvas = frame.contentDocument;
          if (!canvas || !canvas.head) return;
          var frameId = (frame.name || '') + ' ' + (frame.id || '') + ' ' +
            (typeof frame.className === 'string' ? frame.className : '');
          var isEditorCanvas = /editor-canvas|editor__content|block-editor|edit-post/i.test(frameId) ||
            !!canvas.querySelector('.editor-styles-wrapper, .block-editor-block-list__layout, [data-type][contenteditable="true"]');
          if (isEditorCanvas) scanExistingSpans(canvas);
        } catch (e) { /* Ignore inaccessible cross-origin frames. */ }
      });
    }

    syncSavedContent();
    refreshCanvasFonts();
    if (wp.data && typeof wp.data.subscribe === 'function') {
      var scanTimer = null;
      wp.data.subscribe(function () {
        // Gutenberg notifies subscribers for many changes unrelated to the
        // document. Do not serialize and scan a long post on each keystroke.
        if (scanTimer !== null) clearTimeout(scanTimer);
        scanTimer = setTimeout(function () {
          scanTimer = null;
          syncSavedContent();
        }, 250);
      });
    }
    // The canvas iframe can be mounted after WordPress initially loads the
    // edited post. Only rescan if new nodes contain an iframe, not on keystrokes.
    if (typeof MutationObserver !== 'undefined' && document.documentElement) {
      new MutationObserver(function (changes) {
        var iframeAdded = changes.some(function (change) {
          return Array.prototype.some.call(change.addedNodes || [], function (node) {
            return node && node.nodeType === 1 &&
              (node.tagName === 'IFRAME' || (node.querySelector && node.querySelector('iframe')));
          });
        });
        if (iframeAdded) refreshCanvasFonts();
      }).observe(document.documentElement, { childList: true, subtree: true });
    }
  }
  autoloadSavedEditorFonts();

  function cssFor(family, size, weight) {
    var styles = [];
    if (family) {
      var generic = /^(serif|sans-serif|monospace)$/.test(family);
      var cssFamily = cssNames[family] || (generic ? family : "'" + family.replace(/'/g, '') + "'," + (/(Mincho|Serif|明朝|行書|Kyokasho|Georgia|Lora|Klee|Yuji)/i.test(family) ? 'serif' : 'sans-serif'));
      styles.push('font-family:' + cssFamily);
    }
    if (size) styles.push('font-size:' + size + 'px');
    if (weight) styles.push('font-weight:' + weight);
    return styles.join(';');
  }
  function readStyle(css, name) {
    var match = (css || '').match(new RegExp('(?:^|;)\\s*' + name + '\\s*:\\s*([^;]+)', 'i'));
    return match ? match[1].trim() : '';
  }
  function currentValues(value) {
    var format = getActiveFormat(value, 'tomofont/inline');
    var attrs = format && format.attributes ? format.attributes : {};
    var style = attrs.style || '';
    return {
      family: attrs['data-tomofont'] || '',
      size: (readStyle(style, 'font-size').match(/^\d+/) || [''])[0],
      weight: readStyle(style, 'font-weight')
    };
  }
  // A selection must be a valid, non-empty range within this RichText field.
  function hasSelection(value) {
    return value && typeof value.text === 'string' &&
      Number.isInteger(value.start) && Number.isInteger(value.end) &&
      value.start >= 0 && value.end <= value.text.length && value.start < value.end;
  }
  // WordPress and themes can register different RichText format names for
  // inline colors. Preserve the *actual* preceding color format when the caret
  // is at the end of a TOMOFONT run, instead of assuming one core format name.
  // If the color is styled by the theme without a RichText format, inspect the
  // immediately preceding glyph's computed color as a conservative fallback.
  function formatByType(list, type) {
    if (!Array.isArray(list)) return null;
    for (var i = 0; i < list.length; i++) {
      if (list[i] && list[i].type === type) return list[i];
    }
    return null;
  }
  function isInlineColorFormat(format) {
    if (!format || !format.type || format.type === 'tomofont/inline') return false;
    var type = String(format.type).toLowerCase();
    var attrs = format.attributes || {};
    var style = typeof attrs.style === 'string' ? attrs.style : '';
    // WordPress background-only formats are not a foreground text color.
    // Copying them would unexpectedly continue a highlight/background after
    // the caret even when the user asked only to preserve the text color.
    if (/background[-_]?colou?r|text[-_]?background/.test(type)) return false;
    // 'core/highlight' can hold text color, background color, or both. Only
    // consider it when it carries an explicit FOREGROUND color declaration.
    if (type === 'core/highlight') {
      return /(?:^|;)\s*color\s*:/i.test(style) ||
        !!(attrs.textColor || attrs.text_color || attrs.color) ||
        /\b(?:has-[\w-]+-color|has-text-color)\b/.test(String(attrs.class || attrs.className || ''));
    }
    if (/^(?:core\/text-color|tomofont\/continued-color)$/.test(type)) return true;
    if (/(?:^|[\/_-])(?:text[-_]?color|font[-_]?color|colou?r)(?:$|[\/_-])/.test(type)) return true;
    // Don't clone links merely because a link happens to declare a color.
    if (/(?:^|[;\s])color\s*:/.test(style) && !/(?:^|\/)link$/.test(type)) return true;
    var cls = String(attrs.class || attrs.className || '');
    if (/\b(?:has-[\w-]+-color|has-text-color|swl-[\w-]*color[\w-]*)\b/.test(cls)) return true;
    return Object.keys(attrs).some(function (key) {
      return /^(?:text[-_]?color|font[-_]?color|color|textColor)$/i.test(key);
    });
  }
  function findInlineColorFormat(list) {
    return Array.isArray(list) ? list.find(isInlineColorFormat) || null : null;
  }
  function colorFromPrecedingGlyph(value, contentRef) {
    var editable = contentRef && contentRef.current;
    if (!editable || !editable.ownerDocument || !editable.contains ||
        !value || !Number.isInteger(value.start) || value.start < 1) return '';
    var doc = editable.ownerDocument;
    var view = doc.defaultView;
    if (!view || !view.getComputedStyle || !doc.createTreeWalker || !doc.createRange) return '';
    var selection = view.getSelection && view.getSelection();
    if (!selection || !selection.isCollapsed || selection.rangeCount !== 1 ||
        !editable.contains(selection.anchorNode)) return '';
    // The DOM selection must still refer to this RichText value; toolbar
    // focus and other editor controls may otherwise leave a stale cursor.
    var range = doc.createRange();
    try {
      range.selectNodeContents(editable);
      range.setEnd(selection.anchorNode, selection.anchorOffset);
      if (range.toString().length !== value.start) return '';
    } catch (e) { return ''; }
    var walker = doc.createTreeWalker(editable, 4 /* NodeFilter.SHOW_TEXT */);
    var offset = 0, node, precedingNode = null;
    while ((node = walker.nextNode())) {
      var len = (node.nodeValue || '').length;
      if (offset + len >= value.start && len) { precedingNode = node; break; }
      offset += len;
    }
    if (!precedingNode || !precedingNode.parentElement) return '';
    try {
      var previous = view.getComputedStyle(precedingNode.parentElement).color;
      var normal = view.getComputedStyle(editable).color;
      if (!previous || !normal || previous === normal) return '';
      // Browser-normalized colors only. Do not copy arbitrary CSS from markup.
      if (!/^(?:rgba?\([0-9.,\s%]+\)|#[a-f0-9]{3,8})$/i.test(previous)) return '';
      return previous;
    } catch (e) { return ''; }
  }
  function continuePreviousInlineStyle(value, contentRef) {
    if (!value || typeof value.text !== 'string' || !Array.isArray(value.formats) ||
        !Number.isInteger(value.start) || value.start !== value.end ||
        value.start < 1 || value.start > value.text.length ||
        /[\n\r\u2028\u2029]/.test(value.text.charAt(value.start - 1))) return null;
    var pos = value.start;
    var preceding = Array.isArray(value.formats[pos - 1]) ? value.formats[pos - 1] : [];
    var following = Array.isArray(value.formats[pos]) ? value.formats[pos] : [];
    // This behavior belongs to TOMOFONT. Don't change typing behavior in
    // ordinary, unrelated WordPress text or when the caret is inside a run.
    var fontFromLeft = formatByType(preceding, 'tomofont/inline');
    if (!fontFromLeft) return null;
    var active = wp.richText.getActiveFormats ? wp.richText.getActiveFormats(value) : (value.activeFormats || []);
    if (!Array.isArray(active)) active = [];
    var result = value, changed = false;
    if (!formatByType(following, 'tomofont/inline') &&
        !formatByType(active, 'tomofont/inline')) {
      result = applyFormat(result, {
        type: 'tomofont/inline',
        attributes: Object.assign({}, fontFromLeft.attributes || {})
      }, pos, pos);
      changed = true;
    }
    // A color set on the *next* character or explicitly active at the caret
    // takes precedence. This prevents accidental color changes mid-sentence.
    if (!findInlineColorFormat(following) && !findInlineColorFormat(active)) {
      var colorFormat = findInlineColorFormat(preceding);
      if (colorFormat) {
        result = applyFormat(result, {
          type: colorFormat.type,
          attributes: Object.assign({}, colorFormat.attributes || {})
        }, pos, pos);
        changed = true;
      } else {
        // Fallback for SWELL/custom themes that style text via a CSS class
        // rather than a registered color RichText format.
        var color = colorFromPrecedingGlyph(value, contentRef);
        if (color) {
          result = applyFormat(result, {
            type: 'tomofont/continued-color',
            attributes: { style: 'color:' + color }
          }, pos, pos);
          changed = true;
        }
      }
    }
    return changed ? result : null;
  }

  // Give Gutenberg's Popover a stable, explicitly positioned anchor. The
  // anchor is frozen at opening time: font changes and focus entering Select
  // controls must NOT relocate the panel or overwrite the selected text range.
  function selectionPopoverAnchor(contentRef, fallback) {
    var editable = contentRef && contentRef.current;
    var doc = editable && editable.ownerDocument;
    var rect = null;
    try {
      var selection = doc && doc.getSelection && doc.getSelection();
      if (selection && !selection.isCollapsed && selection.rangeCount) {
        var range = selection.getRangeAt(0);
        // Disregard a selection in another block or in an unrelated control.
        if (editable.contains(range.startContainer) && editable.contains(range.endContainer)) {
          rect = range.getBoundingClientRect();
        }
      }
    } catch (e) { /* Selection may have just moved to a toolbar button. */ }
    if ((!rect || !rect.width && !rect.height) && fallback &&
        typeof fallback.getBoundingClientRect === 'function') {
      try {
        rect = fallback.getBoundingClientRect();
        doc = fallback.ownerDocument || doc;
      } catch (e) { /* Fall back to WordPress's default placement. */ }
    }
    if (!doc || !rect || !Number.isFinite(rect.top) || !Number.isFinite(rect.left)) return null;
    if (!Number.isFinite(rect.right) || !Number.isFinite(rect.bottom)) return null;
    var stableRect = {
      top: rect.top, left: rect.left, bottom: rect.bottom, right: rect.right,
      x: rect.left, y: rect.top,
      width: rect.right - rect.left, height: rect.bottom - rect.top
    };
    return { ownerDocument: doc, getBoundingClientRect: function () { return stableRect; } };
  }
  // The user needs to compare the selected text with the rest of its block.
  // Anchor the panel to the *outer edge of the whole block* rather than to the
  // highlighted characters. This keeps the block visible while experimenting
  // with font family, size, and weight. Preserve the original selection anchor
  // as a fallback for unusual editor canvases that do not expose block wrappers.
  function blockPopoverAnchor(contentRef, fallback) {
    var editable = contentRef && contentRef.current;
    if (editable && editable.closest) {
      var block = editable.closest('.block-editor-block-list__block, [data-block]');
      if (block && block.getBoundingClientRect) {
        var doc = block.ownerDocument;
        var rect = block.getBoundingClientRect();
        if (doc && Number.isFinite(rect.top) && Number.isFinite(rect.left) &&
            Number.isFinite(rect.right) && Number.isFinite(rect.bottom) &&
            rect.width > 0 && rect.height > 0) {
          // Freeze the rectangle at opening: edits can change the block height.
          var stableRect = {
            top: rect.top, left: rect.left, right: rect.right, bottom: rect.bottom,
            x: rect.left, y: rect.top, width: rect.width, height: rect.height
          };
          return { ownerDocument: doc, getBoundingClientRect: function () { return stableRect; } };
        }
      }
    }
    return selectionPopoverAnchor(contentRef, fallback);
  }
  // Minimal public bridge for the separately distributed PRO add-on.
  // When PRO is inactive, FREE follows the exact same rendering path.
  window.TOMOFONT_BRIDGE = {
    version: '1.2.28',
    registerInstalledFont: function (font) {
      if (!font || typeof font.name !== 'string' || !font.name || typeof font.css !== 'string') return;
      var name = font.name;
      cssNames[name] = font.css;
      installedFonts.push(font);
      if (Array.isArray(font.weights) && font.weights.length) {
        var validatedWeights = validWeights(font.weights);
        if (validatedWeights) installedWeightMap[name] = validatedWeights;
      }
      builtInEnglish = builtInEnglish.filter(function (item) { return item.value !== name; });
      builtInJapanese = builtInJapanese.filter(function (item) { return item.value !== name; });
      if (!addedFonts.some(function (item) { return item.value === name; })) {
        addedFonts.push({ label: '☆ ' + name, value: name });
      }
      if (!seen[name]) seen[name] = true;
      allOptions = allFontOptions();
      addedOptions = addedOnlyOptions();
      if (Array.isArray(font.faces)) {
        var css = font.faces.map(function (face) {
          if (!face || typeof face.src !== 'string' || !/^https:\/\//.test(face.src)) return '';
          var family = name.replace(/["\\]/g, '');
          var weight = /^(100|200|300|400|500|600|700|800|900)(\s+(100|200|300|400|500|600|700|800|900))?$/.test(String(face.weight)) ? String(face.weight) : '400';
          return '@font-face{font-family:"' + family + '";src:url("' + face.src.replace(/["()\\]/g,'') + '");font-weight:' + weight + ';font-style:normal;font-display:swap;}';
        }).join('');
        if (css) {
          var docs = [document];
          document.querySelectorAll('iframe').forEach(function (frame) {
            try { if (frame.contentDocument && frame.contentDocument.querySelector('.editor-styles-wrapper')) docs.push(frame.contentDocument); } catch(e) {}
          });
          docs.forEach(function (doc) {
            if (!doc.head) return;
            var style = doc.getElementById('tomofont-pro-just-installed');
            if (!style) { style = doc.createElement('style'); style.id = 'tomofont-pro-just-installed'; doc.head.appendChild(style); }
            style.appendChild(doc.createTextNode(css));
          });
        }
      }
    }
  };
  // Font family names are displayed in their respective fonts. The actual
  // Gutenberg text remains the live preview when users navigate Up/Down.
  function fontPickerFamilyCss(family) {
    if (!family) return '';
    if (cssNames[family]) return cssNames[family];
    if (/^(serif|sans-serif|monospace)$/.test(family)) return family;
    return '"' + String(family).replace(/["\\]/g, '') + '",sans-serif';
  }
  // Capture only TOMOFONT formats in the exact selected range. Preserve
  // different original styles within one selection, if present.
  function captureFontPreview(value) {
    if (!hasSelection(value)) return null;
    var runs = [], formats = Array.isArray(value.formats) ? value.formats : [];
    var current = null, runStart = value.start, key = null;
    function formatAt(index) {
      var list = formats[index];
      if (Array.isArray(list)) {
        for (var j = 0; j < list.length; j++) if (list[j] && list[j].type === 'tomofont/inline') return list[j];
      }
      return null;
    }
    function identity(format) {
      return format ? JSON.stringify(format.attributes || {}) : '';
    }
    for (var i = value.start; i <= value.end; i++) {
      var found = i < value.end ? formatAt(i) : null;
      var nextKey = i < value.end ? identity(found) : '__end__';
      if (i === value.start) { current = found; key = nextKey; continue; }
      if (nextKey !== key) {
        if (current) runs.push({ start: runStart, end: i,
          format: { type: 'tomofont/inline', attributes: Object.assign({}, current.attributes || {}) } });
        runStart = i; current = found; key = nextKey;
      }
    }
    return { text: value.text, start: value.start, end: value.end,
      runs: runs, originalValues: currentValues(value) };
  }
  function restoreFontPreview(value, snapshot) {
    if (!snapshot || !hasSelection(value) || value.text !== snapshot.text ||
        value.start !== snapshot.start || value.end !== snapshot.end) return null;
    // Removing just TOMOFONT leaves unrelated styles (bold, italic, links) intact.
    var next = removeFormat(value, 'tomofont/inline', snapshot.start, snapshot.end);
    snapshot.runs.forEach(function (run) {
      next = applyFormat(next, run.format, run.start, run.end);
    });
    next.start = snapshot.start;
    next.end = snapshot.end;
    return next;
  }
  // Restore the font families that were on the selected text when this panel
  // opened. This is a local session snapshot, not a permanent undo history.
  // Unlike the picker Escape preview (which restores all TOMOFONT attributes),
  // this action retains the CURRENT font size and weight, plus non-TOMOFONT
  // formats such as bold, italic and links. Mixed-family selections are safe.
  function restoreOriginalFontOnly(value, original) {
    if (!original || !hasSelection(value) || value.text !== original.text ||
        value.start !== original.start || value.end !== original.end) return null;
    var current = captureFontPreview(value);
    if (!current) return null;
    var points = [value.start, value.end];
    [original.runs, current.runs].forEach(function (runs) {
      runs.forEach(function (run) { points.push(run.start, run.end); });
    });
    points = Array.from(new Set(points)).sort(function (a, b) { return a - b; });
    function at(runs, offset) {
      for (var i = 0; i < runs.length; i++) {
        if (runs[i].start <= offset && offset < runs[i].end) return runs[i].format.attributes || {};
      }
      return {};
    }
    var converted = [], changed = false;
    for (var i = 0; i + 1 < points.length; i++) {
      var a = points[i], b = points[i + 1];
      if (a === b) continue;
      var before = at(original.runs, a), now = at(current.runs, a);
      var originalFamily = String(before['data-tomofont'] || '');
      var currentFamily = String(now['data-tomofont'] || '');
      var originalCss = readStyle(before.style, 'font-family');
      var currentCss = readStyle(now.style, 'font-family');
      if (originalFamily !== currentFamily || originalCss !== currentCss) changed = true;

      var attrs = Object.assign({}, now);
      var otherCss = String(attrs.style || '').split(';').filter(function (rule) {
        return rule.trim() && !/^\s*font-family\s*:/i.test(rule);
      });
      if (originalCss) otherCss.unshift('font-family:' + originalCss);
      if (originalFamily) attrs['data-tomofont'] = originalFamily;
      else delete attrs['data-tomofont'];
      if (otherCss.length) attrs.style = otherCss.join(';');
      else delete attrs.style;
      if (Object.keys(attrs).length) converted.push({
        start: a, end: b, format: { type: 'tomofont/inline', attributes: attrs }
      });
    }
    if (!changed) return null;
    var next = removeFormat(value, 'tomofont/inline', value.start, value.end);
    converted.forEach(function (run) {
      next = applyFormat(next, run.format, run.start, run.end);
    });
    next.start = value.start;
    next.end = value.end;
    return next;
  }
  function FontFamilyPicker(props) {
    var openState = useState(false), pickerOpen = openState[0], setPickerOpen = openState[1];
    var queryState = useState(''), query = queryState[0], setQuery = queryState[1];
    var limitState = useState(24), visibleLimit = limitState[0], setVisibleLimit = limitState[1];
    var resultsRef = useRef(null);
    var initialJumpRef = useRef(null);
    // Keep navigation position across rapid key repeats before React commits
    // the newly applied RichText format and updates props.family.
    var navigationRef = useRef(null);
    // Preserve the most recently chosen family across React state renders and
    // across a search-filtered list collapsing back to all fonts.
    var chosenFamilyRef = useRef(null);
    var toggleRef = useRef(null);
    var pickerRootRef = useRef(null);
    var batchSize = 24;
    var selected = props.options.find(function (item) { return item.value === props.family; });
    var label = selected ? selected.label : (props.family || (showJapaneseNames ? 'フォントを選択' : 'Choose a font'));
    var search = query.trim().toLocaleLowerCase();
    var matching = props.options.filter(function (item) {
      return !search || String(item.label).toLocaleLowerCase().indexOf(search) !== -1 ||
        String(item.value).toLocaleLowerCase().indexOf(search) !== -1;
    });
    var visible = matching.slice(0, visibleLimit);
    function resetResults(keepNavigation) {
      if (!keepNavigation) navigationRef.current = null;
      initialJumpRef.current = null;
      setVisibleLimit(batchSize);
      if (resultsRef.current) resultsRef.current.scrollTop = 0;
    }
    function loadVisibleFaces() {
      if (!pickerOpen || !resultsRef.current) return;
      var list = resultsRef.current;
      if (!list.querySelectorAll || !list.getBoundingClientRect) return;
      var listRect = list.getBoundingClientRect();
      list.querySelectorAll('[data-tomofont-font-index]').forEach(function (row) {
        if (!row.getBoundingClientRect) return;
        var rect = row.getBoundingClientRect();
        if (rect.bottom < listRect.top - 56 || rect.top > listRect.bottom + 56) return;
        var index = Number(row.getAttribute('data-tomofont-font-index'));
        var item = matching[index];
        if (item && item.value && googleFontSet[item.value] && !cssNames[item.value]) {
          loadEditorFont(item.value, '400');
        }
      });
    }
    function scrollResults(event) {
      var list = event.currentTarget;
      if (list && matching.length > visibleLimit &&
          list.scrollTop + list.clientHeight >= list.scrollHeight - 100) {
        setVisibleLimit(function (limit) { return Math.min(matching.length, limit + batchSize); });
      }
      loadVisibleFaces();
    }
    // Fetch the fonts near the visible scroll position instead of all fonts
    // preceding a saved selection; a font at index 180 must not trigger 180 loads.
    useEffect(function () { loadVisibleFaces(); }, [pickerOpen, query, visibleLimit, props.addedOnly]);
    useEffect(function () {
      if (!pickerOpen || initialJumpRef.current === null || !resultsRef.current) return;
      var list = resultsRef.current;
      var index = initialJumpRef.current;
      var row = list.querySelector('[data-tomofont-font-index="' + index + '"]');
      if (!row || !row.getBoundingClientRect || !list.getBoundingClientRect) return;
      var rowRect = row.getBoundingClientRect(), listRect = list.getBoundingClientRect();
      list.scrollTop += rowRect.top - listRect.top - Math.max(0, (listRect.height - rowRect.height) / 2);
      initialJumpRef.current = null;
      loadVisibleFaces();
    }, [pickerOpen, visibleLimit, props.family, query]);
    useEffect(function () { resetResults(); }, [props.addedOnly]);
    // Keep the highlighted candidate in view during arrow-key navigation.
    // Scroll the font list ONLY, never the entire WordPress editing canvas.
    useEffect(function () {
      if (!pickerOpen || navigationRef.current === null || !resultsRef.current) return;
      var list = resultsRef.current;
      var row = list.querySelector('[data-tomofont-font-index="' + navigationRef.current + '"]');
      if (!row || !row.getBoundingClientRect || !list.getBoundingClientRect) return;
      var listRect = list.getBoundingClientRect();
      var rowRect = row.getBoundingClientRect();
      if (rowRect.top < listRect.top) list.scrollTop -= listRect.top - rowRect.top;
      else if (rowRect.bottom > listRect.bottom) list.scrollTop += rowRect.bottom - listRect.bottom;
    }, [pickerOpen, props.family, query, visibleLimit]);
    function openPicker() {
      if (props.onPreviewStart) props.onPreviewStart();
      chosenFamilyRef.current = props.family;
      var selectedIndex = matching.findIndex(function (item) { return item.value === props.family; });
      initialJumpRef.current = selectedIndex >= 0 ? selectedIndex : null;
      if (selectedIndex >= visibleLimit) {
        setVisibleLimit(Math.min(matching.length, Math.ceil((selectedIndex + 1) / batchSize) * batchSize));
      }
      setPickerOpen(true);
    }
    function focusFontButton() {
      // A clicked option disappears when its list closes. Without restoring
      // focus to the persistent font button, subsequent arrows go to the page.
      var button = toggleRef.current || (pickerRootRef.current &&
        pickerRootRef.current.querySelector('.tomofont-visual-picker-toggle'));
      if (!button || !button.focus) return;
      try { button.focus({ preventScroll: true }); }
      catch (e) { button.focus(); }
    }
    function commitPicker() {
      if (props.onPreviewCommit) props.onPreviewCommit();
      // The visible list may be filtered. Once it closes, navigate from the
      // selected family in the FULL catalog, not its index in filtered results.
      var committedFamily = chosenFamilyRef.current === null ? props.family : chosenFamilyRef.current;
      navigationRef.current = props.options.findIndex(function (item) { return item.value === committedFamily; });
      setPickerOpen(false);
      setQuery('');
      resetResults(true);
      focusFontButton();
    }
    function cancelPicker() {
      if (props.onPreviewCancel) props.onPreviewCancel();
      chosenFamilyRef.current = null;
      setPickerOpen(false);
      setQuery('');
      resetResults();
      focusFontButton();
    }
    function choose(item, previewOnly) {
      var result = props.onChange(item.value);
      if (result === false) return false;
      chosenFamilyRef.current = item.value;
      if (!previewOnly) {
        // Clicking (or pressing Enter on) an option confirms that font, but
        // deliberately leaves the list expanded. Only the user closes it via
        // the family toggle / explicit keyboard dismissal.
        navigationRef.current = matching.findIndex(function (f) { return f.value === item.value; });
        if (props.onPreviewCommit) props.onPreviewCommit();
      }
      return true;
    }
    function navigate(direction) {
      // While expanded, search results form the navigation set. Once closed,
      // navigate the entire enabled font set WITHOUT reopening the list.
      var candidates = pickerOpen ? matching : props.options;
      if (!candidates.length) return;
      var index = navigationRef.current;
      if (index === null || index < 0 || index >= candidates.length) {
        index = candidates.findIndex(function (item) { return item.value === props.family; });
      }
      // Stop at the ends rather than wrapping unexpectedly.
      var nextIndex = index < 0 ? (direction > 0 ? 0 : candidates.length - 1) :
        Math.max(0, Math.min(candidates.length - 1, index + direction));
      var item = candidates[nextIndex];
      if (!item) return;
      if (pickerOpen) {
        // A click commits its font but keeps the list open. Start a new
        // cancelable preview snapshot on the next arrow after that click.
        if (props.onPreviewStart) props.onPreviewStart();
        if (nextIndex >= visibleLimit) {
          setVisibleLimit(Math.min(candidates.length, Math.ceil((nextIndex + 1) / batchSize) * batchSize));
        }
        if (choose(item, true)) navigationRef.current = nextIndex;
      } else {
        // A collapsed picker has no uncommitted preview to restore. Each
        // arrow commits its visible font, including on rapid key repeats.
        if (props.onChange(item.value) !== false) {
          navigationRef.current = nextIndex;
          if (props.onPreviewCommit) props.onPreviewCommit();
        }
      }
    }
    function handleKeyDown(event) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        event.stopPropagation();
        navigate(event.key === 'ArrowDown' ? 1 : -1);
      } else if (pickerOpen && (event.key === 'Enter' || event.key === 'Escape')) {
        if (event.key === 'Enter' && event.target &&
            event.target.tagName === 'BUTTON' &&
            event.target.classList && event.target.classList.contains('tomofont-picker-option')) return;
        event.preventDefault();
        event.stopPropagation();
        if (event.key === 'Escape') cancelPicker();
        else commitPicker();
      }
    }
    return h('div', { ref: pickerRootRef, className: 'tomofont-visual-picker', onKeyDown: handleKeyDown },
      h(Button, { ref: toggleRef, className: 'tomofont-visual-picker-toggle', variant: 'secondary',
        title: showJapaneseNames ? 'フォント選択後も一覧は開いたまま。閉じても↑↓キーで変更できます' :
          'Choose fonts without closing the list; Up/Down also works after closing',
        'aria-label': (labels.fontFamily || 'Font Family') + ': ' + label,
        'aria-expanded': pickerOpen, 'aria-haspopup': 'listbox',
        onClick: function () {
          navigationRef.current = null;
          if (pickerOpen) commitPicker(); else openPicker();
        } },
        h('span', { className: 'tomofont-picker-selected-text', style: props.family ? { fontFamily: fontPickerFamilyCss(props.family), fontWeight: 400 } : {} }, label),
        h('span', { className: 'tomofont-picker-chevron', 'aria-hidden': 'true' }, pickerOpen ? '▴' : '▾')
      ),
      pickerOpen && h('div', { className: 'tomofont-visual-picker-body' },
        h(TextControl, {
          label: showJapaneseNames ? 'フォント名で検索' : 'Search fonts',
          placeholder: showJapaneseNames ? '例：Allura / 明朝' : 'e.g. Allura / Lora',
          value: query, onChange: function (text) { setQuery(text); resetResults(); }
        }),
        h('div', { ref: resultsRef, className: 'tomofont-picker-results', role: 'listbox',
          'aria-label': labels.fontFamily || 'Font Family', onScroll: scrollResults, tabIndex: 0 },
          visible.map(function (item, index) {
            var isSelected = item.value === props.family;
            var isInstalled = String(item.label).indexOf('☆ ') === 0;
            var faceStyle = item.value ? { fontFamily: fontPickerFamilyCss(item.value), fontWeight: 400 } : {};
            return h(Button, { key: item.value || '_none',
                className: 'tomofont-picker-option' + (isSelected ? ' is-selected' : ''),
                'data-tomofont-font-index': index,
                'aria-selected': isSelected, variant: 'tertiary', role: 'option',
                onClick: function () { choose(item, false); } },
              isInstalled && h('span', { className: 'tomofont-picker-star', 'aria-hidden': 'true' }, '☆'),
              isSelected && h('span', { className: 'tomofont-picker-check', 'aria-hidden': 'true' }, '✓'),
              h('span', { className: 'tomofont-picker-option-name', style: faceStyle },
                isInstalled ? String(item.label).replace(/^☆\s*/, '') : item.label)
            );
          }),
          !matching.length && h('p', { className: 'tomofont-picker-empty' },
            showJapaneseNames ? '一致するフォントはありません。' : 'No matching fonts.')
        )
      )
    );
  }
  // Preserve WordPress's original compact SelectControl UI for font weights.
  // After selecting a value, keep keyboard focus on the select so Up/Down can
  // continue stepping through the available weights with the list closed.
  // This intentionally uses the browser's native menu instead of a tall
  // inline list that would get clipped by the Gutenberg popover.
  function FontWeightSelect(props) {
    var rootRef = useRef(null);
    var selectedRef = useRef(String(props.value || ''));
    var lastValueRef = useRef(String(props.value || ''));
    var focusAfterChangeRef = useRef(false);
    var displayedValue = String(props.value || '');
    if (lastValueRef.current !== displayedValue) {
      lastValueRef.current = displayedValue;
      selectedRef.current = displayedValue;
    }
    var options = Array.isArray(props.options) ? props.options : [];
    function focusNativeSelect() {
      var select = rootRef.current && rootRef.current.querySelector('select');
      if (!select || !select.focus) return;
      try { select.focus({ preventScroll: true }); }
      catch (e) { select.focus(); }
    }
    // React/WordPress may replace the native control after formatting changes.
    // Restore focus only for an actual weight selection, never on unrelated
    // editor updates or when the user has already moved elsewhere.
    useEffect(function () {
      if (!focusAfterChangeRef.current) return;
      focusAfterChangeRef.current = false;
      focusNativeSelect();
    }, [displayedValue]);
    function setChoice(value) {
      var next = String(value || '');
      if (next === selectedRef.current) return true;
      if (props.onChange(next) === false) return false;
      selectedRef.current = next;
      focusAfterChangeRef.current = true;
      return true;
    }
    function onKeyDown(event) {
      if (event.altKey || event.ctrlKey || event.metaKey ||
          (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') ||
          !event.target || event.target.tagName !== 'SELECT') return;
      // Own the key step rather than depending on OS-native menu behavior,
      // which can differ after React updates the selected option.
      var current = selectedRef.current;
      var index = options.findIndex(function (item) { return String(item.value) === current; });
      var direction = event.key === 'ArrowDown' ? 1 : -1;
      var nextIndex = index < 0 ? (direction > 0 ? 0 : options.length - 1) :
        Math.max(0, Math.min(options.length - 1, index + direction));
      var next = options[nextIndex];
      if (!next || String(next.value) === current) return;
      event.preventDefault();
      event.stopPropagation();
      setChoice(next.value);
    }
    return h('div', { ref: rootRef, className: 'tomofont-weight-select', onKeyDown: onKeyDown },
      h(SelectControl, {
        label: props.label, value: props.value, options: options,
        onChange: function (next) { setChoice(next); }
      })
    );
  }
  function Edit(props) {
    var openState = useState(false), open = openState[0], setOpen = openState[1];
    var familyState = useState(''), family = familyState[0], setFamily = familyState[1];
    var sizeState = useState(''), size = sizeState[0], setSize = sizeState[1];
    var weightState = useState(''), weight = weightState[0], setWeight = weightState[1];
    var addedOnlyState = useState(false), addedOnly = addedOnlyState[0], setAddedOnly = addedOnlyState[1];
    var anchorState = useState(null), popoverAnchor = anchorState[0], setPopoverAnchor = anchorState[1];
    var placementState = useState('bottom-start'), popoverPlacement = placementState[0], setPopoverPlacement = placementState[1];
    // Official Gutenberg hook: the active formatted element or the current
    // selection range, including when Gutenberg uses an iframe canvas.
    var liveAnchor = wp.richText.useAnchor({
      editableContentElement: props.contentRef ? props.contentRef.current : null,
      settings: { tagName: 'span', className: 'tomofont-inline', isActive: props.isActive }
    });
    var lastKnownAnchor = useRef(null);
    var fontPreviewBefore = useRef(null);
    var panelOriginalFont = useRef(null);
    // Prepare active formats *before* the next input, so typing at the end of
    // a styled run keeps its font, size, weight, and WordPress inline color.
    // Avoid listening to/rewriting keyboard and composition events directly.
    var lastCarryRef = useRef('');
    useEffect(function () {
      if (open || !props.value || hasSelection(props.value)) return;
      var value = props.value;
      var next = continuePreviousInlineStyle(value, props.contentRef);
      if (!next) { lastCarryRef.current = ''; return; }
      var key = value.start + ':' + value.text + ':' + JSON.stringify(next.activeFormats || []);
      if (lastCarryRef.current === key) return;
      lastCarryRef.current = key;
      props.onChange(next);
    }, [open, props.value]);
    function startFontPreview() {
      if (!fontPreviewBefore.current && hasSelection(selectionRef.current)) {
        fontPreviewBefore.current = captureFontPreview(selectionRef.current);
      }
    }
    function commitFontPreview() { fontPreviewBefore.current = null; }
    function cancelFontPreview() {
      var snapshot = fontPreviewBefore.current;
      fontPreviewBefore.current = null;
      if (!snapshot) return;
      var current = selectionRef.current;
      if (!current) return;
      var restored = restoreFontPreview(current, snapshot);
      if (!restored) return;
      selectionRef.current = restored;
      props.onChange(restored);
      var before = snapshot.originalValues;
      setFamily(before.family); setSize(before.size); setWeight(before.weight);
      if (before.family) loadEditorFont(before.family, before.weight);
    }
    // Save geometry during a valid selection; the toolbar click can move the
    // DOM focus before the click handler runs. Never retain this across edits.
    if (!open && hasSelection(props.value)) {
      var currentAnchor = blockPopoverAnchor(props.contentRef, liveAnchor);
      if (currentAnchor) lastKnownAnchor.current = {
        anchor: currentAnchor, text: props.value.text,
        start: props.value.start, end: props.value.end
      };
    } else if (!open) {
      lastKnownAnchor.current = null;
    }
    // The selection may be lost when the user focuses a popover control.
    // Keep it only while the popover is open; never reuse it in a later edit session.
    var selectionRef = useRef(null);
    if (!open) {
      selectionRef.current = hasSelection(props.value) ? props.value : null;
    } else if (selectionRef.current && props.value &&
        typeof props.value.text === 'string' && props.value.text !== selectionRef.current.text) {
      // The underlying text changed, so stored offsets may now point elsewhere.
      selectionRef.current = null;
    }
    function closePanel() {
      // Closing the whole panel commits the last visible font, consistent
      // with clicking a font. Escape in the open picker specifically cancels.
      fontPreviewBefore.current = null;
      panelOriginalFont.current = null;
      selectionRef.current = null;
      lastKnownAnchor.current = null;
      setPopoverAnchor(null);
      setOpen(false);
    }
    function toggle(event) {
      if (open) {
        closePanel();
        return;
      }
      var selected = selectionRef.current;
      if (!hasSelection(selected)) {
        // Do not allow a stale caret/selection to reapply a previous format.
        selectionRef.current = null;
        return;
      }
      panelOriginalFont.current = captureFontPreview(selected);
      var v = currentValues(selected);
      setFamily(v.family); setSize(v.size); setWeight(v.weight);
      if (v.family) loadEditorFont(v.family, v.weight);
      var cached = lastKnownAnchor.current;
      var anchor = toolbarPopoverAnchor(event) ||
        blockPopoverAnchor(props.contentRef, liveAnchor) || (
          cached && cached.text === selected.text &&
          cached.start === selected.start && cached.end === selected.end ? cached.anchor : null
        );
      setPopoverAnchor(anchor);
      // The A toolbar button is the requested initial location; dragging
      // remains independent of this placement.
      setPopoverPlacement('bottom-start');
      setOpen(true);
    }
    // Treat this as a transient formatting tool, not a window the user has to
    // close manually. Dismiss it on a click/tap anywhere outside its panel,
    // including clicks inside Gutenberg's same-origin editor iframe. Keep it
    // open for controls *inside* the panel; focusing a select/input often
    // collapses the native text selection even though Gutenberg's saved
    // RichText selection still correctly targets the formatted characters.
    useEffect(function () {
      if (!open) return;
      var watched = [];
      function isInPanel(target) {
        return !!(target && target.closest && target.closest('.tomofont-popover'));
      }
      function isToggleButton(target) {
        return !!(target && target.closest && target.closest('.tomofont-toggle-button'));
      }
      function outsidePointerDown(event) {
        var target = event.target;
        if (isInPanel(target) || isToggleButton(target)) return;
        closePanel();
      }
      function editorKeyDown(event) {
        var target = event.target;
        if (isInPanel(target)) return;
        if (event.key === 'Escape') {
          closePanel();
          return;
        }
        // Keyboard edits/navigation in the document end the previous
        // formatting selection. Do not react to keyboard use in the popover.
        if (target && (target.isContentEditable ||
            (target.closest && target.closest('[contenteditable="true"]')))) {
          closePanel();
        }
      }
      function watch(doc) {
        if (!doc || watched.indexOf(doc) !== -1) return;
        watched.push(doc);
        doc.addEventListener('pointerdown', outsidePointerDown, true);
        doc.addEventListener('keydown', editorKeyDown, true);
      }
      watch(document);
      var editable = props.contentRef && props.contentRef.current;
      if (editable) watch(editable.ownerDocument);
      if (popoverAnchor) watch(popoverAnchor.ownerDocument);
      return function () {
        watched.forEach(function (doc) {
          doc.removeEventListener('pointerdown', outsidePointerDown, true);
          doc.removeEventListener('keydown', editorKeyDown, true);
        });
      };
    }, [open, popoverAnchor, props.contentRef]);
    function apply(f, s, w) {
      var source = selectionRef.current;
      if (!open || !hasSelection(source)) return false;
      if (props.value && typeof props.value.text === 'string' && source.text !== props.value.text) {
        // User edited the paragraph after selecting. Avoid changing old offsets.
        closePanel();
        return false;
      }
      if (s !== '' && (!/^\d+$/.test(s) || Number(s) < 8 || Number(s) > 200)) return false;
      if (w && !/^(100|200|300|400|500|600|700|800|900)$/.test(w)) return false;
      loadEditorFont(f, w);
      var style = cssFor(f, s, w);
      // Supply explicit indices so changes cannot extend past the captured selection.
      var next = style ? applyFormat(source, {
        type: 'tomofont/inline', attributes: { 'data-tomofont': f, style: style }
      }, source.start, source.end) : removeFormat(source, 'tomofont/inline', source.start, source.end);
      // Keep the same selection for adjusting family, size and weight in this session.
      next.start = source.start;
      next.end = source.end;
      selectionRef.current = next;
      props.onChange(next);
      return true;
    }
    function restorePanelOriginalFont() {
      var source = selectionRef.current;
      if (!open || !hasSelection(source) || !panelOriginalFont.current) return;
      if (props.value && typeof props.value.text === 'string' && source.text !== props.value.text) {
        closePanel();
        return;
      }
      var next = restoreOriginalFontOnly(source, panelOriginalFont.current);
      if (!next) return;
      // The picker may still be expanded. Its short-lived Escape snapshot is
      // no longer relevant when restoring the session's original family.
      commitFontPreview();
      selectionRef.current = next;
      props.onChange(next);
      var values = currentValues(next);
      setFamily(values.family); setSize(values.size); setWeight(values.weight);
      if (values.family) loadEditorFont(values.family, values.weight);
    }
    // One A button, always in the same toolbar group as block-wide mode.
    return h(wp.element.Fragment, null,
      (hasSelection(props.value) || open) && h(TomofontToolbarControl, {
        label: 'TOMOFONT', onClick: toggle, isPressed: open
      }),
      open && h(Popover, {
        anchor: popoverAnchor, placement: popoverPlacement,
        offset: 8, shift: true, resize: false,
        onClose: closePanel, focusOnMount: false, className: 'tomofont-popover'
      }, h('div', { className: 'tomofont-panel' },
        h(DraggableTomofontHeading, { onClose: closePanel }),
        h('p', { className: 'tomofont-mode-label' }, showJapaneseNames ? '適用範囲：選択文字' : 'Applies to: Selected text'),
        !selectionRef.current && h('p', { className: 'tomofont-warning' }, labels.selectFirst || 'Select some text first.'),
        h('div', { className: 'tomofont-family-header' },
          h('span', { className: 'tomofont-family-label' }, labels.fontFamily || 'Font Family'),
          h(Button, {
            className: 'tomofont-star-filter' + (addedOnly ? ' is-active' : ''),
            variant: 'tertiary',
            isPressed: addedOnly,
            'aria-pressed': addedOnly,
            label: labels.starFilter || 'Show added fonts only',
            title: labels.starFilter || 'Show added fonts only',
            onClick: function () { setAddedOnly(!addedOnly); }
          }, addedOnly ? '★' : '☆')
        ),
        h(FontFamilyPicker, { family: family, options: addedOnly ? addedOptions : allOptions,
          addedOnly: addedOnly,
          onPreviewStart: startFontPreview, onPreviewCommit: commitFontPreview,
          onPreviewCancel: cancelFontPreview,
          onChange: function (v) {
            var nextWeight = nearestAvailableWeight(v, weight);
            if (!apply(v, size, nextWeight)) return false;
            setFamily(v); if (nextWeight !== weight) setWeight(nextWeight);
            return true;
          } }),
        addedOnly && !addedFonts.length && h('p', { className: 'tomofont-note' }, labels.noAddedFonts || 'No fonts have been added.'),
        window.TOMOFONT_PRO && typeof window.TOMOFONT_PRO.Controls === 'function' &&
          h(window.TOMOFONT_PRO.Controls, {
            currentFamily: family, currentSize: size, currentWeight: weight,
            onInstalled: function (font) { window.TOMOFONT_BRIDGE.registerInstalledFont(font); },
            onChoose: function (f) {
              commitFontPreview();
              setFamily(f);
              var nextWeight = nearestAvailableWeight(f, weight);
              if (nextWeight !== weight) setWeight(nextWeight);
              apply(f, size, nextWeight);
            }
          }),
        h('div', { className: 'tomofont-grid' },
          h(FontSizeControl, { label: labels.fontSize || 'Font Size (px)', value: size,
            onChange: function (v) {
              commitFontPreview();
              if (apply(family, v, weight)) setSize(v);
            } }),
          h(FontWeightSelect, { label: labels.fontWeight || 'Font Weight', value: weight,
            options: weightOptionsFor(family, weight),
            onChange: function (v) {
              commitFontPreview();
              if (!apply(family, size, v)) return false;
              setWeight(v);
              return true;
            } })
        ),
        weightAvailabilityHint(family) && h('p', { className: 'tomofont-weight-note' }, weightAvailabilityHint(family)),
        window.TOMOFONT_PRO && typeof window.TOMOFONT_PRO.SavedDesigns === 'function' &&
          h(window.TOMOFONT_PRO.SavedDesigns, {
            currentFamily: family, currentSize: size, currentWeight: weight,
            onApply: function (preset) {
              commitFontPreview();
              if (!preset || typeof preset.family !== 'string' ||
                  !/^(?:|[1-9]\d{0,2})$/.test(String(preset.size || '')) ||
                  (preset.size && (Number(preset.size) < 8 || Number(preset.size) > 200)) ||
                  !/^(?:|[1-9]00)$/.test(String(preset.weight || ''))) return false;
              var nextFamily = preset.family;
              var nextSize = String(preset.size || '');
              var nextWeight = String(preset.weight || '');
              if (!apply(nextFamily, nextSize, nextWeight)) return false;
              setFamily(nextFamily); setSize(nextSize); setWeight(nextWeight);
              return true;
            }
          }),
        h('div', { className: 'tomofont-reset-controls' },
          h(Button, { variant: 'secondary', onClick: restorePanelOriginalFont },
            labels.restoreOriginalFont || 'Restore original font'),
          h(Button, { variant: 'secondary', onClick: function () { commitFontPreview(); setFamily(''); setSize(''); setWeight(''); apply('', '', ''); } },
            labels.clearFormatting || 'Clear TOMOFONT formatting')
        ),
        h('p', { className: 'tomofont-note' }, addedFontNote),
        h('p', { className: 'tomofont-note' }, libraryNote)
      ))
    );
  }
  // Block-wide editing uses the same inline RichText format as selected-text
  // editing. That keeps the published markup and the existing frontend font
  // loader compatible, without introducing block-specific CSS or theme rules.
  // Only blocks with a single well-known RichText field are enabled here.
  function richTextAttributeHTML(value) {
    if (typeof value === 'string') return value;
    // Recent Gutenberg versions keep rich-text block attributes as a
    // RichTextData instance instead of a plain HTML string.
    if (value && typeof value.toHTMLString === 'function') return value.toHTMLString();
    return null;
  }
  function fromBlockHTML(html, original) {
    if (original && typeof original.toHTMLString === 'function' &&
        wp.richText.RichTextData && typeof wp.richText.RichTextData.fromHTMLString === 'function') {
      return wp.richText.RichTextData.fromHTMLString(html);
    }
    return html;
  }
  function textAttributeForBlock(name, attributes) {
    var field = name === 'core/button' ? 'text' :
      (name === 'core/paragraph' || name === 'core/heading' || name === 'core/list-item' ? 'content' : null);
    return field && attributes && richTextAttributeHTML(attributes[field]) !== null ? field : null;
  }
  function wholeBlockRichText(html) {
    var value = wp.richText.create({ html: html || '' });
    value.start = 0;
    value.end = value.text.length;
    return value;
  }
  function hasBlockTextSelection(clientId) {
    // Gutenberg stores the RichText range even after a toolbar click has moved
    // DOM focus. Use it to avoid showing two A buttons for the same selection.
    try {
      var store = wp.data.select('core/block-editor');
      var start = store && store.getSelectionStart && store.getSelectionStart();
      var end = store && store.getSelectionEnd && store.getSelectionEnd();
      if (start && end && start.clientId === clientId && end.clientId === clientId &&
          start.attributeKey && start.attributeKey === end.attributeKey &&
          Number.isInteger(start.offset) && Number.isInteger(end.offset) && start.offset !== end.offset) return true;
    } catch (e) { /* Older block editors may not expose range selectors. */ }
    // Native selection fallback, including iframe-based editors.
    function inDocument(doc) {
      try {
        if (!doc || !doc.getSelection) return false;
        var selection = doc.getSelection();
        if (!selection || selection.isCollapsed || !selection.rangeCount) return false;
        var node = selection.getRangeAt(0).commonAncestorContainer;
        var element = node.nodeType === 1 ? node : node.parentElement;
        var block = element && element.closest && element.closest('[data-block]');
        return block && block.getAttribute('data-block') === clientId;
      } catch (e) { return false; }
    }
    if (inDocument(document)) return true;
    var frames = document.querySelectorAll ? document.querySelectorAll('iframe') : [];
    for (var i = 0; i < frames.length; i++) {
      try { if (inDocument(frames[i].contentDocument)) return true; } catch (e) { /* Cross-origin iframe. */ }
    }
    return false;
  }
  function anchorForSelectedBlock(clientId) {
    function find(doc) {
      if (!doc || !doc.querySelectorAll) return null;
      var nodes = doc.querySelectorAll('[data-block]');
      for (var i = 0; i < nodes.length; i++) {
        if (nodes[i].getAttribute('data-block') !== clientId) continue;
        var rect = nodes[i].getBoundingClientRect();
        if (!(rect.width > 0 && rect.height > 0)) return null;
        var stable = {
          top: rect.top, left: rect.left, bottom: rect.bottom, right: rect.right,
          x: rect.left, y: rect.top, width: rect.width, height: rect.height
        };
        return { ownerDocument: doc, getBoundingClientRect: function () { return stable; } };
      }
      return null;
    }
    var anchor = find(document);
    if (anchor) return anchor;
    var frames = document.querySelectorAll ? document.querySelectorAll('iframe') : [];
    for (var i = 0; i < frames.length; i++) {
      try { anchor = find(frames[i].contentDocument); if (anchor) return anchor; } catch (e) { /* Ignore. */ }
    }
    return null;
  }
  // Gutenberg's persisted block attribute is a baseline for FUTURE text too.
  // Individual TOMOFONT spans remain independently editable and override it.
  function cleanBlockFont(setting) {
    setting = setting && typeof setting === 'object' ? setting : {};
    return {
      family: typeof setting.family === 'string' ? setting.family : '',
      size: /^(?:[8-9]|[1-9]\d|1\d\d|200)$/.test(String(setting.size || '')) ? String(setting.size) : '',
      weight: /^(100|200|300|400|500|600|700|800|900)$/.test(String(setting.weight || '')) ? String(setting.weight) : ''
    };
  }
  function compactBlockFont(setting) {
    var style = cleanBlockFont(setting), result = {};
    if (style.family) result.family = style.family;
    if (style.size) result.size = style.size;
    if (style.weight) result.weight = style.weight;
    return result;
  }
  function blockFontCSS(setting) {
    var style = cleanBlockFont(setting);
    return cssFor(style.family, style.size, style.weight);
  }
  function blockFontFamily(setting) {
    var style = cleanBlockFont(setting);
    var declaration = cssFor(style.family, '', '');
    return declaration ? declaration.replace(/^font-family:/, '') : '';
  }
  function blockPreviewVariables(setting) {
    var style = cleanBlockFont(setting), vars = {};
    if (style.family) vars['--tomofont-block-family'] = blockFontFamily(style);
    if (style.size) vars['--tomofont-block-size'] = style.size + 'px';
    if (style.weight) vars['--tomofont-block-weight'] = style.weight;
    return vars;
  }
  function WithTomofontBlockPreview(BlockListBlock) {
    return function TomofontBlockPreview(props) {
      var allowed = props.name === 'core/paragraph' || props.name === 'core/heading' ||
        props.name === 'core/list-item' || props.name === 'core/button';
      var setting = allowed ? cleanBlockFont(props.attributes && props.attributes.tomofontBlock) : null;
      if (!setting || !blockFontCSS(setting)) return h(BlockListBlock, props);
      var wrapper = props.wrapperProps || {};
      return h(BlockListBlock, Object.assign({}, props, {
        className: ((props.className || '') + ' tomofont-block-editor' +
          (setting.family ? ' tomofont-has-family' : '') +
          (setting.size ? ' tomofont-has-size' : '') +
          (setting.weight ? ' tomofont-has-weight' : '')).trim(),
        wrapperProps: Object.assign({}, wrapper, {
          style: Object.assign({}, wrapper.style || {}, blockPreviewVariables(setting))
        })
      }));
    };
  }
  // A v1.2.27 block-wide span is redundant after migrating to a true block
  // default. Remove it ONLY when the identical TOMOFONT span covers the full
  // text range; mixed inline designs must be preserved exactly.
  function removeUniformLegacyBlockSpan(html) {
    var value = wholeBlockRichText(html);
    if (!value.text.length) return html;
    var key = null;
    for (var i = 0; i < value.text.length; i++) {
      var formats = value.formats && value.formats[i];
      var matches = Array.isArray(formats) ? formats.filter(function (f) {
        return f && f.type === 'tomofont/inline';
      }) : [];
      if (matches.length !== 1) return html;
      var thisKey = JSON.stringify(matches[0].attributes || {});
      if (key === null) key = thisKey;
      else if (key !== thisKey) return html;
    }
    var clean = removeFormat(value, 'tomofont/inline', 0, value.text.length);
    return wp.richText.toHTMLString({ value: clean });
  }

  // A whole-block change should apply to text that was already styled with
  // TOMOFONT as well as text entered later. Strip only overridden TOMOFONT
  // declarations from existing RichText runs, preserving bold, italic, links,
  // and properties not being changed. The panel snapshots the original HTML
  // before the first change, so "Restore original font" can bring back mixed
  // inline fonts without keeping hidden override rules on published pages.
  function normalizeInlineFormatsForBlock(html, removeFamily, removeSize, removeWeight, removeAll) {
    if (!removeAll && !removeFamily && !removeSize && !removeWeight) return html;
    var value = wholeBlockRichText(html);
    if (!value.text.length) return html;
    var formats = Array.isArray(value.formats) ? value.formats : [];
    var ranges = [], active = null, rangeStart = 0, activeKey = null;
    var didChange = false;
    // Formatting arrays commonly repeat the same object across long runs.
    // Avoid parsing/reconstructing the identical CSS declarations per character.
    var formatCache = new WeakMap();
    function existingAt(index) {
      var list = formats[index];
      if (!Array.isArray(list)) return null;
      for (var k = 0; k < list.length; k++) {
        if (list[k] && list[k].type === 'tomofont/inline') return list[k];
      }
      return null;
    }
    function adjustedAt(index) {
      var existing = existingAt(index);
      if (!existing) return null;
      if (formatCache.has(existing)) {
        var remembered = formatCache.get(existing);
        if (remembered.changed) didChange = true;
        return remembered.result;
      }
      if (removeAll) {
        didChange = true;
        formatCache.set(existing, { result: null, changed: true });
        return null;
      }
      var attrs = Object.assign({}, existing.attributes || {});
      var rules = String(attrs.style || '').split(';').filter(function (rule) {
        var declaration = rule.trim();
        if (!declaration) return false;
        if (removeFamily && /^font-family\s*:/i.test(declaration)) return false;
        if (removeSize && /^font-size\s*:/i.test(declaration)) return false;
        if (removeWeight && /^font-weight\s*:/i.test(declaration)) return false;
        return true;
      });
      if (removeFamily) delete attrs['data-tomofont'];
      if (rules.length) attrs.style = rules.join(';');
      else delete attrs.style;
      var result = Object.keys(attrs).length ? attrs : null;
      var changed = JSON.stringify(result) !== JSON.stringify(existing.attributes || {});
      if (changed) didChange = true;
      formatCache.set(existing, { result: result, changed: changed });
      return result;
    }
    for (var i = 0; i <= value.text.length; i++) {
      var attrs = i < value.text.length ? adjustedAt(i) : null;
      var key = i === value.text.length ? '__end__' : JSON.stringify(attrs);
      if (i === 0) { active = attrs; activeKey = key; continue; }
      if (key !== activeKey) {
        if (active) ranges.push({ start: rangeStart, end: i, attributes: active });
        rangeStart = i;
        active = attrs;
        activeKey = key;
      }
    }
    if (!didChange) return html;
    var clean = removeFormat(value, 'tomofont/inline', 0, value.text.length);
    ranges.forEach(function (run) {
      clean = applyFormat(clean, { type: 'tomofont/inline', attributes: run.attributes }, run.start, run.end);
    });
    return wp.richText.toHTMLString({ value: clean });
  }

  function WithTomofontBlockEdit(BlockEdit) {
    function TomofontBlockEdit(props) {
      // Only the selected block needs RichText serialization and parsing.
      // In long posts, skip this work for every background block render.
      var currentlySelected = !!props.isSelected;
      var field = currentlySelected ? textAttributeForBlock(props.name, props.attributes) : null;
      var openState = useState(false), open = openState[0], setOpen = openState[1];
      var familyState = useState(''), family = familyState[0], setFamily = familyState[1];
      var sizeState = useState(''), size = sizeState[0], setSize = sizeState[1];
      var weightState = useState(''), weight = weightState[0], setWeight = weightState[1];
      var addedState = useState(false), addedOnly = addedState[0], setAddedOnly = addedState[1];
      var anchorState = useState(null), anchor = anchorState[0], setAnchor = anchorState[1];
      var placementState = useState('bottom-start'), placement = placementState[0], setPlacement = placementState[1];
      var original = useRef(null), previewBefore = useRef(null), latestHtml = useRef(null), latestBlockFont = useRef({});
      // Observe the official Gutenberg selection store so the block button
      // disappears when the selection-only TOMOFONT button is appropriate.
      var textRangeSelected = wp.data.useSelect(function (select) {
        if (!currentlySelected || !field) return false;
        var editor = select('core/block-editor');
        if (!editor || !editor.getSelectionStart || !editor.getSelectionEnd) return false;
        var start = editor.getSelectionStart(), end = editor.getSelectionEnd();
        return !!(start && end && start.clientId === props.clientId &&
          end.clientId === props.clientId && start.attributeKey === field &&
          end.attributeKey === field && Number.isInteger(start.offset) &&
          Number.isInteger(end.offset) && start.offset !== end.offset);
      }, [currentlySelected, field, props.clientId]);
      var blockHtml = field ? richTextAttributeHTML(props.attributes[field]) : null;
      var hasText = !!(currentlySelected && field && blockHtml && wholeBlockRichText(blockHtml).text.length);
      var showButton = currentlySelected && field && hasText && !textRangeSelected && !hasBlockTextSelection(props.clientId);

      if (!open) { latestHtml.current = blockHtml || ''; latestBlockFont.current = compactBlockFont(props.attributes.tomofontBlock); }
      function closePanel() {
        previewBefore.current = null;
        original.current = null;
        setAnchor(null); setOpen(false);
      }
      useEffect(function () {
        if (open && (!currentlySelected || !field)) closePanel();
      }, [open, currentlySelected, field]);
      function currentBlockValue() { return wholeBlockRichText(latestHtml.current || ''); }
      function openPanel(event) {
        if (open) { closePanel(); return; }
        if (!field || !hasText) return;
        latestHtml.current = richTextAttributeHTML(props.attributes[field]);
        var value = currentBlockValue();
        if (!hasSelection(value)) return;
        var stored = cleanBlockFont(props.attributes.tomofontBlock);
        var legacy = currentValues(value);
        var initial = blockFontCSS(stored) ? stored : legacy;
        original.current = {
          font: Object.assign({}, initial),
          html: latestHtml.current,
          setting: Object.assign({}, latestBlockFont.current)
        };
        previewBefore.current = null;
        setFamily(initial.family); setSize(initial.size); setWeight(initial.weight);
        if (initial.family) loadEditorFont(initial.family, initial.weight);
        var position = toolbarPopoverAnchor(event) || anchorForSelectedBlock(props.clientId);
        setAnchor(position); setPlacement('bottom-start');
        setOpen(true);
      }
      function replaceContent(next) {
        if (!field) return false;
        var html = wp.richText.toHTMLString({ value: next });
        if (html === latestHtml.current) return true;
        latestHtml.current = html;
        var update = {};
        update[field] = fromBlockHTML(html, props.attributes[field]);
        props.setAttributes(update);
        return true;
      }
      function applyToBlock(f, s, w, clearAll) {
        if (!open || !field) return false;
        if (s !== '' && (!/^\d+$/.test(s) || Number(s) < 8 || Number(s) > 200)) return false;
        if (w && !/^(100|200|300|400|500|600|700|800|900)$/.test(w)) return false;
        if (typeof f !== 'string' || f.length > 150 || /[;{}<>\\\"']/.test(f)) return false;
        loadEditorFont(f, w);
        // Existing inline font declarations would win over inherited block
        // styles. Remove overridden declarations rather than hiding them with
        // CSS !important; fresh inline formatting can then override the block.
        var nextHtml = normalizeInlineFormatsForBlock(latestHtml.current || '',
          !!f, !!s, !!w, !!clearAll);
        var setting = compactBlockFont({ family: f, size: s, weight: w });
        var update = { tomofontBlock: setting };
        if (nextHtml !== latestHtml.current) {
          latestHtml.current = nextHtml;
          update[field] = fromBlockHTML(nextHtml, props.attributes[field]);
        }
        latestBlockFont.current = setting;
        props.setAttributes(update);
        return true;
      }
      function beginPreview() {
        if (!previewBefore.current) previewBefore.current = {
          html: latestHtml.current,
          setting: Object.assign({}, latestBlockFont.current),
          values: { family: family, size: size, weight: weight }
        };
      }
      function commitPreview() { previewBefore.current = null; }
      function cancelPreview() {
        var before = previewBefore.current;
        previewBefore.current = null;
        if (!before || !field) return;
        if (before.html !== latestHtml.current) {
          latestHtml.current = before.html;
          var contentUpdate = {}; contentUpdate[field] = fromBlockHTML(before.html, props.attributes[field]);
          props.setAttributes(contentUpdate);
        }
        latestBlockFont.current = before.setting;
        props.setAttributes({ tomofontBlock: before.setting });
        setFamily(before.values.family); setSize(before.values.size); setWeight(before.values.weight);
        if (before.values.family) loadEditorFont(before.values.family, before.values.weight);
      }
      function restoreBlockFont() {
        if (!original.current || !open || !field) return;
        var before = original.current;
        // Do not destroy text newly typed during a panel session. Restoring
        // full inline styling is safe when the plain text is unchanged.
        if (wholeBlockRichText(latestHtml.current || '').text !==
            wholeBlockRichText(before.html || '').text) return;
        commitPreview();
        var restoredSetting = Object.assign({}, before.setting);
        var update = { tomofontBlock: restoredSetting };
        if (latestHtml.current !== before.html) {
          update[field] = fromBlockHTML(before.html, props.attributes[field]);
          latestHtml.current = before.html;
        }
        latestBlockFont.current = restoredSetting;
        props.setAttributes(update);
        setFamily(before.font.family); setSize(before.font.size); setWeight(before.font.weight);
        if (before.font.family) loadEditorFont(before.font.family, before.font.weight);
      }
      useEffect(function () {
        if (!open) return;
        var watched = [];
        function inside(target) {
          return target && target.closest &&
            (target.closest('.tomofont-popover') || target.closest('.tomofont-toggle-button'));
        }
        function onPointer(event) { if (!inside(event.target)) closePanel(); }
        function onKey(event) {
          if (event.key === 'Escape' && !inside(event.target)) closePanel();
        }
        function listen(doc) {
          if (!doc || watched.indexOf(doc) >= 0) return;
          watched.push(doc);
          doc.addEventListener('pointerdown', onPointer, true);
          doc.addEventListener('keydown', onKey, true);
        }
        listen(document);
        if (anchor) listen(anchor.ownerDocument);
        document.querySelectorAll('iframe').forEach(function (frame) {
          try { listen(frame.contentDocument); } catch (e) { /* Ignore. */ }
        });
        return function () { watched.forEach(function (doc) {
          doc.removeEventListener('pointerdown', onPointer, true);
          doc.removeEventListener('keydown', onKey, true);
        }); };
      }, [open, anchor]);

      return h(wp.element.Fragment, null,
        h(BlockEdit, props),
        showButton && h(TomofontToolbarControl, {
          label: 'TOMOFONT — ' + (showJapaneseNames ? 'ブロック全体' : 'Whole block'),
          onClick: openPanel, isPressed: open
        }),
        open && h(Popover, {
          anchor: anchor, placement: placement, offset: 8, shift: true, resize: false,
          onClose: closePanel, focusOnMount: false, className: 'tomofont-popover'
        }, h('div', { className: 'tomofont-panel' },
          h(DraggableTomofontHeading, { onClose: closePanel }),
          h('p', { className: 'tomofont-mode-label' }, showJapaneseNames ? '適用範囲：ブロック全体' : 'Applies to: Whole block'),
          h('div', { className: 'tomofont-family-header' },
            h('span', { className: 'tomofont-family-label' }, labels.fontFamily || 'Font Family'),
            h(Button, {
              className: 'tomofont-star-filter' + (addedOnly ? ' is-active' : ''),
              variant: 'tertiary', isPressed: addedOnly, 'aria-pressed': addedOnly,
              label: labels.starFilter || 'Show added fonts only',
              title: labels.starFilter || 'Show added fonts only',
              onClick: function () { setAddedOnly(!addedOnly); }
            }, addedOnly ? '★' : '☆')
          ),
          h(FontFamilyPicker, {
            family: family, options: addedOnly ? addedOptions : allOptions,
            addedOnly: addedOnly,
            onPreviewStart: beginPreview, onPreviewCommit: commitPreview, onPreviewCancel: cancelPreview,
            onChange: function (v) {
              var available = weightsFor(v);
              var nextWeight = nearestAvailableWeight(v, weight);
              if (!applyToBlock(v, size, nextWeight)) return false;
              setFamily(v); if (nextWeight !== weight) setWeight(nextWeight);
              return true;
            }
          }),
          addedOnly && !addedFonts.length && h('p', { className: 'tomofont-note' }, labels.noAddedFonts || 'No fonts have been added.'),
          window.TOMOFONT_PRO && typeof window.TOMOFONT_PRO.Controls === 'function' &&
            h(window.TOMOFONT_PRO.Controls, {
              currentFamily: family, currentSize: size, currentWeight: weight,
              onInstalled: function (font) { window.TOMOFONT_BRIDGE.registerInstalledFont(font); },
              onChoose: function (f) {
                commitPreview();
                var nextWeight = nearestAvailableWeight(f, weight);
                if (applyToBlock(f, size, nextWeight)) {
                  setFamily(f); if (nextWeight !== weight) setWeight(nextWeight);
                }
              }
            }),
          h('div', { className: 'tomofont-grid' },
            h(FontSizeControl, { label: labels.fontSize || 'Font Size (px)', value: size,
              onChange: function (v) { commitPreview(); if (applyToBlock(family, v, weight)) setSize(v); }
            }),
            h(FontWeightSelect, { label: labels.fontWeight || 'Font Weight', value: weight, options: weightOptionsFor(family, weight),
              onChange: function (v) {
                commitPreview();
                if (!applyToBlock(family, size, v)) return false;
                setWeight(v);
                return true;
              }
            })
          ),
          weightAvailabilityHint(family) && h('p', { className: 'tomofont-weight-note' }, weightAvailabilityHint(family)),
          window.TOMOFONT_PRO && typeof window.TOMOFONT_PRO.SavedDesigns === 'function' &&
            h(window.TOMOFONT_PRO.SavedDesigns, {
              currentFamily: family, currentSize: size, currentWeight: weight,
              onApply: function (preset) {
                commitPreview();
                if (!preset || typeof preset.family !== 'string' ||
                    !/^(?:|[1-9]\d{0,2})$/.test(String(preset.size || '')) ||
                    (preset.size && (Number(preset.size) < 8 || Number(preset.size) > 200)) ||
                    !/^(?:|[1-9]00)$/.test(String(preset.weight || ''))) return false;
                var f = preset.family, s = String(preset.size || ''), w = String(preset.weight || '');
                if (!applyToBlock(f, s, w)) return false;
                setFamily(f); setSize(s); setWeight(w);
                return true;
              }
            }),
          h('div', { className: 'tomofont-reset-controls' },
            h(Button, { variant: 'secondary', onClick: restoreBlockFont }, labels.restoreOriginalFont || 'Restore original font'),
            h(Button, { variant: 'secondary', onClick: function () {
              commitPreview();
              if (applyToBlock('', '', '', true)) { setFamily(''); setSize(''); setWeight(''); }
            } }, labels.clearFormatting || 'Clear TOMOFONT formatting')
          ),
          h('p', { className: 'tomofont-note' }, addedFontNote),
          h('p', { className: 'tomofont-note' }, libraryNote)
        ))
      );
    };
    // Gutenberg wraps every block with editor.BlockEdit. Unsupported blocks
    // must not mount TOMOFONT's stateful editor or store subscription at all.
    return function TomofontBlockEditGate(props) {
      if (['core/paragraph', 'core/heading', 'core/list-item', 'core/button'].indexOf(props.name) === -1) {
        return h(BlockEdit, props);
      }
      return h(TomofontBlockEdit, props);
    };
  }
  if (wp.hooks && wp.hooks.addFilter && wp.data && wp.data.useSelect &&
      wp.richText.create && wp.richText.toHTMLString) {
    wp.hooks.addFilter('editor.BlockEdit', 'tomofont/block-wide-formatting', WithTomofontBlockEdit);
    wp.hooks.addFilter('editor.BlockListBlock', 'tomofont/block-inherited-preview', WithTomofontBlockPreview);
  }

  // Carries a visual text color only when it cannot be represented by the
  // existing Gutenberg/theme color format. No UI; does not add a color picker.
  registerFormatType('tomofont/continued-color', {
    title: 'TOMOFONT inherited text color',
    tagName: 'span', className: 'tomofont-continued-color',
    attributes: { style: 'style' },
    edit: function () { return null; }
  });

  registerFormatType('tomofont/inline', {
    title: 'TOMOFONT', tagName: 'span', className: 'tomofont-inline',
    attributes: { style: 'style', 'data-tomofont': 'data-tomofont' },
    edit: Edit
  });
})();
