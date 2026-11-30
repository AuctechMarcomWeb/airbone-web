# Airborne Aviation Academy Pvt Ltd — website (v9)

Static HTML / CSS / JS. Upload the whole folder to any web host.

## Pages (21)
index · about · faq · services · 6 service pages · packages (Char Dham & Do Dham) · flying-club.html (now "Joyride & Picnic") · gallery · blogs · contact · payment
About Us ▸ Our Fleet: fleet-agusta-109-grand-new · fleet-a109-grand-new · fleet-charter-aircraft · fleet-air-ambulance · fleet-falcon-2000lxs
(Compliances page removed. fleet-falcon-200.html replaced by fleet-falcon-2000lxs.html.)

## Quick edits
| What | Where |
|---|---|
| Enquiry emails, UPI ID, WhatsApp, banner slide time | `js/main.js` → `SITE` at the top |
| Gallery photos & videos (separate sections) | Admin / API only (`GET /api/Media`) — no static data |
| Home banner videos | `videos/hero-1.mp4`, `hero-2.mp4`, `hero-3.mp4` |
| Air ambulance aircraft photos | `images/fleet/` (b200, c90, pc24, learjet) |
| Falcon 2000LXS photo (optional) | save as `images/fleet/falcon-2000lxs.jpg` |
| Capt. Akram Baig photo (About page) | `images/capt-baig.jpg` |
| Colours | `css/style.css` → `:root` |

## Forms → email
All forms go to akramskies@gmail.com with a copy to airbornflyingclub@gmail.com (FormSubmit.co).
First time only: send one test enquiry from the live site and click the activation link in akramskies@gmail.com.

## Images
Section and page-banner images are daytime photos without visible aircraft registration numbers.
The gallery shows all client photos, including ones with registrations.

## API integration (js/api.js) — backend: https://airbone-backend.onrender.com
| Section | Source | Notes |
|---|---|---|
| Home hero banner | `GET /api/HeroBanner` | Active banners (images and videos) become the hero slides. Static hero stays as fallback. |
| Gallery page | `GET /api/Media/active` | Category-wise sections, photos + videos. API data only. |
| Service-page galleries | `GET /api/Media/active` | `<div data-api-gallery="air-charter">` → images of the matching category (category name ends with "Service", e.g. "Holy Travel Service"; names are listed in `AB_CONFIG.SERVICE_CATEGORIES`. Categories ending with "Service" are hidden from the Gallery page, all others show there). |
| Blogs list / home latest | `GET /api/Blog` | Cards link to `blog-detail.html?slug=…` |
| Blog detail | `GET /api/Blog/{slug}` | `blog-detail.html` |
| Contact, service, packages, picnic, Dr Nature forms | `POST /api/Enquiry` | If the API fails → FormSubmit email → mailto (old behaviour). |
| Payment form | `POST /api/Payment` | Body: fullName, mobileNumber, email, service, bookingReference, amountPaid, utrNumber. |

Change the API URL or category rules only in the `AB_CONFIG` block at the top of `js/api.js`.
Backend CORS must include the domain where this site is hosted.
