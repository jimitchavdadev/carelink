export interface EscalationThresholds {
  spo2Min: number;
  systolicMax: number;
  painMax: number;
}

export interface EscalationEvaluation {
  triggered: boolean;
  severity: 'HIGH' | 'CRITICAL' | null;
  rules: string[];
}

export function evaluateVitalsEscalation(
  vitals: { spo2: number; systolicBp: number; painScore: number },
  thresholds: EscalationThresholds,
): EscalationEvaluation {
  const rules: string[] = [];
  let critical = false;

  if (vitals.spo2 < thresholds.spo2Min) {
    rules.push(`Low SpO2 (${vitals.spo2}% < ${thresholds.spo2Min}%)`);
    if (vitals.spo2 <= 88) critical = true;
  }
  if (vitals.systolicBp > thresholds.systolicMax) {
    rules.push(`High Systolic BP (${vitals.systolicBp} > ${thresholds.systolicMax} mmHg)`);
    if (vitals.systolicBp >= 180) critical = true;
  }
  if (vitals.painScore > thresholds.painMax) {
    rules.push(`Severe Pain Score (${vitals.painScore} > ${thresholds.painMax}/10)`);
  }

  return {
    triggered: rules.length > 0,
    severity: rules.length === 0 ? null : critical ? 'CRITICAL' : 'HIGH',
    rules,
  };
}
