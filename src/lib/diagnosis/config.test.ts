import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { parseConfig, staleModels } from '@/lib/diagnosis/config'
import { rawConfig, realConfig } from '@/lib/diagnosis/__fixtures__'

describe('parseConfig', () => {
  it('reads the exported config', () => {
    const raw = rawConfig()
    assert.deepEqual(realConfig.classes, raw.classes)
    assert.deepEqual(realConfig.diseases, (raw.classes as string[]).slice(0, -1))
    assert.equal(realConfig.temperature, raw.temperature)
    assert.equal(realConfig.qhat, raw.conformal_qhat)
    assert.deepEqual(realConfig.ood, raw.ood)
    assert.equal(realConfig.modelFile, raw.model_file)
    for (const id of realConfig.classes) assert.ok(realConfig.labelsBn[id], id)
  })

  const broken: [string, (c: Record<string, unknown>) => void][] = [
    ['missing classes', (c) => delete c.classes],
    ['duplicate classes', (c) => (c.classes = ['a', 'a'])],
    ['a class without a Bengali label', (c) => (c.labels_bn = {})],
    ['an unknown OOD method', (c) => (c.ood = { method: 'knn', threshold: 0 })],
    ['a non-numeric threshold', (c) => (c.ood = { method: 'p_other', threshold: '0.9' })],
    ['a zero temperature', (c) => (c.temperature = 0)],
    ['qhat outside 0–1', (c) => (c.conformal_qhat = 1.5)],
    ['mean with 2 values', (c) => ((c.preprocess as Record<string, unknown>).mean = [0.5, 0.5])],
    ['NHWC layout', (c) => ((c.preprocess as Record<string, unknown>).layout = 'NHWC')],
    ['a crop larger than the resize', (c) => ((c.preprocess as Record<string, unknown>).center_crop = 300)],
  ]
  for (const [name, breakIt] of broken) {
    it(`rejects ${name}`, () => {
      const c = rawConfig()
      breakIt(c)
      assert.throws(() => parseConfig(c), /Invalid diagnosis config/)
    })
  }
})

describe('staleModels', () => {
  const ORIGIN = 'https://sobujbidhi.example'
  const cached = [
    `${ORIGIN}/model/crop_guardian_config.json`,
    `${ORIGIN}/model/crop_guardian_v2.onnx`,
    `${ORIGIN}/model/crop_guardian_v2_fp16w.onnx`,
    `${ORIGIN}/model/paddy/crop_guardian_paddy_config.json`,
    `${ORIGIN}/model/paddy/crop_guardian_paddy_v1.onnx`,
    `${ORIGIN}/model/paddy/crop_guardian_paddy_v1_fp16w.onnx`,
    `${ORIGIN}/ort/1.30.0/ort-wasm-simd-threaded.wasm`,
  ]

  it("drops the crop's replaced model and keeps the one the config names", () => {
    assert.deepEqual(staleModels(cached, `${ORIGIN}/model/crop_guardian_v2_fp16w.onnx`), [`${ORIGIN}/model/crop_guardian_v2.onnx`])
    assert.deepEqual(staleModels(cached, `${ORIGIN}/model/paddy/crop_guardian_paddy_v1_fp16w.onnx`), [`${ORIGIN}/model/paddy/crop_guardian_paddy_v1.onnx`])
  })

  // /model/ is the parent of /model/paddy/: loading potato must not drop paddy's model, or the reverse.
  it("leaves another crop's folder alone, even a subfolder", () => {
    for (const u of staleModels(cached, `${ORIGIN}/model/crop_guardian_v2_fp16w.onnx`)) assert.ok(!u.includes('/paddy/'), u)
    for (const u of staleModels(cached, `${ORIGIN}/model/paddy/crop_guardian_paddy_v1_fp16w.onnx`)) assert.ok(u.includes('/paddy/'), u)
  })

  it('never drops a config or the runtime, and needs nothing when the model is current', () => {
    assert.deepEqual(staleModels([`${ORIGIN}/model/crop_guardian_config.json`, `${ORIGIN}/ort/1.30.0/ort-wasm-simd-threaded.wasm`], `${ORIGIN}/model/x.onnx`), [])
    assert.deepEqual(staleModels([`${ORIGIN}/model/crop_guardian_v2_fp16w.onnx`], `${ORIGIN}/model/crop_guardian_v2_fp16w.onnx`), [])
  })

  it('compares paths, so a relative model URL matches its cached absolute one', () => {
    assert.deepEqual(staleModels(cached.slice(1, 3), '/model/crop_guardian_v2_fp16w.onnx'), [`${ORIGIN}/model/crop_guardian_v2.onnx`])
  })
})
