// Written by scripts/audio-script.ts --write from the files in public/audio/. Don't edit it by hand, but for
// VOICE: a new voice records into a new folder, so no phone plays an old clip from its cache.
// `everywhere`: said for every crop between the camera and the result, so it is kept on the phone with any
// crop's model. A crop's own lines are kept with its model. `other`: Home, the assistant and the guides.
import type { CropId } from '@/lib/crops'

export const VOICE = 'v1'

export const RECORDED_IDS: Record<CropId | 'everywhere' | 'other', string> = {
  everywhere: '',
  potato: '',
  paddy: '',
  brinjal: '',
  maize: '',
  mango: '',
  other: '',
}
