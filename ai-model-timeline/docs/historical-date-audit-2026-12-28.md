# Historical date audit — December 28, 2026

Scope: all 63 records that previously had month-only release dates in v2.10.1; first-party announcements, official release notes, or provider-maintained repositories and dated weight publications. Original IDs, account availability evidence and access classes are preserved. No day is inferred from a model version string. Where the verified date is a model announcement rather than confirmed access, the distinction is explicit. Sources were checked during this audit; this is not an exhaustive re-verification of every day-dated record or every possible model.

**Result:** 63 of 63 records assigned a first-party-supported day; 5 cross-month/year corrections. 10 newly documented initial preview/beta releases. All 250 existing models and 18 milestones retained.

| ID | Provider | Model | Previous | Verified date | First-party evidence | Date basis / qualification |
|---|---|---|---|---|---|---|
| m026 | Anthropic | Claude 3 Opus | 2024-03 | 2024-03-04 | [Source](https://www.anthropic.com/news/claude-3-family) | Dated provider launch/announcement. |
| m143 | Anthropic | Claude 3 Haiku | 2024-03 | 2024-03-13 | [Source](https://www.anthropic.com/news/claude-3-haiku) | March 4 family announcement preceded independent availability March 13. |
| m027 | Anthropic | Claude 3.5 Sonnet | 2024-06 | 2024-06-20 | [Source](https://platform.claude.com/docs/en/release-notes/overview#june-20-2024) | API release notes explicitly confirm June 20; the current news page displays June 21, 2024: https://www.anthropic.com/news/claude-3-5-sonnet |
| m028 | Anthropic | Claude 3.7 Sonnet | 2025-02 | 2025-02-24 | [Source](https://www.anthropic.com/news/claude-3-7-sonnet) | Dated provider launch/announcement. |
| m029 | Anthropic | Claude Opus 4 | 2025-05 | 2025-05-22 | [Source](https://www.anthropic.com/news/claude-4) | Dated provider launch/announcement. |
| m030 | Anthropic | Claude Sonnet 4 | 2025-05 | 2025-05-22 | [Source](https://www.anthropic.com/news/claude-4) | Dated provider launch/announcement. |
| m031 | Anthropic | Claude Opus 4.1 | 2025-08 | 2025-08-05 | [Source](https://www.anthropic.com/news/claude-opus-4-1) | Dated provider launch/announcement. |
| m032 | Anthropic | Claude Sonnet 4.5 | 2025-09 | 2025-09-29 | [Source](https://www.anthropic.com/news/claude-sonnet-4-5) | Dated provider launch/announcement. |
| m033 | Anthropic | Claude Haiku 4.5 | 2025-10 | 2025-10-15 | [Source](https://www.anthropic.com/news/claude-haiku-4-5) | Dated provider launch/announcement. |
| m034 | Anthropic | Claude Opus 4.5 | 2025-11 | 2025-11-24 | [Source](https://www.anthropic.com/news/claude-opus-4-5) | Dated provider launch/announcement. |
| m035 | Anthropic | Claude Opus 4.6 | 2026-02 | 2026-02-05 | [Source](https://www.anthropic.com/news/claude-opus-4-6) | Dated provider launch/announcement. |
| m036 | Anthropic | Claude Sonnet 4.6 | 2026-02 | 2026-02-17 | [Source](https://www.anthropic.com/news/claude-sonnet-4-6) | Dated provider launch/announcement. |
| m037 | Anthropic | Claude Opus 4.7 | 2026-04 | 2026-04-16 | [Source](https://www.anthropic.com/news/claude-opus-4-7) | Dated provider launch/announcement. |
| m038 | Anthropic | Claude Opus 4.8 | 2026-05 | 2026-05-28 | [Source](https://www.anthropic.com/news/claude-opus-4-8) | Dated provider launch/announcement. |
| m039 | Anthropic | Claude Fable/Mythos 5 | 2026-06 | 2026-06-09 | [Source](https://www.anthropic.com/news/claude-fable-5-mythos-5) | Shared underlying model; Fable general access and Mythos vetted access. June 12 suspension and July 1 redeployment do not replace the initial launch. |
| m041 | Anthropic | Claude Opus 5 | 2026-07 | 2026-07-24 | [Source](https://www.anthropic.com/news/claude-opus-5) | Dated provider launch/announcement. |
| m042 | Anthropic | Claude Fable/Mythos 5.1 | 2026-09 | 2026-09-01 | [Source](https://www.anthropic.com/claude/mythos) | Mythos 5.1 restricted release was announced September 1; Fable 5.1 general availability and confirmation of the shared underlying model followed September 15: https://www.anthropic.com/claude-fable-and-mythos-5-1 |
| m092 | DeepSeek | DeepSeek LLM | 2024-01 | 2023-11-29 | [Source](https://huggingface.co/deepseek-ai/deepseek-llm-67b-chat/commits/main) | Provider weight upload and model README dated November 29, 2023; January 2024 paper date is not the original public model publication. 7B Chat history corroborates the date: https://huggingface.co/deepseek-ai/deepseek-llm-7b-chat/commits/main |
| m093 | DeepSeek | DeepSeek V2 | 2024-05 | 2024-05-06 | [Source](https://github.com/deepseek-ai/DeepSeek-V2) | Dated provider launch/announcement. |
| m094 | DeepSeek | DeepSeek V3 | 2024-12 | 2024-12-26 | [Source](https://api-docs.deepseek.com/news/news1226/) | Dated provider launch/announcement. |
| m095 | DeepSeek | DeepSeek R1 | 2025-01 | 2025-01-20 | [Source](https://api-docs.deepseek.com/news/news250120/) | Dated provider launch/announcement. |
| m188 | DeepSeek | DeepSeek R1-Zero | 2025-01 | 2025-01-20 | [Source](https://huggingface.co/deepseek-ai/DeepSeek-R1-Zero/commits/main) | Provider weight uploads and release commit dated January 20; research variant distinct from the tuned R1. |
| m096 | DeepSeek | DeepSeek V3.1 | 2025-08 | 2025-08-21 | [Source](https://api-docs.deepseek.com/news/news250821/) | Dated provider launch/announcement. |
| m047 | Google DeepMind | Gemini 1.0 Ultra | 2023-12 | 2024-02-08 | [Source](https://blog.google/innovation-and-ai/technology/ai/google-gemini-update-sundar-pichai-2024/) | December 6, 2023 family announcement preceded Ultra 1.0 public product access in Gemini Advanced on February 8, 2024; developer access followed February 15. Original announcement: https://blog.google/innovation-and-ai/technology/ai/google-gemini-ai/ |
| m048 | Google DeepMind | Gemini 1.5 Pro | 2024-02 | 2024-02-15 | [Source](https://blog.google/innovation-and-ai/products/google-gemini-next-generation-model-february-2024/) | Initial limited preview for selected developers and enterprise customers; public preview followed in May. |
| m049 | Google DeepMind | Gemini 1.5 Flash | 2024-05 | 2024-05-14 | [Source](https://blog.google/innovation-and-ai/products/google-gemini-update-flash-ai-assistant-io-2024/) | Dated provider launch/announcement. |
| m050 | Google DeepMind | Gemini 2.0 | 2024-12 | 2024-12-11 | [Source](https://blog.google/innovation-and-ai/models-and-research/google-deepmind/google-gemini-ai-update-december-2024/) | Family launch; initial specific model was Gemini 2.0 Flash experimental. Existing generic family record retained pending separate identity/deduplication review. |
| m051 | Google DeepMind | Gemini 2.5 Pro | 2025-03 | 2025-03-25 | [Source](https://blog.google/innovation-and-ai/models-and-research/google-deepmind/gemini-model-thinking-updates-march-2025/) | Initial release was 2.5 Pro Experimental; public API preview April 4 and stable GA June 17. |
| m052 | Google DeepMind | Gemini 3 Pro | 2025-11 | 2025-11-18 | [Source](https://blog.google/innovation-and-ai/technology/developers-tools/gemini-3-developers/) | Dated provider launch/announcement. |
| m053 | Google DeepMind | Gemini 3.6 Flash | 2026-07 | 2026-07-21 | [Source](https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-3-6-flash-3-5-flash-lite-3-5-flash-cyber/) | Dated provider launch/announcement. |
| m054 | Google DeepMind | Gemini 3.7 Flash | 2026-08 | 2026-08-13 | [Source](https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-3-7-flash/) | Dated provider launch/announcement. |
| m070 | Meta | Llama 3.1 405B | 2024-07 | 2024-07-23 | [Source](https://ai.meta.com/blog/meta-llama-3-1/) | Dated provider launch/announcement. |
| m071 | Meta | Llama 4 | 2025-04 | 2025-04-05 | [Source](https://ai.meta.com/blog/llama-4-multimodal-intelligence/) | Llama 4 family announcement includes Scout and Maverick. Existing generic family record retained pending separate identity/deduplication review. |
| m103 | Microsoft AI / MAI | MAI Voice 2 | 2026-09 | 2026-06-02 | [Source](https://microsoft.ai/news/mai-voice-2/) | Original launch and Foundry availability, not a later integration. |
| m104 | Microsoft AI / MAI | MAI Transcribe 2 | 2026-10 | 2026-09-03 | [Source](https://microsoft.ai/news/mai-transcribe-2-is-the-fastest-most-accurate-and-cheapest-speech-recognition-model-in-the-world/) | Original launch, predating the October streaming variant. |
| m079 | Mistral | Mistral 7B | 2023-09 | 2023-09-27 | [Source](https://mistral.ai/news/announcing-mistral-7b/) | Dated provider launch/announcement. |
| m080 | Mistral | Mixtral 8x7B | 2023-12 | 2023-12-11 | [Source](https://mistral.ai/news/mixtral-of-experts/) | Dated first-party launch article; no earlier distribution date asserted. |
| m081 | Mistral | Mistral Large | 2024-02 | 2024-02-26 | [Source](https://mistral.ai/news/mistral-large/) | Dated provider launch/announcement. |
| m082 | Mistral | Mistral NeMo | 2024-07 | 2024-07-18 | [Source](https://mistral.ai/news/mistral-nemo/) | Dated provider launch/announcement. |
| m083 | Mistral | Mistral Large 2 | 2024-07 | 2024-07-24 | [Source](https://mistral.ai/news/mistral-large-2407/) | Dated provider launch/announcement. |
| m084 | Mistral | Mistral Small 3 | 2025-01 | 2025-01-30 | [Source](https://mistral.ai/news/mistral-small-3/) | Dated provider launch/announcement. |
| m085 | Mistral | Mistral Small 3.1 | 2025-03 | 2025-03-17 | [Source](https://mistral.ai/news/mistral-small-3-1/) | Dated provider launch/announcement. |
| m192 | Moonshot AI / Kimi | Kimi-VL-A3B-Instruct | 2025-04 | 2025-04-09 | [Source](https://huggingface.co/moonshotai/Kimi-VL-A3B-Instruct/commits/main) | Provider repository initial commit and upload dated April 9. |
| m193 | Moonshot AI / Kimi | Kimi-Audio-7B | 2025-05 | 2025-04-27 | [Source](https://github.com/MoonshotAI/Kimi-Audio) | Pretrained 7B weights released April 27; Instruct weights released April 25. May 29 finetuning example was later. |
| m194 | Moonshot AI / Kimi | Kimi-Dev-72B | 2025-06 | 2025-06-17 | [Source](https://huggingface.co/moonshotai/Kimi-Dev-72B/commits/main) | Provider model upload/initial commit dated June 17. |
| m001 | OpenAI | GPT-4 | 2023-03 | 2023-03-14 | [Source](https://openai.com/index/gpt-4-research/) | Dated provider launch/announcement. |
| m002 | OpenAI | GPT-4o | 2024-05 | 2024-05-13 | [Source](https://openai.com/index/hello-gpt-4o/) | Dated provider launch/announcement. |
| m003 | OpenAI | o1 preview | 2024-09 | 2024-09-12 | [Source](https://openai.com/index/introducing-openai-o1-preview/) | Dated provider launch/announcement. |
| m004 | OpenAI | o1 | 2024-12 | 2024-12-05 | [Source](https://openai.com/index/introducing-chatgpt-pro/) | First non-preview o1 in ChatGPT; later API rollout is not the original release. |
| m005 | OpenAI | GPT-4.5 | 2025-02 | 2025-02-27 | [Source](https://openai.com/index/introducing-gpt-4-5/) | Dated provider launch/announcement. |
| m006 | OpenAI | GPT-4.1 | 2025-04 | 2025-04-14 | [Source](https://openai.com/index/gpt-4-1/) | Dated provider launch/announcement. |
| m007 | OpenAI | o3 | 2025-04 | 2025-04-16 | [Source](https://openai.com/index/introducing-o3-and-o4-mini/) | Dated provider launch/announcement. |
| m135 | OpenAI | GPT-Image-1 | 2025-04 | 2025-04-23 | [Source](https://openai.com/index/image-generation-api/) | First documented named gpt-image-1 API release; the underlying ChatGPT 4o image-generation feature launched in March. |
| m008 | OpenAI | GPT-5 | 2025-08 | 2025-08-07 | [Source](https://openai.com/index/introducing-gpt-5/) | Dated provider launch/announcement. |
| m009 | OpenAI | GPT-5.1 | 2025-11 | 2025-11-12 | [Source](https://openai.com/index/gpt-5-1/) | Dated provider launch/announcement. |
| m010 | OpenAI | GPT-5.2 | 2025-12 | 2025-12-11 | [Source](https://openai.com/index/introducing-gpt-5-2/) | Dated provider launch/announcement. |
| m153 | xAI | Grok-1.5 | 2024-03 | 2024-03-28 | [Source](https://x.ai/news/grok-1.5) | Dated model announcement; provider said rollout to testers and existing Grok users would follow. Exact first access day not established. |
| m063 | xAI | Grok 2 | 2024-08 | 2024-08-13 | [Source](https://x.ai/news/grok-2) | Dated provider launch/announcement. |
| m064 | xAI | Grok 3 | 2025-02 | 2025-02-19 | [Source](https://x.ai/news/grok-3) | Dated provider beta announcement; not a later API availability date. |
| m065 | xAI | Grok 4 | 2025-07 | 2025-07-09 | [Source](https://x.ai/news/grok-4) | Dated provider launch/announcement. |
| m066 | xAI | Grok 4.1 | 2025-11 | 2025-11-17 | [Source](https://x.ai/news/grok-4-1) | Dated provider launch/announcement. |
| m067 | xAI | Grok 4.5 | 2026-07 | 2026-07-16 | [Source](https://x.ai/news/grok-4-5) | Dated provider launch/announcement. |
| m068 | xAI | Grok 4.6 | 2026-08 | 2026-08-12 | [Source](https://x.ai/news/grok-4-6) | Dated provider launch/announcement. |

## Preview-stage metadata

Newly documented initial preview/beta records: GPT-4.5, Gemini 1.5 Pro, Gemini 1.5 Flash, Gemini 2.5 Pro, Gemini 3 Pro, Grok 2, Grok 3, Gemini 2.0 Flash, Grok-2 mini, Grok-3 mini. Preview is historical, not current access.

## Follow-up scope, not silent omissions

- Review generic Gemini 2.0 and Llama 4 family records against their already-counted variants before altering IDs or historical totals. Both are family announcements, not independently confirmed trained models. Also review Fable/Mythos 5.2 naming consistently with the earlier shared-model records. No records removed in this date-and-renderer patch.
- Additional historical discovery leads encountered while checking sources: Gemini 3.5 Flash-Lite and Gemini 3.5 Flash Cyber ([Google release](https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-3-6-flash-3-5-flash-lite-3-5-flash-cyber/)); MAI Transcribe 2 Streaming, MAI Voice 2.1 and MAI Voice 2.1 Flash ([Microsoft](https://microsoft.ai/news/our-first-streaming-transcription-model/)); Kimi-Audio-7B-Instruct ([Moonshot](https://github.com/MoonshotAI/Kimi-Audio)). Verify precise availability/classification and aliases before adding in a separate inventory release. Also see DeepSeek-V2-Lite in the provider repository.
- The original 250-model inventory is not claimed exhaustive. Audit remaining broad provider-catalog citations independently, including rows with existing day precision.
