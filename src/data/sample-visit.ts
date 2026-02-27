import { VisitData } from '../types/process-variables'

export const sampleVisits: VisitData[] = [
  {
    patientId: 'P-12345',
    patientName: 'Maria Garcia',
    preferredLanguage: 'es',
    visitDate: '2026-02-27',
    provider: 'Dr. Sarah Chen',
    visitNotes:
      'Patient presented with symptoms of upper respiratory infection including cough, congestion, and low-grade fever for 3 days. No shortness of breath. Lungs clear on auscultation. Prescribed antibiotics and recommended rest and hydration. Follow-up in 10 days if symptoms persist.',
    diagnoses: ['J06.9 - Acute upper respiratory infection, unspecified'],
    prescriptions: [
      {
        drug: 'Amoxicillin',
        dosage: '500mg',
        frequency: '3 times daily',
        duration: '10 days',
      },
    ],
    existingMedications: ['Lisinopril 10mg daily', 'Metformin 500mg twice daily'],
  },
  {
    patientId: 'P-67890',
    patientName: 'James Thompson',
    preferredLanguage: 'en',
    visitDate: '2026-02-27',
    provider: 'Dr. Michael Rivera',
    visitNotes:
      'Patient is a 58-year-old male presenting for follow-up on poorly controlled Type 2 diabetes. HbA1c elevated at 9.2% (target <7%). Reports frequent urination, increased thirst, and blurred vision over past 2 weeks. BMI 32.4. Blood pressure 148/92. Feet exam shows early peripheral neuropathy. Adding insulin therapy and adjusting oral medications. Referred to ophthalmology for diabetic retinopathy screening. Nutritionist referral placed.',
    diagnoses: [
      'E11.65 - Type 2 diabetes with hyperglycemia',
      'E11.40 - Type 2 diabetes with diabetic neuropathy',
      'I10 - Essential hypertension',
    ],
    prescriptions: [
      {
        drug: 'Insulin Glargine (Lantus)',
        dosage: '20 units',
        frequency: 'once daily at bedtime',
        duration: 'ongoing',
      },
      {
        drug: 'Metformin',
        dosage: '1000mg',
        frequency: 'twice daily',
        duration: 'ongoing',
      },
      {
        drug: 'Lisinopril',
        dosage: '20mg',
        frequency: 'once daily',
        duration: 'ongoing',
      },
    ],
    existingMedications: [
      'Metformin 500mg twice daily',
      'Atorvastatin 40mg daily',
      'Aspirin 81mg daily',
    ],
  },
  {
    patientId: 'P-24680',
    patientName: 'Anh Nguyen',
    preferredLanguage: 'vi',
    visitDate: '2026-02-27',
    provider: 'Dr. Lisa Park',
    visitNotes:
      'Patient is a 34-year-old female presenting with worsening anxiety and insomnia for 6 weeks following job loss. Reports racing thoughts, difficulty concentrating, muscle tension, and sleeping only 3-4 hours per night. No suicidal ideation. PHQ-9 score: 12 (moderate depression). GAD-7 score: 15 (severe anxiety). Started on SSRI and short-term sleep aid. Referred to cognitive behavioral therapy. Follow-up in 4 weeks to assess medication response.',
    diagnoses: [
      'F41.1 - Generalized anxiety disorder',
      'G47.00 - Insomnia, unspecified',
      'F32.1 - Major depressive disorder, single episode, moderate',
    ],
    prescriptions: [
      {
        drug: 'Sertraline (Zoloft)',
        dosage: '50mg',
        frequency: 'once daily in the morning',
        duration: 'ongoing',
      },
      {
        drug: 'Trazodone',
        dosage: '50mg',
        frequency: 'once daily at bedtime',
        duration: '4 weeks',
      },
    ],
    existingMedications: ['Levothyroxine 75mcg daily', 'Vitamin D3 2000 IU daily'],
  },
]

// Pick a random patient each time, or use the first as default
export const sampleVisit = sampleVisits[Math.floor(Math.random() * sampleVisits.length)]
