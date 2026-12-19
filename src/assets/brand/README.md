# Maxxparcel brand kit (final)

Logo: the glowing purple parcel with speed lines, "Maxx" + "parcel". Palette: **Modern Purple**.
All logo files have transparent backgrounds and are made from Maxxparcel's own logo artwork.

## Logo files
| File | Use |
|---|---|
| maxxparcel-logo.webp / .png | Main logo on white or light backgrounds ("Maxx" in ink, "parcel" in purple, no glow) |
| maxxparcel-logo-white.webp / .png | Main logo on dark or purple backgrounds (the original artwork, with its glow) |
| maxxparcel-icon.webp / .png | Box and speed lines only, for light backgrounds |
| maxxparcel-icon-white.webp / .png | Box and speed lines only, for dark backgrounds |
| maxxparcel-app-icon-1024.png | Rounded app icon on ink (social avatar, marketplace listings) |
| public/favicon.ico (16, 32, 48), public/favicon-96x96.png | Browser tab and search-result icon |
| public/apple-touch-icon.png, public/icon-192.png, public/icon-512.png, public/icon-512-maskable.png | Phone home-screen and PWA icons |
| public/og-image.png | Link preview (1200x630) |
| tokens.css, tailwind.brand.js | Colours and fonts for the website |

The website uses the .webp files (128px tall, small). The .png files are larger copies for print and partners.
Light and dark logos share one canvas size, so swapping them in dark mode never moves the header.

Keep clear space around the logo of at least the height of the "M". Don't recolour, stretch or add effects to the logo.

## Colours
| Name | Hex | Use |
|---|---|---|
| Purple (primary) | #7C3AED | Buttons, links, "parcel" in the logo |
| Purple deep | #5B21B6 | Hover and pressed states |
| Purple light | #A78BFA | "parcel" on dark backgrounds, highlights |
| Pink (accent) | #EC4899 | CTAs, offers, sale badges |
| Ink (dark neutral) | #0B1020 | Text, header, "Maxx" in the logo, app icon background |
| Night | #1C1045 | Dark purple sections, link preview background |
| Lavender (light neutral) | #F5F3FF | Page background, panels |
| White (surface) | #FFFFFF | Product cards |
| Success / Warning / Error / Info | #12A150 / #D98A00 / #D92D3A / #2B7DE9 | Order and form status messages |

## Fonts
- **Plus Jakarta Sans ExtraBold (800):** logo, headings, prices
- **Inter (400 to 700):** body text, buttons, admin panel

Both are free on Google Fonts.

## Website head tags
```html
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" href="/favicon-96x96.png" type="image/png" sizes="96x96">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="theme-color" content="#7c3aed">
```
