# Pinnacle Foils — Website Design Spec

Version 1 · Companion to Pinnacle\_Foils\_\_\_Homepage\_v8.html · Written as a build brief for GPT

## 1. How to use this brief

- Two inputs go together. The HTML file Pinnacle\_Foils\_\_\_Homepage\_v8.html is the visual source of truth. This document is the content, data and behaviour source of truth. If they conflict on looks, the HTML wins; on data or behaviour, this document wins.
- Goal: every page must look like the same hand built it. Same tokens, same components, same rhythm as the homepage. Do not redesign or 'improve' the look. No new colours, fonts, corner radii, shadows or icon styles.
- The homepage hero (3D moving foil, WebGL, brand-name field) belongs to the home page only. Copy it from the HTML file as it is. Inner pages never use it.
- Anything tagged \[DB\] comes from the database and must be editable in the admin panel. Never hard-code it. The seed text in this brief is only the starting value.
- Do not invent facts. No made-up certifications, client names, years, figures, machine names or claims. Where the owner has not supplied a value, store 'To be confirmed' in the admin and hide that item on the public site until it is filled.
- All UI text is English. No emojis anywhere. Icons are inline SVG, 1.5 to 2px stroke, currentColor.
- The stack is flexible. If you use Next.js with Firestore, each collection in section 8 maps to one Firestore collection, and public pages should revalidate on demand when the admin saves, so edits appear within seconds.

## 2. Design system

Taken directly from the homepage code. Reuse these exact values.

### 2.1 Colour

- Page background (paper): #EDEFF1
- Ink (text, dark sections, filled buttons): #0D1117
- Muted text: #556070
- Hairline rules and borders: #c9ced4
- Accent (spot blue): #1F3FBF — link underlines, active nav, hover on primary button, section accent bar, focus ring on light backgrounds
- Panel background (facts strip, document cards): #f5f6f7
- Foil border: #8b939b
- On dark sections: text #EDEFF1, muted #97a2b0, form labels #a8b2bf, hairlines #ffffff24, input borders #ffffff3d, footer text #8d97a4
- Print-ink accents (only inside the hero foil and the brand field underline): blue #1F3FBF, red #D6402B
- Hero background: radial gradient (ellipse at 72% 40%) from #26374f through #121b28 at 52% to #0a0e14
- Foil surface, used for swatches, the process ribbon, the inner-page strip and placeholders: repeating-linear-gradient(0deg, rgba(255,255,255,.14) 0 1px, rgba(0,0,0,.05) 1px 2px) over linear-gradient(102deg, #a3aab1 0%, #f7f8f9 28%, #98a0a8 48%, #eef0f2 68%, #a7aeb5 100%)
- No dark mode. The site is light with dark (ink) sections.

### 2.2 Typography

- Font: Bricolage Grotesque from Google Fonts, weights 400, 600, 800 (opsz 12–96), fallback system-ui, sans-serif.
- Body: 15px / 1.6, weight 400.
- Hero h1: clamp(44px, 7.2vw, 100px), weight 800, letter-spacing -.055em, line-height .94 (mobile: clamp(40px, 13vw, 64px)).
- Inner page h1: clamp(36px, 5vw, 64px), weight 800, letter-spacing -.045em, line-height 1.
- h2: clamp(30px, 4vw, 46px), weight 800, letter-spacing -.035em, line-height 1.06.
- h3: 17px, weight 600, letter-spacing -.01em, line-height 1.25.
- Lead paragraph: 18px / 1.55, max-width 56ch.
- Small label: 12.5px muted. Caps label: 11.5px, weight 600, letter-spacing .14em, uppercase.

### 2.3 Layout and spacing

- Container: max-width 1160px, centred, side padding 24px (16px at 420px and below).
- Section: padding 92px 0 (64px at 900px and below), margin-top 92px (64px), a 1px top rule, plus a 56×3px accent-blue bar sitting on the rule at the left edge of the container.
- Two-column section: a 300px label column (holds the h2) and a content column, gap 48px. Below 900px it is one column with gap 28px.
- Corners are square everywhere. The only round shapes are the logo mark and ink dots. No shadows. Borders are 1px hairlines.
- A dark section after a light one: margin-top 92px. A light section directly after a dark one: margin-top 0 and no top rule (avoids a double edge).

### 2.4 Components

- Primary button: 12px 20px padding, 14px weight 600, 1.5px ink border, filled ink with paper text; hover turns the fill and border blue (#1F3FBF).
- Secondary button: same, transparent; hover fills ink with white text.
- Buttons on dark: primary is filled #EDEFF1 with ink text; secondary has a #EDEFF1 border and text; hover turns blue.
- Text link: 14px weight 600 with a 1.5px blue underline (border-bottom) and 1px padding.
- Facts strip: 4 equal cells on #f5f6f7 inside a 1px hairline border, 18px 20px padding; a small muted label above a weight 600 value. 2×2 grid on mobile.
- Product card: 4:5 foil swatch with a 1px #8b939b border and a soft white spotlight that follows the pointer, then h3, a 14px muted description and a text link. 3 columns on desktop, 1 column on mobile (swatch becomes 16:10).
- Definition list (key facts): rows with a 1px top rule, 13px vertical padding, a 150px muted label column and a weight 600 value. The last row also has a bottom rule.
- Process ribbon: five steps under a horizontal 12px foil bar. The bar fills with accent blue as the section scrolls into view. Each step has a short black tick rising from the bar to its title. On mobile the bar becomes vertical on the left.
- Document cards: three cells in one bordered row on #f5f6f7, 22px padding, h3 plus 13.5px muted text.
- Form (on dark): transparent inputs, 1px #ffffff3d border, square, 11px 12px padding, 13px label in #a8b2bf above; focus turns the border #EDEFF1. Two columns, textarea full width, one column below 520px. A hidden honeypot field named web is mandatory.
- Accordion (new, same visual language): rows separated by 1px rules, no boxes. The question is a full-width button, 17px weight 600, with a plus/minus SVG icon at the right. The answer is 15px muted and opens with a 0.3s height transition. Allow several rows open at once.
- Status text: 13px muted, in a role=status element, for form feedback.

### 2.5 Motion

- Reveal: content blocks fade in and rise 12px over 0.6s when 10% visible. Smooth scroll on anchor links.
- The swatch spotlight follows the pointer. The process ribbon fills with scroll.
- prefers-reduced-motion: no reveal, no smooth scroll, and the hero foil stays still.
- The only WebGL on the whole site is the home hero. It pauses when scrolled out of view.

### 2.6 Responsive

- Breakpoints: 900px (menu becomes a hamburger, grids collapse), 520px (form becomes one column), 420px (tighter side padding).
- The hero switches to its mobile composition under 900px wide or in portrait: text stacked at the top, foil moving behind it, a dark gradient scrim for legibility, the brand field at the bottom.
- Touch targets at least 44px high. Inputs use at least 16px font on mobile so iOS does not zoom.

### 2.7 Accessibility

- Visible focus ring: 2px, accent blue with 3px offset on light backgrounds; #EDEFF1 on dark backgrounds.
- Skip-to-content link. One h1 per page. Landmarks: header, nav, main, footer.
- Accordion buttons use aria-expanded and aria-controls. Form feedback is announced through role=status.
- Text contrast at least WCAG AA.

## 3. Global shell (on every page)

### 3.1 Header \[DB: logo text, nav items\]

- Sticky at the top, 64px high, paper background, 1px bottom rule.
- Left: logo mark (a 20px circle with a conic metallic gradient, an ink ring and an ink dot in the centre) plus the wordmark 'Pinnacle Foils' (18px, weight 800, letter-spacing -.04em).
- Right of centre: nav links, 14px weight 500, gap 26px. Hover and the current page show a 1.5px blue underline. Seed items: Home (/), Products (/products), Facility (/facility), About (/about), Contact (/contact). Items, labels, order and visibility are editable.
- Far right: outlined 'Staff Login' button (13px weight 600, 1.5px ink border, links to /login, fills ink on hover).
- Under 900px: the nav and Staff Login hide. A hamburger button (SVG) opens a dropdown panel below the header listing the links and Staff Login. aria-expanded toggles; the panel closes on link tap.

### 3.2 Footer \[DB: all contact info\]

- Ink background, 13px text in #8d97a4, 40px top and 30px bottom padding, 1px #ffffff1f top border.
- Four columns (1.4fr 1fr 1fr 1fr). On tablet and mobile: two columns with the first spanning both.
  1. Company: name in #EDEFF1 (15px, bold), short blurb \[DB\], address from contact info.
  2. Pages: Home, Products, Quality, Facility, About, FAQ.
  3. Products: the first 4 published products \[DB\] plus 'All products'.
  4. Contact: phone, email, hours summary, 'Send enquiry' link, 'Staff Login'. Every line comes from contact info; empty fields are not rendered.
- Bottom bar (1px #ffffff1f top rule, 18px padding): '© {year} {legal name}' at the left; Privacy and Terms links at the right.
- Contact lines are real links: tel:, mailto:, and wa.me where a WhatsApp number exists.

### 3.3 End-of-page contact band (inner pages)

- Before the footer, every inner page ends with a compact dark section: h2 'Have a packaging requirement?', one line of text, a 'Send enquiry' button (to /contact) and a 'Call Us' button (tel: from contact info, hidden if there is no phone). Texts \[DB\].

## 4. Home page, section by section

Route: /. Order, top to bottom: 1 Hero, 2 Facts strip, 3 Products, 4 Capabilities (new), 5 Quality process, 6 Applications (new), 7 How ordering works (new), 8 Facility (dark), 9 Certifications (new, conditional), 10 About, 11 FAQ (new), 12 Contact (dark), 13 Footer.

Sections marked (new) are additions to the current homepage. Everything else already exists in the HTML file; keep its look exactly.

### 4.1 Hero \[DB: headline, sub-line, CTAs, foil default text\]

- Full viewport height minus the header (100svh − 64px, minimum 560px). It scrolls like a normal section: it is not sticky and does not hold the page.
- Dark radial background with a WebGL ribbon of printed aluminium foil moving continuously. The foil carries the brand text in blue ink, a ring mark, red ink bars and black registration marks. Print covers the whole visible foil. Build it exactly as in the HTML file (three.js r128, canvas texture, studio-light reflections).
- Content (left on desktop, stacked on mobile): h1 'Precision / in every / print.' on three lines, colour #F4F5F6; sub-line 'Aluminium foil printing solutions for pharmaceutical packaging.' (18px, #B9C2CE, max 30ch); two buttons — 'Explore Products' (filled light, to /products) and 'Contact Us' (outline light, to /contact).
- Brand field at the bottom left: caps label 'Your brand, printed on foil', then a box-less field: a registration-mark SVG icon, the input (placeholder 'Type your brand name', 22px weight 700, max 26 characters) and a hairline underline that fills blue-to-red on focus while the icon turns. Typing changes the text printed on the foil live. Empty falls back to the default text ('Pinnacle Foils' \[DB\]). Long names shrink to fit. Enter closes the phone keyboard.
- Mobile (under 900px or portrait): text stacked at the top, foil moving across the middle behind a dark scrim, brand field at the bottom with safe-area padding.
- There are no pause, speed or colour controls.

### 4.2 Facts strip \[DB: site\_facts\]

- Directly under the hero, inside the container. Four cells. Seeds: Company — Pinnacle Foils Limited; Sector — Foil printing & packaging; Primary market — Pharmaceutical packaging; Location — Dhour, Turag, Dhaka. The Location value is read from contact info (area + city), not typed again.

### 4.3 Products \[DB: products\]

- Two-column section (id products). h2 'Explore Our Products'.
- Shows up to 3 published products flagged as featured, ordered by featured\_order. Seeds: Printed Aluminium Blister Foil ('For tablet and capsule blister packs.'), Custom Printed Foil ('Made to your artwork and colours.'), Foil Printing Solutions ('Support from artwork to delivery.').
- Each card: foil swatch (one of three patterns — dots, stripes, crosshair — or an uploaded image), name, short description, 'View details' link to /products/{slug}.
- Below the grid: text link 'View all products' to /products.

### 4.4 Capabilities (new) \[DB: capabilities\]

- Two-column section. h2 'What we can print'. Content column: a one-line lead \[DB\], then a definition list of specification rows. Suggested row labels (the owner fills the values): Foil types, Print colours, Reel widths, Core size, Reel weight, Print registration, Minimum order quantity, Lead time. Rows without a value are hidden. Each row has label, value and an optional note.
- Text link 'Talk to us about specifications' to /contact.

### 4.5 Quality process \[DB: process\_steps, quality\_docs\]

- h2 'Attention to Every Detail', with 56px below it.
- Process ribbon, 5 steps. Seeds: Artwork — Design and colour sign-off. Print — Text and code clarity checked. Material & batch — Foil type and batch record. Reel & weight — Reel size and weight details. Delivery — Challan and paperwork.
- Under it, three document cards. Seeds: Delivery challan — Batch, reel and weight details with every order. Print approval — Artwork and colour confirmed before production. Batch records — Each production batch is documented.
- Text link 'How we control quality' to /quality.

### 4.6 Applications (new) \[DB: applications\]

- h2 'Where our foil is used'. A 2 to 3 column grid of cells in the document-card style (panel background, 22px padding): small SVG icon, h3, short text. Seeds: Tablet blister packs, Capsule blister packs; the owner adds more. The section is hidden when there are none.

### 4.7 How ordering works (new) \[DB: order\_steps\]

- h2 'How ordering works'. Four numbered steps in a row (stacked on mobile): a large weight 800 muted number, h3, 13.5px text. Seeds: Send your requirement; Artwork and quotation; Print approval; Production and delivery — one short sentence each \[DB\]. Ends with a 'Send enquiry' button.

### 4.8 Facility (dark) \[DB: facility\_media, facility\_details\]

- h2 'Inside Our Facility'. Content: a grid of 3 photos at 4:3 (uploaded; foil swatches at .88 opacity as fallback), then a dark-style definition list: Location (from contact info) plus owner-supplied rows (for example area, production lines, working hours).
- Text link 'See the facility' to /facility.

### 4.9 Certifications (new, conditional) \[DB: certifications\]

- h2 'Certifications & compliance'. Rendered only when at least one visible certification exists. Cells show name, issuing body, number or valid-until date, and an optional 'View document' link. Never invent entries.

### 4.10 About \[DB: pages.about, contact\_info\]

- h2 'About Pinnacle Foils'. Lead paragraph at 18px (seed: 'Pinnacle Foils Limited is a Bangladesh-based aluminium foil printing and packaging company serving mainly pharmaceutical packaging.'), a definition list (Company, Sector, Primary market, Location) and the link 'Read more about us' to /about.

### 4.11 FAQ (new) \[DB: faqs where show\_on\_home\]

- h2 'Frequently asked questions'. Accordion with up to 6 items in the stored order, then the link 'View all FAQs' to /faq. Emit FAQPage structured data from the same records.

### 4.12 Contact (dark) \[DB: home texts and contact info\]

- Left: h2 'Have a packaging requirement?', text 'Tell us what you need. We’ll help you take the next step.' (muted, max 26ch), a 'Call Us' button (tel: primary phone), then a compact list of address, phone, email and hours from contact info.
- Right: the enquiry form (section 7) with Your name, Company, Phone or email, Product type, Your requirement, and a 'Send enquiry' button. Success text: 'Thank you. We’ll get back to you soon.'

### 4.13 Footer

- As in section 3.2.

## 5. Inner pages

No foil hero on any of them. They are calm, typographic pages built from the same components as the homepage.

### 5.0 Inner page template

- Header band at the top of main: paper background, 72px top and 56px bottom padding. Breadcrumb (13px muted: Home / Page), the h1, and an 18px intro paragraph (max 56ch, muted ink) \[DB\].
- Under the band, a static foil strip: 12px high, full container width, foil gradient with a 1px #8b939b border (the same bar used in the process ribbon). No animation. It is the only decoration and ties inner pages to the hero.
- Then standard sections (rule, accent bar, two-column layout) with reveal animation, ending with the contact band (3.3) and the footer.
- Every page has an SEO title and description \[DB\]; defaults are generated from the page title.

### 5.1 /products

- Intro \[DB\]. Optional filter chips by category, shown only when more than one category exists: 13px weight 600, square 1.5px border, the active chip filled ink.
- Product grid: the same cards as the home, 3 columns, all published products by order. Empty state: 'Products are being added. Please send us your requirement.' with a link to /contact.
- Closing block 'Not sure which foil you need?' with a 'Send enquiry' button.

### 5.2 /products/{slug}

- Breadcrumb Products / Name. The h1 is the product name; the intro is the short description.
- Two columns (7:5). Left: a large 4:5 foil swatch or image gallery with thumbnails. Right: a key facts definition list from the product's spec rows, then the buttons 'Request a quote' (to /contact?product={slug}, which preselects Product type) and 'Call Us'.
- Sections below: Description (rich text), Applications (cells), Specifications (full definition list), Print options (rich text), Documents (optional download links with file size), Product FAQs (accordion filtered to this product), Related products (3 cards from the same category).
- Emit Product structured data without a price.

### 5.3 /quality

- Intro \[DB\]. The full process ribbon with a longer paragraph under each of the 5 steps (long\_text field on process\_steps). The document cards with a paragraph each. Certifications if any exist. A 'What you receive with every order' checklist built from quality\_docs. A link to contact.

### 5.4 /facility

- Intro \[DB\]. A photo grid (two columns on desktop, the first image large) with captions \[DB\]. A dark section with the facility definition list (Location from contact info plus owner rows). Optional 'Visit or audit us' text with a contact link and a directions link built from contact info.

### 5.5 /about

- Intro. The lead paragraph, then a 'Company profile' definition list (Company, Sector, Primary market, Location, plus owner rows such as registration details if the owner chooses to show them). Rich text blocks for 'What we do' and 'Who we serve' from the pages collection. Optional team cards (name, role, optional photo) only when filled. Contact band.

### 5.6 /faq

- Intro. A search input in the box-less underline style of the home brand field, filtering questions as the visitor types. Category tabs from faq\_categories (square chips). Accordion grouped by category. A 'Did not find your answer?' block with a 'Send enquiry' button. FAQPage structured data. All FAQs come from the database.

### 5.7 /contact

- Intro. Two columns. Left: contact details, each read from contact info (section 6): address with a 'Get directions' link, phone numbers, WhatsApp, emails (general, sales, support), a business hours table, social links, and optional registration details. Right, in an ink panel: the enquiry form (section 7), with the Product type dropdown preselected when ?product= is present.
- Below: an optional map (embed URL field, otherwise a plain 'Open in Maps' link). The end-of-page contact band is omitted on this page.

### 5.8 /privacy and /terms

- Header band, then a narrow 720px reading column with a sticky table of contents at the left on desktop. Rich text from pages \[DB\]. A 'Last updated' date is shown.

### 5.9 /login (staff)

- A centred 420px panel on paper with a 1px hairline border: logo, h2 'Staff Login', email and password fields (light version of the form style: 1px ink border, square), a 'Sign in' primary button, inline error text and a 'Back to website' link. No foil, no hero. Excluded from search engines. On success it goes to /admin.

### 5.10 Other states

- 404: a large '404' in the foil gradient (background-clip text), one sentence, and the buttons 'Go to home' and 'View products'.
- Form success and errors appear inline, with no separate page. Server errors say 'Something went wrong. Please try again or call us.' with the phone from contact info.

## 6. Contact information system

Contact info is one record, edited field by field in the admin panel and read everywhere it is displayed. No page may contain a hard-coded phone number, email or address.

Fields (each one can be edited and shown or hidden on its own):

- Company: display name, legal name, tagline, short footer blurb.
- Address: line 1, line 2, area (for example Dhour, Turag), city, postal code, country, map embed URL, latitude, longitude, directions link (built automatically if empty).
- Phone: primary, secondary, WhatsApp number.
- Email: general, sales, support.
- Business hours: one row per weekday (open, close, closed flag) plus a free note (for example 'Closed on public holidays').
- Social links: LinkedIn, Facebook, YouTube (hidden when empty).
- Registration details (optional): trade licence, BIN, TIN, each with its own visibility switch, off by default.

Per field in the admin:

- A label, an input, a 'Visible on site' switch, and 'Show in' checkboxes: Header, Footer, Home contact, Facts strip, Contact page. The last-updated time and editor appear under the field.
- Save per field with inline confirmation; a field can be cleared. Every change is written to the audit log and the previous value can be restored.
- A live preview of the footer and contact block sits beside the form.

Where it appears:

- Footer on every page: address, phones, emails, hours summary, social links.
- Contact page: every visible field.
- Home contact section and all 'Call Us' buttons: primary phone, address, email, hours.
- Facts strip 'Location' and Facility 'Location' rows: area and city.
- Organization structured data, built from the same fields.

Rendering rules: an empty or hidden field renders nothing (no empty labels). Phones are tel: links, emails mailto:, WhatsApp wa.me. Saving in the admin refreshes the public pages immediately.

## 7. Enquiries (contact form to database to admin)

Form fields: Your name (required), Company, Phone or email (required, validated as one of the two), Product type (dropdown of published products plus 'Other'), Your requirement (required, textarea), the hidden honeypot named web, and hidden source page and product slug.

Behaviour:

- Client-side validation with inline messages, then a POST to a server endpoint. The server validates again, silently drops honeypot hits, rate-limits to 5 per hour per IP, trims and escapes text, and stores the record.
- On success show 'Thank you. We’ll get back to you soon.' and clear the form. Optionally send an email notification to the sales email from contact info.
- Stored fields: name, company, contact (phone or email), product type, product slug, message, source page, created time, status (new, read, replied, closed), assigned to, internal notes, hashed IP, user agent.

Admin view:

- Enquiries list with columns Date, Name, Company, Contact, Product, Status; filters by status, date and product; search; an unread badge in the admin sidebar.
- Detail drawer: the full message, contact actions (mailto: or tel: links), status selector, assignee, internal notes (staff only), history.
- Export to CSV. Bulk mark as read or closed. Delete asks for confirmation.

## 8. Database collections

Names are suggestions; keep one collection per item. Every public item has status (draft or published), order, created\_at, updated\_at and updated\_by.

- site\_settings (single record): site name, logo text, nav\_items (label, route, order, visible), footer blurb, copyright text, default SEO title and description, share image, hero fields (headline lines, sub-line, primary and secondary CTA label and link, foil\_default\_text, brand field label, placeholder, max length), home section headings and intros, contact CTA text, 'Call Us' label, section visibility switches.
- contact\_info (single record) with the fields from section 6, each with value, visible, show\_in, updated\_at and updated\_by. business\_hours (rows). audit\_log (who, when, field, old value, new value).
- site\_facts: label, value, source (typed text or a contact\_info field), order, visible.
- product\_categories: name, slug, order.
- products: name, slug, short description, long description (rich text), category, swatch pattern (dots, stripes, crosshair) or image, gallery images, spec\_rows (label, value, note), applications, print options (rich text), documents (file, title), is\_featured, featured\_order, order, status, SEO title and description.
- capabilities: label, value, note, order, visible.
- process\_steps: title, short text, long text, order.
- quality\_docs: title, short text, long text, order.
- applications: title, text, icon key (from a fixed SVG set), order.
- order\_steps: title, text, order.
- certifications: name, issuing body, number, valid until, document file, visible, order.
- facility\_media: image, caption, order. facility\_details: label, value, order.
- faq\_categories: name, slug, order.
- faqs: question, answer (rich text), category, order, show\_on\_home, product\_ids (for product pages), status.
- pages: key (about, privacy, terms, quality\_intro, facility\_intro, products\_intro, contact\_intro, faq\_intro), title, intro, rich-text blocks, last-updated date, SEO.
- team\_members (optional): name, role, photo, order.
- enquiries: see section 7.
- users: name, email, role (admin, editor, viewer), active, last login.
- media: file, alt text, size, uploaded by.

## 9. Admin panel

Route /admin, protected by staff login (section 5.9). Visually the same language as the site: paper background, hairline tables, square controls, an ink sidebar, no shadows, no emojis, SVG icons.

- Layout: ink sidebar (240px) with logo and menu; a top bar with the page title and a 'View site' link; content on paper. The sidebar becomes a drawer on mobile.
- Menu: Dashboard, Enquiries, Contact info, Home page, Products (and categories), Capabilities, Quality (steps, documents), Applications and ordering steps, Facility, Certifications, FAQs, Pages (About, Privacy, Terms, intros), Media, Users, Settings (SEO, navigation).
- Dashboard: count of new enquiries, the latest 5 enquiries, quick links to Contact info and FAQs.
- Every editor shows draft or published status, Save, Preview in a new tab and last edited by. Lists support search, drag to reorder, and show or hide toggles.
- Rich text: headings, bold, lists and links only, sanitised. Images come from the media library with required alt text.
- Roles: admin (everything including users), editor (content and enquiries), viewer (read only).
- The Contact info editor behaves exactly as described in section 6, with the audit history visible.
- Safety: confirm before delete, warn about unsaved changes, session timeout.

## 10. SEO, performance, security

- SEO: a unique title and description per page \[DB\]; Open Graph tags; canonical URLs; a sitemap generated from published records; Organization, Product, FAQPage and BreadcrumbList structured data. /login and /admin are noindex.
- Performance: only the home page loads three.js (from cdnjs.cloudflare.com, pinned version) and only the home hero uses WebGL. Fonts use display=swap. Images are lazy-loaded with explicit sizes. Target Lighthouse performance 90 or more on inner pages.
- Security: server-side validation on every write, sanitised rich text, CSRF protection, hashed passwords, role checks on every admin route, rate limiting on the enquiry and login endpoints, no personal data in public APIs.

## 11. Acceptance checklist

- Every inner page uses the same header, footer, tokens and components as the homepage and has no foil hero.
- Changing any contact field in the admin updates the footer, the contact page and the home contact block without a code change.
- Hiding a field removes it everywhere it was shown, with no empty labels left behind.
- A contact form submission appears in the admin Enquiries list within seconds, with a working status workflow.
- FAQs, products, capabilities, quality items and certifications are editable and reorderable from the admin; hidden or empty sections do not render.
- The home hero matches Pinnacle\_Foils\_\_\_Homepage\_v8.html: moving foil, the brand field changes the foil text, no control buttons, no scroll lock.
- Layouts hold at 360px, 390px, 768px, 1024px and 1440px widths.
- No emojis, no invented claims, English UI text only.