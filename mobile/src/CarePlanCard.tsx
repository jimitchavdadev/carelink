import React from 'react';
import { Text, TextInput, TouchableOpacity, View } from 'react-native';
import { CarePlan } from './api';
import { scheduleMedicationReminder } from './notifications';
import { styles } from './styles';

interface Props {
  plan: CarePlan;
  isFamily: boolean;
  spo2: string;
  systolicBp: string;
  painScore: string;
  clinicalNote: string;
  onSpo2: (v: string) => void;
  onSystolicBp: (v: string) => void;
  onPainScore: (v: string) => void;
  onClinicalNote: (v: string) => void;
  onCheckIn: (visitId: string, caregiverName: string) => Promise<void>;
  onSaveNote: (visitId: string) => Promise<void>;
  onTakeMed: (medId: string, medName: string) => Promise<void>;
  onBanner: (msg: string) => void;
}

export function CarePlanCard(p: Props) {
  return (
    <View style={styles.card}>
      <Text style={styles.heading}>{p.plan.patient_name}</Text>
      <Text style={styles.meta}>{p.plan.discharge_diagnosis} · {p.plan.home_address}</Text>
      <Text style={styles.body}>{p.plan.goals}</Text>

      {p.plan.escalations.length > 0 ? (
        <View style={styles.alertBox}>
          <Text style={styles.alertTitle}>Active Escalations ({p.plan.escalations.length})</Text>
          {p.plan.escalations.map((esc) => (
            <Text key={esc.id} style={styles.alertText}>[{esc.severity}] {esc.rule_triggered} ({esc.status})</Text>
          ))}
        </View>
      ) : null}

      <Text style={styles.subheading}>Scheduled Visits ({p.plan.visits.length})</Text>
      {p.plan.visits.map((v) => (
        <View key={v.id} style={styles.itemRow}>
          <View>
            <Text style={styles.itemTitle}>{v.caregiver_name} — {v.status}</Text>
            <Text style={styles.meta}>{new Date(v.scheduled_at).toLocaleString()}</Text>
          </View>
          {!p.isFamily && v.status === 'SCHEDULED' ? (
            <TouchableOpacity style={styles.btnOutline} onPress={() => p.onCheckIn(v.id, v.caregiver_name)}>
              <Text style={styles.btnOutlineText}>Check In</Text>
            </TouchableOpacity>
          ) : null}
          {!p.isFamily && v.status !== 'COMPLETED' ? (
            <TouchableOpacity style={styles.btn} onPress={() => p.onSaveNote(v.id)}>
              <Text style={styles.btnText}>Save Note</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ))}

      {!p.isFamily ? (
        <View style={styles.noteBox}>
          <Text style={styles.subheading}>Vitals &amp; Visit Note</Text>
          <View style={styles.row}>
            <TextInput style={[styles.input, styles.flex]} value={p.spo2} onChangeText={p.onSpo2} placeholder="SpO2 %" keyboardType="numeric" />
            <TextInput style={[styles.input, styles.flex]} value={p.systolicBp} onChangeText={p.onSystolicBp} placeholder="Sys BP" keyboardType="numeric" />
            <TextInput style={[styles.input, styles.flex]} value={p.painScore} onChangeText={p.onPainScore} placeholder="Pain 0-10" keyboardType="numeric" />
          </View>
          <TextInput style={styles.input} value={p.clinicalNote} onChangeText={p.onClinicalNote} placeholder="Clinical observations..." />
        </View>
      ) : null}

      <Text style={styles.subheading}>Medication Reminders ({p.plan.medications.length})</Text>
      {p.plan.medications.map((m) => (
        <View key={m.id} style={styles.itemRow}>
          <View>
            <Text style={styles.itemTitle}>{m.medication_name} ({m.dosage})</Text>
            <Text style={styles.meta}>{m.schedule_time} · Doses logged: {m.adherence_count}</Text>
          </View>
          <View style={styles.row}>
            <TouchableOpacity
              style={styles.btnOutline}
              onPress={async () => p.onBanner(await scheduleMedicationReminder(m.medication_name, m.dosage, m.schedule_time))}
            >
              <Text style={styles.btnOutlineText}>Remind</Text>
            </TouchableOpacity>
            {!p.isFamily ? (
              <TouchableOpacity style={styles.btn} onPress={() => p.onTakeMed(m.id, m.medication_name)}>
                <Text style={styles.btnText}>Taken</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
}
