import { VisitData } from '../types/process-variables'

export const sampleVisit: VisitData = {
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
}
