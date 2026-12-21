// Sample leaves for showcase mode (src/lib/showcase.ts): real images from the training notebook's
// parity sets (src/lib/diagnosis/__fixtures__/parity*/), served from public/samples/. Which split each
// came from (and whether the "other" class saw viruses) isn't confirmed from notebook 04 yet, so the
// labels claim only that they're from the model's dataset. They go through
// the real model and the normal result screens, never the ?mock path, and the result says it came
// from a sample. `fixture` ties each to its notebook output, so a test checks the app still agrees.
import type { CropId } from '@/lib/crops'

export type SampleLeaf = {
  id: string
  crop: CropId
  src: string
  fixture: string
  // What the leaf really is, shown on the button before the model looks.
  truthBn: string
  truthEn: string
}

export const SAMPLE_LEAVES: SampleLeaf[] = [
  { id: 'potato-healthy', crop: 'potato', src: '/samples/potato/healthy.jpg', fixture: 'healthy_0.jpg', truthBn: 'সুস্থ পাতা', truthEn: 'Healthy' },
  { id: 'potato-late-blight', crop: 'potato', src: '/samples/potato/late_blight.jpg', fixture: 'late_blight_0.jpg', truthBn: 'নাবি ধসা', truthEn: 'Late blight' },
  // A virus, not one of the model's three diseases, so it should say "unknown".
  { id: 'potato-unseen-virus', crop: 'potato', src: '/samples/potato/unseen_virus.jpg', fixture: 'unseen_disease_3.jpg', truthBn: 'অন্য রোগ (ভাইরাস)', truthEn: 'Virus (not one of its three diseases)' },
  // Two only: the other healthy leaves are too dark for the camera check, and the unseen verticillium
  // samples are cut-outs on white, most of which the model calls phomopsis (6 of 160 came out unknown).
  { id: 'brinjal-healthy', crop: 'brinjal', src: '/samples/brinjal/healthy.jpg', fixture: 'healthy_2.jpg', truthBn: 'সুস্থ পাতা', truthEn: 'Healthy' },
  { id: 'brinjal-phomopsis', crop: 'brinjal', src: '/samples/brinjal/phomopsis_fruit.jpg', fixture: 'disease_2.jpg', truthBn: 'ফোমপসিস ব্লাইট (ফল)', truthEn: 'Phomopsis blight (fruit)' },
  // A field photo; grey leaf spot, which the model is sure of but whose spots are not clearly the
  // narrow boxes the question asks about; and the chlorotic mottle virus, which no class covers.
  { id: 'maize-healthy', crop: 'maize', src: '/samples/maize/healthy.jpg', fixture: 'healthy_1.jpg', truthBn: 'সুস্থ পাতা', truthEn: 'Healthy' },
  { id: 'maize-gray-leaf-spot', crop: 'maize', src: '/samples/maize/gray_leaf_spot.jpg', fixture: 'disease_3.jpg', truthBn: 'পাতার ধূসর দাগ', truthEn: 'Grey leaf spot' },
  // Leaves laid on white, like every mango training photo. Sooty mould is unseen: 85% of it came out
  // «চিনি না», but its p_other is no better than chance, so this sample is luckier than most.
  { id: 'mango-healthy', crop: 'mango', src: '/samples/mango/healthy.jpg', fixture: 'healthy_1.jpg', truthBn: 'সুস্থ পাতা', truthEn: 'Healthy' },
  { id: 'mango-anthracnose', crop: 'mango', src: '/samples/mango/anthracnose.jpg', fixture: 'disease_3.jpg', truthBn: 'অ্যানথ্রাকনোজ', truthEn: 'Anthracnose' },
  { id: 'mango-unseen-sooty-mould', crop: 'mango', src: '/samples/mango/unseen_sooty_mould.jpg', fixture: 'unseen_disease_3.jpg', truthBn: 'অন্য রোগ (শুটি মোল্ড)', truthEn: 'Sooty mould (not one of its five)' },
  { id: 'maize-unseen-virus', crop: 'maize', src: '/samples/maize/unseen_virus.jpg', fixture: 'unseen_disease_1.jpg', truthBn: 'অন্য রোগ (ভাইরাস)', truthEn: 'Virus (not one of its five)' },
]

export const samplesFor = (crop: CropId): SampleLeaf[] => SAMPLE_LEAVES.filter((s) => s.crop === crop)
export const sampleById = (id: string | undefined): SampleLeaf | undefined => SAMPLE_LEAVES.find((s) => s.id === id)

export const SAMPLE_BUTTON = 'নমুনা ছবি দিয়ে দেখুন / Try a sample leaf'
export const SAMPLE_NOTE = 'মডেলের ডেটাসেটের ছবি · image from the model’s dataset'
