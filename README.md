# Cosy Vector Sketchpad — first sketch

A personal vector editor with a simplified Illustrator-style layout. It's plain HTML/CSS/JS, has no build step, and works opened straight from disk (`index.html`) or hosted as static files. The interface font (Fredoka) loads from Google Fonts, with rounded system fonts as the fallback. The Type tool's fonts are bundled in `fonts/`.

**Live:** [https://cosy-vector-sketchpad.vercel.app](https://cosy-vector-sketchpad.vercel.app)
Sister apps (header, open in a new tab): [Cosy Tile Pattern Maker](https://smile-tile.vercel.app) and [Cosy Pattern Checker](https://cosy-pattern-checker.vercel.app).

## Layout
- **Left:** a vertical toolbar, built from the tool registry, with the Fill & Stroke widget at the bottom.
- **Top:** a control bar with the tool name, fill, stroke, width, opacity, the tool's own options, and zoom.
- **Centre:** an SVG artboard on a pasteboard. New and blank documents default to **2000×2000** (a good listing size for patterns). The Artboard panel has presets for 3600×3600 (premium print), 1000×1000, and 512 or 256 icons. Autosaved drawings keep the size they were saved with.
- **Right:** panels for Properties/Transform, Align, Symbols, Duplicate (Linear, Grid, Radial, Step, Offset) and Layers.
- **Rulers** (Ctrl/Cmd+R) along the top and left of the canvas.

## Shortcuts
| Key | Action |
|---|---|
| V | Selection: click, Shift-click, drag, **Alt-drag to copy**, corner handles scale (Shift keeps proportions, Alt scales from centre), green handle rotates around the centre (Shift snaps to 15°, hover shows a rotate cursor) |
| A | Direct Selection: click or marquee anchors, drag anchors and handles, Alt-drag a handle to break it |
| P | Pen: click for a corner, drag for a curve, click the first point to close, Enter/Esc/double-click to finish |
| N | Pencil: freehand, simplified into smooth bezier anchors. Smoothness 1–10 is in the control bar. End near the start to close |
| + (or =) | Add Anchor Point (splits a curve without changing its shape) |
| − | Delete Anchor Point |
| Shift+C | Anchor Point / Convert: click to toggle corner/smooth, drag to pull handles |
| Shift+~ (also Shift+`) | **Curvature**: click points and the curve bends smoothly through them. Alt-click places a corner, double-click a point toggles corner/smooth, drag a point to reshape, click a segment to add a point, click the first point to close, Backspace removes the last point, Enter/Esc finishes |
| \ | **Line Segment**: drag a straight line. Shift snaps to 45°, Alt draws from the centre |
| T | **Type**: click to place text and type straight onto the canvas, click text to edit it (or double-click it with V). Font, size and fill are in the control bar, and **Load font…** adds your own TTF/OTF/WOFF. Esc or Ctrl/Cmd+Enter finishes |
| Shift+T | **Type on a Path**: click any path (circle, curve, shape) and type: the words follow it, like curved sticker text. Click the bottom of a circle and it flips inside automatically so it still reads left to right. Click empty canvas for **Arc text** with an adjustable **Bend**. Spacing, Align start/centre/end, Flip and Bend are in the control bar; drag the ● handle to slide the text along the path |
| Shift+P | Show / hide the **Duplicate** panel's live preview (off by default; the choice is remembered). Apply still works when the preview is off |
| Shift+Ctrl/Cmd+F9 | Show / hide the **Pathfinder** panel |
| Shift+Ctrl/Cmd+O | **Create Outlines**: turns the selected text into plain paths (also in the right-click menu) |
| M | **Shape**: one tool for Rectangle, Rounded Rectangle, Ellipse, Polygon, Star and Gear. Pick the shape in the control bar or the right-click menu, and its settings (radius, sides, points/inner %, teeth/depth/tooth width/hole) sit next to it. It remembers the last shape you picked, even after a reload. Shift for equal sides, Alt to draw from the centre |
| L | Jumps straight to the Ellipse (Illustrator's key). This doesn't change the remembered shape, so M brings back your choice |
| R | **Rotate**: drag to rotate around the centre. Alt/Option-click (or a plain click) sets the centre point, Shift snaps to 15°, Alt-drag rotates a copy, Ctrl/Cmd+D repeats it around the same point (handy for rings and flowers). The control bar takes a typed angle |
| S | **Scale**: drag to scale around the centre. Alt-click (or click) sets the origin, Shift keeps proportions, Alt-drag scales a copy. The control bar takes a typed % |
| E | **Free Transform**: a box with 8 handles. Corner and edge handles scale (Shift keeps proportions, Alt scales from the centre), dragging just outside a corner rotates (Shift = 15°), dragging inside moves (Alt = copy) |
| D | Default fill and stroke (#F4B6B9 / #6B4A3A) |
| X | Switch the active swatch (fill ↔ stroke) in the Fill & Stroke widget |
| Shift+X | Swap fill and stroke |
| / | Set the active swatch (fill or stroke) to None |
| Ctrl/Cmd + R | Show/hide rulers. Drag a guide out of a ruler. Guides snap shapes, lines, points and moved objects. Move a guide with V/A/E, and drag it back onto its ruler to delete it. The ⌗ corner clears all guides |
| **Ctrl/Cmd + S** / Shift+S | **Save** the project as a `.cvs.json` file / Save as… (Chrome & Edge save back to the same file; Safari, iPad and Firefox download it) |
| **Ctrl/Cmd + O** | **Open** a `.cvs.json` project, or an SVG (its paths and text come in editable) |
| Ctrl/Cmd + Alt + N | **New document** (asks first; Undo also brings the old drawing back) |
| H / hold Space | Pan (middle mouse also pans) |
| Mouse wheel | Zoom at the cursor (Shift+wheel scrolls sideways) |
| Ctrl/Cmd + 0 / 1 / + / − | Fit / 100% / zoom in / zoom out |
| **Ctrl/Cmd + D** | **Transform Again**: repeats the last move, Alt-drag copy, rotate, scale or Transform-panel action, copy included |
| **Shift+H** / **Shift+V** | **Flip horizontal** / **Flip vertical**: flip the selection around its own centre (one undo step). Also in the Properties · Transform panel, ◇ Object ▾, and the right-click menu, with **Mirror copy** (a flipped copy sits to the right, or below) |
| Ctrl/Cmd + Z / Shift+Z (or Y) | Undo / Redo |
| Ctrl/Cmd + C / V / F | Copy / paste offset / paste in place |
| Ctrl/Cmd + G / Shift+G | Group / Ungroup (light grouping) |
| Ctrl/Cmd + ] / [ | Bring forward / Send backward |
| Ctrl/Cmd + A | Select all |
| Arrows (Shift = 10) | Nudge objects, or the selected points when using A |
| Delete / Backspace | Delete the selected points (A) or objects |
| Esc / Enter | Finish the pen or curvature path, cancel picking a centre, or deselect |
| **Right-click** (Mac: Ctrl-click) | Context menu: all tools (icon + shortcut, current one highlighted) plus actions that match what's under the cursor. Arrow keys move through it, Enter runs, Esc or clicking away closes it |
| Right-click › Simplify path… | Opens the Simplify popover (also a button in the Properties panel): Keep % slider, corner angle, live preview, before/after point count and deviation. Enter applies, Esc cancels |

## Saving
- **Autosave:** your drawing is saved in this browser after every change (and when you close or reload the page), so a reload brings it back. That includes objects and layers, groups, live text, guides, fill/stroke and text style, the artboard size, the view, and fonts you loaded yourself. It's stored in IndexedDB, with localStorage as the fallback. The pill next to the File button says **✓ Saved**, **Saving…** or **⚠ Not saved**. ⚠ means the browser refused storage (e.g. some private modes). Only then does closing the tab ask "Leave page?". The demo heart only appears when nothing is saved yet.
- Autosave lives in one browser on one device, and clearing site data removes it. Use **File ▸ Save** (Ctrl/Cmd+S) to keep a project file you can open anywhere with **File ▸ Open** (Ctrl/Cmd+O).
- **File menu** (top bar; the same items are on the right-click menu of the empty canvas): New document…, Open…, Save, Save as…, Import SVG…, Export SVG, **Export PNG…** (Ctrl/Cmd+E), **Export selection…**, **Export each object…**, **Export each layer…**.
- **Export PNG…** (`file/export-png.js`, File ▾ or Ctrl/Cmd+E): a high-quality PNG of the whole artboard or just the selection (tight bounds plus padding). Choose 1×, 2×, 4× or a custom width (up to 8000 px); the dialog shows the output pixel size and the print size at 300 DPI. Background can be transparent or white. The picture is painted from the SVG at the target size so lines stay crisp (it is not an upscaled screenshot). Tick **300 DPI** to write a pHYs chunk so Etsy and KDP treat the file as 300 pixels per inch.
- **Batch export PNGs…** (`file/batch-png-export.js`, File ▾): pick several SVG files or a folder and get one zip of PNGs at 300 DPI, named after each SVG. *Fit on a page* gives every PNG the same page size (default 8 × 10 in = 2400 × 3000 px, 0.5 in margin, centred); *Keep each drawing’s shape* sets just the longest side in pixels. Background white or transparent.
- **Cosy Book Builder round trip** (`file/book-bridge.js`): the Book Builder’s “Edit in Sketchpad” opens a page here (`#book-builder`). Draw, then press **Send back to Book Builder** (bar at the top, or File ▾) and the edited SVG replaces that page there. Only the Book Builder’s own address is trusted.
- **Export selection / each object / each layer:** File ▾ or Object ▾ (and the right-click menu). **Export selection** saves the selected shape or group as a cropped SVG plus a transparent PNG (longest side 2000 px) in a zip. **Export each object** does the same for every top-level shape or group. **Export each layer** does it per layer. Handy for pulling one snowflake out of a busy sheet to drop into the tile maker.
- **Select whole object** (Object ▾, or right-click a shape): selects every shape that overlaps the one you clicked and groups them, so a layered snowflake (many colour paths stacked together) becomes one piece you can export.
- **SVG round trip:** exported SVGs carry a small `<metadata>` copy of the drawing, so opening or importing one in the Sketchpad brings back the exact objects (names, groups, live text). If the SVG was changed elsewhere, or comes from another app, its shapes become editable paths and its `<text>` becomes live text. Known fonts and embedded `@font-face` fonts are kept; any other font is swapped for Fredoka.

## Panels
- **Swatches** (top of the panel list): **Lisa’s Blues 💙** (16 blues from ice and powder blue through robin’s egg, tiffany aqua, sky, periwinkle, cornflower, cerulean, denim, sapphire, cobalt and ultramarine to indigo, plus one navy), **Mono Set: RGB + CMY** (Red, Green, Blue, then Cyan, Magenta, Yellow: each hue is a row of 16 steps from lightest tint to darkest shade, in even HSL lightness steps from 95 % to 20 % at full saturation, laid out exactly like Lisa’s Blues; step 10 is the pure colour, e.g. #FF0000), **Cosy pinks & browns**, and **My swatches**. **Click = fill, Shift+click = stroke**, on the selection or on the colours for new shapes. Each click is one undo step, and the Fill/Stroke widget and colour inputs follow. Hover shows the name and hex. The swatches in use are marked: a ring for fill, dashes for stroke. **＋ Add current** saves the current fill (or the stroke, when Stroke is the active swatch) to My swatches, which are kept in this browser (localStorage). Right-click or Alt+click a custom swatch to remove it.
- **Layers** (Illustrator-style, top of the list = front): **＋ Layer** adds one above the active layer, 🗑 deletes the active layer (it asks first if it has art). Double-click a name to rename. Drag a layer to reorder, and drag object rows onto another layer or between objects. 👁 hides and 🔒 locks a layer or a single object. ▸ expands or collapses a layer's object list. Click a row to select the object. The active layer is highlighted with ✎, and new drawings go on it. Use **Move selection to…** in the panel, or the right-click menu, to move objects. Layers are saved with autosave and project files, and exported SVGs wrap each layer in `<g data-cvs-layer="name">`, which the Sketchpad turns back into layers (Inkscape layers too).
- **Align**: align left, centre, right, top, middle or bottom, and distribute horizontally or vertically (equal gaps, 3+ objects). With 2+ objects selected they align to each other, and a single object aligns to the artboard. Groups move as one unit. With 2+ objects selected, the same commands are in the right-click menu.
- **Symbols**: 21 sticker symbols: arrows (straight, curved, double, circular), stars (5-point, 4-point sparkle, twinkle), cog, lightning bolt, checkmark, checkbox, heart, lightbulb, cloud, raindrop, clock, battery, flower, compass, and speech and thought bubbles. Click one to add it in the middle of the view, or drag it onto the canvas. Each comes in as one editable path that uses the current fill and stroke, at the size set in the panel (default 120). They are original drawings made for this app: no icon fonts and no third-party artwork.
- **Duplicate** (Linear, Grid, Radial, Step, Offset): **Show duplicate preview** is off by default, so selected objects don't show a ghost array until you tick the checkbox or press **Shift+P**. The choice is kept in this browser. **✨ Apply duplicate** still works the same way when the preview is off.
- **Fill & Stroke widget** (bottom of the toolbar): the swatch on top is the active one. Click a swatch to make it active, then click it again (or double-click) to pick a colour. The small buttons are Default (D), Swap (Shift+X) and None (/).

## Pathfinder (actions/pathfinder.js)
An Illustrator-style **Pathfinder** panel (below Align; show or hide it with Shift+Ctrl/Cmd+F9 or **◇ Object ▾ ▸ Pathfinder panel**). Select 2+ shapes, then:
- **Shape Modes:** **Unite** (one shape, top object's colours), **Minus Front** (cut the front shapes out of the back one, back object's colours), **Intersect** (keep only where they all overlap), **Exclude** (keep where they don't overlap).
- **Pathfinders:** **Divide** (every overlapping region becomes its own piece, coloured by the shape on top, in one group), **Trim** (removes the hidden parts of back shapes, strokes removed), **Merge** (Trim, then joins touching pieces of the same colour), **Crop** (the top shape crops the artwork under it, strokes removed), **Outline** (cuts every outline where it crosses another into unfilled stroke segments in the shape's fill colour; works on 1 shape too), **Minus Back** (cut the back shapes out of the front one).

All ten are also in **◇ Object ▾ ▸ Pathfinder ▸ …**, and Unite, Minus Front, Intersect, Exclude and Divide are on the right-click menu. The geometry comes from paper.js boolean operations (`vendor/paper-core.min.js`, MIT), which work on the real Bézier curves: circles stay smooth curves, and compound paths keep their holes (gear centres, letter counters in outlined or live text). Open pen paths are treated as closed, like Illustrator. A group counts as one shape. Results are ordinary editable paths placed where the reference object was, on its layer, so undo/redo, layers, autosave, Save/Open and SVG export all just work.

## Sticker outline (actions/sticker-outline.js)
Select the artwork (shapes, symbols, text, groups), then use right-click ▸ **Sticker outline…**, **◇ Object ▾ ▸ Sticker outline…** or the Properties button. You get one smooth merged die-cut border around everything: a single closed editable path, placed behind the artwork on the same layer. Options: offset (default 20 px), corner rounding, fill (white by default), and an optional thin stroke. You see a live preview first. Separate pieces are bridged so it always stays one piece. Under the hood the art is rasterised, then expanded with an exact distance transform, rounded, traced and fitted to Béziers.

## Object menu
**◇ Object ▾** in the top bar: Sticker outline…, Pathfinder panel + all 10 Pathfinder operations, Type on a path, Arc text, Create outlines, Simplify path…, Group / Ungroup, New layer.

## Text
Text stays live: it is drawn from the font's real glyph outlines (opentype.js), so it moves, rotates, scales, aligns and duplicates like any shape, and it stays re-editable. **SVG export** writes live text as `<text>` (with the line breaks and transform) and embeds the fonts it uses as `@font-face`, so it renders anywhere. **Path text** (Type on a Path / Arc text) exports as `<text><textPath>` with its guide path in `<defs>`, and reopens exactly from the embedded copy. Double-click it with V to retype; transforms, font, size, fill and spacing all stay live. Use Create Outlines first if you'd rather send plain paths, e.g. to a cutting machine or a print shop. Bundled fonts: **Fredoka** (Medium), **Baloo 2** (Medium), **Quicksand** (Medium), **Pacifico** and **Nunito** (Medium). They are unmodified TTFs from Google Fonts under the SIL Open Font License 1.1 (`fonts/OFL-*.txt`). Each is stored base64-encoded in `fonts/<Name>.font.js` so it also loads from `file://`, and is only fetched when first used. Fonts you load yourself are kept with the autosave and inside saved project files. WOFF2 is not supported, so use the TTF/OTF/WOFF version.

## Files
```
index.html  style.css
contextmenu.js right-click menu + menu-item registry + built-in items
geom.js        path maths: matrices, beziers, bbox, split, offset, SVG path parser (incl. arcs)
core.js        state, history, view, rendering, registry, shared helpers, import/export
manifest.js    ← the list of tool + duplicate files to load (one line each)
boot.js        builds toolbar + Duplicate tabs from the registry, wires panels, pointer + keyboard
tools/         select, direct, pen, curvature, pencil, line, type, add-point, delete-point, convert-point,
               shapes-common + shape (the Shape tool + picker), transform-common (Rotate/Scale origin),
               type-path (Type on a Path + Arc text),
               rotate, scale, free-transform, hand, _template (not loaded)
tools/shapes/  rectangle, rounded-rect, ellipse, polygon, star, gear  (CVS.registerShape)
duplicates/    linear, grid, radial, step-repeat, offset-path
actions/       simplify-path, fill-stroke (widget + D / X / Shift+X / /), create-outlines, sticker-outline, pathfinder (panel + 10 boolean ops)
panels/        swatches (Swatches panel), layers (Layers panel), object-menu (◇ Object ▾), rulers (+ guides, snapping), align, symbols (library UI + CVS.registerSymbol), dup-preview (Show duplicate preview: off by default, Shift+P, remembered)
symbols/       arrows, stars, shapes, things  (the symbol drawings, 100 × 100 box)
text/          fonts (bundled + loaded fonts)
file/          autosave (IndexedDB / localStorage + restore), svg-import (paths + live text), project (File menu, Save/Open/New)
fonts/         <Name>.font.js (base64 TTF) + OFL licences
vendor/        opentype.min.js 1.3.4, paper-core.min.js 0.12.18 (both MIT, licences alongside)
```

## Adding a new tool
1. Copy `tools/_template.js` to `tools/my-tool.js`.
2. Fill in `CVS.registerTool({...})`. The fields are listed below.
3. Add **one line** to `manifest.js`: `'tools/my-tool.js',`

That's all. The toolbar button, tooltip, shortcut, cursor, options-bar UI and hint are created automatically.

| Field | Meaning |
|---|---|
| `id`, `name` | Unique id and the display name |
| `icon` | Inline SVG markup for the toolbar |
| `shortcut` | `'y'`, `'Shift+Y'` or `['y','u']`. `shortcutLabel` is the text shown |
| `order`, `group` | Position in the toolbar. A divider is drawn between groups |
| `cursor`, `hint` | Canvas cursor and the hint bubble text |
| `options(el)` | Builds the tool's controls in the top control bar. `refreshOptions()` runs on every render |
| `down(p, e, hit)` | Pointer down in document coordinates. `hit = {obj, pt, hd, h}` holds the elements under the pointer |
| `CVS.startDrag({move(q,e), up(q,e), overlay()})` | Use this inside `down()` for drags |
| `hover`, `dblclick`, `key(e)` | Optional handlers. `key` returns true when it handled the key |
| `showBBox`, `showPoints: 'selected'/'all'`, `dupPreview` | What the canvas shows while the tool is active |
| `activate()`, `deactivate()` | Called when the tool is switched on or off |

Useful helpers: `CVS.makeObj(subs, name)`, `CVS.commit()` (render plus an undo step), `CVS.render()`, `CVS.selObjs()`, `CVS.G` (geometry). A path object has `subs: [{closed, nodes:[{x,y,hin,hout,type}]}]`, with absolute handle coordinates.

## Adding a duplicate feature
Create `duplicates/my-array.js` with `CVS.registerDuplicate({ id, label, order, panel: '<html inputs>', mount(el), compute(src, bbox) })`. `compute` returns `{ copies: [...objects], centre?, radius? }`. Live preview and Apply are handled for you. Then add one line to `manifest.js`.

## Right-click menu
`contextmenu.js` builds the menu every time it opens. The top part is a strip with every registered tool. Below it come the registered items, grouped into sections in this order: `tool`, `point`, `path`, `style`, `edit`, `align`, `arrange`, `group`, `view`. Items whose `enabled` returns false are greyed out and skipped by the arrow keys. Right-clicking an unselected object (or point) selects it first. The menu always stays inside the window, and scrolls if the window is too short.

### Adding a menu item
In any file listed in `manifest.js`, after `contextmenu.js`:
```js
CVS.registerMenuItem({
  id: 'flip-h',                    // unique
  label: 'Flip horizontal',        // or (ctx) => string
  icon: '<svg …/>',                // optional, 16px; or (ctx) => svg
  shortcut: 'Shift+H',             // optional, display only
  section: 'arrange', order: 5,    // where it appears
  when: ctx => true,               // optional: hide the item entirely when false
  enabled: ctx => ctx.sel > 0,     // optional: greyed out when false
  checked: ctx => false,           // optional: shows a ✓
  run: ctx => { const b = CVS.G.bbox(CVS.selObjs()); CVS.selObjs().forEach(o => CVS.G.applyMat(o, CVS.G.S(-1, 1, b.cx, b.cy))); CVS.commit(); },
});
```
`ctx` = `{ p, e, hit:{obj,pt,hd,h}, tool, obj, pointKey, segment, sel, psel }`. `p` is the click in document coordinates. `segment` is the nearest path segment within 10 px, preferring selected paths. `sel`/`psel` are the selected object/point counts.

**From a tool:** add `menu: [ {…same fields…} ]` to the tool's `registerTool({...})`. Those items appear (in section `tool` unless you set one) only while that tool is active; add `always: true` to show one with any tool. See `tools/direct.js` (point items) and `tools/pen.js` (Finish/Close path).

The reusable actions behind the built-in items are `CVS.copy`, `CVS.paste(offset)`, `CVS.duplicate`, `CVS.deleteSelection`, `CVS.selectAll`, `CVS.transformAgain`, `CVS.reorder(±1)`, `CVS.group`, `CVS.ungroup`, `CVS.fit`, `CVS.undo` and `CVS.redo`.

## Simplify Path (actions/simplify-path.js)
How it works:
1. Each sub-path is split at **corner anchors**: points where the curve turns by more than the corner angle (default **35°**), plus the ends of open paths. Collinear "corner" points are not real corners and get merged.
2. Each stretch between corners is sampled densely (exact bezier points, about one every 2 px, 8–48 per segment).
3. Each stretch is refitted with **Schneider's least-squares cubic fitting** (chord-length parameters, Newton re-parameterisation, splitting at the worst point with a smooth shared tangent). Nearly straight fits become straight segments.
4. The error tolerance is found by bisection on a log scale (1e-5 to 0.5 × the path's diagonal, 26 steps) so the result lands as close as possible to the **Keep %** target (default **50%**). If it can't reduce anything, the path is left alone.

Corners keep their exact position and stay sharp. The popover shows before → after point counts and the max/average deviation (a symmetric check of dense samples, in px). Apply makes one undo step.

## Adding a shape, a symbol or a shortcut
- **A shape for the Shape tool:** create `tools/shapes/my-shape.js` with `CVS.registerShape({ id, label, icon, order, options: [{key, label, min, max, step, suffix}], defaults: {key: value}, build(x, y, w, h, cfg) { return subs; } })`, then add one line to `manifest.js`. It gets a picker button, its option fields and a right-click item.
- **A symbol:** add `{ id, label, category, d: 'M… Z' }` (path data in a 100 × 100 box, or `build: () => subs`; add `rule: 'evenodd'` for cut-outs) to a file in `symbols/`, or create a new file there and list it in `manifest.js`.
- **A keyboard action that isn't a tool:** `CVS.registerShortcut({ id, keys: 'd' | 'Shift+X' | ['/'], run })`. It uses the same key syntax as tool shortcuts.
- **Other hooks:** `CVS.onBoot(fn)` runs after the toolbar is built, `CVS.dblHooks.push(fn)` gets canvas double-clicks, and `CVS.snapPoint(p)` / `CVS.snapMove(bbox, dx, dy)` give guide snapping to your own tools.

## Known limits
- PNG export caps the long side at 8000 px (a 4× export of a 2000 px artboard is 8000 × 8000). Bigger artboards are scaled down to fit. A very full 8000 px file can be a large download.
- Veins meet the outline at its stroke centre line. A thick vein with a round cap can sit a hair past a thin outline; raise *Gap to outline* by about half the vein's line weight if you want a tighter join.
- Petal composer inner outlines are scaled copies of the outer outline (not true offsets, which kink at sharp tips), so Taj layers nest like the reference SVGs but are not constant-width bands.
- Free Transform's box is always axis-aligned: after a rotation it wraps the rotated shape rather than turning with it.
- The text edit box doesn't skew. Rotated text edits fine, but skewed text shows an upright caret.
- Editing a live text object's points with Direct Selection works, but retyping the text afterwards rebuilds the glyphs. Use Create Outlines first if you want to reshape letters.
- Path text is single-line. Text longer than an open path runs on past its end; on a closed path it wraps round.
- Sticker outline is traced from a raster up to 900 px across, so very fine details smaller than about 1/900 of the artwork are smoothed over.
- Pathfinder ignores strokes when computing shapes (like Illustrator, it works on fills). Outline uses a 1 px stroke for the segments. Merge only joins same-colour pieces that actually touch or overlap.

## Colouring-book makers (Mandala · Ring patterns · Petal composer · Ornament · PDF)
All live in the right-hand panel stack above **Duplicate**; each is its own module registered in `manifest.js`.
- **Mandala maker** (`panels/mandala.js`, `panels/mandala-rings.js`): *Live symmetry* repeats whatever you draw in one slice (6–32 segments, optional mirror, slice/ring guides). *Generate* builds random rings of petals, dots, spikes and scallops (seeded). *Ring tools*: Start new mandala, stamp a ring style, Duplicate/Grow/Shrink ring, Rotate 10°/22.5°/45°, Shrink/Grow pattern, Cleanup lines, Thicker/Thinner stroke. *Bake* turns the live copies into normal objects.
- **Ring patterns** (`panels/ring-patterns.js`, `panels/ring-pattern-petals.js`, `panels/ring-pattern-taj.js`, `panels/ring-pattern-sections.js`): 47 brush styles (+ your saved ones), grouped by chips — All · Taj & domes · Petals & leaves · My petals · Dots & shapes — wrapped around a circle or ellipse as separate editable shapes (count or spacing, size, in/out/on-line, half-step offset). Styles include dots, scallops, teardrops, pointed almond petals, petal tips, leaves with a centre vein or angled hatch, pointed arches, and onion-dome (Taj / ogee) petals — outline, filled, double outline, double outline with dots, radial hatch in the outline band, and vertical hatch fill. If nothing (or a non-round shape) is selected, a pattern wraps around a mandala guide ring when one is present, or around a new circle at the artboard centre.
- **Petal composer** (`panels/petal-composer.js`, geometry in `panels/petal-kit.js`): pick a silhouette (Taj/ogee, almond, teardrop, leaf, round), shoulder width, tip sharpness, 0–3 inner outlines (spacing + which point they shrink toward), inside decoration (radiating stripes, or centre vein + angled hatch, or none), big + small dots and a line weight per layer, with a live preview. The right half is built and the left half is its exact mirror, so every result is perfectly symmetric. Centre-vein decoration runs tip to base of the innermost outline, and each side vein is a ray that ends exactly on that outline (optional *Gap to outline*; *Veins reach outline* on by default). **Place on canvas** adds an editable group; **Wrap around ring** uses the Ring patterns logic (count, size, line, side, half-step); **Save as my tile** adds it to *My petals* in Ring patterns (kept in this browser's localStorage under `cvs.myPetals.v1` and inside saved project files as `myPetals`). **Snap lines to outline** (`actions/snap-lines-to-outline.js`, Object menu or Shift+L) extends or trims selected straight lines so their outer ends land on the innermost enclosing outline — use it to fix a leaf already on the canvas. The three Taj petal tiles (plain, layered, ornate) are the same engine fed with the specs in `CVS.TAJ_SPECS`.
- **Build stamp** (`build-info.js`, `app-update.js`): bump `window.CVS_BUILD` in `build-info.js` when you push. The loader adds `?v=<build>` to every module URL, a small "build …" label sits bottom-right, and a tab left open shows "✨ New version ready — click to reload" when the site has a newer build.
- **Ornament maker** (`actions/ornament.js`): round, teardrop, diamond, onion, star silhouettes with automatic cap + hanging loop or bow; symmetric mandala fill, bands, or starburst with tip dots.
- **Colouring page PDF** (`file/pdf-export.js`, `vendor/jspdf.umd.min.js`): vector PDF 8.5×11 or 8.5×8.5 in, 0.25 in KDP-safe margin, optional bleed (off), single-sided blank pages, minimum line weight, page list for batch export.
