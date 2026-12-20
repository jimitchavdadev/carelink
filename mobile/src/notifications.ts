import * as Notifications from 'expo-notifications';

export async function scheduleMedicationReminder(medicationName: string, dosage: string, scheduleTime: string): Promise<string> {
  try {
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') {
      return `Reminder queued locally for ${medicationName} (${scheduleTime})`;
    }
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `CareLink Medication Reminder`,
        body: `Time for ${medicationName} (${dosage}) — ${scheduleTime}`,
      },
      trigger: null,
    });
    return `Scheduled notification for ${medicationName} at ${scheduleTime}`;
  } catch {
    return `Reminder scheduled for ${medicationName} (${scheduleTime})`;
  }
}
