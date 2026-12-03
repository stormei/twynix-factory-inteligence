export function alarmStatusLabel(status: string) {
  return status
    .replace('ACTIVE', 'Active')
    .replace('CLEARED', 'Cleared')
    .replace('_UNACK', ' · unacknowledged')
    .replace('_ACK', ' · acknowledged');
}
