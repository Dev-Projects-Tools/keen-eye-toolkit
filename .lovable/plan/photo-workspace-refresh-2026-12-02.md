# Photo workspace refresh

## User-visible changes
- Add practical, browser-only photo diagnostics to the Forensic Lab, keeping images on the device and avoiding new services.
- Refresh the homepage and shared workspace navigation so the tools are easier to discover and the interface feels cohesive and polished.
- Preserve the existing analyzer, OSINT investigation, editor, and account flows.

## Technical approach
- Extend the existing Lab page and its current tool selector with local image checks; reuse the current browser canvas, download helpers, and design tokens.
- Refine the homepage, AppShell, and global styles without changing authentication or server integrations.
- Verify the updated screens and core interactions, review build/security results, then publish the verified state.
