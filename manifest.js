/* Tool & feature manifest — to add a tool or duplicate feature, drop a file in tools/ or duplicates/
   and add ONE line here. Files load in order (classic scripts, so it still works from file://). */
window.CVS_MANIFEST = [
  'app-update.js',             // build number + "new version ready" pill for tabs left open
  'app-links.js',              // header links to the tile maker and pattern checker
  // right-click menu (registry + built-in items); load before tools so tools can add items
  'contextmenu.js',
  // libraries + support modules
  'vendor/opentype.min.js',    // glyph outlines for the Type tool (MIT)
  'vendor/paper-core.min.js',  // Bézier boolean ops for the Pathfinder panel (MIT)
  'text/fonts.js',
  'panels/layers.js',          // Layers panel: layers + objects, drag to reorder / move
  'panels/rulers.js',          // rulers + guides (Ctrl/Cmd+R)
  'panels/align.js',           // Align panel + right-click align/distribute
  'panels/symbols.js',         // Symbols library panel; symbols register from symbols/*.js
  'symbols/arrows.js',
  'symbols/stars.js',
  'symbols/shapes.js',
  'symbols/things.js',
  // tools (toolbar order comes from each tool's `order` field)
  'tools/select.js',
  'tools/direct.js',
  'tools/pen.js',
  'tools/pencil.js',
  'tools/add-point.js',
  'tools/delete-point.js',
  'tools/convert-point.js',
  'tools/curvature.js',
  'tools/line.js',
  'tools/type.js',
  'tools/type-path.js',        // Type on a Path (Shift+T) + Arc text
  'tools/shapes-common.js',
  'tools/shape.js',            // Shape tool (M) + its picker; shapes register below
  'tools/shapes/rectangle.js',
  'tools/shapes/rounded-rect.js',
  'tools/shapes/ellipse.js',
  'tools/shapes/polygon.js',
  'tools/shapes/star.js',
  'tools/shapes/gear.js',
  'tools/transform-common.js', // shared by Rotate + Scale
  'tools/rotate.js',
  'tools/scale.js',
  'tools/free-transform.js',
  'tools/hand.js',
  // duplicate features (tab order comes from `order`)
  'duplicates/linear.js',
  'duplicates/grid.js',
  'duplicates/radial.js',
  'duplicates/step-repeat.js',
  'duplicates/offset-path.js',
  'panels/dup-preview.js',     // Show duplicate preview: off by default, Shift+P, remembered
  // actions (menu items / panel buttons)
  'actions/simplify-path.js',
  'actions/fill-stroke.js',    // fill/stroke widget: X, Shift+X, D, /
  'actions/create-outlines.js',
  'actions/sticker-outline.js', // merged die-cut border behind the selection
  // files: autosave + restore, project Save/Open/New, SVG import (paths + live text)
  'file/autosave.js',
  'file/svg-import.js',
  'file/export-pieces.js',  // export selection / each object or layer, select whole object
  'file/project.js',
  'file/export-png.js',     // high-quality PNG export (File ▾ Export PNG…, Ctrl/Cmd+E)
  'file/batch-png-export.js', // File ▾ Batch export PNGs…: many SVGs → one zip of 300 DPI PNGs
  'file/book-bridge.js',    // Cosy Book Builder round trip: open a page from the Book Builder, send it back edited
  'panels/object-menu.js',     // Object ▾ menu (sticker outline, type on a path, outlines…)
  'actions/mirror.js',         // Flip / Mirror copy in the Transform panel, Object menu, right-click, Shift+H / Shift+V
  'actions/rotate-handle.js',  // rotate cursor on the selection box's green ball handle
  'actions/snap-lines-to-outline.js', // Snap lines to outline (⇧L): veins meet the innermost outline
  'actions/pathfinder.js',     // Pathfinder panel: Unite, Minus Front, Intersect, Exclude, Divide, Trim, Merge, Crop, Outline, Minus Back
  'panels/swatches.js',        // Swatches panel: Lisa's Blues, Cosy pinks & browns, My swatches (click fill, Shift+click stroke)
  'panels/mandala.js',         // Mandala maker: live symmetry, guides, Generate
  'panels/mandala-rings.js',   // ring-by-ring buttons inside the Mandala panel
  'panels/ring-patterns.js',   // Ring patterns: brush strips wrapped around a circle
  'panels/petal-kit.js',       // symmetric petal geometry (right half built, left half mirrored)
  'panels/ring-pattern-petals.js', // pointed petals, leaf tips, auto-circle fallback
  'panels/ring-pattern-taj.js', // Taj petal / layered / ornate tiles for Ring patterns
  'panels/ring-pattern-sections.js', // section chips above the Ring patterns grid
  'panels/petal-composer.js',  // Petal composer panel + My petals (saved tiles)
  'actions/ornament.js',       // Ornament maker
  'vendor/jspdf.umd.min.js',   // jsPDF (MIT) for the colouring page PDF export
  'file/pdf-export.js',        // Colouring page PDF: page list, 8.5x11 / square, KDP margins
];
(() => {
  const files = [...window.CVS_MANIFEST, 'boot.js'];
  for (const f of files) { const s = document.createElement('script'); s.src = f + (window.CVS_BUILD ? '?v=' + window.CVS_BUILD : ''); s.async = false; s.onerror = () => console.error('Could not load ' + f); document.body.appendChild(s); }
})();
