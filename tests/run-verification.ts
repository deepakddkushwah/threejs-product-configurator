import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CANOPY_TENT_PRODUCT } from '../src/config/canopyProduct';
import { MockPricingService } from '../src/services/pricingService';
import { MockShopifyService } from '../src/services/shopifyService';
import { createStarterTemplateConfig } from '../src/state/configHelpers';

// Provide minimal browser globals for MockShopifyService & window.setTimeout in Node
const memStorage = new Map<string, string>();
(globalThis as unknown as { window: unknown }).window = {
  setTimeout: globalThis.setTimeout,
  clearTimeout: globalThis.clearTimeout,
  localStorage: {
    getItem: (k: string) => memStorage.get(k) ?? null,
    setItem: (k: string, v: string) => memStorage.set(k, v),
  },
};

function readAccessor(buf: Buffer, gltf: any, binOffset: number, accIndex: number) {
  const acc = gltf.accessors[accIndex];
  const bv = gltf.bufferViews[acc.bufferView];
  const start = binOffset + (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const compCount = acc.type === 'VEC3' ? 3 : acc.type === 'VEC2' ? 2 : 1;
  const stride =
    bv.byteStride || compCount * (acc.componentType === 5126 ? 4 : acc.componentType === 5123 ? 2 : 4);
  const out: any[] = [];
  for (let i = 0; i < acc.count; i++) {
    const off = start + i * stride;
    if (acc.componentType === 5126) {
      if (compCount === 1) out.push(buf.readFloatLE(off));
      else {
        const arr: number[] = [];
        for (let c = 0; c < compCount; c++) arr.push(buf.readFloatLE(off + c * 4));
        out.push(arr);
      }
    } else if (acc.componentType === 5123) out.push(buf.readUInt16LE(off));
    else if (acc.componentType === 5125) out.push(buf.readUInt32LE(off));
  }
  return out;
}

function mapLocalToUV(
  mapping: (typeof CANOPY_TENT_PRODUCT.sizes)[0]['uvLayout']['front_roof'],
  lx: number,
  ly: number
) {
  const cx = (mapping.uMin + mapping.uMax) / 2;
  const cy = (mapping.vMin + mapping.vMax) / 2;
  const uvW = mapping.uMax - mapping.uMin;
  const uvH = mapping.vMax - mapping.vMin;
  const isQuarterTurn = Math.abs(Math.sin(mapping.rotationRad)) > 0.5;
  const destW = isQuarterTurn ? uvH : uvW;
  const destH = isQuarterTurn ? uvW : uvH;

  const dx = (lx - 0.5) * destW;
  const dy = (ly - 0.5) * destH;
  const cos = Math.cos(mapping.rotationRad);
  const sin = Math.sin(mapping.rotationRad);
  return {
    u: cx + dx * cos - dy * sin,
    v: cy + dx * sin + dy * cos,
  };
}

function find3DAtUV(pos: number[][], uv: number[][], indices: number[], targetU: number, targetV: number) {
  let bestDist = Infinity;
  let bestTri: number[] = [0, 0, 0];
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      c = indices[i + 2];
    const cu = (uv[a][0] + uv[b][0] + uv[c][0]) / 3;
    const cv = (uv[a][1] + uv[b][1] + uv[c][1]) / 3;
    const d = (cu - targetU) ** 2 + (cv - targetV) ** 2;
    if (d < bestDist) {
      bestDist = d;
      bestTri = [
        (pos[a][0] + pos[b][0] + pos[c][0]) / 3,
        (pos[a][1] + pos[b][1] + pos[c][1]) / 3,
        (pos[a][2] + pos[b][2] + pos[c][2]) / 3,
      ];
    }
  }
  return { pt: bestTri, uvDist: Math.sqrt(bestDist) };
}

async function runTests() {
  console.log('1) Verifying 24 GLB Panel UV Orientations & 3D Surface Alignment...');
  for (const size of CANOPY_TENT_PRODUCT.sizes) {
    const filePath = path.join(process.cwd(), 'public', size.modelUrl);
    assert.ok(fs.existsSync(filePath), `Missing GLB file: ${filePath}`);
    const buf = fs.readFileSync(filePath);
    assert.equal(buf.toString('utf8', 0, 4), 'glTF', `${size.modelUrl} invalid GLB magic`);
    const jsonLen = buf.readUInt32LE(12);
    const gltf = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen));
    const binOffset = 20 + jsonLen + 8;

    const fabricMatIdx = gltf.materials.findIndex((m: any) => m.name === 'fabric_Mat');
    assert.ok(fabricMatIdx >= 0, `${size.modelUrl} missing fabric_Mat`);
    const prim = gltf.meshes[0].primitives.find((p: any) => p.material === fabricMatIdx);
    const pos = readAccessor(buf, gltf, binOffset, prim.attributes.POSITION);
    const uv = readAccessor(buf, gltf, binOffset, prim.attributes.TEXCOORD_0);
    const indices = readAccessor(buf, gltf, binOffset, prim.indices);

    for (const section of CANOPY_TENT_PRODUCT.sections) {
      const mapping = size.uvLayout[section.id];
      const side = section.side;
      const toH = ([x, _y, z]: number[]) => {
        if (side === 'front') return x;
        if (side === 'back') return -x;
        if (side === 'right') return -z;
        return z;
      };

      const uvL = mapLocalToUV(mapping, 0.25, 0.7);
      const uvR = mapLocalToUV(mapping, 0.75, 0.7);
      const uvT = mapLocalToUV(mapping, 0.5, 0.35);
      const uvB = mapLocalToUV(mapping, 0.5, 0.85);

      const pL = find3DAtUV(pos, uv, indices, uvL.u, uvL.v);
      const pR = find3DAtUV(pos, uv, indices, uvR.u, uvR.v);
      const pT = find3DAtUV(pos, uv, indices, uvT.u, uvT.v);
      const pB = find3DAtUV(pos, uv, indices, uvB.u, uvB.v);

      const hL = toH(pL.pt);
      const hR = toH(pR.pt);
      const yT = pT.pt[1];
      const yB = pB.pt[1];

      assert.ok(
        hL < hR,
        `${size.id} ${section.id}: horizontal orientation inverted! hL=${hL.toFixed(3)}, hR=${hR.toFixed(3)}`
      );
      assert.ok(
        yT > yB,
        `${size.id} ${section.id}: vertical orientation inverted! yT=${yT.toFixed(3)}, yB=${yB.toFixed(3)}`
      );

      const [cx, _cy, cz] = pT.pt;
      if (side === 'front') assert.ok(cz > 0.1, `${size.id} ${section.id} expected +Z, got ${cz}`);
      if (side === 'back') assert.ok(cz < -0.1, `${size.id} ${section.id} expected -Z, got ${cz}`);
      if (side === 'right') assert.ok(cx > 0.1, `${size.id} ${section.id} expected +X, got ${cx}`);
      if (side === 'left') assert.ok(cx < -0.1, `${size.id} ${section.id} expected -X, got ${cx}`);
    }
    console.log(`   PASS ${size.id}: all 8 panels aligned & right-side-up`);
  }

  console.log('2) Verifying MockPricingService...');
  const pricingSvc = new MockPricingService();
  const baseOnly = await pricingSvc.calculatePrice({
    productId: 'custom-canopy-tent',
    sizeId: '5x5',
    frameFinishId: 'black-steel',
    frameGradeId: 'standard-40mm',
    selectedAddonIds: [],
    customizedPanels: [],
  });
  assert.equal(baseOnly.basePrice, 449);
  assert.equal(baseOnly.finalTotal, 449);

  const fullWrap = await pricingSvc.calculatePrice({
    productId: 'custom-canopy-tent',
    sizeId: '8x8',
    frameFinishId: 'white-steel',
    frameGradeId: 'pro-50mm',
    selectedAddonIds: ['roller-bag', 'rush-production'],
    customizedPanels: [
      { panelId: 'front_roof', textCount: 2, imageCount: 1, hasCustomBackground: false },
      { panelId: 'front_valance', textCount: 1, imageCount: 0, hasCustomBackground: true },
      { panelId: 'back_roof', textCount: 1, imageCount: 0, hasCustomBackground: false },
      { panelId: 'left_valance', textCount: 1, imageCount: 0, hasCustomBackground: false },
    ],
  });
  assert.equal(fullWrap.basePrice, 699);
  assert.equal(fullWrap.optionsTotal, 145 + 25);
  assert.equal(fullWrap.addonsTotal, 65 + 120);
  // 4 panels * 55 + 1 logo * 18 + 5 texts * 10 + 1 custom bg * 12 = 220 + 18 + 50 + 12 = 300
  assert.equal(fullWrap.customizationTotal, 300);
  assert.equal(fullWrap.volumeDiscount, 30); // 10% off 300
  assert.equal(fullWrap.finalTotal, 699 + 170 + 300 + 185 - 30);
  console.log(`   PASS MockPricingService: base=$${baseOnly.finalTotal}, fullWrap=$${fullWrap.finalTotal}`);

  console.log('3) Verifying MockShopifyService...');
  const shopifySvc = new MockShopifyService();
  const cfg = createStarterTemplateConfig('8x8');
  const size8 = CANOPY_TENT_PRODUCT.sizes.find((s) => s.id === '8x8')!;
  const cartAfterAdd = await shopifySvc.addToCart({
    variantId: size8.shopifyVariantId,
    sku: size8.sku,
    productTitle: CANOPY_TENT_PRODUCT.name,
    variantTitle: size8.name,
    quantity: 2,
    unitPrice: fullWrap.finalTotal,
    configuration: cfg,
    pricing: fullWrap,
  });
  assert.equal(cartAfterAdd.itemCount, 2);
  assert.equal(cartAfterAdd.subtotal, fullWrap.finalTotal * 2);
  assert.equal(cartAfterAdd.items[0].variantId, size8.shopifyVariantId);
  const parsedProp = JSON.parse(cartAfterAdd.items[0].properties._config_json);
  assert.equal(parsedProp.sizeId, '8x8');
  assert.ok(parsedProp.panels.front_roof.hasCustomization);
  const cleared = await shopifySvc.clearCart();
  assert.equal(cleared.itemCount, 0);
  console.log('   PASS MockShopifyService: addToCart, properties JSON, and clearCart');
}

runTests().catch((err) => {
  console.error('VERIFICATION FAILED:', err);
  process.exit(1);
});
