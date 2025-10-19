// FIX: Import Dispatch from 'react' to be used as a type.
import type { Dispatch } from 'react';
import type { i18n } from 'i18next';
import type { Patient, VitalSign, DataState, DataAction, Gender, BloodType, BloodRh, Organ, AlertStatus } from '../types';

// Type for the translation function, usually inferred but explicit here for utility function
type TFunction = i18n['t'];

// Constants for validation
const genderOptions: Gender[] = ['Male', 'Female', 'Other'];
const bloodTypeOptions: BloodType[] = ['A', 'B', 'AB', 'O'];
const bloodRhOptions: BloodRh[] = ['+', '-'];
const organOptions: Organ[] = ['None', 'Heart', 'Kidney', 'Liver', 'Lung', 'Eye', 'Nerve', 'Tissue'];
const statusOptions: AlertStatus[] = ['None', 'Stable', 'Moderate', 'Severe but Stable', 'Very Severe', 'Critical'];


// Robustly parses a single line of CSV, handling quoted fields with commas and escaped quotes.
export const parseCsvLine = (line: string): string[] => {
    const result: string[] = [];
    let currentField = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
            if (inQuotes && line[i + 1] === '"') {
                currentField += '"';
                i++; // Skip the second quote in a pair ""
            } else {
                inQuotes = !inQuotes;
            }
        } else if (char === ',' && !inQuotes) {
            result.push(currentField);
            currentField = '';
        } else {
            currentField += char;
        }
    }
    result.push(currentField);
    return result;
};


// Main import function
export const importFromCsv = (
    file: File, 
    // FIX: Use the imported `Dispatch` type instead of `React.Dispatch`.
    dispatch: Dispatch<DataAction>, 
    dataState: DataState, 
    t: TFunction
): Promise<{type: 'success' | 'error', text: string}> => {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            let newCount = 0;
            let updatedCount = 0;
            let newVitalsCount = 0;
            let skippedCount = 0;

            try {
                const text = e.target?.result as string;
                if (!text) throw new Error("File is empty or could not be read.");

                const lines = text.split(/\r?\n/).filter(line => line.trim() !== '');
                if (lines.length < 2) throw new Error("CSV must have a header and at least one data row.");
                
                const headers = lines[0].trim().split(',').map(h => h.trim());
                
                const requiredHeaders = ['patientId', 'patientName', 'age'];
                const missingHeaders = requiredHeaders.filter(h => !headers.includes(h));
                if (missingHeaders.length > 0) {
                    throw new Error(`Missing required CSV headers: ${missingHeaders.join(', ')}.`);
                }
                
                const patientsToUpsert = new Map<string, Patient>();
                const vitalsToAdd: VitalSign[] = [];
                const importErrors: string[] = [];

                for (let i = 1; i < lines.length; i++) {
                    const rowNumber = i + 1;
                    const values = parseCsvLine(lines[i]);
                    const rowErrors: string[] = [];
                    
                    if (values.length !== headers.length) {
                        importErrors.push(`Row ${rowNumber}: Column count mismatch. Expected ${headers.length}, found ${values.length}.`);
                        skippedCount++;
                        continue;
                    }

                    const row = headers.reduce((obj, header, index) => ({ ...obj, [header]: values[index]?.trim() || '' }), {} as any);

                    if (!row.patientId) { rowErrors.push("patientId is required"); }
                    if (!row.patientName) { rowErrors.push("patientName is required"); }
                    
                    const age = parseInt(row.age, 10);
                    if (isNaN(age) || age <= 0 || age > 120) { rowErrors.push(`Invalid age '${row.age}'. Must be 1-120.`); }
                    
                    if (rowErrors.length > 0) {
                        importErrors.push(`Row ${rowNumber}: ${rowErrors.join(', ')}`);
                        skippedCount++;
                        continue;
                    }

                    const patient: Patient = {
                        id: row.patientId, name: row.patientName, age: age, 
                        gender: (genderOptions.includes(row.gender) ? row.gender : 'Other'),
                        bloodType: (bloodTypeOptions.includes(row.bloodType) ? row.bloodType : 'A'), 
                        bloodRh: (bloodRhOptions.includes(row.bloodRh) ? row.bloodRh : '+'), 
                        phoneNumber: row.phoneNumber || '', 
                        hospitalName: row.hospitalName || '',
                        medicalHistory: row.medicalHistory || '', 
                        organNeeded: (organOptions.includes(row.organNeeded) ? row.organNeeded : 'None'), 
                        alertStatus: (statusOptions.includes(row.alertStatus) ? row.alertStatus : 'None'), 
                        profilePicture: null
                    };
                    if (!patientsToUpsert.has(patient.id)) patientsToUpsert.set(patient.id, patient);

                    if (row.vitalId) {
                        const vitalDate = new Date(row.vitalDate);
                        if (!row.vitalDate || isNaN(vitalDate.getTime())) {
                            rowErrors.push("Invalid or missing vitalDate");
                        }
                        
                        const hrStr = row.heartRate?.trim(); let hr: number | undefined;
                        if (hrStr) {
                            hr = parseInt(hrStr, 10);
                            if (isNaN(hr)) rowErrors.push(`heartRate '${hrStr}' is not a number.`);
                            else if (hr < 30 || hr > 220) rowErrors.push(`heartRate '${hr}' out of range (30-220).`);
                        }

                        const spo2Str = row.spo2?.trim(); let spo2: number | undefined;
                        if (spo2Str) {
                            spo2 = parseInt(spo2Str, 10);
                            if (isNaN(spo2)) rowErrors.push(`spo2 '${spo2Str}' is not a number.`);
                            else if (spo2 < 70 || spo2 > 100) rowErrors.push(`spo2 '${spo2}' out of range (70-100).`);
                        }

                        const tempStr = row.temperature?.trim(); let temp: number | undefined;
                        if (tempStr) {
                            temp = parseFloat(tempStr);
                            if (isNaN(temp)) rowErrors.push(`temperature '${tempStr}' is not a number.`);
                            else if (temp < 35.0 || temp > 43.0) rowErrors.push(`temperature '${temp}' out of range (35.0-43.0).`);
                        }

                        const sysStr = row.systolic?.trim(); let sys: number | undefined;
                        if (sysStr) {
                            sys = parseInt(sysStr, 10);
                            if (isNaN(sys)) rowErrors.push(`systolic '${sysStr}' is not a number.`);
                            else if (sys < 50 || sys > 250) rowErrors.push(`systolic '${sys}' out of range (50-250).`);
                        }
                        
                        const diaStr = row.diastolic?.trim(); let dia: number | undefined;
                        if (diaStr) {
                            dia = parseInt(diaStr, 10);
                            if (isNaN(dia)) rowErrors.push(`diastolic '${diaStr}' is not a number.`);
                            else if (dia < 30 || dia > 150) rowErrors.push(`diastolic '${dia}' out of range (30-150).`);
                        }

                        if (rowErrors.length > 0) {
                            importErrors.push(`Row ${rowNumber}: ${rowErrors.join(', ')}`);
                            skippedCount++;
                            continue;
                        }
                        
                        vitalsToAdd.push({
                            id: row.vitalId, patientId: row.patientId, date: vitalDate.toISOString(), 
                            heartRate: hr || 0, spo2: spo2 || 0, temperature: temp || 0,
                            bloodPressure: { systolic: sys || 0, diastolic: dia || 0 }
                        });
                    }
                }
                
                patientsToUpsert.forEach(patient => {
                    const exists = dataState.patients.some(p => p.id === patient.id);
                    if (exists) updatedCount++; else newCount++;
                    dispatch({ type: exists ? 'UPDATE_PATIENT' : 'ADD_PATIENT', payload: patient });
                });
                
                vitalsToAdd.forEach(vital => {
                    if (!dataState.vitals.some(v => v.id === vital.id)) {
                        dispatch({ type: 'ADD_VITALS', payload: vital });
                        newVitalsCount++;
                    }
                });

                if (importErrors.length > 0) {
                     const summary = `Import complete. Added: ${newCount}, Updated: ${updatedCount}, Vitals: ${newVitalsCount}. Skipped ${skippedCount} rows.`;
                     resolve({ type: 'error', text: `${summary} First error: ${importErrors[0]}` });
                } else {
                     resolve({ type: 'success', text: `Success! Added ${newCount}, updated ${updatedCount} patient(s). Added ${newVitalsCount} new vital(s).` });
                }

            } catch (error: any) {
                console.error("CSV Import Error:", error);
                resolve({ type: 'error', text: error.message || t('import_error') });
            }
        };

        reader.onerror = (error) => {
            console.error("FileReader Error:", error);
            resolve({ type: 'error', text: t('import_error') });
        };
        
        reader.readAsText(file);
    });
};