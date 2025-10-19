import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { utils, writeFile } from 'xlsx';
import { format } from 'date-fns';
import type { Patient, VitalSign, AppSettings } from '../types';
import { AMIRI_FONT_BASE64 } from './AmiriFont';

interface PdfTranslations {
    reportTitle: string;
    patientDetails: string;
    patientId: string;
    age: string;
    gender: string;
    phone: string;
    bloodType: string;
    medicalHistory: string;
    alertStatus: string;
    organNeeded: string;
    generatedOn: string;
    pageOf: (currentPage: number, totalPages: number) => string;
    tableHeaders: {
        date: string;
        hr: string;
        bp: string;
        temp: string;
        spo2: string;
    }
}


export const exportToPdf = (
    patient: Patient, 
    vitals: VitalSign[], 
    settings: AppSettings,
    language: 'en' | 'ar',
    translations: PdfTranslations
) => {
  const doc = new jsPDF();
  
  const isArabic = language === 'ar';

  if (isArabic) {
    doc.addFileToVFS('Amiri-Regular.ttf', AMIRI_FONT_BASE64);
    doc.addFont('Amiri-Regular.ttf', 'Amiri', 'normal');
    doc.setFont('Amiri');
  }
  
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  const rightEdge = pageWidth - margin;

  // Header
  if (settings.hospitalLogo) {
    doc.addImage(settings.hospitalLogo, 'PNG', margin, 10, 30, 30);
  }
  doc.setFontSize(20);
  doc.text(settings.hospitalName, pageWidth / 2, 20, { align: 'center' });
  doc.setFontSize(12);
  doc.text(translations.reportTitle, pageWidth / 2, 30, { align: 'center' });
  doc.line(margin, 45, rightEdge, 45);

  // Patient Info
  doc.setFontSize(14);
  const patientDetailsText = `${translations.patientDetails}: ${patient.name}`;
  doc.text(patientDetailsText, isArabic ? rightEdge : margin, 55, { align: isArabic ? 'right' : 'left' });
  
  doc.setFontSize(10);
  
  const patientInfo = [
    { label: translations.patientId, value: patient.id },
    { label: translations.age, value: patient.age },
    { label: translations.gender, value: patient.gender },
    { label: translations.phone, value: patient.phoneNumber },
    { label: translations.bloodType, value: `${patient.bloodType}${patient.bloodRh}`},
    { label: translations.medicalHistory, value: patient.medicalHistory },
    { label: translations.alertStatus, value: patient.alertStatus || 'None' },
    { label: translations.organNeeded, value: patient.organNeeded || 'None' },
  ];

  let yPos = 62;
  patientInfo.forEach(info => {
    const fullText = `${info.label}: ${info.value}`;
    doc.text(fullText, isArabic ? rightEdge : margin, yPos, { align: isArabic ? 'right' : 'left' });
    yPos += 5;
  });

  // Vitals Table
  const tableColumn = [
      translations.tableHeaders.date, 
      translations.tableHeaders.hr, 
      translations.tableHeaders.bp, 
      translations.tableHeaders.temp, 
      translations.tableHeaders.spo2
  ];
  const tableRows: any[][] = [];

  vitals.forEach(vital => {
    const vitalData = [
      format(new Date(vital.date), 'yyyy-MM-dd HH:mm'),
      vital.heartRate,
      `${vital.bloodPressure.systolic}/${vital.bloodPressure.diastolic}`,
      vital.temperature.toFixed(1),
      vital.spo2,
    ];
    tableRows.push(vitalData);
  });

  autoTable(doc, {
    head: [tableColumn],
    body: tableRows,
    startY: yPos + 5,
    theme: 'grid',
    styles: {
        font: isArabic ? 'Amiri' : 'helvetica',
    },
    headStyles: { 
        fillColor: '#6E5DCF',
        halign: isArabic ? 'right' : 'left',
    },
    bodyStyles: {
        halign: isArabic ? 'right' : 'left',
    },
    columnStyles: {
        // Center-align numerical data for better readability in LTR mode
        1: { halign: isArabic ? 'right' : 'center' },
        2: { halign: isArabic ? 'right' : 'center' },
        3: { halign: isArabic ? 'right' : 'center' },
        4: { halign: isArabic ? 'right' : 'center' },
    }
  });

  // Footer
  const pageCount = (doc as any).internal.getNumberOfPages();
  for(let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    
    const pageString = translations.pageOf(i, pageCount);
    doc.text(pageString, pageWidth / 2, 287, { align: 'center'});

    const generatedString = `${translations.generatedOn}: ${new Date().toLocaleString()}`;
    doc.text(generatedString, isArabic ? rightEdge : margin, 287, { align: isArabic ? 'right' : 'left' });
  }

  doc.save(`report_${patient.name.replace(/\s/g, '_')}_${format(new Date(), 'yyyyMMdd')}.pdf`);
};

// Function to export data to XLSX (Excel)
// دالة لتصدير البيانات إلى XLSX (Excel)
export const exportToXlsx = (patient: Patient, vitals: VitalSign[]) => {
  const patientSheetData = [
      ["ID", "Name", "Age", "Gender", "Phone Number", "Hospital Name", "Blood Type", "Medical History", "Organ Needed", "Alert Status"],
      [patient.id, patient.name, patient.age, patient.gender, patient.phoneNumber, patient.hospitalName, `${patient.bloodType}${patient.bloodRh}`, patient.medicalHistory, patient.organNeeded || 'None', patient.alertStatus || 'None']
  ];

  const vitalsSheetData = vitals.map(v => ({
    "Patient ID": v.patientId,
    "Patient Name": patient.name,
    "Date": format(new Date(v.date), 'yyyy-MM-dd HH:mm:ss'),
    "Heart Rate (bpm)": v.heartRate,
    "Systolic (mmHg)": v.bloodPressure.systolic,
    "Diastolic (mmHg)": v.bloodPressure.diastolic,
    "Temperature (°C)": v.temperature,
    "SpO2 (%)": v.spo2,
  }));

  const wb = utils.book_new();
  const ws_patient = utils.aoa_to_sheet(patientSheetData);
  const ws_vitals = utils.json_to_sheet(vitalsSheetData);
  
  utils.book_append_sheet(wb, ws_patient, "Patient Info");
  utils.book_append_sheet(wb, ws_vitals, "Vitals History");

  writeFile(wb, `report_${patient.name.replace(/\s/g, '_')}_${format(new Date(), 'yyyyMMdd')}.xlsx`);
};


// Function to export single patient data to a comprehensive CSV
// دالة لتصدير بيانات مريض واحد إلى ملف CSV شامل
export const exportToCsv = (patient: Patient, vitals: VitalSign[]) => {
  const headers = [
    // Patient details
    "Patient ID", "Patient Name", "Age", "Gender", "Phone Number", "Hospital Name", "Blood Type", "Medical History", "Organ Needed", "Alert Status",
    // Vitals
    "Vital Reading Date", "Heart Rate (bpm)", "Systolic (mmHg)", "Diastolic (mmHg)", "Temperature (°C)", "SpO2 (%)"
  ];

  const escapeCsv = (val: any): string => {
    if (val === null || val === undefined) return '';
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvRows = [headers.join(',')]; // header row

  vitals.forEach(v => {
    const patientDetails = [
      escapeCsv(patient.id),
      escapeCsv(patient.name),
      escapeCsv(patient.age),
      escapeCsv(patient.gender),
      escapeCsv(patient.phoneNumber),
      escapeCsv(patient.hospitalName),
      escapeCsv(`${patient.bloodType}${patient.bloodRh}`),
      escapeCsv(patient.medicalHistory),
      escapeCsv(patient.organNeeded),
      escapeCsv(patient.alertStatus)
    ];

    const vitalDetails = [
      escapeCsv(format(new Date(v.date), 'yyyy-MM-dd HH:mm:ss')),
      escapeCsv(v.heartRate),
      escapeCsv(v.bloodPressure.systolic),
      escapeCsv(v.bloodPressure.diastolic),
      escapeCsv(v.temperature),
      escapeCsv(v.spo2)
    ];

    const row = [...patientDetails, ...vitalDetails];
    csvRows.push(row.join(','));
  });

  const csvString = csvRows.join('\n');
  const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });

  // Create a link and trigger the download
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `report_${patient.name.replace(/\s/g, '_')}_${format(new Date(), 'yyyyMMdd')}.csv`;
  
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
};

// Function to export patient data to a single CSV file with their full vitals history.
// دالة جديدة لتصدير جميع بيانات المرضى والعلامات الحيوية إلى ملف CSV واحد، الآن مع تاريخ العلامات الحيوية الكامل.
export const exportAllToCsv = (patients: Patient[], vitals: VitalSign[]) => {
  const headers = [
    // Patient Info
    'patientId', 'patientName', 'age', 'gender', 'bloodType', 'bloodRh', 'phoneNumber', 'hospitalName', 'medicalHistory', 'organNeeded', 'alertStatus',
    // Vital Info
    'vitalId', 'vitalDate', 'heartRate', 'systolic', 'diastolic', 'temperature', 'spo2'
  ];

  const csvRows = [headers.join(',')];

  const escapeCsv = (val: any) => {
    if (val === null || val === undefined) return '';
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  patients.forEach(p => {
    const patientVitals = vitals.filter(v => v.patientId === p.id)
                                .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    const patientData = [
      escapeCsv(p.id), escapeCsv(p.name), escapeCsv(p.age), escapeCsv(p.gender), escapeCsv(p.bloodType),
      escapeCsv(p.bloodRh), escapeCsv(p.phoneNumber), escapeCsv(p.hospitalName), escapeCsv(p.medicalHistory),
      escapeCsv(p.organNeeded), escapeCsv(p.alertStatus),
    ];

    if (patientVitals.length > 0) {
      patientVitals.forEach(vital => {
        const vitalData = [
          escapeCsv(vital.id),
          escapeCsv(format(new Date(vital.date), 'yyyy-MM-dd HH:mm:ss')),
          escapeCsv(vital.heartRate),
          escapeCsv(vital.bloodPressure.systolic),
          escapeCsv(vital.bloodPressure.diastolic),
          escapeCsv(vital.temperature),
          escapeCsv(vital.spo2)
        ];
        csvRows.push([...patientData, ...vitalData].join(','));
      });
    } else {
      // Patient has no vitals, add a row with empty vital fields
      const emptyVitals = Array(7).fill(''); // Corresponds to the 7 vital-related headers
      csvRows.push([...patientData, ...emptyVitals].join(','));
    }
  });

  const csvString = csvRows.join('\n');
  const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
  
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `biomed_all_patients_vitals_history_${format(new Date(), 'yyyyMMdd')}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

export const exportChartAsImage = (
    element: HTMLElement | null, 
    fileName: string,
    backgroundColor: string,
    format: 'png' | 'jpeg' = 'png',
    scale: number = 2
): Promise<void> => {
  return new Promise((resolve, reject) => {
    if (!element) {
      return reject(new Error("Element to export not found."));
    }

    const svgElement = element.querySelector('svg');
    if (!svgElement) {
      return reject(new Error("SVG element not found within the container."));
    }

    try {
      const { width, height } = svgElement.getBoundingClientRect();
      const clonedSvgElement = svgElement.cloneNode(true) as SVGSVGElement;
      
      const style = document.createElement('style');
      style.textContent = Array.from(document.styleSheets)
        .map(s => {
          try {
            return Array.from(s.cssRules)
              .map(r => r.cssText)
              .join('\n');
          } catch (e) {
            console.warn('Could not read CSS rules from stylesheet:', e);
            return '';
          }
        })
        .join('\n');
      clonedSvgElement.appendChild(style);

      const svgString = new XMLSerializer().serializeToString(clonedSvgElement);
      const svgData = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`;

      const img = new Image();
      img.src = svgData;

      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = width * scale;
        canvas.height = height * scale;
        const ctx = canvas.getContext('2d');

        if (!ctx) {
          return reject(new Error("Could not get canvas context."));
        }
        
        ctx.scale(scale, scale);

        ctx.fillStyle = backgroundColor;
        ctx.fillRect(0, 0, width, height);
        
        ctx.drawImage(img, 0, 0);

        const dataUrl = canvas.toDataURL(`image/${format}`, format === 'jpeg' ? 0.9 : 1.0);

        const link = document.createElement('a');
        link.download = `${fileName}.${format}`;
        link.href = dataUrl;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(link.href);
        resolve();
      };

      img.onerror = () => {
        reject(new Error("Error loading SVG image for export."));
      };

    } catch (error) {
      reject(error);
    }
  });
};

type AggregatedVital = {
    date: string;
    heartRate: number;
    spo2: number;
    temperature: number;
    bloodPressure: {
        systolic: number;
        diastolic: number;
    }
};

export const exportAggregatedDataToCsv = (data: AggregatedVital[], dateRange: {start: string, end: string}) => {
  const headers = [
    "Date",
    "Avg Heart Rate (bpm)",
    "Avg Systolic (mmHg)",
    "Avg Diastolic (mmHg)",
    "Avg Temperature (°C)",
    "Avg SpO2 (%)"
  ];

  const csvRows = [headers.join(',')];

  data.forEach(d => {
    const row = [
      format(new Date(d.date), 'yyyy-MM-dd'),
      d.heartRate.toFixed(1),
      d.bloodPressure.systolic.toFixed(1),
      d.bloodPressure.diastolic.toFixed(1),
      d.temperature.toFixed(1),
      d.spo2.toFixed(1)
    ].join(',');
    csvRows.push(row);
  });

  const csvString = csvRows.join('\n');
  const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });

  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `aggregated_report_${dateRange.start}_to_${dateRange.end}.csv`;
  
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
};


export const exportAggregatedDataToXlsx = (data: AggregatedVital[], dateRange: {start: string, end: string}) => {
  const sheetData = data.map(d => ({
    "Date": format(new Date(d.date), 'yyyy-MM-dd'),
    "Avg Heart Rate (bpm)": parseFloat(d.heartRate.toFixed(1)),
    "Avg Systolic (mmHg)": parseFloat(d.bloodPressure.systolic.toFixed(1)),
    "Avg Diastolic (mmHg)": parseFloat(d.bloodPressure.diastolic.toFixed(1)),
    "Avg Temperature (°C)": parseFloat(d.temperature.toFixed(1)),
    "Avg SpO2 (%)": parseFloat(d.spo2.toFixed(1)),
  }));

  const wb = utils.book_new();
  const ws = utils.json_to_sheet(sheetData);
  
  utils.book_append_sheet(wb, ws, "Aggregated Vitals");

  writeFile(wb, `aggregated_report_${dateRange.start}_to_${dateRange.end}.xlsx`);
};

// Function to export generic array of objects to CSV
export const exportGenericDataToCsv = (data: any[], fileName: string) => {
  if (!data || data.length === 0) {
    console.error("Export failed: data is empty.");
    return;
  }

  const headers = Object.keys(data[0]);
  
  const escapeCsv = (val: any): string => {
    if (val === null || val === undefined) return '';
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvRows = [
    headers.join(','), // header row
    ...data.map(row => 
      headers.map(header => escapeCsv(row[header])).join(',')
    )
  ];

  const csvString = csvRows.join('\n');
  const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });

  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${fileName}.csv`;
  
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
};

// Function to export generic data to XLSX (Excel)
export const exportGenericDataToXlsx = (data: any[], fileName: string) => {
  if (!data || data.length === 0) {
    console.error("Export failed: data is empty.");
    return;
  }
  const ws = utils.json_to_sheet(data);
  const wb = utils.book_new();
  utils.book_append_sheet(wb, ws, "Data");
  writeFile(wb, `${fileName}.xlsx`);
};

// Function to export a chart as a PDF document
export const exportChartAsPdf = (
    element: HTMLElement | null, 
    fileName: string,
    title: string,
    patientName: string,
    settings: AppSettings,
): Promise<void> => {
  return new Promise((resolve, reject) => {
    if (!element) {
      return reject(new Error("Element to export not found."));
    }

    const svgElement = element.querySelector('svg');
    if (!svgElement) {
      return reject(new Error("SVG element not found within the container."));
    }
    
    const backgroundColor = settings.theme === 'dark' ? '#243B67' : '#FCFDFE';
    const scale = 2; // Render at higher resolution

    try {
      const { width, height } = svgElement.getBoundingClientRect();
      const clonedSvgElement = svgElement.cloneNode(true) as SVGSVGElement;
      
      const style = document.createElement('style');
      style.textContent = Array.from(document.styleSheets)
        .map(s => {
          try {
            return Array.from(s.cssRules)
              .map(r => r.cssText)
              .join('\n');
          } catch (e) { return ''; }
        })
        .join('\n');
      clonedSvgElement.appendChild(style);

      const svgString = new XMLSerializer().serializeToString(clonedSvgElement);
      const svgData = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`;

      const img = new Image();
      img.src = svgData;

      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = width * scale;
        canvas.height = height * scale;
        const ctx = canvas.getContext('2d');

        if (!ctx) {
          return reject(new Error("Could not get canvas context."));
        }
        
        ctx.scale(scale, scale);
        ctx.fillStyle = backgroundColor;
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0);

        const dataUrl = canvas.toDataURL('image/png');

        // Create PDF
        const pdf = new jsPDF({
            orientation: width > height ? 'landscape' : 'portrait',
            unit: 'pt',
            format: [width + 40, height + 80]
        });
        
        const pdfWidth = pdf.internal.pageSize.getWidth();
        
        pdf.setFontSize(18);
        pdf.text(title, pdfWidth / 2, 30, { align: 'center' });
        pdf.setFontSize(12);
        pdf.text(`Patient: ${patientName}`, pdfWidth / 2, 50, { align: 'center' });

        pdf.addImage(dataUrl, 'PNG', 20, 65, width, height);
        
        pdf.save(`${fileName}.pdf`);
        resolve();
      };

      img.onerror = () => {
        reject(new Error("Error loading SVG image for PDF export."));
      };

    } catch (error) {
      reject(error);
    }
  });
};