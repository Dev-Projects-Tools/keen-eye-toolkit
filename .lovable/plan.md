# Ten more local photo tools

## User-visible changes
- Add ten tools to the Forensic Lab: format conversion, image resizing, crop presets, blur/pixelate redaction, pixel colour sampling, pairwise visual-similarity checking, colour-vision previews, RGB-channel inspection, JPEG compression comparison, and contact-sheet export.
- Keep the existing seven checks and all current Analyzer, OSINT, Editor, and account flows.
- Keep image work on the user's device; add no integrations, AI calls, or search services.

## Technical approach
- Extend the existing Lab selector and use a focused browser-only tools module for the new controls.
- Reuse the current canvas processing and download helpers, design tokens, and Button component; handle local image URLs safely.
- Update the Lab's tool count and descriptive metadata to match the expanded set.
- Verify each new tool with sample images, check the page at desktop and mobile widths, and review the preview build output.