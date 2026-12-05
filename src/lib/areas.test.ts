import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import { DIVISIONS, distanceKm, districtById, fullName, nearestUnion, placeOf, unionById, upazilaById, upazilaOf } from '@/lib/areas'
import frozen from '@/lib/geo/ids-2026-11.json'

const districts = DIVISIONS.flatMap((v) => v.districts)
const upazilas = districts.flatMap((d) => d.upazilas)
const unions = upazilas.flatMap((u) => u.unions)

describe('areas', () => {
  it('covers all 64 districts in 8 divisions, the potato divisions first', () => {
    const count = (v: string) => DIVISIONS.find((d) => d.id === v)!.districts.length
    assert.deepEqual(
      DIVISIONS.map((v) => v.id),
      ['rangpur', 'rajshahi', 'dhaka', 'mymensingh', 'sylhet', 'chattogram', 'khulna', 'barishal'],
    )
    assert.deepEqual(
      [count('rangpur'), count('rajshahi'), count('dhaka'), count('mymensingh'), count('sylhet'), count('chattogram'), count('khulna'), count('barishal')],
      [8, 8, 13, 4, 4, 11, 10, 6],
    )
    assert.equal(districts.length, 64)
    // A rebuild that loses a place fails here, not silently on a farmer's phone.
    assert.equal(upazilas.length, 495)
    assert.equal(unions.length, 4815)
    for (const d of districts) assert.ok(d.upazilas.length > 0, d.id)
  })

  // Cookies, saved cases, SMS alerts and phones store these ids; a rebuild must keep each one, and its name.
  it('keeps every id from before the 64 districts, with the same Bengali name', () => {
    for (const [id, nameBn] of Object.entries(frozen.divisions)) assert.equal(DIVISIONS.find((v) => v.id === id)?.nameBn, nameBn, id)
    for (const [id, nameBn] of Object.entries(frozen.districts)) assert.equal(districtById(id)?.nameBn, nameBn, id)
    for (const [id, nameBn] of Object.entries(frozen.upazilas)) assert.equal(upazilaById(id)?.nameBn, nameBn, id)
    for (const [id, nameBn] of Object.entries(frozen.unions)) assert.equal(unionById(id)?.nameBn, nameBn, id)
    assert.equal(Object.keys(frozen.unions).length, 1248)
  })

  it('gives every place a unique id and a Bengali name', () => {
    const all = [...districts, ...upazilas, ...unions]
    assert.equal(new Set(all.map((x) => x.id)).size, all.length)
    // Sources write directions and initials as «আখাউড়া (দঃ)» and «বি. কে. নগর»; Bengali spelling also uses ZWJ and ZWNJ.
    for (const x of all) assert.match(x.nameBn, /^[ঀ-৿][ঀ-৿\u200C\u200D\s().,-]*$/, x.id)
  })

  it('puts every union and upazila inside Bangladesh', () => {
    for (const x of [...upazilas, ...unions]) {
      assert.ok(x.lat > 20.5 && x.lat < 26.7 && x.lon > 88 && x.lon < 92.7, x.id)
    }
  })

  it('keeps the two Shibganj upazilas apart', () => {
    assert.equal(districtById(upazilaById('bogura-shibganj')!.districtId)!.nameBn, 'বগুড়া')
    assert.equal(districtById(upazilaById('chapainawabganj-shibganj')!.districtId)!.nameBn, 'চাঁপাইনবাবগঞ্জ')
  })

  it('still knows the old bare Shibganj union ids', () => {
    assert.equal(unionById('kichak')?.id, 'bogura-shibganj.kichak')
    assert.equal(unionById('shibganj-pourashava')?.nameBn, 'শিবগঞ্জ পৌরসভা')
    assert.equal(unionById('atlantis'), undefined)
    assert.equal(unionById('bogura-shibganj.atlantis'), undefined)
  })

  it('names a place by union and upazila, and in full for the officer', () => {
    const kichak = unionById('kichak')!
    assert.equal(placeOf(kichak).name, 'কিচক, শিবগঞ্জ')
    assert.equal(fullName(kichak), 'কিচক, শিবগঞ্জ, বগুড়া')
    assert.equal(placeOf(null).upazila.id, 'bogura-shibganj')
  })

  it('has a map for every upazila, with the same unions', () => {
    const index = readFileSync('src/lib/geo/shapes/index.ts', 'utf8')
    for (const u of upazilas) {
      const path = `src/lib/geo/shapes/${u.id}.json`
      assert.ok(existsSync(path) && index.includes(`'${u.id}'`), u.id)
      const shapes = JSON.parse(readFileSync(path, 'utf8')) as { unions: { id: string }[] }
      assert.deepEqual(shapes.unions.map((s) => s.id).sort(), u.unions.map((x) => x.id).sort(), u.id)
    }
  })

  describe('nearestUnion', () => {
    it("returns the union itself at its own centre", () => {
      for (const x of unions) assert.equal(nearestUnion(x.lat, x.lon)?.id, x.id)
    })

    it('finds a union across the country', () => {
      const districtAt = (lat: number, lon: number) => {
        const u = nearestUnion(lat, lon)
        return u ? upazilaOf(u).districtId : null
      }
      assert.equal(districtAt(24.8949, 91.8687), 'sylhet') // Sylhet city
      assert.equal(nearestUnion(22.701, 90.3535)?.upazilaId, 'barishal-sadar-kotwali') // Barishal city
      assert.equal(nearestUnion(22.81, 89.42)?.upazilaId, 'khulna-dumuria')
      assert.equal(nearestUnion(23.8583, 90.2667)?.upazilaId, 'dhaka-savar')
    })

    it('keeps the two Shibganj upazilas apart', () => {
      for (const id of ['bogura-shibganj', 'chapainawabganj-shibganj']) {
        const u = upazilaById(id)!
        assert.equal(nearestUnion(u.lat, u.lon)?.upazilaId, id)
      }
    })

    it('returns null outside Bangladesh', () => {
      assert.equal(nearestUnion(22.5726, 88.3639), null) // Kolkata
      assert.equal(nearestUnion(20.0, 90.5), null) // the Bay of Bengal
      assert.equal(nearestUnion(Number.NaN, 89.4), null)
    })

    it('finds a union a little way from a centre, and none past maxKm', () => {
      const x = unionById('bogura-shibganj.kichak')!
      assert.equal(nearestUnion(x.lat + 0.005, x.lon)?.upazilaId, 'bogura-shibganj')
      assert.equal(nearestUnion(x.lat + 0.005, x.lon, 0.1), null)
    })

    it('measures distance in km', () => {
      // One degree of latitude is about 111 km.
      assert.ok(Math.abs(distanceKm(24, 89, 25, 89) - 111.2) < 0.5)
    })
  })
})
