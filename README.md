# Alireza Yazdi LM

Persian chat assistant by Alireza Pourhossein Yazdi. Flat, static, runs fully in the browser.

- Neuro-symbolic logic (`neurosym.js`): a small neural word tagger turns Persian sentences into facts and rules; a forward-chaining engine (modus ponens / tollens, negation, contradiction, open world) answers with a proof. The tagger is trained on synthetic sentences only, separately from the language model; check the shown parse for free-form wording
- Rule-based math and comparison logic, teachable memory, formula tools with acceptance tests
- Knowledge extracted from THE AI ATLAS v3 (190 entries, `atlas-data.js`)
- Template-based interactive story mode
- In-browser inference for Yazdi LM (`llm-worker.js`, int8 + byte-level BPE)
- Bundled model `alireza-yazdi-mini`: 4.3M params, 4 layers, trained from scratch on atlas Q&A + chat pairs.
  On 60 sampled atlas questions in a phrasing held out of training: 58/60 without a source, 60/60 with the source in the prompt
  (greedy decoding, match = character similarity > 0.8). The facts themselves were in the training set;
  this measures robustness to phrasing, not general knowledge.

Run: GitHub Pages, all files in the repo root. Test: `node test.js`
