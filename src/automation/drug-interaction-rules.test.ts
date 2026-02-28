import { checkDrugInteractions } from './drug-interaction-rules'
import { mariaVisit, jamesVisit, anhVisit } from '../test-fixtures'
import { VisitData } from '../types/process-variables'

describe('checkDrugInteractions', () => {
  // --- Maria: URI, 1 Rx (Amoxicillin), existing: Lisinopril, Metformin ---

  it('returns safe=true for Maria (no high/critical interactions)', () => {
    const result = checkDrugInteractions(mariaVisit)
    expect(result.safe).toBe(true)
  })

  it('detects lisinopril + metformin low interaction for Maria', () => {
    const result = checkDrugInteractions(mariaVisit)
    const lisinoMetformin = result.interactions.find(
      (i) => i.drug1.toLowerCase().includes('lisinopril') && i.drug2.toLowerCase().includes('metformin')
    )
    expect(lisinoMetformin).toBeDefined()
    expect(lisinoMetformin!.severity).toBe('low')
  })

  it('includes side effect warnings for Maria (amoxicillin, lisinopril, metformin)', () => {
    const result = checkDrugInteractions(mariaVisit)
    expect(result.warnings.length).toBeGreaterThan(0)
    // Amoxicillin side effects should be included
    expect(result.warnings.some((w) => w.toLowerCase().includes('amoxicillin') || w.toLowerCase().includes('antibiotic'))).toBe(true)
  })

  it('always sets source to rules-engine', () => {
    const result = checkDrugInteractions(mariaVisit)
    expect(result.source).toBe('rules-engine')
  })

  // --- James: Complex diabetes, 3 Rx + existing: Metformin, Atorvastatin, Aspirin ---

  it('returns safe=true for James (only moderate/low interactions, no high/critical)', () => {
    const result = checkDrugInteractions(jamesVisit)
    // James has: Insulin Glargine, Metformin, Lisinopril (prescribed) + Metformin, Atorvastatin, Aspirin (existing)
    // insulin glargine + metformin = moderate, aspirin + lisinopril = moderate, etc. — no high/critical
    expect(result.safe).toBe(true)
  })

  it('detects insulin glargine + metformin moderate interaction for James', () => {
    const result = checkDrugInteractions(jamesVisit)
    const insulinMetformin = result.interactions.find(
      (i) =>
        (i.drug1.toLowerCase().includes('insulin') && i.drug2.toLowerCase().includes('metformin')) ||
        (i.drug1.toLowerCase().includes('metformin') && i.drug2.toLowerCase().includes('insulin'))
    )
    expect(insulinMetformin).toBeDefined()
    expect(insulinMetformin!.severity).toBe('moderate')
  })

  it('detects aspirin + lisinopril moderate interaction for James', () => {
    const result = checkDrugInteractions(jamesVisit)
    const aspirinLisinopril = result.interactions.find(
      (i) =>
        (i.drug1.toLowerCase().includes('aspirin') && i.drug2.toLowerCase().includes('lisinopril')) ||
        (i.drug1.toLowerCase().includes('lisinopril') && i.drug2.toLowerCase().includes('aspirin'))
    )
    expect(aspirinLisinopril).toBeDefined()
    expect(aspirinLisinopril!.severity).toBe('moderate')
  })

  it('detects metformin + atorvastatin low interaction for James', () => {
    const result = checkDrugInteractions(jamesVisit)
    const metforminAtorvastatin = result.interactions.find(
      (i) =>
        (i.drug1.toLowerCase().includes('metformin') && i.drug2.toLowerCase().includes('atorvastatin')) ||
        (i.drug1.toLowerCase().includes('atorvastatin') && i.drug2.toLowerCase().includes('metformin'))
    )
    expect(metforminAtorvastatin).toBeDefined()
    expect(metforminAtorvastatin!.severity).toBe('low')
  })

  // --- Anh: Mental health, Sertraline + Trazodone, existing: Levothyroxine, Vitamin D3 ---

  it('returns safe=false for Anh (sertraline + trazodone is high severity)', () => {
    const result = checkDrugInteractions(anhVisit)
    expect(result.safe).toBe(false)
  })

  it('detects sertraline + trazodone high-severity interaction for Anh', () => {
    const result = checkDrugInteractions(anhVisit)
    const serotonin = result.interactions.find(
      (i) =>
        (i.drug1.toLowerCase().includes('sertraline') && i.drug2.toLowerCase().includes('trazodone')) ||
        (i.drug1.toLowerCase().includes('trazodone') && i.drug2.toLowerCase().includes('sertraline'))
    )
    expect(serotonin).toBeDefined()
    expect(serotonin!.severity).toBe('high')
    expect(serotonin!.warning).toContain('serotonin syndrome')
  })

  it('detects sertraline + levothyroxine low interaction for Anh', () => {
    const result = checkDrugInteractions(anhVisit)
    const sertralineLevo = result.interactions.find(
      (i) =>
        (i.drug1.toLowerCase().includes('sertraline') && i.drug2.toLowerCase().includes('levothyroxine')) ||
        (i.drug1.toLowerCase().includes('levothyroxine') && i.drug2.toLowerCase().includes('sertraline'))
    )
    expect(sertralineLevo).toBeDefined()
    expect(sertralineLevo!.severity).toBe('low')
  })

  it('includes side effect warnings for Anh drugs (sertraline, trazodone)', () => {
    const result = checkDrugInteractions(anhVisit)
    const hasSertralineSideEffect = result.warnings.some((w) => w.toLowerCase().includes('nausea') || w.toLowerCase().includes('headache'))
    const hasTrazodoneSideEffect = result.warnings.some((w) => w.toLowerCase().includes('drowsiness') || w.toLowerCase().includes('bedtime'))
    expect(hasSertralineSideEffect).toBe(true)
    expect(hasTrazodoneSideEffect).toBe(true)
  })

  // --- Edge: patient with no existing medications ---

  it('returns safe=true for a patient with a single drug and no existing medications', () => {
    const singleDrugVisit: VisitData = {
      ...mariaVisit,
      prescriptions: [{ drug: 'Amoxicillin', dosage: '500mg', frequency: '3x daily', duration: '7 days' }],
      existingMedications: [],
    }
    const result = checkDrugInteractions(singleDrugVisit)
    expect(result.safe).toBe(true)
    expect(result.interactions).toHaveLength(0)
  })
})
