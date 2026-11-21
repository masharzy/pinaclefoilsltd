# Pinnacle Foils website V8 integration

The public homepage at `/` uses the owner's original `Pinnacle_Foils___Homepage_v8.html` as its visual reference.
The source is stored at `public/pinnacle/original-homepage-v8.html`, and the corresponding specification at `design/Website-Design-Spec.md`.

The WebGL animation is started only in the browser by `app/pinnacle-v8-runtime.jsx`, and the enquiry form uses a server endpoint instead of a fake success message. Existing company, billing, challan, reports, staff and other ERP routes are not deleted.

**Scope:** This commit integrates the exact requested homepage on the existing repository. The complete V3 CMS/inner-page code from the previously generated ZIP is not yet fully merged into this live repo. Firebase credentials and deployment validation are still required. Do not use this as a production security certificate.
