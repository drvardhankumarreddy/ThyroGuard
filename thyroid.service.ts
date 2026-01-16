
import { Injectable } from '@angular/core';

export interface NoduleFeatures {
  sizeMm: number;
  composition: 'cystic' | 'spongiform' | 'mixed' | 'solid' | null;
  echogenicity: 'anechoic' | 'hyperechoic' | 'isoechoic' | 'hypoechoic' | 'very_hypoechoic' | null;
  shape: 'wider' | 'taller' | null;
  margin: 'smooth' | 'ill_defined' | 'lobulated' | 'ext' | null;
  foci: 'none' | 'large_comet' | 'macro' | 'peripheral' | 'punctate' | null;
}

export interface TiradsResult {
  points: number;
  level: string;
  recommendation: string;
  fnaIndicated: boolean;
  followUp: string;
}

export interface AtaResult {
  risk: string; // 'Benign', 'Very Low', 'Low', 'Intermediate', 'High'
  riskLabel: string;
  fnaIndicated: boolean;
  fnaThreshold: number;
  color: string;
}

@Injectable({
  providedIn: 'root'
})
export class ThyroidService {

  calculateTirads(features: NoduleFeatures): TiradsResult {
    let points = 0;

    // Composition
    if (features.composition === 'mixed') points += 1;
    if (features.composition === 'solid') points += 2;
    // Cystic (0), Spongiform (0)

    // Echogenicity
    if (features.echogenicity === 'hyperechoic' || features.echogenicity === 'isoechoic') points += 1;
    if (features.echogenicity === 'hypoechoic') points += 2;
    if (features.echogenicity === 'very_hypoechoic') points += 3;
    // Anechoic (0)

    // Shape
    if (features.shape === 'taller') points += 3;
    // Wider (0)

    // Margin
    if (features.margin === 'lobulated') points += 2;
    if (features.margin === 'ext') points += 3;
    // Smooth (0), Ill-defined (0)

    // Echogenic Foci
    if (features.foci === 'macro') points += 1;
    if (features.foci === 'peripheral') points += 2;
    if (features.foci === 'punctate') points += 3;
    // None (0), Large comet (0)

    let level = 'TR1';
    let fnaIndicated = false;
    let recommendation = '';
    let followUp = '';

    if (points === 0) {
      level = 'TR1'; // Benign
      recommendation = 'No FNA required';
      followUp = 'No routine follow-up';
    } else if (points < 3) {
      level = 'TR2'; // Not suspicious
      recommendation = 'No FNA required';
      followUp = 'No routine follow-up';
    } else if (points === 3) {
      level = 'TR3'; // Mildly suspicious
      if (features.sizeMm >= 25) {
        fnaIndicated = true;
        recommendation = 'FNA Recommended (≥ 2.5cm)';
      } else {
        recommendation = 'No FNA currently';
      }
      
      if (features.sizeMm >= 15) {
        followUp = 'Follow-up USG at 1, 3, 5 years';
      } else {
        followUp = 'No routine follow-up needed (< 1.5cm)';
      }
    } else if (points >= 4 && points <= 6) {
      level = 'TR4'; // Moderately suspicious
      if (features.sizeMm >= 15) {
        fnaIndicated = true;
        recommendation = 'FNA Recommended (≥ 1.5cm)';
      } else {
        recommendation = 'No FNA currently';
      }

      if (features.sizeMm >= 10) {
        followUp = 'Follow-up USG at 1, 2, 3, 5 years';
      } else {
        followUp = 'No routine follow-up needed (< 1cm)';
      }
    } else {
      level = 'TR5'; // Highly suspicious (>= 7 points)
      if (features.sizeMm >= 10) {
        fnaIndicated = true;
        recommendation = 'FNA Recommended (≥ 1.0cm)';
      } else {
        recommendation = 'No FNA currently';
      }

      if (features.sizeMm >= 5) {
        followUp = 'Annual follow-up USG for 5 years';
      } else {
        followUp = 'No routine follow-up needed (< 0.5cm)';
      }
    }

    return { points, level, recommendation, fnaIndicated, followUp };
  }

  calculateAta(features: NoduleFeatures): AtaResult {
    const isCystic = features.composition === 'cystic';
    const isSpongiform = features.composition === 'spongiform';
    const isMixed = features.composition === 'mixed';
    const isSolid = features.composition === 'solid';

    // Grouping echogenicity
    const isHypoechoic = features.echogenicity === 'hypoechoic' || features.echogenicity === 'very_hypoechoic';
    const isIsoOrHyper = features.echogenicity === 'isoechoic' || features.echogenicity === 'hyperechoic';

    // High Suspicion Features
    const hasMicrocalcs = features.foci === 'punctate';
    const hasIrregularMargin = features.margin === 'lobulated' || features.margin === 'ext';
    const isTaller = features.shape === 'taller';
    const hasExtExtension = features.margin === 'ext';
    const hasRimCalc = features.foci === 'peripheral'; 

    const hasHighRiskFeature = hasMicrocalcs || hasIrregularMargin || isTaller || hasExtExtension || hasRimCalc;

    let risk = 'Unclassified';
    let riskLabel = 'Does not fit specific ATA pattern';
    let fnaThreshold = 1000;
    let color = 'bg-slate-100 text-slate-800 border-slate-200';

    if (isCystic) {
      risk = 'Benign';
      riskLabel = 'Purely Cystic (<1% malignancy risk)';
      fnaThreshold = 999; // No biopsy
      color = 'bg-blue-50 text-blue-800 border-blue-200';
    } else if (isSpongiform) {
      risk = 'Very Low';
      riskLabel = 'Spongiform (<3% malignancy risk)';
      fnaThreshold = 20;
      color = 'bg-green-50 text-green-800 border-green-200';
    } else if (
      (isSolid || isMixed) && isHypoechoic && hasHighRiskFeature
    ) {
      // High Suspicion: Solid hypoechoic nodule or solid hypoechoic component of partially cystic nodule with one or more high risk features
      risk = 'High';
      riskLabel = 'High Suspicion (>70-90% malignancy risk)';
      fnaThreshold = 10;
      color = 'bg-red-50 text-red-800 border-red-200';
    } else if (isSolid && isHypoechoic && !hasHighRiskFeature) {
       // Intermediate Suspicion: Hypoechoic solid nodule with smooth margins, no microcalcs, no ext, no taller
       risk = 'Intermediate';
       riskLabel = 'Intermediate Suspicion (10-20% malignancy risk)';
       fnaThreshold = 10;
       color = 'bg-orange-50 text-orange-800 border-orange-200';
    } else if (
      (isSolid && isIsoOrHyper) ||
      (isMixed && !hasHighRiskFeature)
    ) {
      // Low Suspicion: Isoechoic or hyperechoic solid nodule OR partially cystic nodule with eccentric solid areas without high risk features
      risk = 'Low';
      riskLabel = 'Low Suspicion (5-10% malignancy risk)';
      fnaThreshold = 15;
      color = 'bg-yellow-50 text-yellow-800 border-yellow-200';
    } else {
        // Fallback for patterns not perfectly matching (e.g. mixed + high risk but not hypoechoic)
        // Clinically, presence of high risk features usually elevates concern.
        if (hasHighRiskFeature) {
             risk = 'High (Atypical)';
             riskLabel = 'Atypical Pattern with High Risk Features';
             fnaThreshold = 10;
             color = 'bg-red-50 text-red-800 border-red-200';
        } else {
             // Likely Low/Very Low logic
             risk = 'Low (Atypical)';
             riskLabel = 'Indeterminate Pattern (Likely Low Risk)';
             fnaThreshold = 15;
             color = 'bg-yellow-50 text-yellow-800 border-yellow-200';
        }
    }

    const fnaIndicated = features.sizeMm >= fnaThreshold;
    
    return { risk, riskLabel, fnaIndicated, fnaThreshold, color };
  }

  getBethesdaManagement(category: string): string {
    // Guidelines based on TBSRTC 3rd Edition (2023) and ATA Management Guidelines
    switch (category) {
      case 'I': 
        return 'Nondiagnostic / Unsatisfactory. \n• Plan: Repeat FNA with ultrasound guidance.';
      case 'II': 
        return 'Benign. \n• Plan: Clinical and sonographic follow-up. Repeat FNA if suspicious USG changes or significant growth.';
      case 'III': 
        return 'Atypia of Undetermined Significance (AUS). \n• Plan: Repeat FNA, Molecular Testing, or Diagnostic Lobectomy.';
      case 'IV': 
        return 'Follicular Neoplasm / Suspicious for Follicular Neoplasm. \n• Plan: Molecular Testing or Diagnostic Lobectomy.';
      case 'V': 
        return 'Suspicious for Malignancy. \n• Plan: Surgical management (Near-total thyroidectomy or lobectomy).';
      case 'VI': 
        return 'Malignant. \n• Plan: Surgical management (Near-total thyroidectomy or lobectomy depending on risk stratification).';
      default: 
        return 'Select a valid Bethesda category.';
    }
  }
}
