# Provider logos — sources and usage

The AI Model Timeline displays locally embedded provider marks beside their names in the full, compact, and highlights SVG graphics. No network requests are required by the resulting images; each logo is inserted as an inline nested SVG, including any intrinsic multicolor fills.

## Provenance

SVG source: [LobeHub Icons](https://github.com/lobehub/lobe-icons), pinned at commit `4aaf4ee1fb2678a7f989ea570f0f6ce14a9abf75` (MIT). All ten source SVGs are stored as strings in `assets/js/provider-logos.js` to ensure the exported SVG and PNG render the same appearance without externally hosted images.

| Timeline provider | Source path under `packages/static-svg/icons/` |
| --- | --- |
| OpenAI | `openai.svg` |
| Anthropic | `anthropic.svg` |
| Google DeepMind | `deepmind.svg` |
| xAI | `xai.svg` |
| Meta | `meta-color.svg` |
| Mistral | `mistral-color.svg` |
| DeepSeek | `deepseek-color.svg` |
| Microsoft AI / MAI | `microsoft-color.svg` |
| Moonshot AI / Kimi | `moonshot.svg` |
| Z.ai | `zai.svg` |

The SVGs carry source-defined geometry and brand colors, with white current-color fills for monochrome marks. Trademarks and brand identities are owned by their respective companies; display does not imply sponsorship or endorsement. MIT notice is reproduced in `assets/js/LICENSE-lobehub.txt`.

Logos are enabled starting with **graphic v2.5.0**. Earlier archives are rendered without the new logos and remain byte-for-byte unchanged.
