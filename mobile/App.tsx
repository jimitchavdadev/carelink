import React, { useEffect, useState } from 'react';
import { ScrollView, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { checkInVisit, fetchCarePlans, loginApi, submitVisitNote, takeMedication, UserSession } from './src/api';
import { CarePlanCard } from './src/CarePlanCard';
import { createOfflineStore, flushOfflineNotes, OfflineStorageAdapter, OfflineVisitNote } from './src/offline-store';
import { styles } from './src/styles';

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
    try {
      const res = await submitVisitNote(session.accessToken, visitId, { ...notePayload, syncedFromOffline: false });
      setClinicalNote('');
      setBanner(res.escalation ? `ESCALATION (${res.escalation.severity}): ${res.escalation.rule_triggered}` : 'Visit note saved');
      await refetch();
    } catch (e: unknown) {
      setBanner(e instanceof Error ? e.message : 'Failed to submit visit note');
    }
  }

  async function handleSyncOffline() {
    if (!store || !session) return;
    try {
      const count = await flushOfflineNotes(store, async (note) => {
        await submitVisitNote(session.accessToken, note.visitId, { ...note, syncedFromOffline: true });
      });
      setPendingNotes(await store.listPending());
      setBanner(`Synced ${count} offline visit note(s)`);
      await refetch();
    } catch (e: unknown) {
      setBanner(e instanceof Error ? e.message : 'Offline sync failed');
    }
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
            <TouchableOpacity style={styles.btn} onPress={() => handleLogin()}><Text style={styles.btnText}>Sign In</Text></TouchableOpacity>
            <View style={styles.row}>
              <TouchableOpacity style={styles.btnOutline} onPress={() => handleLogin('nurse@carelink.local')}><Text style={styles.btnOutlineText}>Caregiver RN</Text></TouchableOpacity>
              <TouchableOpacity style={styles.btnOutline} onPress={() => handleLogin('family@carelink.local')}><Text style={styles.btnOutlineText}>Family Portal</Text></TouchableOpacity>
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
                <TouchableOpacity style={styles.btnOutline} onPress={handleSyncOffline}><Text style={styles.btnOutlineText}>Sync Offline Notes</Text></TouchableOpacity>
              ) : null}
            </View>

            {plans.map((plan) => (
              <CarePlanCard
                key={plan.id}
                plan={plan}
                isFamily={session.user.role === 'FAMILY'}
                spo2={spo2}
                systolicBp={systolicBp}
                painScore={painScore}
                clinicalNote={clinicalNote}
                onSpo2={setSpo2}
                onSystolicBp={setSystolicBp}
                onPainScore={setPainScore}
                onClinicalNote={setClinicalNote}
                onCheckIn={async (visitId, caregiverName) => {
                  try { await checkInVisit(session.accessToken, visitId); setBanner(`Checked in to ${caregiverName}'s visit`); await refetch(); }
                  catch (e: unknown) { setBanner(e instanceof Error ? e.message : 'Check-in failed'); }
                }}
                onSaveNote={handleNoteSubmit}
                onTakeMed={async (medId, medName) => {
                  try { await takeMedication(session.accessToken, medId); setBanner(`Logged dose for ${medName}`); await refetch(); }
                  catch (e: unknown) { setBanner(e instanceof Error ? e.message : 'Failed to record dose'); }
                }}
                onBanner={setBanner}
              />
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
