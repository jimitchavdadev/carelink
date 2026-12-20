import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { checkInVisit, fetchCarePlans, loginApi, submitVisitNote, takeMedication, UserSession } from './src/api';
import { createOfflineStore, flushOfflineNotes, OfflineStorageAdapter, OfflineVisitNote } from './src/offline-store';
import { scheduleMedicationReminder } from './src/notifications';

const queryClient = new QueryClient();

function CareLinkWorkspace() {
  const [session, setSession] = useState<UserSession | null>(null);
  const [email, setEmail] = useState('nurse@carelink.local');
  const [password, setPassword] = useState('CareLink!2026');
  const [banner, setBanner] = useState('');
  const [offlineMode, setOfflineMode] = useState(false);
  const [store, setStore] = useState<OfflineStorageAdapter | null>(null);
  const [pendingNotes, setPendingNotes] = useState<OfflineVisitNote[]>([]);

  const [spo2, setSpo2] = useState('96');
  const [systolicBp, setSystolicBp] = useState('128');
  const [painScore, setPainScore] = useState('3');
  const [clinicalNote, setClinicalNote] = useState('');

  useEffect(() => {
    void createOfflineStore().then(async (s) => {
      setStore(s);
      setPendingNotes(await s.listPending());
    });
  }, []);

  const { data: plans = [], refetch } = useQuery({
    queryKey: ['care-plans', session?.accessToken],
    queryFn: () => fetchCarePlans(session!.accessToken),
    enabled: Boolean(session?.accessToken),
  });

  async function handleLogin(targetEmail?: string) {
    try {
      const s = await loginApi(targetEmail || email, password);
      setSession(s);
      setBanner(`Signed in: ${s.user.fullName} (${s.user.role})`);
    } catch (e: unknown) {
      setBanner(e instanceof Error ? e.message : 'Login failed');
    }
  }

  async function handleNoteSubmit(visitId: string) {
    const notePayload: OfflineVisitNote = {
      clientNoteId: `note-${Date.now()}`,
      visitId,
      spo2: Number(spo2) || 95,
      systolicBp: Number(systolicBp) || 120,
      painScore: Number(painScore) || 2,
      clinicalNote: clinicalNote || 'Routine home follow-up completed.',
      createdAt: new Date().toISOString(),
    };

    if (offlineMode && store) {
      await store.enqueue(notePayload);
      setPendingNotes(await store.listPending());
      setClinicalNote('');
      setBanner('Saved visit note offline to SQLite queue');
      return;
    }

    if (!session) return;
    const res = await submitVisitNote(session.accessToken, visitId, { ...notePayload, syncedFromOffline: false });
    setClinicalNote('');
    setBanner(res.escalation ? `ESCALATION (${res.escalation.severity}): ${res.escalation.rule_triggered}` : 'Visit note saved');
    await refetch();
  }

  async function handleSyncOffline() {
    if (!store || !session) return;
    const count = await flushOfflineNotes(store, async (note) => {
      await submitVisitNote(session.accessToken, note.visitId, { ...note, syncedFromOffline: true });
    });
    setPendingNotes(await store.listPending());
    setBanner(`Synced ${count} offline visit note(s)`);
    await refetch();
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>CareLink Home Healthcare</Text>
        <Text style={styles.subtitle}>Care Plans · Visit Check-In · Offline SQLite Notes · Escalations · Family Portal</Text>
        {banner ? <Text style={styles.banner}>{banner}</Text> : null}

        {!session ? (
          <View style={styles.card}>
            <Text style={styles.heading}>Sign In</Text>
            <TextInput style={styles.input} value={email} onChangeText={setEmail} placeholder="Email" autoCapitalize="none" />
            <TextInput style={styles.input} value={password} onChangeText={setPassword} placeholder="Password" secureTextEntry />
            <TouchableOpacity style={styles.btn} onPress={() => handleLogin()}>
              <Text style={styles.btnText}>Sign In</Text>
            </TouchableOpacity>
            <View style={styles.row}>
              <TouchableOpacity style={styles.btnOutline} onPress={() => handleLogin('nurse@carelink.local')}>
                <Text style={styles.btnOutlineText}>Caregiver RN</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.btnOutline} onPress={() => handleLogin('family@carelink.local')}>
                <Text style={styles.btnOutlineText}>Family Portal</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.heading}>Offline Note Mode</Text>
                <Switch value={offlineMode} onValueChange={setOfflineMode} />
              </View>
              <Text style={styles.meta}>Pending SQLite Queue: {pendingNotes.length}</Text>
              {pendingNotes.length > 0 ? (
                <TouchableOpacity style={styles.btnOutline} onPress={handleSyncOffline}>
                  <Text style={styles.btnOutlineText}>Sync Offline Notes</Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {plans.map((plan) => (
              <View key={plan.id} style={styles.card}>
                <Text style={styles.heading}>{plan.patient_name}</Text>
                <Text style={styles.meta}>{plan.discharge_diagnosis} · {plan.home_address}</Text>
                <Text style={styles.body}>{plan.goals}</Text>

                {plan.escalations.length > 0 ? (
                  <View style={styles.alertBox}>
                    <Text style={styles.alertTitle}>Active Escalations ({plan.escalations.length})</Text>
                    {plan.escalations.map((esc) => (
                      <Text key={esc.id} style={styles.alertText}>[{esc.severity}] {esc.rule_triggered} ({esc.status})</Text>
                    ))}
                  </View>
                ) : null}

                <Text style={styles.subheading}>Scheduled Visits ({plan.visits.length})</Text>
                {plan.visits.map((v) => (
                  <View key={v.id} style={styles.itemRow}>
                    <View>
                      <Text style={styles.itemTitle}>{v.caregiver_name} — {v.status}</Text>
                      <Text style={styles.meta}>{new Date(v.scheduled_at).toLocaleString()}</Text>
                    </View>
                    {session.user.role !== 'FAMILY' && v.status === 'SCHEDULED' ? (
                      <TouchableOpacity
                        style={styles.btnOutline}
                        onPress={async () => {
                          await checkInVisit(session.accessToken, v.id);
                          setBanner(`Checked in to ${v.caregiver_name}'s visit`);
                          await refetch();
                        }}
                      >
                        <Text style={styles.btnOutlineText}>Check In</Text>
                      </TouchableOpacity>
                    ) : null}
                    {session.user.role !== 'FAMILY' && v.status !== 'COMPLETED' ? (
                      <TouchableOpacity style={styles.btn} onPress={() => handleNoteSubmit(v.id)}>
                        <Text style={styles.btnText}>Save Note</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                ))}

                {session.user.role !== 'FAMILY' ? (
                  <View style={styles.noteBox}>
                    <Text style={styles.subheading}>Vitals &amp; Visit Note</Text>
                    <View style={styles.row}>
                      <TextInput style={[styles.input, styles.flex]} value={spo2} onChangeText={setSpo2} placeholder="SpO2 %" keyboardType="numeric" />
                      <TextInput style={[styles.input, styles.flex]} value={systolicBp} onChangeText={setSystolicBp} placeholder="Sys BP" keyboardType="numeric" />
                      <TextInput style={[styles.input, styles.flex]} value={painScore} onChangeText={setPainScore} placeholder="Pain 0-10" keyboardType="numeric" />
                    </View>
                    <TextInput style={styles.input} value={clinicalNote} onChangeText={setClinicalNote} placeholder="Clinical observations..." />
                  </View>
                ) : null}

                <Text style={styles.subheading}>Medication Reminders ({plan.medications.length})</Text>
                {plan.medications.map((m) => (
                  <View key={m.id} style={styles.itemRow}>
                    <View>
                      <Text style={styles.itemTitle}>{m.medication_name} ({m.dosage})</Text>
                      <Text style={styles.meta}>{m.schedule_time} · Doses logged: {m.adherence_count}</Text>
                    </View>
                    <View style={styles.row}>
                      <TouchableOpacity
                        style={styles.btnOutline}
                        onPress={async () => setBanner(await scheduleMedicationReminder(m.medication_name, m.dosage, m.schedule_time))}
                      >
                        <Text style={styles.btnOutlineText}>Remind</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.btn}
                        onPress={async () => {
                          await takeMedication(session.accessToken, m.id);
                          setBanner(`Logged dose for ${m.medication_name}`);
                          await refetch();
                        }}
                      >
                        <Text style={styles.btnText}>Taken</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <CareLinkWorkspace />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f8fafc' },
  container: { padding: 16, gap: 12 },
  title: { fontSize: 22, fontWeight: '700', color: '#0f172a' },
  subtitle: { fontSize: 12, color: '#475569' },
  banner: { backgroundColor: '#ccfbf1', color: '#115e59', padding: 10, borderRadius: 8, fontWeight: '600', fontSize: 12 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#e2e8f0', gap: 8 },
  heading: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  subheading: { fontSize: 14, fontWeight: '700', color: '#0f766e', marginTop: 8 },
  body: { fontSize: 13, color: '#334155' },
  meta: { fontSize: 12, color: '#64748b' },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 8, fontSize: 13, backgroundColor: '#fff' },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  flex: { flex: 1 },
  btn: { backgroundColor: '#0f766e', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  btnOutline: { borderWidth: 1, borderColor: '#0f766e', paddingVertical: 7, paddingHorizontal: 10, borderRadius: 8, alignItems: 'center' },
  btnOutlineText: { color: '#0f766e', fontWeight: '600', fontSize: 12 },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#f1f5f9', gap: 8 },
  itemTitle: { fontSize: 13, fontWeight: '600', color: '#0f172a' },
  noteBox: { backgroundColor: '#f8fafc', padding: 10, borderRadius: 8, gap: 8 },
  alertBox: { backgroundColor: '#ffe4e6', padding: 10, borderRadius: 8 },
  alertTitle: { fontWeight: '700', color: '#be123c', fontSize: 13 },
  alertText: { color: '#9f1239', fontSize: 12 },
});
