
import { Component, inject, signal, computed, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { GoogleGenAI } from '@google/genai';
import { ThyroidService, NoduleFeatures } from './services/thyroid.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './app.component.html',
  styles: [`
    :host { display: block; min-height: 100vh; }
    .step-active { @apply border-teal-600 text-teal-700 bg-teal-50; }
    .step-inactive { @apply border-slate-200 text-slate-500; }
    .step-completed { @apply border-teal-600 text-teal-600; }
  `]
})
export class AppComponent {
  private thyroidService = inject(ThyroidService);

  // --- State Signals ---
  currentStep = signal<number>(1);
  
  // Nodule Inputs
  noduleSize = signal<number | null>(null);
  composition = signal<NoduleFeatures['composition']>(null);
  echogenicity = signal<NoduleFeatures['echogenicity']>(null);
  shape = signal<NoduleFeatures['shape']>(null);
  margin = signal<NoduleFeatures['margin']>(null);
  foci = signal<NoduleFeatures['foci']>(null);
  
  // Cytology Input
  bethesdaCategory = signal<string>('');

  // AI State
  aiLoading = signal<boolean>(false);
  aiResponse = signal<string>('');
  aiError = signal<string>('');

  // --- Computed Results ---
  
  noduleFeatures = computed<NoduleFeatures>(() => ({
    sizeMm: this.noduleSize() || 0,
    composition: this.composition(),
    echogenicity: this.echogenicity(),
    shape: this.shape(),
    margin: this.margin(),
    foci: this.foci()
  }));

  tiradsResult = computed(() => {
    return this.thyroidService.calculateTirads(this.noduleFeatures());
  });

  ataResult = computed(() => {
    return this.thyroidService.calculateAta(this.noduleFeatures());
  });

  bethesdaPlan = computed(() => {
    if (!this.bethesdaCategory()) return null;
    return this.thyroidService.getBethesdaManagement(this.bethesdaCategory());
  });

  canProceedToResults = computed(() => {
    const f = this.noduleFeatures();
    return f.sizeMm > 0 && !!f.composition && !!f.echogenicity && !!f.shape && !!f.margin && !!f.foci;
  });

  // --- Actions ---

  setStep(step: number) {
    this.currentStep.set(step);
  }

  reset() {
    this.currentStep.set(1);
    this.noduleSize.set(null);
    this.composition.set(null);
    this.echogenicity.set(null);
    this.shape.set(null);
    this.margin.set(null);
    this.foci.set(null);
    this.bethesdaCategory.set('');
    this.aiResponse.set('');
    this.aiError.set('');
  }

  // --- AI Integration ---

  async generateAiReport() {
    if (!process.env['API_KEY']) {
      this.aiError.set('API Key missing. Cannot generate report.');
      return;
    }

    this.aiLoading.set(true);
    this.aiError.set('');
    this.aiResponse.set('');

    const t = this.tiradsResult();
    const a = this.ataResult();
    const f = this.noduleFeatures();
    const b = this.bethesdaCategory();
    const bPlan = this.bethesdaPlan();

    const prompt = `
      Act as an expert Endocrinologist and Thyroid Pathologist. Generate a detailed clinical assessment note.
      
      Patient Data:
      - Nodule Size: ${f.sizeMm} mm
      - USG Features: ${f.composition}, ${f.echogenicity}, ${f.shape}, ${f.margin}, ${f.foci} echogenic foci.
      
      Risk Stratification Results:
      - ACR TI-RADS (2017): Score ${t.points} (${t.level}). Recommendation: ${t.recommendation}. Follow-up: ${t.followUp}.
      - ATA Guidelines (2015): ${a.riskLabel} pattern. FNA Indicated: ${a.fnaIndicated ? 'Yes' : 'No'} (Threshold ${a.fnaThreshold}mm).
      
      Cytology (if performed): 
      ${b ? 'Bethesda Category ' + b : 'Not performed/Pending'}
      ${bPlan ? '- Guideline Plan: ' + bPlan : ''}

      Task:
      1. Interpret the ultrasound findings explaining why the risk level was assigned (mention specific high-risk features present).
      2. Provide a definitive management plan based on the combined size and risk inputs. Cite specifically whether FNA is needed according to ATA and ACR.
      3. If Cytology is provided, explain the Bethesda classification and the standard of care for that category (molecular testing, surgery type, etc.).
      4. Write a section "Counseling for Patient" in simple language.

      Format with <h4> headings and <ul> lists. Use bold text for key recommendations.
    `;

    try {
      const ai = new GoogleGenAI({ apiKey: process.env['API_KEY'] });
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          temperature: 0.3,
        }
      });
      
      this.aiResponse.set(response.text);
    } catch (err: any) {
      this.aiError.set('Failed to generate report. Please try again.');
      console.error(err);
    } finally {
      this.aiLoading.set(false);
    }
  }

  // Helpers for template class bindings
  getTiradsColor(level: string): string {
    switch (level) {
      case 'TR1': case 'TR2': return 'bg-green-100 text-green-800 border-green-200';
      case 'TR3': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'TR4': return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'TR5': return 'bg-red-100 text-red-800 border-red-200';
      default: return 'bg-slate-100';
    }
  }
}
