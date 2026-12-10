/* global btoa atob */
import * as encoding from 'lib0/dist/encoding.cjs'
import * as decoding from 'lib0/dist/decoding.cjs'
import { parse as parseYaml } from 'yaml'

const reverseObject = (object) => (
  Object.keys(object).reduce((res, key) => { res[object[key]] = key; return res }, {})
)

const partTitleMap = {
  Warmup: 1,
  Activity: 2,
  Fast: 3,
  Recover: 4,
  Rest: 5,
  Cooldown: 6,
  Ski: 7,
  Run: 8,
  Skate: 9,
  Walk: 10
}
const layoutMap = {
  1: 1,
  '2+1': 2,
  '2+2': 3,
  '2+3': 4,
  '3+3': 5,
  '1+1': 6,
  '1+2': 7,
  '1+1+1': 8,
  '1+2+1': 9,
  '1+2+2': 10,
  '2+2+2': 11,
  '1L+1': 12,
  '1L+2': 13,
  '1L+3': 14,
  '1+1+2': 15,
  '2+2+1': 16
}
const valueGoalTypeMap = {
  duration: 1,
  distance: 2,
  distanceTest: 3,
  paceCurrent: 4,
  paceTest: 5,
  paceTest2: 6,
  paceAverageDuration: 7,
  bpm: 8,
  bpmAverageDuration: 9,
  intervalLeft: 10,
  durationInterval: 11,
  distanceInterval: 12,
  desiredAccuracy: 13,
  pace: 14, // used for target type
  paceSplits: 15,
  smartDistance: 16,
  smartDuration: 17,
  speedCurrent: 18,
  speedAverageDuration: 19,
  totalActiveEnergyBurned: 20,
  activeEnergyBurnedInterval: 21,
  totalEnergyBurned: 22,
  energyBurnedInterval: 23,
  runningPower: 24,
  runningVerticalOscillation: 25,
  runningGroundContactTime: 26,
  rpe: 27,
  speed: 28,
  cyclingPower: 29,
  pacePer100Current: 30,
  pacePer100AverageDuration: 31,
  laps: 32,
  lapsInterval: 33,
  smartLaps: 34,
  paceInterval: 35,
  pacePer100Interval: 36,
  speedInterval: 37,
  pacePerKmMiSegment: 38,
  speedPerKmMiSegment: 39,
  bpmAverageInterval: 40,
  bpmAverageKmMiSegment: 41,
  bpmZone: 42,
  cyclingCadence: 43,
  runningCadence: 44,
  powerTotalRSS: 45,
  powerAverageDuration: 46,
  powerAverage3s: 47,
  powerAverage10s: 48,
  powerAverageInterval: 49,
  powerMaxDuration: 50,
  power: 51,
  runningStrideLength: 52,
  runningStrideLengthAverageDuration: 53,
  runningStrideLengthAverageInterval: 54,
  dfaAlpha1: 55,
  coreBodyTemperature: 56,
  skinTemperature: 57,
  heatStrainIndex: 58,
  powerPercentageCP: 59,
  powerAverageDurationPercentageCP: 60,
  powerAverage3sPercentageCP: 61,
  powerAverage10sPercentageCP: 62,
  powerAverageIntervalPercentageCP: 63,
  powerToHeartRateRatio: 64,
  powerToHeartRateRatioAverageDuration: 65,
  powerToHeartRateRatioAverageInterval: 66,
  breathingRate: 67,
  tidalVolume: 68,
  minuteVentilation: 69,
  minuteVentilationAverage60s: 70,
  inhaleExhaleRatio: 71,
  workoutNotes: 72,
  ve: 73, // used for target type
  map: 74,
  minuteVentilationAverage5s: 75
}

const partTitleMapReverse = reverseObject(partTitleMap)
const layoutMapReverse = reverseObject(layoutMap)
const valueGoalTypeMapReverse = reverseObject(valueGoalTypeMap)

function getBit (number, bitPosition) {
  return (number & (1 << bitPosition)) === 0 ? 0 : 1
}

function updateBit (number, bitPosition, bitValue) {
  const bitValueNormalized = bitValue ? 1 : 0
  const clearMask = ~(1 << bitPosition)
  return (number & clearMask) | (bitValueNormalized << bitPosition)
}

function encodePart (part, encoder) {
  // Set flags for nil values
  let flagsA = 0
  let flagsB = 0

  flagsA = updateBit(flagsA, 0, part.title != null)
  flagsA = updateBit(flagsA, 1, part.layout != null)
  flagsA = updateBit(flagsA, 2, part.layoutValues != null && part.layoutValues.length > 0)
  flagsA = updateBit(flagsA, 3, part.goalType != null)
  flagsA = updateBit(flagsA, 4, part.goalValue != null)
  flagsA = updateBit(flagsA, 5, part.goalIsVariable === true)
  flagsA = updateBit(flagsA, 6, part.targetType != null)
  flagsA = updateBit(flagsA, 7, part.targetMin != null)

  flagsB = updateBit(flagsB, 0, part.targetMax != null)
  flagsB = updateBit(flagsB, 1, part.repeats != null && part.repeats > 0)
  flagsB = updateBit(flagsB, 2, part.repeatParts != null && part.repeatParts.length > 0)
  flagsB = updateBit(flagsB, 3, part.goalTypeVariation != null)

  encoding.writeUint8(encoder, flagsA)
  encoding.writeUint8(encoder, flagsB)

  // Use part title map, or custom title
  if (part.title != null) {
    const titleIndex = partTitleMap[part.title]
    if (titleIndex) {
      encoding.writeUint8(encoder, titleIndex)
    } else {
      encoding.writeUint8(encoder, 0) // 0 indicates custom string
      encoding.writeVarString(encoder, part.title)
    }
  }

  if (part.layout != null) encoding.writeUint8(encoder, layoutMap[part.layout])
  if (part.layoutValues != null && part.layoutValues.length > 0) {
    encoding.writeUint8(encoder, part.layoutValues.length)

    for (const value of part.layoutValues) {
      encoding.writeUint8(encoder, valueGoalTypeMap[value])
    }
  }

  if (part.goalType != null) encoding.writeUint8(encoder, valueGoalTypeMap[part.goalType])
  if (part.goalValue != null) encoding.writeFloat64(encoder, part.goalValue)
  if (part.goalTypeVariation != null) encoding.writeUint8(encoder, part.goalTypeVariation)

  if (part.targetType != null) encoding.writeUint8(encoder, valueGoalTypeMap[part.targetType])
  if (part.targetMin != null) encoding.writeFloat64(encoder, part.targetMin)
  if (part.targetMax != null) encoding.writeFloat64(encoder, part.targetMax)

  if (part.repeats != null && part.repeats > 0) encoding.writeUint8(encoder, part.repeats)

  if (part.repeatParts != null && part.repeatParts.length > 0) {
    encoding.writeUint8(encoder, part.repeatParts.length)

    for (const subPart of part.repeatParts) {
      encodePart(subPart, encoder)
    }
  }
}

function decodePart (decoder) {
  const part = {}

  // Some flags to indicate what values is non-nil
  const flagsA = decoding.readUint8(decoder)
  const flagsB = decoding.readUint8(decoder)

  const hasTitle = getBit(flagsA, 0)
  const hasLayout = getBit(flagsA, 1)
  const hasLayoutValues = getBit(flagsA, 2)
  const hasGoalType = getBit(flagsA, 3)
  const hasGoalValue = getBit(flagsA, 4)
  const hasGoalIsVariable = getBit(flagsA, 5)
  const hasTargetType = getBit(flagsA, 6)
  const hasTargetMin = getBit(flagsA, 7)

  const hasTargetMax = getBit(flagsB, 0)
  const hasRepeats = getBit(flagsB, 1)
  const hasRepeatParts = getBit(flagsB, 2)
  const hasGoalTypeVariation = getBit(flagsB, 3)

  // Use part title map, or custom title
  if (hasTitle) {
    const titleIndex = decoding.readUint8(decoder)
    const titleIsCustomString = titleIndex === 0
    part.title = titleIsCustomString ? decoding.readVarString(decoder) : partTitleMapReverse[titleIndex]
  }

  if (hasLayout) part.layout = layoutMapReverse[decoding.readUint8(decoder)]
  if (hasLayoutValues) {
    const amountValues = decoding.readUint8(decoder)
    part.layoutValues = []

    for (let j = 0; j < amountValues; j++) {
      part.layoutValues.push(valueGoalTypeMapReverse[decoding.readUint8(decoder)])
    }
  }

  if (hasGoalType) part.goalType = valueGoalTypeMapReverse[decoding.readUint8(decoder)]
  if (hasGoalValue) part.goalValue = decoding.readFloat64(decoder)
  if (hasGoalTypeVariation) part.goalTypeVariation = decoding.readUint8(decoder)
  if (hasGoalIsVariable) part.goalIsVariable = true

  if (hasTargetType) part.targetType = valueGoalTypeMapReverse[decoding.readUint8(decoder)]
  if (hasTargetMin) part.targetMin = decoding.readFloat64(decoder)
  if (hasTargetMax) part.targetMax = decoding.readFloat64(decoder)

  if (hasRepeats) part.repeats = decoding.readUint8(decoder)
  if (hasRepeatParts) {
    const amountParts = decoding.readUint8(decoder)
    part.repeatParts = []

    for (let j = 0; j < amountParts; j++) {
      part.repeatParts.push(decodePart(decoder))
    }
  }

  return part
}

export function encodeYamlToLubbaData (yaml, encodingVersion) {
  const object = parseYaml(yaml)

  return encodeJsonObjectToLubbaData(object, encodingVersion)
}

export function encodeJsonObjectToLubbaData (object, encodingVersion) {
  const encoder = encoding.createEncoder()

  encoding.writeUint8(encoder, encodingVersion)
  encoding.writeUint8(encoder, object.isMetric ? 1 : 0)
  encoding.writeVarString(encoder, object.title)
  encoding.writeUint32(encoder, object.activityType)
  encoding.writeUint8(encoder, object.locationType)

  // Parts
  const amountParts = (object.parts && object.parts.length) || 0
  encoding.writeUint8(encoder, amountParts)

  for (const part of object.parts) {
    encodePart(part, encoder)
  }

  // Optional v1 trailer: old decoders stop after parts and safely ignore it.
  // Omit absent notes so existing workout hashes remain byte-for-byte stable.
  if (object.notes != null) encoding.writeVarString(encoder, object.notes)

  return encoding.toUint8Array(encoder)
}

export function decodeLubbaData (data) {
  const decoder = decoding.createDecoder(data)
  const encodingVersion = decoding.readUint8(decoder)

  if (encodingVersion === 1) {
    const decoded = {
      isCustom: true // Assume all are custom
    }

    decoded.isMetric = decoding.readUint8(decoder) === 1
    decoded.title = decoding.readVarString(decoder)
    decoded.activityType = decoding.readUint32(decoder)
    decoded.locationType = decoding.readUint8(decoder)

    // Parts
    const amountParts = decoding.readUint8(decoder)
    decoded.parts = []
    for (let i = 0; i < amountParts; i++) {
      decoded.parts.push(decodePart(decoder))
    }

    if (decoding.hasContent(decoder)) {
      decoded.notes = decoding.readVarString(decoder)
    }

    return decoded
  }

  return null
}

// Some short encoding (base64)
export function encodeLubbaDataToHash (data, urlEncode) {
  let s = ''
  for (const byte of data) {
    s += String.fromCharCode(byte)
  }

  if (urlEncode) {
    return btoa(s).replace(/\//g, '%2F')
  } else {
    return btoa(s)
  }
}

export function decodeLubbaDataFromHash (hash) {
  const a = atob(hash)
  const bytes = new Uint8Array(a.length)
  for (let i = 0; i < a.length; i++) {
    bytes[i] = a.charCodeAt(i)
  }
  return bytes
}
