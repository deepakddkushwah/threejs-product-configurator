# Custom Canopy Tent 3D Product Configurator

An interactive 3D & 2D product configurator built with **React, TypeScript, Three.js (React Three Fiber + `@react-three/drei`), Fabric.js, Tailwind CSS, and jsPDF**. Inspired by the [MVP Visuals 10x10 Custom Canopy Tent Configurator](https://mvpvisuals.com/products/10x10-custom-canopy-tent), engineered with a reusable multi-product architecture, calibrated per-model UV texture compositing, dynamic mock REST pricing, mock Shopify Cart integration, PDF proof export, and iframe embedding.

---

## Implemented Features

### 1. 3D Product Viewer (`GLTFLoader` + Three.js + React Three Fiber)
- Loads all three supplied GLB models (`Tent_5_5.glb`, `Tent 6.5_6.5.glb`, `Tent_8_8.glb`) using `GLTFLoader` with explicit loading progress, error handling, and retry support.
- 360° orbit rotation, damped zoom (`OrbitControls`), camera preset views (`3/4 Hero`, `Front`, `Right`, `Back`, `Left`, `Top`), and automatic camera framing when switching tent sizes.
- Procedural offline studio HDRI (`Environment` + `Lightformer`), directional key/fill lighting, soft `ContactShadows`, and real-time PBR updates for canopy fabric (`fabric_Mat`), inner ceiling lining (`Inner_fabric`), and metal frame finish (`Metal_mat`).

### 2. Interactive 2D Customization Editor (Fabric.js v6)
- Independent customization across **8 canopy zones**:
  - `front_roof`, `front_valance`, `right_roof`, `right_valance`, `back_roof`, `back_valance`, `left_roof`, `left_valance`.
- Add custom editable text (`IText`), switch font families (`Montserrat`, `Inter`, `Oswald`, `Playfair Display`), adjust font size & colors, and align/layer elements.
- Upload customer logos/images (`PNG`, `JPG`, `SVG`, `WebP`) or test with a built-in sample emblem; resize, drag, rotate, adjust opacity, and tint image colors.
- Per-panel background color override (`Inherit` or panel-specific color).
- Per-panel **Undo / Redo**, **Apply to All Roofs / All Valances**, **Clear Panel**, and `Delete`/`Backspace` keyboard shortcut.
- Non-destructive print safe-zone SVG guides matching triangular roof peaks and rectangular valances.

### 3. Live 2D-to-3D Synchronization & Multi-Model UV Mapping
- Inspected all three GLB models prior to implementation and confirmed **each GLB has distinct UV bounds** (`Tent_5_5.glb` and `Tent 6.5_6.5.glb` use separate cross-island layouts with corner wraps, whereas `Tent_8_8.glb` uses a unified top-down square UV layout).
- Built `TentTextureComposer` (`src/three/TentTextureComposer.ts`), which composites all 8 independent 2D panel renders onto a `2048×2048` `THREE.CanvasTexture` (`flipY = false`, `SRGBColorSpace`) using each model's calibrated `UVPanelMapping` (bounding box, directional rotation `0 / ±π/2 / π`, triangular roof polygon clipping, and valance bleed bounds).
- Switching tent sizes preserves all compatible panel customizations and artwork automatically.

### 4. Dynamic Pricing Service (Mock REST Layer)
- Pricing logic is decoupled from UI components inside `src/services/pricingService.ts` (`IPricingService` / `MockPricingService`).
- Dynamically calculates:
  - Base price by tent footprint (`5x5`, `6.5x6.5`, `8x8`)
  - Hardware options (40mm Hex vs 50mm Pro frame grade, frame finish)
  - Per-panel dye-sublimation print fees, logo placement fees, custom typography fees, and split-color panel charges
  - Add-on accessories & 24-hour rush production
  - Multi-panel full-wrap discount (10% off customization charges when 4+ panels are customized)
- Clearly labeled in the UI as **Demo / Mock Pricing**.

### 5. Mock Shopify Integration
- Isolated in `src/services/shopifyService.ts` (`IShopifyService` / `MockShopifyService`) with an interface ready to swap for Shopify Storefront GraphQL or Theme Ajax (`/cart/add.js`).
- **Add to Cart** packages the selected Shopify variant ID, SKU, calculated unit price, 3D thumbnail, and structured `_config_json` / `_pricing_breakdown_json` line-item properties.
- Includes an interactive **Mock Shopify Cart Drawer** to adjust quantities, inspect the raw JSON payload, and simulate checkout. Clearly labeled as a sandbox mock (no live Shopify store connected).

### 6. Production Configuration PDF (`jsPDF`)
- Clicking **Download Configuration PDF** generates a 2-page spec sheet containing:
  - Product name, SKU, Shopify variant ID, selected tent size, hardware options, and production notes
  - Live **3D Preview Screenshot** captured directly from the WebGL canvas
  - Itemized **Mock Price Breakdown**
  - **2D Multi-Panel Design Proof** showing all 8 zones
  - Element inventory listing all custom text strings, fonts, colors, and uploaded logo filenames

### 7. Iframe Embedding & `postMessage` Bridge
- Embeddable via `<iframe>` with `?embed=true`, `?hideHeader=true`, and `?size=5x5|6.5x6.5|8x8`.
- Includes a ready-to-test host demo page at `/embed-demo.html`.

---

## Project Folder Structure

```text
├── public/
│   ├── embed-demo.html                  # Host page demo for testing iframe embedding & postMessage
│   └── models/
│       ├── Tent_5_5.glb                 # Supplied 5x5 GLB model
│       ├── Tent 6.5_6.5.glb             # Supplied 6.5x6.5 GLB model
│       └── Tent_8_8.glb                 # Supplied 8x8 GLB model
├── src/
│   ├── components/
│   │   ├── layout/HeaderBar.tsx         # Top navigation, view mode switcher, JSON import/export, PDF & Cart triggers
│   │   ├── modals/CartDrawerModal.tsx   # Mock Shopify cart drawer & JSON payload inspector
│   │   ├── panels/
│   │   │   ├── LeftOptionsPanel.tsx     # Tent size, base colors, frame grade/finish, accessories
│   │   │   ├── CenterWorkspace.tsx      # Responsive 3D/2D/Split workspace container
│   │   │   └── RightSummaryPanel.tsx    # Live pricing breakdown, customized panel list, Add to Cart, PDF
│   │   └── ui/ErrorBoundary.tsx         # Fault isolation for 3D and 2D subsystems
│   ├── config/
│   │   └── canopyProduct.ts             # Product registry entry + calibrated UV maps per GLB model
│   ├── editor2d/
│   │   ├── FabricPanelEditor.tsx        # Fabric.js v6 2D canvas editor with undo/redo & live sync
│   │   └── PanelSelectorGrid.tsx        # 8-zone tent schematic selector
│   ├── pdf/
│   │   └── generateConfigPdf.ts         # jsPDF 2-page production spec & proof generator
│   ├── services/
│   │   ├── apiClient.ts                 # Base mock REST transport & error handling
│   │   ├── pricingService.ts            # IPricingService + MockPricingService
│   │   └── shopifyService.ts            # IShopifyService + MockShopifyService
│   ├── state/
│   │   ├── configHelpers.ts             # Initial state, starter template, and action types
│   │   └── useConfiguratorStore.tsx     # Context + reducer managing config, pricing, and cart state
│   ├── three/
│   │   ├── TentTextureComposer.ts       # 2D-to-3D UV atlas compositor + 2D summary sheet renderer
│   │   ├── TentModelViewer.tsx          # GLTFLoader, PBR material cloning, live texture binding
│   │   └── ProductViewport3D.tsx        # R3F Canvas, studio lighting, OrbitControls, camera presets
│   ├── types/
│   │   ├── configurator.ts              # Product-agnostic schema & UV mapping types
│   │   ├── pricing.ts                   # Pricing request/breakdown contracts
│   │   └── shopify.ts                   # Shopify cart & line-item property contracts
│   ├── utils/
│   │   └── iframeBridge.ts              # Query param parser & window.postMessage host bridge
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── index.html
├── package.json
├── tailwind.config.js
├── tsconfig.json
└── vite.config.ts
```

---

## Architecture & Key Technical Decisions

1. **Product-Agnostic Configuration Schema**: `ProductDefinition` (`src/types/configurator.ts`) separates product metadata, section canvas dimensions, camera presets, and per-model `uvLayout` maps from the UI and 3D renderer. Adding a new product (e.g., table throws or feather flags) requires registering a new `ProductDefinition` rather than modifying UI or texture-mapping logic.
2. **Per-Model Calibrated UV Compositing**: Instead of assuming uniform UVs or modifying the supplied GLB meshes, each `ProductSizeVariant` stores its verified `UVPanelMapping` (`uMin`, `uMax`, `vMin`, `vMax`, `rotationRad`, `clipPolygon`, `bleedBounds`). All 2D artwork is stored in canonical panel coordinates (`1000×720` for roof peaks, `1200×240` for valances), so switching tent sizes automatically re-projects all artwork onto the newly loaded GLB's UV atlas.
3. **Offline-Safe Studio Lighting**: Uses procedural `<Lightformer>` elements inside `@react-three/drei`'s `<Environment>` instead of external HDR CDN presets, preventing network/CORS failures in air-gapped or sandboxed iframes.
4. **Decoupled Service Layer**: `pricingService` and `shopifyService` communicate through typed TypeScript interfaces (`IPricingService`, `IShopifyService`) and async `executeMockApiCall` wrappers supporting `AbortSignal` cancellation.

---

## Running Locally

### Prerequisites
- Node.js `>= 18.0` (tested on Node `v24.12.0` and npm `11.6.2`)

### Installation & Development
```bash
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

### Typechecking, Verification Tests & Production Build
```bash
npm run typecheck
npm test
npm run build
npm run preview
```

---

## Iframe Integration Guide

Embed the configurator on any external storefront (Shopify theme, WordPress, custom React app):

```html
<iframe
  id="tent-configurator"
  src="https://your-deployed-domain.com/?embed=true&size=8x8"
  width="100%"
  height="820"
  style="border: 1px solid #e2e8f0; border-radius: 12px;"
  allow="clipboard-write"
  title="Custom Canopy Tent Configurator"
></iframe>
```

### Supported URL Query Parameters
| Parameter | Values | Effect |
|---|---|---|
| `embed` | `true` \| `1` | Enables compact embedded padding & host `postMessage` bridge |
| `hideHeader` | `true` | Hides top navigation bar for seamless storefront theme integration |
| `size` | `5x5` \| `6.5x6.5` \| `8x8` | Sets initial tent size on load |

### `window.postMessage` Events
- **Outbound (Iframe → Host)**:
  - `MVP_CONFIGURATOR_READY`: `{ configId, sizeId }`
  - `MVP_CONFIG_CHANGED`: `{ configId, sizeId, finalPrice }`
  - `MVP_ADDED_TO_CART`: `{ sku, variantId, price, configId }`
  - `MVP_PDF_GENERATED`: `{ configId }`
- **Inbound (Host → Iframe)**:
  - `{ type: 'MVP_SET_SIZE', payload: '5x5' | '6.5x6.5' | '8x8' }`
  - `{ type: 'MVP_LOAD_CONFIG', payload: TentConfiguration }`

Test the iframe bridge locally by opening `http://localhost:5173/embed-demo.html`.

---

## Deployment Instructions

This is a static Vite SPA (`dist/`) with GLB assets in `public/models/`.

### Vercel / Netlify / Cloudflare Pages
1. Connect the repository.
2. **Build Command**: `npm run build`
3. **Output Directory**: `dist`
4. Ensure `X-Frame-Options` / `Content-Security-Policy: frame-ancestors *` headers allow your target Shopify/storefront domain if embedding via iframe.

### Known Scope & Limitations
- **Supplied Model Sizes**: The three supplied GLB models are `5×5`, `6.5×6.5`, and `8×8`. While the reference product is titled 10×10, no `10×10` GLB was supplied, so only the three authentic GLB models are rendered (no primitive/placeholder geometry is substituted).
- **Mock APIs**: Pricing calculation and Shopify cart actions run against local mock REST services and `localStorage` so they can be evaluated standalone without live Shopify credentials.
