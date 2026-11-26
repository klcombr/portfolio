'use strict';

const fs = require('fs');
const path = require('path');

// Imported as a module by the CRT, so it ships with the bundle: no runtime
// GitHub call and no loading state. Keep it versioned and regenerate on build.
const OUT = path.resolve(__dirname, '../src/data/visualis.json');

const meta = {
  id: 'visualis',
  name: 'VISUALIS',
  tagline: 'Visual intelligence for text-based AI agents.',
  problem: 'Text-based AI agents receive images but have no reliable way to understand them. Sending every image to a multimodal model or a paid vision API is expensive, network-dependent and frequently unnecessary for structured tasks.',
  capabilities: [
    'Pixel and color measurement from image data',
    'Geometry analysis: edges, corners, symmetry and sharpness',
    'OCR via local RapidOCR or Tesseract backends',
    'Segmentation through color clustering and connected components',
    'Image comparison with diff, SSIM approximation and histogram correlation',
    'Chart and diagram type detection with data extraction',
    'Deep inspection with multi-level ROI analysis and adaptive tiling',
    'Structured results with evidence provenance and confidence',
    'MCP server with inspect_image and ocr_image tools',
    'Python SDK and CLI for local-first inspection',
  ],
  stack: [
    'Python 3.10+',
    'Pillow 10+',
    'NumPy 1.24+',
    'Pydantic 2.5+',
    'Optional: RapidOCR, Tesseract, ONNX Runtime, SciPy, CairoSVG',
  ],
  architecture: [
    'Depth-stratified engine: fast, standard and deep analysis profiles',
    'Safe image loader with decompression-bomb protection, EXIF normalization and SVG sandboxing',
    'Modular perception pipeline: pixels, geometry, colors, OCR, segmentation, comparison, charts',
    'Provider interface for optional object detection and semantic backends',
    'Evidence contract: every observation carries source, status and confidence',
    'Interfaces: MCP server, Python SDK and CLI; FastAPI scaffold ready',
  ],
  status: {
    maturity: 'Beta',
    note: 'Core analysis and schema are implemented. OCR and object detection require optional backends.',
    limitations: [
      'Tiny text below roughly 50px height may be missed or misread',
      'Handwriting is not supported',
      'Semantic understanding requires an external provider',
      'Chart numeric extraction is limited to readable glyphs',
      'Processing time grows with image pixel count',
    ],
  },
  repo: 'https://github.com/klcombr/visualis',
  crt: {
    mode: 'broadcast',
    kind: 'technical',
    supportsScreenshotLayer: true,
  },
};

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(meta, null, 2) + '\n');
console.log('wrote', OUT);
